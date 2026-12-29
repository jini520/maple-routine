/// <reference types="node" />
/**
 * 손으로 적는 저장 한 번이 서버의 답에 따라 기기 DB 와 Preferences 를 확정하거나 되돌리는지 진짜 SQLite 로 본다.
 *
 * 저장은 트랜잭션을 열어 둔 채로 서버를 기다린다. 대기 표의 트리거와 같은 연결의 다른 트랜잭션이 끼는 차례는 목이 흉내 내지 못한다.
 */
import type { ManualSaveOutcome } from '../../../server/manual-save'
import type { SyncPushRecord } from '../../../server/sync'
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import { getAllBossDropRecords, replaceBossDropRecords, subscribeBossDropRecordsRevision } from '../../../storage/boss-drops'
import { upsertBossProfitRecord } from '../../../storage/boss-profit'
import { addInventoryItem, getInventoryItems, InventoryShortageError, setInventoryRemaining } from '../../../storage/inventory'
import { getMapleIdNames, setMapleIdNames } from '../../../storage/maple-id-names'
import { getPartyAppointments, setPartyAppointments } from '../../../storage/party-appointments'
import { __resetStoragePortsForTest, setSqlitePort } from '../../../storage/ports'
import { batchRecordWrites } from '../../../storage/record-revision-batch'
import { getQuickLinks, setQuickLinks } from '../../../storage/quick-links'
import type { SaveSession } from '../../../storage/save-session'
import { applyPulledPreferenceRecords } from '../../../storage/server-sync-pull-preferences'
import { deleteServerSyncRecord, readServerSyncSource } from '../../../storage/server-sync-records'
import { subscribeRecordsWritten, withServerSyncPaused } from '../../../storage/server-sync-queue'
import { closeBossProfitDb, getBossProfitDb } from '../../../storage/sqlite/db'
import { createRealSqlite, type RealSqlite } from '../../../storage/sqlite/__tests__/node-sqlite-port'
import type { PartyAppointment } from '../../../types/party-appointment'
import { isServerSyncWakeSilenced } from '../../server-sync/wake-guard'
import { __setManualSaveDepsForTest, ManualSaveError, runManualSave, type ManualSaveDeps, type SaveRoute } from '../run'
import { setManualSaveSync } from '../sync-slot'

let real: RealSqlite

beforeEach(async () => {
  real = createRealSqlite()
  setSqlitePort(real.port)
  installFakePreferences()
  await getBossProfitDb()
})

afterEach(async () => {
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

const NOW = new Date('2026-12-28T03:00:00.000Z')
const AT = NOW.toISOString()
const WORLD = { name: '스카니아', key: 'scania' }
const ETHER = { accountId: 'maple-a', worldKey: 'scania', itemKey: 'soul_ether_1', itemKindKey: 'consumable' }

const INVENTORY: SaveRoute = { path: '/inventory/add', tables: ['inventoryItems'] }
const DROPS: SaveRoute = { path: '/item-drop/drops', tables: ['bossProfitEntries', 'bossDrops'] }
const QUICK_LINKS: SaveRoute = { path: '/today/quick-links', tables: ['accountSettings'] }
const NAMES: SaveRoute = { path: '/character/maple-id-name', tables: ['mapleIdNames'] }

interface Gate {
  open: Promise<void>
  release(): void
}

function gate(): Gate {
  let release = (): void => undefined
  const open = new Promise<void>((resolve) => {
    release = resolve
  })
  return { open, release }
}

/** 이미 보낸 문장이 모두 끝날 때까지 기다린다. 자기 차례를 기다리는 일은 끝나지 않고 남는다. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 8; turn += 1) await new Promise((resolve) => setImmediate(resolve))
}

interface Sent {
  path: string
  records: SyncPushRecord[]
}

/** 서버의 답을 정해 둔 저장의 바깥. 보낸 요청과 알림을 적어 둔다 */
function depsOf(answer: (sent: Sent) => ManualSaveOutcome | Promise<ManualSaveOutcome>, over: Partial<ManualSaveDeps> = {}) {
  const sent: Sent[] = []
  const notices: string[] = []
  const changed: string[][] = []
  let kicks = 0
  const deps: ManualSaveDeps = {
    identity: async () => ({ 'x-maple-id-hash': 'h' }),
    prepareAccounts: async () => undefined,
    owners: {
      mapleIdOfOcid: async () => 'maple-a',
      mapleIdOfNexonAccount: async () => 'maple-a',
      mapleIdOfProfitEntry: async () => 'maple-a',
    },
    send: async (path, _headers, records) => {
      const one = { path, records: [...records] }
      sent.push(one)
      return answer(one)
    },
    nameOf: async () => '소울 에테르 인벤토리 기록',
    notify: (message) => notices.push(message),
    afterRecordsChanged: (tables) => changed.push([...tables]),
    syncActivity: () => ({ busy: false, starts: 0 }),
    kickSync: () => {
      kicks += 1
    },
    ...over,
  }
  return { deps, sent, notices, changed, kicks: () => kicks }
}

/** 보낸 기록의 id 를 그대로 돌려주는 답 */
const accepts = (sent: Sent): ManualSaveOutcome => ({
  outcome: 'saved',
  ids: sent.records.map((record) => (typeof record.row.id === 'string' ? record.row.id : null)),
})

function queued(): { table: string; recordId: string }[] {
  return real.inspect((file) =>
    (file.prepare('SELECT record_type, record_id FROM server_sync_queue ORDER BY rowid').all() as { record_type: string; record_id: string }[]).map(
      (row) => ({ table: row.record_type, recordId: row.record_id }),
    ),
  )
}

/** 확정된 줄 수. 저장의 트랜잭션 밖에서 파일을 따로 열어 센다 */
function committedCount(table: string): number {
  return real.inspect((file) => Number((file.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n))
}

const addEther = (quantity: number) => (session: SaveSession | undefined) => addInventoryItem({ ...ETHER, quantity }, NOW, session)

describe('서버가 받은 저장', () => {
  it('저장소 함수가 쓴 기록을 그 저장의 경로로 보내고, 받으면 기기 줄이 남고 대기 줄이 없다', async () => {
    const { deps, sent } = depsOf(accepts)

    await runManualSave(INVENTORY, addEther(3), deps)

    expect(sent).toHaveLength(1)
    expect(sent[0]!.path).toBe('/inventory/add')
    expect(sent[0]!.records).toMatchObject([{ table: 'inventoryItems', action: 'upsert', row: { addedQuantity: 3 } }])
    expect((await getInventoryItems()).map((item) => item.quantity)).toEqual([3])
    expect(queued()).toEqual([])
  })

  it('서버의 답을 받기 전에는 기기 줄이 확정되지 않고, 줄 선 다른 쓰기는 저장이 끝난 뒤에 돈다', async () => {
    const answered = gate()
    const reached = gate()
    const { deps } = depsOf(async (sent) => {
      reached.release()
      await answered.open
      return accepts(sent)
    })

    const saving = runManualSave(INVENTORY, addEther(3), deps)
    await reached.open
    let otherRan = false
    const other = withServerSyncPaused(async () => {
      otherRan = true
    })
    await settle()

    expect(committedCount('inventory_items')).toBe(0)
    expect(otherRan).toBe(false)

    answered.release()
    await saving
    await other
    expect(committedCount('inventory_items')).toBe(1)
    expect(otherRan).toBe(true)
  })

  it('서버가 다른 id 를 돌려주면 기기 줄의 id 를 그 id 로 바꾸고 그 표의 화면을 다시 읽게 한다', async () => {
    const { deps, changed } = depsOf(() => ({ outcome: 'saved', ids: ['00000000-0000-4000-8000-00000000aaaa'] }))

    await runManualSave(INVENTORY, addEther(3), deps)

    expect((await getInventoryItems()).map((item) => item.id)).toEqual(['00000000-0000-4000-8000-00000000aaaa'])
    expect(queued()).toEqual([])
    expect(changed).toEqual([['inventoryItems']])
  })

  it('한 저장이 쓴 여러 표의 기록을 한 요청에 서버 표 차례로 싣는다', async () => {
    const { deps, sent } = depsOf(accepts)

    await runManualSave(
      DROPS,
      (session) =>
        replaceBossDropRecords(
          'ocid-1',
          'lucid',
          'hard',
          '2026-10-01',
          [{ dropRecordId: null, category: 'equipment', itemKey: 'life_whetstone', itemName: 'life_whetstone', quantity: 1 }],
          AT,
          WORLD,
          session,
        ),
      deps,
    )

    expect(sent).toHaveLength(1)
    expect(sent[0]!.records.map((record) => record.table)).toEqual(['bossProfitEntries', 'bossDrops'])
    expect(queued()).toEqual([])
    expect(await getAllBossDropRecords(['ocid-1'])).toHaveLength(1)
  })

  it('바뀐 기록이 없으면 서버를 부르지 않는다', async () => {
    const { deps, sent } = depsOf(accepts)

    await expect(runManualSave(INVENTORY, async () => 'same', deps)).resolves.toBe('same')

    expect(sent).toEqual([])
  })
})

describe('대기 표에 이미 있던 줄', () => {
  it('그 저장이 건드리지 않은 기록의 대기 줄은 그대로 남는다', async () => {
    await addInventoryItem({ ...ETHER, accountId: 'maple-b', quantity: 1 }, NOW)
    const pending = queued()
    expect(pending).toHaveLength(1)
    const { deps, sent } = depsOf(accepts)

    await runManualSave(INVENTORY, addEther(3), deps)

    expect(sent[0]!.records).toHaveLength(1)
    expect(sent[0]!.records[0]!.row).toMatchObject({ addedQuantity: 3 })
    expect(queued()).toEqual(pending)
  })

  it('그 저장이 고친 기록의 대기 줄은 함께 보내고 지운다', async () => {
    await addInventoryItem({ ...ETHER, quantity: 1 }, NOW)
    const [item] = await getInventoryItems()
    const { deps, sent } = depsOf(accepts)

    await runManualSave(INVENTORY, (session) => setInventoryRemaining(item!.id, 5, NOW, session), deps)

    expect(sent[0]!.records).toMatchObject([{ table: 'inventoryItems', row: { id: item!.id, addedQuantity: 5 } }])
    expect(queued()).toEqual([])
  })

  // 서버에 없는 수익 건을 가리키는 드롭은 서버가 거절한다.
  it('그 저장의 기록이 가리키는 대기 중 기록을 같은 요청의 앞에 싣는다', async () => {
    await upsertBossProfitRecord({
      ocid: 'ocid-1',
      bossKey: 'lucid',
      boss: '루시드',
      difficulty: 'hard',
      cycle: 'weekly',
      periodKey: '2026-10-01',
      partySize: 1,
      priceMeso: 1000,
      payoutMeso: 1000,
      crystalMyShare: null,
      crystalSharesTotal: null,
      splitFeePercent: null,
      recordedAt: AT,
      world: '스카니아',
      worldKey: 'scania',
      defeatedOn: null,
      source: 'auto',
    })
    expect(queued().map((one) => one.table)).toEqual(['bossProfitEntries'])
    const { deps, sent } = depsOf(accepts)

    await runManualSave(
      DROPS,
      (session) =>
        replaceBossDropRecords(
          'ocid-1',
          'lucid',
          'hard',
          '2026-10-01',
          [{ dropRecordId: null, category: 'equipment', itemKey: 'life_whetstone', itemName: 'life_whetstone', quantity: 1 }],
          AT,
          WORLD,
          session,
        ),
      deps,
    )

    expect(sent[0]!.records.map((record) => record.table)).toEqual(['bossProfitEntries', 'bossDrops'])
    expect(sent[0]!.records[1]!.row.profitEntryId).toBe(sent[0]!.records[0]!.row.id)
    expect(queued()).toEqual([])
  })
})

describe('서버가 받지 않은 저장', () => {
  const failures: [string, ManualSaveOutcome, 'failed' | 'rejected'][] = [
    ['답을 못 받았다', { outcome: 'no-response' }, 'failed'],
    ['요청 전체의 거절', { outcome: 'refused', status: 500 }, 'failed'],
    ['코드 없는 거절', { outcome: 'rejected', code: null, recordId: null }, 'failed'],
    ['다른 기기가 먼저 적은 거절', { outcome: 'rejected', code: 'duplicate_record', recordId: null }, 'rejected'],
  ]

  it.each(failures)('%s: 기기 줄과 대기 줄이 저장 전과 같고 저장이 던진다', async (_name, outcome, kind) => {
    await addInventoryItem({ ...ETHER, accountId: 'maple-b', quantity: 1 }, NOW)
    const before = { queue: queued(), items: await getInventoryItems() }
    const { deps } = depsOf(() => outcome)

    const failure = await runManualSave(INVENTORY, addEther(3), deps).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(ManualSaveError)
    expect((failure as ManualSaveError).kind).toBe(kind)
    expect(queued()).toEqual(before.queue)
    expect(await getInventoryItems()).toEqual(before.items)
  })

  it('다른 기기 때문에 거절되면 거절 문구를 알리고 받기를 깨운다', async () => {
    const { deps, notices, kicks } = depsOf((sent) => ({
      outcome: 'rejected',
      code: 'duplicate_record',
      recordId: sent.records[0]!.row.id as string,
    }))

    await expect(runManualSave(INVENTORY, addEther(3), deps)).rejects.toMatchObject({ kind: 'rejected', code: 'duplicate_record' })

    expect(notices).toEqual(['소울 에테르 인벤토리 기록은 다른 기기에서 먼저 적어, 그 기록으로 바꿨습니다'])
    expect(kicks()).toBe(1)
  })

  it('그 밖의 실패는 알리지 않는다. 부르는 화면이 자기 문구로 알린다', async () => {
    const { deps, notices, kicks } = depsOf(() => ({ outcome: 'no-response' }))

    await expect(runManualSave(INVENTORY, addEther(3), deps)).rejects.toMatchObject({ kind: 'failed' })

    expect(notices).toEqual([])
    expect(kicks()).toBe(0)
  })

  it('저장소 함수가 던지면 서버를 부르지 않고 그 오류를 그대로 던진다', async () => {
    await addInventoryItem({ ...ETHER, quantity: 1 }, NOW)
    const [item] = await getInventoryItems()
    const { deps, sent } = depsOf(accepts)

    await expect(runManualSave(INVENTORY, (session) => setInventoryRemaining(item!.id, -1, NOW, session), deps)).rejects.toBeInstanceOf(
      InventoryShortageError,
    )

    expect(sent).toEqual([])
  })

  it('계정 알리기가 던지면 쓰지 않고 실패로 끝난다', async () => {
    const { deps, sent } = depsOf(accepts, {
      prepareAccounts: async () => {
        throw new Error('저장소를 못 읽음')
      },
    })

    await expect(runManualSave(INVENTORY, addEther(3), deps)).rejects.toMatchObject({ kind: 'failed' })

    expect(sent).toEqual([])
    expect(await getInventoryItems()).toEqual([])
  })
})

describe('Preferences 기록의 저장', () => {
  const LINKS = { rows: 2 as const, ids: ['boss', 'cashbook'] }

  it('서버가 받기 전에는 Preferences 에 쓰지 않고, 받은 뒤에 쓴다', async () => {
    const answered = gate()
    const reached = gate()
    const { deps, sent } = depsOf(async (one) => {
      reached.release()
      await answered.open
      return accepts(one)
    })

    const saving = runManualSave(QUICK_LINKS, (session) => setQuickLinks(LINKS as never, session), deps)
    await reached.open
    expect(await getQuickLinks()).toBeNull()

    answered.release()
    await saving
    expect(await getQuickLinks()).toEqual(LINKS)
    expect(sent[0]!.records).toEqual([
      { table: 'accountSettings', action: 'upsert', row: { quickLinkRowCount: 2 } },
      { table: 'accountSettings', action: 'upsert', row: { quickLinkKeys: ['boss', 'cashbook'] } },
    ])
    expect(queued()).toEqual([])
  })

  it('기록 표에 쓰지 않는 저장은 DB 트랜잭션을 열지 않아, 답을 기다리는 동안 다른 쓰기가 돈다', async () => {
    const answered = gate()
    const reached = gate()
    const { deps } = depsOf(async (one) => {
      reached.release()
      await answered.open
      return accepts(one)
    })

    const saving = runManualSave(QUICK_LINKS, (session) => setQuickLinks(LINKS as never, session), deps)
    await reached.open
    await addInventoryItem({ ...ETHER, quantity: 1 }, NOW)

    expect(committedCount('inventory_items')).toBe(1)
    answered.release()
    await saving
  })

  it('서버가 받지 않으면 Preferences 와 대기 표가 저장 전과 같다', async () => {
    await setMapleIdNames({ 'maple-a': '본계정' })
    const before = queued()
    const { deps } = depsOf(() => ({ outcome: 'no-response' }))

    await expect(runManualSave(NAMES, (session) => setMapleIdNames({ 'maple-a': '부계정' }, session), deps)).rejects.toBeInstanceOf(ManualSaveError)

    expect(await getMapleIdNames()).toEqual({ 'maple-a': '본계정' })
    expect(queued()).toEqual(before)
  })

  it('이미 대기 표에 있던 그 기록의 줄은 받은 뒤에 지운다', async () => {
    await setMapleIdNames({ 'maple-a': '본계정' })
    expect(queued()).toHaveLength(1)
    const { deps } = depsOf(accepts)

    await runManualSave(NAMES, (session) => setMapleIdNames({ 'maple-a': '부계정' }, session), deps)

    expect(await getMapleIdNames()).toEqual({ 'maple-a': '부계정' })
    expect(queued()).toEqual([])
  })

  /** 저장된 이름에 더한다. 이름은 키 하나에 통째로 든다 */
  const names = async (add: Record<string, string>, session: SaveSession | undefined) =>
    setMapleIdNames({ ...(await getMapleIdNames(session?.prefs)), ...add }, session)

  // 받기가 저장 사이에 끼면 저장이 기다리기 전에 읽은 목록으로 덮어 받은 항목이 사라진다.
  it('저장이 답을 기다리는 동안 받기가 넣는 같은 키의 항목은 저장이 끝난 뒤에 들어가 둘 다 남는다', async () => {
    const answered = gate()
    const reached = gate()
    const { deps } = depsOf(async (one) => {
      reached.release()
      await answered.open
      return accepts(one)
    })

    const saving = runManualSave(NAMES, (session) => names({ 'maple-a': '본계정' }, session), deps)
    await reached.open
    let pulled = false
    const pulling = applyPulledPreferenceRecords([{ table: 'mapleIdNames', deleted: false, mapleId: 'maple-b', name: '부계정' }]).then(() => {
      pulled = true
    })
    await settle()
    expect(pulled).toBe(false)

    answered.release()
    await Promise.all([saving, pulling])
    expect(await getMapleIdNames()).toEqual({ 'maple-a': '본계정', 'maple-b': '부계정' })
  })

  it('두 저장이 겹치면 뒤 저장은 앞 저장이 끝난 뒤의 값을 읽는다', async () => {
    const answered = gate()
    const { deps } = depsOf(async (one) => {
      await answered.open
      return accepts(one)
    })

    const first = runManualSave(NAMES, (session) => names({ 'maple-a': '본계정' }, session), deps)
    const second = runManualSave(NAMES, (session) => names({ 'maple-b': '부계정' }, session), deps)
    answered.release()
    await Promise.all([first, second])

    expect(await getMapleIdNames()).toEqual({ 'maple-a': '본계정', 'maple-b': '부계정' })
  })

  // 올리기가 저장이 쓰기 전의 값을 읽으면 그 값이 저장보다 나중에 서버에 닿고, 저장이 대기 줄을 지워 서버에 옛 값이 남는다.
  it('저장이 도는 동안 올리기가 읽는 Preferences 기록은 저장이 쓴 뒤의 값이다', async () => {
    await setMapleIdNames({ 'maple-a': '본계정' })
    const answered = gate()
    const reached = gate()
    const { deps } = depsOf(async (one) => {
      reached.release()
      await answered.open
      return accepts(one)
    })

    const saving = runManualSave(NAMES, (session) => setMapleIdNames({ 'maple-a': '부계정' }, session), deps)
    await reached.open
    const reading = readServerSyncSource('mapleIdNames', 'mapleIdNames:maple-a')
    answered.release()
    await saving

    expect(JSON.stringify(await reading)).toContain('부계정')
  })

  const appointment = (id: string): PartyAppointment => ({
    id,
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: 10,
    schedule: { type: 'once', dateKey: '2026-10-07' },
    exceptions: {},
  })
  const PARTY_SCHEDULE: SaveRoute = { path: '/party-appointments/save', tables: ['parties', 'partyAppointments'] }

  // 저장은 목록을 통째로 모아 두고 답을 기다린다. 그 사이에 뺀 항목이 저장이 기다리기 전의 목록으로 되살아나면 안 된다.
  it('저장이 답을 기다리는 동안 서버가 거절해 지우는 같은 키의 항목은 저장이 끝난 뒤에 지워져 되살아나지 않는다', async () => {
    const [kept, refused, added] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333']
    await setPartyAppointments([appointment(kept!), appointment(refused!)])
    const answered = gate()
    const reached = gate()
    const { deps } = depsOf(async (one) => {
      reached.release()
      await answered.open
      return accepts(one)
    })

    const saving = runManualSave(
      PARTY_SCHEDULE,
      async (session) => setPartyAppointments([...(await getPartyAppointments(session)), appointment(added!)], session),
      deps,
    )
    await reached.open
    const deleting = deleteServerSyncRecord('partyAppointments', refused!)
    answered.release()
    await Promise.all([saving, deleting])

    expect((await getPartyAppointments()).map((one) => one.id)).toEqual([kept, added])
  })

  // 값을 쓰기 전에 대기 줄이 확정되면, 그 사이에 앱이 꺼졌을 때 다음 올리기가 저장 전의 값을 서버로 보낸다.
  it('기록 표와 함께 쓰는 저장의 Preferences 기록은 값을 쓴 뒤에 대기 표에 넣는다', async () => {
    const fake = installFakePreferences()
    const both: SaveRoute = { path: '/character/maple-id-name', tables: ['inventoryItems', 'mapleIdNames'] }
    const { deps } = depsOf(accepts, { syncActivity: () => ({ busy: true, starts: 0 }) })
    fake.set.mockRejectedValueOnce(new Error('쓰기 실패'))

    await expect(
      runManualSave(
        both,
        async (session) => {
          await addInventoryItem({ ...ETHER, quantity: 3 }, NOW, session)
          await setMapleIdNames({ 'maple-a': '본계정' }, session)
        },
        deps,
      ),
    ).rejects.toThrow('쓰기 실패')

    expect(queued().map((one) => one.table)).toEqual(['inventoryItems'])
  })
})

describe('서버를 거치지 않는 저장', () => {
  it('신원이 없는 기기는 서버를 부르지 않고 기기에 적어 대기 표에 넣는다', async () => {
    const { deps, sent } = depsOf(accepts, { identity: async () => null })

    await runManualSave(INVENTORY, addEther(3), deps)

    expect(sent).toEqual([])
    expect((await getInventoryItems()).map((item) => item.quantity)).toEqual([3])
    expect(queued().map((one) => one.table)).toEqual(['inventoryItems'])
  })

  // 서버가 주인을 모르는 기록이다. 올리기도 그 캐릭터의 메이플 ID 를 알 때까지 둔다.
  it('메이플 ID 를 모르는 기록은 보내지 않고 기기에 적어 대기 줄을 남긴다', async () => {
    const { deps, sent } = depsOf(accepts, {
      owners: { mapleIdOfOcid: async () => null, mapleIdOfNexonAccount: async () => null, mapleIdOfProfitEntry: async () => null },
    })

    await runManualSave(
      DROPS,
      (session) =>
        replaceBossDropRecords(
          'ocid-1',
          'lucid',
          'hard',
          '2026-10-01',
          [{ dropRecordId: null, category: 'equipment', itemKey: 'life_whetstone', itemName: 'life_whetstone', quantity: 1 }],
          AT,
          WORLD,
          session,
        ),
      deps,
    )

    expect(sent).toEqual([])
    expect(await getAllBossDropRecords(['ocid-1'])).toHaveLength(1)
    expect(queued().map((one) => one.table)).toEqual(['bossProfitEntries', 'bossDrops'])
  })
})

describe('동기화와 겹친 저장', () => {
  // 그 사이의 받기는 저장 전의 서버 값을 들고 온다. 대기 줄이 있으면 받기가 그 기록을 건너뛰고 다음 올리기가 다시 보낸다.
  it('답을 기다리는 사이에 동기화가 돌았으면 대기 줄을 남긴다', async () => {
    let starts = 0
    const { deps } = depsOf(
      (sent) => {
        starts += 1
        return accepts(sent)
      },
      { syncActivity: () => ({ busy: false, starts }) },
    )

    await runManualSave(INVENTORY, addEther(3), deps)

    expect(committedCount('inventory_items')).toBe(1)
    expect(queued().map((one) => one.table)).toEqual(['inventoryItems'])
  })

  it('동기화가 도는 중에 끝난 Preferences 기록의 저장은 그 기록을 대기 표에 넣는다', async () => {
    const { deps } = depsOf(accepts, { syncActivity: () => ({ busy: true, starts: 0 }) })

    await runManualSave(NAMES, (session) => setMapleIdNames({ 'maple-a': '본계정' }, session), deps)

    expect(await getMapleIdNames()).toEqual({ 'maple-a': '본계정' })
    expect(queued()).toEqual([{ table: 'mapleIdNames', recordId: 'mapleIdNames:maple-a' }])
  })
})

describe('판 알림', () => {
  /** 알림마다 그때 동기화 깨우기가 꺼져 있었는지 */
  function listen(): { silenced: boolean[]; stop(): void } {
    const silenced: boolean[] = []
    const note = (): void => {
      silenced.push(isServerSyncWakeSilenced())
    }
    const stops = [subscribeBossDropRecordsRevision(note), subscribeRecordsWritten(note)]
    return { silenced, stop: () => stops.forEach((stop) => stop()) }
  }

  const saveDrops = (session: SaveSession | undefined) =>
    replaceBossDropRecords(
      'ocid-1',
      'lucid',
      'hard',
      '2026-10-01',
      [{ dropRecordId: null, category: 'equipment', itemKey: 'life_whetstone', itemName: 'life_whetstone', quantity: 1 }],
      AT,
      WORLD,
      session,
    )

  it('받은 저장은 끝난 뒤에 한 번 알리고 동기화를 깨우지 않는다', async () => {
    const heard = listen()
    const reached = gate()
    const answered = gate()
    const { deps } = depsOf(async (sent) => {
      reached.release()
      await answered.open
      return accepts(sent)
    })

    const saving = runManualSave(DROPS, saveDrops, deps)
    await reached.open
    expect(heard.silenced).toEqual([])

    answered.release()
    await saving
    heard.stop()
    expect(heard.silenced).toEqual([true])
  })

  // 알림은 겹친 반복이 다 끝날 때 한 번에 나간다. 깨우지 않고 내면 겹친 자동 기록의 대기 줄이 다음 동기화까지 올라가지 않는다.
  it('자동 기록의 반복과 겹친 저장은 받은 저장이어도 동기화를 깨우며 알린다', async () => {
    const heard = listen()
    const reached = gate()
    const answered = gate()
    const { deps } = depsOf(async (sent) => {
      reached.release()
      await answered.open
      return accepts(sent)
    })
    const recording = gate()

    const automatic = batchRecordWrites(() => recording.open)
    const saving = runManualSave(DROPS, saveDrops, deps)
    await reached.open
    recording.release()
    await automatic
    answered.release()
    await saving
    heard.stop()

    expect(heard.silenced).toEqual([false])
  })

  // 저장이 트랜잭션을 열어 둔 사이에 화면이 확정되지 않은 줄을 읽었을 수 있다.
  it('되돌린 저장도 알리고, 대기 줄이 남은 저장은 동기화를 깨운다', async () => {
    const heard = listen()
    const { deps } = depsOf(() => ({ outcome: 'no-response' }))

    await expect(runManualSave(DROPS, saveDrops, deps)).rejects.toBeInstanceOf(ManualSaveError)
    expect(heard.silenced).toEqual([false])

    const overlapped = depsOf(accepts, { syncActivity: () => ({ busy: true, starts: 0 }) })
    await runManualSave(DROPS, saveDrops, overlapped.deps)
    heard.stop()
    expect(heard.silenced).toEqual([false, false])
  })
})

// 실행기는 동기화를 가져오지 않는다. 동기화가 화면 스토어를 가져오고 스토어가 실행기를 가져와 import 가 한 바퀴 돌기 때문이다. 부팅이
// 꽂은 동기화의 함수를 부른다.
describe('부팅이 꽂는 동기화', () => {
  /** 동기화의 함수 셋만 빼고 갈아 끼운 바깥. 셋은 꽂힌 것을 쓴다 */
  function withoutSync(answer: (sent: Sent) => ManualSaveOutcome): void {
    const { deps } = depsOf(answer)
    const { afterRecordsChanged: _changed, syncActivity: _activity, kickSync: _kick, ...rest } = deps
    __setManualSaveDepsForTest(rest)
  }

  afterEach(() => {
    __setManualSaveDepsForTest(null)
    setManualSaveSync(null)
  })

  it('다른 기기 때문에 거절된 저장은 꽂힌 동기화를 깨우고, 서버 id 로 바뀐 표는 꽂힌 함수로 화면을 다시 읽힌다', async () => {
    const kickSync = jest.fn()
    const afterRecordsChanged = jest.fn()
    setManualSaveSync({ kickSync, afterRecordsChanged, syncActivity: () => ({ busy: false, starts: 0 }) })

    withoutSync((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: sent.records[0]!.row.id as string }))
    await expect(runManualSave(INVENTORY, addEther(3))).rejects.toMatchObject({ kind: 'rejected' })
    expect(kickSync).toHaveBeenCalledTimes(1)

    withoutSync(() => ({ outcome: 'saved', ids: ['11111111-1111-4111-8111-111111111111'] }))
    await runManualSave(INVENTORY, addEther(3))
    expect(afterRecordsChanged).toHaveBeenCalledWith(new Set(['inventoryItems']))
  })

  // 조용히 넘어가면 거절된 저장 뒤에 받기가 돌지 않고, 동기화와 겹친 저장이 대기 줄을 지운다.
  it('동기화를 꽂지 않았으면 저장이 쓰기 전에 던진다', async () => {
    withoutSync(accepts)

    await expect(runManualSave(INVENTORY, addEther(3))).rejects.toThrow('setManualSaveSync')

    expect(committedCount('inventory_items')).toBe(0)
  })
})
