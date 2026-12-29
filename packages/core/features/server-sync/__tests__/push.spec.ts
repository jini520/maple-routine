/**
 * 대기 표를 묶어 올리고 결과마다 대기 줄과 기기 줄을 다루는 회차.
 *
 * 여기서 막는 사고는 셋이다. 오프라인이 시도 횟수를 태워 쌓인 기록을 버리는 것, 받았다는 결과에 대기 줄을 지워 그 사이의 수정을
 * 잃는 것, 서버가 합친 수익 건을 같은 요청의 드롭이 가리켜 사용자의 드롭이 지워지는 것이다.
 */
import { nexonIdHashHex } from '../../../lib/crypto/nexon-id-hash'
import { utf8ToBytes } from '@noble/hashes/utils.js'
import type { SyncImportOutcome, SyncPushOutcome, SyncPushRecord, SyncPushResult } from '../../../server/sync'
import type { SyncQueueEntry } from '../../../storage/server-sync-queue'
import { pushServerSync, type PushDeps } from '../push'

const HEADERS = { 'x-maple-id-hash': 'a'.repeat(64) }
/** 기다림이 끝나는 시각을 셀 때의 지금 */
const NOW = 1_800_000_000_000

let seq = 0
function entry(recordType: string, recordId: string, attempts = 0, createdAt = '2026-11-23T00:00:00.000Z'): SyncQueueEntry {
  seq += 1
  return { id: `q-${seq}`, recordType, recordId, attempts, lastError: null, createdAt }
}

/** 표마다 최소한의 원본. 주인이 필요한 표는 `ocid-1` 의 기록이다. */
function sourceOf(table: string, id: string): Record<string, unknown> {
  switch (table) {
    case 'characterWorldLeaps':
      return { id, previous_ocid: `old-${id}`, ocid: 'ocid-1' }
    case 'cashbookEntries':
      return {
        id,
        ocid: null,
        account_id: 'maple-1',
        world_id: null,
        category_id: 'category-1',
        date: '2026-11-20',
        memo: null,
        recorded_at: '2026-11-20T00:00:00.000Z',
        items: [{ item_name: '물건', amount_meso: 1 }],
        hunt_input: null,
        transfer_input: null,
        exchange_input: null,
        fragment_uses: [],
      }
    case 'inventoryItems':
      return { id, account_id: 'maple-1', world_id: 'w', item_id: 'i', cashbook_item_type_id: 't', added_quantity: 1 }
    case 'bossProfitEntries':
      return {
        id,
        ocid: 'ocid-1',
        boss_difficulty_id: 'd',
        period_code: 'W202647',
        world_id: null,
        crystal_price_meso: 1,
        crystal_received_meso: 1,
        split_type: 'even',
        party_size: 1,
        split_share_millipercent: null,
        split_fee_percent: 3,
        split_fee_follows_mvp_grade: 0,
        cleared_date: null,
        clear_recorded_by: 'manual',
      }
    case 'bossDrops':
      return {
        id,
        profit_entry_id: 'entry-1',
        item_id: 'i',
        category: 'fixed',
        price_status: 'pending',
        sale_fee_follows_mvp_grade: 1,
        split_fee_follows_mvp_grade: 1,
      }
    case 'mvpGradeHistory':
      return { id, account_id: 'maple-1', from_date: '2026-11-01', grade_id: 'g' }
    case 'enhancementTotals':
      return {
        id,
        ocid: 'ocid-1',
        history_date: '2026-10-20',
        category: 'cube_reset',
        item_name: '아케인셰이드 클로',
        attempt_count: 2,
        attempt_cost_meso: 900_000,
        destroy_defence_cost_meso: 0,
        world_id: null,
        superior_cost_meso: null,
        from_star: null,
        to_star: null,
        is_event_world: 0,
      }
    case 'enhancementSettledDays':
      return { id, nexon_account_id: 'account-1', enhancement_type: 'cube', history_date: '2026-10-20' }
    case 'rememberedLevels':
      return { id, ocid: 'ocid-1', type: 'symbol', target_id: 'symbol-1', level: 5 }
    case 'mapleIdNames':
      return { mapleId: 'maple-1', name: '본캐' }
    default:
      throw new Error(`이 테스트에 없는 표: ${table}`)
  }
}

interface Harness {
  deps: PushDeps
  queue: SyncQueueEntry[]
  sent: SyncPushRecord[][]
  /** 처음 올리기 경로로 보낸 요청 */
  imported: { table: string; rows: Record<string, unknown>[] }[]
  removed: string[]
  counted: { recordId: string; error: string }[]
  replaced: [string, string, string][]
  deleted: [string, string][]
  notices: string[]
  changedTables: string[][]
  /** 보내기와 기다리기의 차례 */
  events: string[]
  /** 원본을 갈아 끼운다. 보낸 뒤 바뀐 기록을 흉내 낸다 */
  sources: Map<string, Record<string, unknown> | null>
}

function harness(options: {
  entries: SyncQueueEntry[]
  identity?: Record<string, string> | null
  answer?: (records: SyncPushRecord[]) => SyncPushOutcome
  /** 처음 올리기 경로의 답. 없으면 모두 받는다 */
  importAnswer?: (rows: Record<string, unknown>[]) => SyncImportOutcome
  names?: Record<string, string | null | 'silent'>
}): Harness {
  const h: Harness = {
    queue: [...options.entries],
    sent: [],
    imported: [],
    removed: [],
    counted: [],
    replaced: [],
    deleted: [],
    notices: [],
    changedTables: [],
    events: [],
    sources: new Map(),
    deps: undefined as unknown as PushDeps,
  }
  const ok = (records: SyncPushRecord[]): SyncPushOutcome => ({
    outcome: 'answered',
    results: records.map(() => ({ ok: true, id: null })),
  })
  h.deps = {
    identity: async () => (options.identity === undefined ? HEADERS : options.identity),
    list: async () => [...h.queue],
    read: async (table, recordId) => (h.sources.has(recordId) ? (h.sources.get(recordId) ?? null) : sourceOf(table, recordId)),
    owners: {
      mapleIdOfOcid: async (ocid) => (ocid === 'ocid-1' ? 'maple-1' : null),
      mapleIdOfNexonAccount: async (id) => (id === 'account-1' ? 'maple-1' : null),
      mapleIdOfProfitEntry: async () => 'maple-1',
    },
    send: async (_headers, records) => {
      h.sent.push(records)
      h.events.push(`send ${records.length}`)
      return (options.answer ?? ok)(records)
    },
    sendImport: async (_headers, table, rows) => {
      h.imported.push({ table, rows })
      h.events.push(`import ${table} ${rows.length}`)
      return options.importAnswer?.(rows) ?? { outcome: 'answered', results: rows.map(() => ({ ok: true, id: null })) }
    },
    remove: async (recordId, createdAt) => {
      // 저장소와 같다. 넣은 시각이 목록을 읽을 때와 다르면 그 뒤에 바뀐 기록이라 지우지 않는다.
      if (!h.queue.some((one) => one.recordId === recordId && one.createdAt === createdAt)) return
      h.removed.push(recordId)
      h.queue = h.queue.filter((one) => one.recordId !== recordId)
    },
    countAttempt: async (recordId, error) => {
      h.counted.push({ recordId, error })
    },
    replaceId: async (table, from, to) => {
      h.replaced.push([table, from, to])
      h.queue = h.queue.map((one) => (one.recordId === from ? { ...one, recordId: to } : one))
    },
    deleteRecord: async (table, recordId) => {
      h.deleted.push([table, recordId])
      h.queue = h.queue.filter((one) => one.recordId !== recordId)
    },
    nameOf: async (_table, source) => {
      const id = (source as { id?: string } | null)?.id ?? ''
      return options.names?.[id] ?? null
    },
    notify: (message) => {
      h.notices.push(message)
    },
    afterRecordsChanged: (tables) => {
      h.changedTables.push([...tables])
    },
    wait: async (ms) => {
      h.events.push(`wait ${ms}`)
    },
    now: () => NOW,
  }
  return h
}

const ids = (records: SyncPushRecord[]): unknown[] => records.map((record) => record.row.id)

describe('묶기', () => {
  it('서버 표 차례로, 같은 표 안에서는 넣은 차례로 한 요청에 싣는다', async () => {
    const h = harness({
      entries: [
        entry('bossDrops', 'drop-1'),
        entry('characterWorldLeaps', 'leap-1'),
        entry('cashbookEntries', 'cash-1'),
        entry('characterWorldLeaps', 'leap-2'),
      ],
    })

    await pushServerSync({}, h.deps)

    expect(h.sent.map(ids)).toEqual([['leap-1', 'leap-2', 'cash-1', 'drop-1']])
  })

  it('한 요청은 100건을 넘지 않는다', async () => {
    const h = harness({ entries: Array.from({ length: 150 }, (_, i) => entry('mvpGradeHistory', `mvp-${i}`)) })

    await pushServerSync({}, h.deps)

    expect(h.sent.map((records) => records.length)).toEqual([100, 50])
    expect(h.removed).toHaveLength(150)
  })

  it('한 요청의 본문은 UTF-8 로 256KB 를 넘지 않는다', async () => {
    const h = harness({ entries: Array.from({ length: 6 }, (_, i) => entry('cashbookEntries', `cash-${i}`)) })
    for (let i = 0; i < 6; i++) h.sources.set(`cash-${i}`, { ...sourceOf('cashbookEntries', `cash-${i}`), memo: '가'.repeat(30_000) })

    await pushServerSync({}, h.deps)

    expect(h.sent.length).toBeGreaterThan(1)
    expect(h.sent.flat()).toHaveLength(6)
    for (const records of h.sent) expect(utf8ToBytes(JSON.stringify({ records })).length).toBeLessThanOrEqual(256 * 1024)
  })

  // 서버가 수익 건을 다른 줄로 합치면 받은 id 의 줄을 지운다. 같은 요청의 드롭이 그 id 를 가리키면 거절되고 기기가 드롭을 지운다.
  it('수익 건과 드롭, 인벤토리와 가계부 기록은 한 요청에 싣지 않고, 앞 요청의 결과로 바꾼 id 로 다음 요청을 읽는다', async () => {
    const h = harness({
      entries: [
        entry('inventoryItems', 'inv-1'),
        entry('cashbookEntries', 'cash-1'),
        entry('bossProfitEntries', 'entry-1'),
        entry('bossDrops', 'drop-1'),
      ],
      answer: (records) => ({
        outcome: 'answered',
        results: records.map((record) => ({ ok: true, id: record.row.id === 'entry-1' ? 'entry-server' : null })),
      }),
    })
    // 기기 줄을 서버 id 로 바꾸면 드롭이 가리키는 칸도 바뀐다(`replaceServerSyncRecordId`).
    const replaceId = h.deps.replaceId
    h.deps.replaceId = async (table, from, to) => {
      await replaceId(table, from, to)
      h.sources.set('drop-1', { ...sourceOf('bossDrops', 'drop-1'), profit_entry_id: to })
    }

    await pushServerSync({}, h.deps)

    expect(h.sent.map(ids)).toEqual([['inv-1'], ['cash-1', 'entry-1'], ['drop-1']])
    expect(h.sent[2]![0]!.row.profitEntryId).toBe('entry-server')
  })
})

describe('결과', () => {
  it('받았으면 대기 줄을 지우고, 서버가 다른 id 를 돌려주면 기기 줄을 그 id 로 바꾼다', async () => {
    const h = harness({
      entries: [entry('mvpGradeHistory', 'mvp-1'), entry('mvpGradeHistory', 'mvp-2')],
      answer: () => ({ outcome: 'answered', results: [{ ok: true, id: 'mvp-1' }, { ok: true, id: 'mvp-server' }] }),
    })

    const summary = await pushServerSync({}, h.deps)

    expect(h.removed).toEqual(['mvp-1', 'mvp-2'])
    expect(h.replaced).toEqual([['mvpGradeHistory', 'mvp-2', 'mvp-server']])
    expect(h.changedTables).toEqual([['mvpGradeHistory']])
    expect(summary).toMatchObject({ sent: 2, stopped: false })
  })

  // 기기에 id 가 없는 표는 서버가 id 를 만들어 돌려준다. 기기 줄에는 바꿀 id 가 없다.
  it('기기에 id 가 없는 표는 서버가 돌려준 id 로 바꾸지 않는다', async () => {
    const h = harness({
      entries: [entry('mapleIdNames', 'mapleIdNames:maple-1')],
      answer: () => ({ outcome: 'answered', results: [{ ok: true, id: 'server-row' }] }),
    })

    await pushServerSync({}, h.deps)

    expect(h.removed).toEqual(['mapleIdNames:maple-1'])
    expect(h.replaced).toEqual([])
  })

  // 트리거는 대기 줄이 있으면 넣지 않는다. 그대로 지우면 보낸 뒤의 수정이 올라가지 않는다.
  it('받았어도 보낸 뒤에 원본이 바뀌었으면 대기 줄을 남긴다', async () => {
    const h = harness({ entries: [entry('mvpGradeHistory', 'mvp-1')] })
    const send = h.deps.send
    h.deps.send = async (headers, records) => {
      h.sources.set('mvp-1', { ...sourceOf('mvpGradeHistory', 'mvp-1'), grade_id: 'changed' })
      return send(headers, records)
    }

    await pushServerSync({}, h.deps)

    expect(h.removed).toEqual([])
    expect(h.counted).toEqual([])
    expect(h.sent).toHaveLength(1)
  })

  // 원본을 다시 읽은 뒤 대기 줄을 지우기 전에 올리기는 그 기록의 메이플 ID 를 찾는다. 그 사이의 수정은 원본을 견주어서는 보이지 않는다.
  it('받은 뒤 원본을 다시 읽고 나서 또 고친 기록은 대기 줄을 남긴다', async () => {
    const h = harness({ entries: [entry('bossProfitEntries', 'entry-1'), entry('bossProfitEntries', 'entry-2')] })
    const read = h.deps.read
    h.deps.read = async (table, recordId) => {
      const source = await read(table, recordId)
      // 트리거는 대기 줄이 있는 기록이 바뀌면 넣은 시각만 지금으로 고친다.
      if (h.sent.length > 0 && recordId === 'entry-1') {
        h.queue = h.queue.map((one) => (one.recordId === 'entry-1' ? { ...one, createdAt: '2026-11-23T00:00:01.000Z' } : one))
      }
      return source
    }

    await pushServerSync({}, h.deps)

    expect(h.removed).toEqual(['entry-2'])
    expect(h.queue.map((one) => one.recordId)).toEqual(['entry-1'])
  })

  it('두 거절은 대기 줄과 기기 줄을 지우고 끝날 때 거절마다 알린다', async () => {
    const h = harness({
      entries: [entry('bossProfitEntries', 'entry-1'), entry('bossProfitEntries', 'entry-2'), entry('bossProfitEntries', 'entry-3')],
      answer: () => ({
        outcome: 'answered',
        results: [
          { ok: false, code: 'duplicate_record', reason: 'r' },
          { ok: false, code: 'record_deleted', reason: 'r' },
          { ok: false, code: 'record_deleted', reason: 'r' },
        ],
      }),
      names: { 'entry-1': '루시드 하드 처치 기록', 'entry-2': '윌 하드 처치 기록', 'entry-3': null },
    })

    await pushServerSync({}, h.deps)

    expect(h.deleted).toEqual([
      ['bossProfitEntries', 'entry-1'],
      ['bossProfitEntries', 'entry-2'],
      ['bossProfitEntries', 'entry-3'],
    ])
    expect(h.removed).toEqual([])
    expect(h.notices).toEqual([
      '루시드 하드 처치 기록은 다른 기기에서 먼저 적어, 그 기록으로 바꿨습니다',
      '기록 2건은 다른 기기에서 지워, 고친 내용을 저장하지 못했습니다',
    ])
    expect(h.changedTables).toEqual([['bossProfitEntries']])
  })

  it('자동으로 적은 기록의 거절은 기기 줄만 지우고 알리지 않는다', async () => {
    const answer = (): SyncPushOutcome => ({
      outcome: 'answered',
      results: [{ ok: false, code: 'duplicate_record', reason: 'r' }],
    })
    const silent = harness({ entries: [entry('bossProfitEntries', 'entry-1')], answer, names: { 'entry-1': 'silent' } })
    await pushServerSync({}, silent.deps)

    expect(silent.deleted).toEqual([['bossProfitEntries', 'entry-1']])
    expect(silent.notices).toEqual([])
  })

  it('다른 거절은 횟수를 세고 다섯 번째에 대기 줄을 빼며, 그 회차에서 다시 보내지 않는다', async () => {
    const results: SyncPushResult[] = [
      { ok: false, code: 'maple_id_not_registered', reason: '이 신원의 메이플 ID 가 아니다' },
      { ok: false, code: null, reason: '수익 건이 아직 없다' },
    ]
    const h = harness({
      entries: [entry('mvpGradeHistory', 'mvp-1', 0), entry('mvpGradeHistory', 'mvp-2', 4)],
      answer: () => ({ outcome: 'answered', results }),
    })

    const summary = await pushServerSync({}, h.deps)

    expect(h.sent).toHaveLength(1)
    expect(h.counted).toEqual([{ recordId: 'mvp-1', error: 'maple_id_not_registered: 이 신원의 메이플 ID 가 아니다' }])
    expect(h.removed).toEqual(['mvp-2'])
    expect(h.deleted).toEqual([])
    expect(summary).toMatchObject({ rejected: 1, dropped: 1 })
  })

  it.each<[string, SyncPushOutcome]>([
    ['응답이 오지 않으면', { outcome: 'no-response' }],
    ['신원이 거절되면', { outcome: 'refused', status: 401 }],
    ['서버 오류면', { outcome: 'refused', status: 500 }],
  ])('%s 아무것도 세지 않고 그 회차를 멈춘다', async (_name, outcome) => {
    const h = harness({
      entries: Array.from({ length: 120 }, (_, i) => entry('mvpGradeHistory', `mvp-${i}`)),
      answer: () => outcome,
    })

    const summary = await pushServerSync({}, h.deps)

    expect(h.sent).toHaveLength(1)
    expect(h.removed).toEqual([])
    expect(h.counted).toEqual([])
    expect(summary.stopped).toBe(true)
  })

  it('메이플 ID 를 모르는 기록은 보내지 않고 세지 않으며, 지우기가 없는 표의 지운 원본은 대기 줄만 지운다', async () => {
    const h = harness({ entries: [entry('characterWorldLeaps', 'leap-1'), entry('enhancementSettledDays', 'check-1')] })
    h.sources.set('leap-1', { id: 'leap-1', previous_ocid: 'old', ocid: 'ocid-모름' })
    h.sources.set('check-1', null)

    const summary = await pushServerSync({}, h.deps)

    expect(h.sent).toEqual([])
    expect(h.removed).toEqual(['check-1'])
    expect(h.counted).toEqual([])
    expect(summary).toMatchObject({ held: 1 })
  })
})

// 처음 동기화가 넣은 줄은 사용자가 방금 친 값이 아니다. 메이플 ID 를 몰라 남은 줄은 늦게 올라가도 그렇다.
describe('처음 올리기', () => {
  const QUEUED_AT = '2026-11-24T00:00:00.000Z'
  const BEFORE = '2026-11-23T23:59:59.000Z'
  const AFTER = '2026-11-24T00:00:01.000Z'

  it('넣기를 마친 시각까지 들어간 줄의 거절은 알리지 않고, 그 뒤에 넣은 줄의 거절은 알린다', async () => {
    const h = harness({
      entries: [
        entry('bossProfitEntries', 'entry-old', 0, BEFORE),
        entry('bossProfitEntries', 'entry-first', 0, QUEUED_AT),
        entry('bossProfitEntries', 'entry-new', 0, AFTER),
      ],
      answer: (records) => ({
        outcome: 'answered',
        results: records.map(() => ({ ok: false, code: 'duplicate_record', reason: 'r' })),
      }),
      importAnswer: (rows) => ({ outcome: 'answered', results: rows.map(() => ({ ok: false, code: 'duplicate_record', reason: 'r' })) }),
      names: { 'entry-old': '루시드 하드 처치 기록', 'entry-first': '윌 하드 처치 기록', 'entry-new': '진 힐라 하드 처치 기록' },
    })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    expect(h.deleted.map(([, id]) => id)).toEqual(['entry-old', 'entry-first', 'entry-new'])
    expect(h.notices).toEqual(['진 힐라 하드 처치 기록은 다른 기기에서 먼저 적어, 그 기록으로 바꿨습니다'])
  })

  // 출시 직후 모든 기기가 한꺼번에 올리는 부하를 나눈다.
  it('처음 올리기의 줄을 실은 요청만 앞 요청과 1초 띄운다', async () => {
    const h = harness({
      entries: [
        ...Array.from({ length: 150 }, (_, i) => entry('mvpGradeHistory', `mvp-${i}`, 0, QUEUED_AT)),
        ...Array.from({ length: 150 }, (_, i) => entry('mapleIdNames', `mapleIdNames:maple-${i}`, 0, AFTER)),
      ],
    })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    expect(h.events).toEqual(['send 100', 'wait 1000', 'send 100', 'send 100'])
  })

  it('넣기를 마친 시각이 없으면 띄우지 않는다', async () => {
    const h = harness({ entries: Array.from({ length: 150 }, (_, i) => entry('mvpGradeHistory', `mvp-${i}`)) })

    await pushServerSync({}, h.deps)

    expect(h.events).toEqual(['send 100', 'send 50'])
  })
})

// 처음 올리기 줄의 대부분이 이 경로의 표다. 서버는 이 경로로 여러 줄을 한 번에 넣고, 동시에 도는 요청 수를 넘으면 차례를 미룬다.
describe('처음 올리기 경로', () => {
  const QUEUED_AT = '2026-11-24T00:00:00.000Z'
  const AFTER = '2026-11-24T00:00:01.000Z'
  const busy = (retryAfterSeconds: number | null): SyncImportOutcome => ({ outcome: 'busy', retryAfterSeconds })
  const accepted = (rows: unknown[]): SyncImportOutcome => ({ outcome: 'answered', results: rows.map(() => ({ ok: true, id: null })) })

  afterEach(() => jest.restoreAllMocks())

  // 표 차례를 지켜야 리프가 옛 ocid 의 줄을 먼저 옮긴다. 평소 줄을 이 경로로 보내면 사용자가 방금 고친 값이 덮이지 않고 남는다.
  it('이 경로의 표의 처음 올리기 줄은 표 차례의 자리에서 표마다 이 경로로 보내고, 그 뒤에 넣은 줄과 다른 표는 올리기로 보낸다', async () => {
    const h = harness({
      entries: [
        entry('mvpGradeHistory', 'mvp-1', 0, QUEUED_AT),
        entry('enhancementTotals', 'total-1', 0, QUEUED_AT),
        entry('rememberedLevels', 'level-1', 0, QUEUED_AT),
        entry('characterWorldLeaps', 'leap-1', 0, QUEUED_AT),
        entry('enhancementTotals', 'total-2', 0, QUEUED_AT),
        entry('enhancementSettledDays', 'day-1', 0, QUEUED_AT),
        entry('enhancementTotals', 'total-new', 0, AFTER),
      ],
    })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    // 이 경로의 요청은 1초 띄우지 않는다. 몰림은 서버의 동시 상한이 다스린다.
    expect(h.events).toEqual([
      'send 1',
      'import enhancementTotals 2',
      'send 1',
      'import enhancementSettledDays 1',
      'import rememberedLevels 1',
      'wait 1000',
      'send 1',
    ])
    expect(h.sent.map(ids)).toEqual([['leap-1'], ['total-new'], ['mvp-1']])
    expect(h.imported[1]!.rows).toEqual([{ mapleId: nexonIdHashHex('maple-1'), apiType: 'cube', historyDate: '2026-10-20' }])
    expect(h.removed).toHaveLength(7)
  })

  // 1.1.0 출시 날 올리기로 받은 줄의 83% 가 보스 수익 건이었다. 100건씩 1초 띄워 보내면 서버가 건마다 질의를 차례로 불러 처음
  // 동기화가 수 분씩 걸렸다. 드롭은 수익 건을 가리켜 수익 건 다음 요청으로 올린다.
  it('보스 수익 건의 처음 올리기 줄도 이 경로로 보내고, 드롭은 그 뒤에 올리기로 보낸다', async () => {
    const h = harness({
      entries: [
        entry('bossDrops', 'drop-1', 0, QUEUED_AT),
        entry('bossProfitEntries', 'entry-1', 0, QUEUED_AT),
        entry('bossProfitEntries', 'entry-2', 0, QUEUED_AT),
        entry('bossProfitEntries', 'entry-new', 0, AFTER),
      ],
    })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    expect(h.events).toEqual(['import bossProfitEntries 2', 'send 1', 'wait 1000', 'send 1'])
    expect(h.imported[0]!.rows.map((row) => row.id)).toEqual(['entry-1', 'entry-2'])
    expect(h.sent.map(ids)).toEqual([['entry-new'], ['drop-1']])
  })

  // 가계부 기록도 처음 올리기 줄이 많은 표다. 인벤토리 줄은 가계부 품목이 가리켜 가계부 앞 요청으로 올린다.
  it('가계부 기록의 처음 올리기 줄도 이 경로로 보내고, 인벤토리 줄은 그 앞에 올리기로 보낸다', async () => {
    const h = harness({
      entries: [
        entry('cashbookEntries', 'cash-1', 0, QUEUED_AT),
        entry('inventoryItems', 'inv-1', 0, QUEUED_AT),
        entry('cashbookEntries', 'cash-2', 0, QUEUED_AT),
      ],
    })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    expect(h.events).toEqual(['send 1', 'import cashbookEntries 2'])
    expect(h.imported[0]!.rows.map((row) => row.id)).toEqual(['cash-1', 'cash-2'])
  })

  it('한 요청에 한 표의 줄을 1,000줄 · 본문 256KB 까지 싣는다', async () => {
    // 굳은 날의 줄은 짧아 1,000줄이 256KB 안에 든다. 합계의 줄은 길어 본문 한도에서 먼저 끊긴다.
    const many = harness({ entries: Array.from({ length: 1500 }, (_, i) => entry('enhancementSettledDays', `day-${i}`, 0, QUEUED_AT)) })
    const large = harness({ entries: Array.from({ length: 10 }, (_, i) => entry('enhancementTotals', `total-${i}`, 0, QUEUED_AT)) })
    for (let i = 0; i < 10; i++) large.sources.set(`total-${i}`, { ...sourceOf('enhancementTotals', `total-${i}`), item_name: '가'.repeat(30_000) })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, many.deps)
    await pushServerSync({ firstQueuedAt: QUEUED_AT }, large.deps)

    expect(many.imported.map(({ rows }) => rows.length)).toEqual([1000, 500])
    expect(large.imported.length).toBeGreaterThan(1)
    expect(large.imported.flatMap(({ rows }) => rows)).toHaveLength(10)
    for (const body of large.imported) expect(utf8ToBytes(JSON.stringify(body)).length).toBeLessThanOrEqual(256 * 1024)
  })

  // 크기를 적게 세면 서버가 요청 전체를 413 으로 거절하고, 많게 세면 요청이 는다. 글자마다 바이트가 다른 줄과 두 경로를 모두 본다.
  it.each([
    ['처음 올리기 경로', QUEUED_AT],
    ['올리기', undefined],
  ])('%s 의 요청은 다음 줄을 실으면 256KB 를 넘을 때만 끊는다', async (_, firstQueuedAt) => {
    const h = harness({ entries: Array.from({ length: 60 }, (_, i) => entry('enhancementTotals', `total-${i}`, 0, QUEUED_AT)) })
    for (let i = 0; i < 60; i++) {
      h.sources.set(`total-${i}`, { ...sourceOf('enhancementTotals', `total-${i}`), item_name: ['가', 'é', '😀', '"'][i % 4]!.repeat(4_000 + i * 37) })
    }

    await pushServerSync({ firstQueuedAt }, h.deps)

    const bodies: { whole: unknown; withNext: (next: unknown) => unknown; first: unknown }[] =
      firstQueuedAt === undefined
        ? h.sent.map((records) => ({ whole: { records }, withNext: (next) => ({ records: [...records, next] }), first: records[0] }))
        : h.imported.map(({ table, rows }) => ({ whole: { table, rows }, withNext: (next) => ({ table, rows: [...rows, next] }), first: rows[0] }))
    const bytes = (body: unknown) => utf8ToBytes(JSON.stringify(body)).length
    expect(bodies.length).toBeGreaterThan(2)
    for (const [index, body] of bodies.entries()) {
      expect(bytes(body.whole)).toBeLessThanOrEqual(256 * 1024)
      const next = bodies[index + 1]
      if (next !== undefined) expect(bytes(body.withNext(next.first))).toBeGreaterThan(256 * 1024)
    }
  })

  // 줄마다 요청 전체를 다시 만들면 1,000줄에서 본문의 수백 배를 만들어, 기기가 요청 하나에 몇 초를 쓴다.
  it('줄이 많아도 크기를 세려고 요청 전체를 다시 만들지 않는다', async () => {
    const h = harness({ entries: Array.from({ length: 1000 }, (_, i) => entry('enhancementSettledDays', `day-${i}`, 0, QUEUED_AT)) })
    const stringify = jest.spyOn(JSON, 'stringify')

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    const made = stringify.mock.results.reduce((sum, result) => sum + String(result.value).length, 0)
    stringify.mockRestore()
    expect(h.imported.map(({ rows }) => rows.length)).toEqual([1000])
    expect(made).toBeLessThan(JSON.stringify(h.imported[0]).length * 10)
  })

  // 함께 밀린 기기가 같은 때 다시 몰리지 않게 서버가 준 초를 따르고, 없으면 기다림을 늘리며 흩는다.
  it('503 이면 Retry-After 만큼 기다려 같은 줄을 다시 보내고, 없으면 5초부터 두 배씩 60초까지의 폭에서 무작위로 기다리며, 다시 보낼 시각을 알린다', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.9999)
    const answers = [busy(12), busy(null), busy(null), busy(null), busy(null), busy(null)]
    const h = harness({ entries: [entry('enhancementTotals', 'total-1', 0, QUEUED_AT)], importAnswer: (rows) => answers.shift() ?? accepted(rows) })
    const waits: (number | null)[] = []

    await pushServerSync({ firstQueuedAt: QUEUED_AT, onWait: (retryAt) => waits.push(retryAt) }, h.deps)

    const delays = [12_000, 5_000, 10_000, 20_000, 40_000, 60_000]
    expect(h.events).toEqual([...delays.flatMap((ms) => ['import enhancementTotals 1', `wait ${ms}`]), 'import enhancementTotals 1'])
    expect(waits).toEqual([...delays.map((ms) => NOW + ms), null])
    expect(h.removed).toEqual(['total-1'])
  })

  it('응답이 없거나 요청 전체가 거절되면 아무것도 세지 않고 멈춘다', async () => {
    for (const answer of [{ outcome: 'no-response' }, { outcome: 'refused', status: 400 }] as const) {
      const h = harness({
        entries: [entry('enhancementTotals', 'total-1', 0, QUEUED_AT), entry('mvpGradeHistory', 'mvp-1', 0, QUEUED_AT)],
        importAnswer: () => answer,
      })

      const summary = await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

      expect(summary.stopped).toBe(true)
      expect([h.sent, h.removed, h.counted]).toEqual([[], [], []])
    }
  })

  it('결과는 올리기와 같이 다룬다. 다른 id 면 기기 줄을 바꾸고, 두 거절은 알리지 않고 지우며, 다른 거절은 센다', async () => {
    const h = harness({
      entries: ['total-1', 'total-2', 'total-3'].map((id) => entry('enhancementTotals', id, 0, QUEUED_AT)),
      importAnswer: () => ({
        outcome: 'answered',
        results: [
          { ok: true, id: 'total-server' },
          { ok: false, code: 'duplicate_record', reason: 'r' },
          { ok: false, code: null, reason: '가리키는 줄이 표에 없다' },
        ],
      }),
      names: { 'total-2': '강화 기록' },
    })

    await pushServerSync({ firstQueuedAt: QUEUED_AT }, h.deps)

    expect(h.replaced).toEqual([['enhancementTotals', 'total-1', 'total-server']])
    expect(h.deleted).toEqual([['enhancementTotals', 'total-2']])
    expect(h.counted).toEqual([{ recordId: 'total-3', error: 'rejected: 가리키는 줄이 표에 없다' }])
    expect(h.notices).toEqual([])
  })

  // 잠금 패널의 막대가 이 수로 찬다. 메이플 ID 를 몰라 둔 줄은 이 동기화에서 다시 보내지 않아, 세지 않으면 막대가 끝에 닿지 않는다.
  it('처음 올리기 줄의 수와 그 가운데 다룬 수를 시작할 때와 요청마다 알리고, 메이플 ID 를 몰라 둔 줄도 다룬 것으로 센다', async () => {
    const h = harness({
      entries: [
        entry('enhancementTotals', 'total-1', 0, QUEUED_AT),
        entry('enhancementTotals', 'total-held', 0, QUEUED_AT),
        entry('enhancementTotals', 'total-2', 0, QUEUED_AT),
        entry('mvpGradeHistory', 'mvp-new', 0, AFTER),
      ],
    })
    h.sources.set('total-held', { ...sourceOf('enhancementTotals', 'total-held'), ocid: 'ocid-unknown' })
    const progress: { sent: number; total: number }[] = []

    await pushServerSync({ firstQueuedAt: QUEUED_AT, onProgress: (one) => progress.push(one) }, h.deps)

    expect(progress).toEqual([
      { sent: 0, total: 3 },
      { sent: 3, total: 3 },
      { sent: 3, total: 3 },
    ])
  })
})

it('신원이 없으면 대기 표를 읽지도 보내지도 않는다', async () => {
  const h = harness({ entries: [entry('mvpGradeHistory', 'mvp-1')], identity: null })
  const list = jest.fn(h.deps.list)
  h.deps.list = list

  await pushServerSync({}, h.deps)

  expect(list).not.toHaveBeenCalled()
  expect(h.sent).toEqual([])
})

// 해시는 서버가 원문 없이 같은 캐릭터를 잇는 열쇠다. 회차가 바꾼 값이 그대로 서버로 가는지 본다.
it('보내는 기록의 넥슨 식별자는 해시다', async () => {
  const h = harness({ entries: [entry('characterWorldLeaps', 'leap-1')] })

  await pushServerSync({}, h.deps)

  expect(h.sent[0]![0]!.row).toMatchObject({ mapleId: nexonIdHashHex('maple-1'), ocid: nexonIdHashHex('ocid-1') })
})
