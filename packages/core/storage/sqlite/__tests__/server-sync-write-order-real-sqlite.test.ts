/// <reference types="node" />
/**
 * 기록 쓰기 · 올리기의 읽기 · 대기 줄 지우기가 같은 연결의 다른 일과 겹칠 때를 진짜 SQLite 로 본다.
 *
 * 기기의 DB 연결은 하나라, 열려 있는 트랜잭션 사이에 끼어든 문장은 그 트랜잭션 안에서 돈다. 받은 줄을 넣는 트랜잭션은 대기 표에
 * 넣기를 꺼 두므로 끼어든 저장이 서버에 올라가지 않는다. 목은 문장이 겹치는 차례를 흉내 내지 못해 엔진에서 본다.
 */
import type { RecordedDrop } from '../../../types/drops'
import { getAllBossDropRecords, replaceBossDropRecords } from '../../boss-drops'
import { __resetStoragePortsForTest, setSqlitePort, type SqliteDbConnection } from '../../ports'
import { enqueueChangedSetting, listServerSyncQueue, removeUntouchedServerSync, withServerSyncPaused } from '../../server-sync-queue'
import { readServerSyncSource } from '../../server-sync-records'
import { closeBossProfitDb, getBossProfitDb } from '../db'
import { createRealSqlite, type RealSqlite } from './node-sqlite-port'

let real: RealSqlite
let db: SqliteDbConnection

beforeEach(async () => {
  real = createRealSqlite()
  setSqlitePort(real.port)
  db = await getBossProfitDb()
})

afterEach(async () => {
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

const AT = '2026-12-28T00:00:00.000Z'
const WORLD = { name: '챌린저스2', key: 'challengers_2' }

function drop(itemKey: string, over: Partial<RecordedDrop> = {}): RecordedDrop {
  return { dropRecordId: null, category: 'equipment', itemKey, itemName: itemKey, quantity: 1, ...over }
}

function save(drops: RecordedDrop[]): Promise<string[]> {
  return replaceBossDropRecords('ocid-1', 'lucid', 'hard', '2026-10-01', drops, AT, WORLD)
}

async function savedItems(): Promise<string[]> {
  return (await getAllBossDropRecords(['ocid-1'])).map((row) => row.itemKey ?? row.itemName)
}

/** 대기 표의 서버 표 이름. 넣은 차례다. */
function queuedTables(): string[] {
  return real.inspect((file) =>
    (file.prepare('SELECT record_type FROM server_sync_queue ORDER BY rowid').all() as { record_type: string }[]).map((row) => row.record_type),
  )
}

interface Gate {
  /** 풀릴 때까지 기다리는 약속 */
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
  for (let turn = 0; turn < 5; turn += 1) await new Promise((resolve) => setImmediate(resolve))
}

/**
 * 받은 줄을 넣는 트랜잭션을 열어 둔다. `finish` 를 부를 때까지 대기 표에 넣기가 꺼진 채로 열려 있다.
 *
 * @param fail 주면 트랜잭션이 그 에러로 되돌려진다
 */
async function openPulling(fail?: Error): Promise<{ done: Promise<unknown>; finish(): void }> {
  const entered = gate()
  const held = gate()
  const done = withServerSyncPaused(async () => {
    entered.release()
    await held.open
    if (fail !== undefined) throw fail
  })
  await entered.open
  return { done, finish: held.release }
}

/** `pattern` 에 맞는 쓰기를 실행한 직후에 멈춘다. `release` 를 부르면 이어 간다. */
function holdAfter(pattern: RegExp): { reached: Promise<void>; release(): void } {
  const reached = gate()
  const held = gate()
  const run = db.run.bind(db)
  db.run = async (statement, values) => {
    const result = await run(statement, values)
    if (pattern.test(statement)) {
      reached.release()
      await held.open
    }
    return result
  }
  return { reached: reached.open, release: held.release }
}

describe('받은 줄을 넣는 동안의 저장', () => {
  it('드롭 저장은 그 트랜잭션이 끝난 뒤에 돌아 대기 표에 들어간다', async () => {
    const pulling = await openPulling()
    let saved = false
    const saving = save([drop('life_whetstone')]).then(() => {
      saved = true
    })
    await settle()
    expect(saved).toBe(false)

    pulling.finish()
    await pulling.done
    await saving

    expect(await savedItems()).toEqual(['life_whetstone'])
    expect(queuedTables()).toEqual(['bossProfitEntries', 'bossDrops'])
  })

  it('그 트랜잭션이 되돌려져도 저장한 드롭은 남는다', async () => {
    const pulling = await openPulling(new Error('외래키에 걸린 쪽'))
    const saving = save([drop('life_whetstone')])
    await settle()

    pulling.finish()
    await expect(pulling.done).rejects.toThrow('외래키에 걸린 쪽')
    await saving

    expect(await savedItems()).toEqual(['life_whetstone'])
    expect(queuedTables()).toEqual(['bossProfitEntries', 'bossDrops'])
  })

  it('바꾼 설정 값도 대기 표에 들어간다', async () => {
    const pulling = await openPulling()
    const saving = enqueueChangedSetting('trackingType', 'auto', 'manual')
    await settle()

    pulling.finish()
    await pulling.done
    await saving

    expect(queuedTables()).toEqual(['accountSettings'])
  })
})

describe('드롭을 다시 저장하는 도중', () => {
  it('올리기의 원본 읽기는 저장이 끝난 뒤의 값을 읽는다', async () => {
    const [dropId] = await save([drop('life_whetstone')])
    const deleted = holdAfter(/^DELETE FROM boss_drops WHERE profit_entry_id/)
    const saving = save([drop('life_whetstone', { priceState: 'entered', priceMeso: 10 })])
    await deleted.reached

    // 지우고 다시 넣기 전이다. 이때 읽으면 원본이 없어 올리기가 지우기를 보낸다.
    let read: unknown = 'pending'
    const reading = readServerSyncSource('bossDrops', dropId!).then((source) => {
      read = source
    })
    await settle()
    expect(read).toBe('pending')

    deleted.release()
    await saving
    await reading

    expect(read).toMatchObject({ id: dropId, sale_price_meso: 10 })
  })

  it('저장이 실패하면 먼저 있던 드롭이 그대로 남는다', async () => {
    await save([drop('life_whetstone')])
    const run = db.run.bind(db)
    db.run = async (statement, values) => {
      if (/INSERT INTO boss_drops/.test(statement)) throw new Error('디스크가 찼다')
      return run(statement, values)
    }

    await expect(save([drop('life_whetstone'), drop('dreamy_belt')])).rejects.toThrow('디스크가 찼다')

    db.run = run
    expect(await savedItems()).toEqual(['life_whetstone'])
  })
})

describe('올리기가 보낸 대기 줄 지우기', () => {
  /** 대기 줄의 넣은 시각을 옛 시각으로 되돌린다. 트리거가 고친 시각과 같은 밀리초에 겹치지 않게 한다. */
  function ageQueue(): void {
    real.inspect((file) => file.prepare('UPDATE server_sync_queue SET created_at = ?').run(AT))
  }

  async function listedDrop(): Promise<{ recordId: string; createdAt: string }> {
    return (await listServerSyncQueue()).find((entry) => entry.recordType === 'bossDrops')!
  }

  it('목록을 읽은 뒤에 또 고친 기록의 대기 줄은 남긴다', async () => {
    await save([drop('life_whetstone')])
    ageQueue()
    const listed = await listedDrop()

    // 서버가 받았다고 답한 뒤에 같은 드롭을 또 고친다. 대기 줄이 있어 트리거는 넣은 시각만 고친다.
    await save([drop('life_whetstone', { priceState: 'entered', priceMeso: 10 })])
    await removeUntouchedServerSync(listed.recordId, listed.createdAt)

    expect(queuedTables()).toContain('bossDrops')
  })

  it('목록을 읽은 뒤로 바뀌지 않은 기록의 대기 줄은 지운다', async () => {
    await save([drop('life_whetstone')])
    ageQueue()
    const listed = await listedDrop()

    await removeUntouchedServerSync(listed.recordId, listed.createdAt)

    expect(queuedTables()).toEqual(['bossProfitEntries'])
  })
})
