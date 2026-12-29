// 올리기 · 받기의 서버 경로. 응답을 못 받은 것 · 요청 전체의 거절 · 읽을 수 있는 응답을 갈라야 동기화가 대기 줄과 번호를 맞게 다룬다.
import { askSyncChanged, clearSyncRecords, fetchSyncSummary, importSyncRows, pullSyncRecords, pushSyncRecords } from '../sync'

const fetchMock = jest.fn()

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock as unknown as typeof fetch
})

const RECORDS = [
  { table: 'mvpGradeHistory', action: 'upsert' as const, row: { id: 'mvp-1' } },
  { table: 'bossDrops', action: 'delete' as const, row: { id: 'drop-1' } },
]

function answer(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

it('신원 헤더와 기록 배열을 `POST /sync/push` 의 본문으로 보낸다', async () => {
  fetchMock.mockResolvedValueOnce(answer(200, { results: [] }))

  await pushSyncRecords({ 'x-maple-id-hash': 'h' }, RECORDS)

  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  expect(url).toMatch(/\/sync\/push$/)
  expect(init.method).toBe('POST')
  expect(init.headers).toMatchObject({ 'x-maple-id-hash': 'h', 'content-type': 'application/json' })
  expect(JSON.parse(String(init.body))).toEqual({ records: RECORDS })
})

it('건마다의 결과를 보낸 차례대로 돌려준다', async () => {
  fetchMock.mockResolvedValueOnce(
    answer(200, {
      results: [
        { recordId: 'mvp-1', ok: true, id: 'mvp-server' },
        { recordId: 'drop-1', ok: false, code: 'record_deleted', reason: '다른 기기에서 지운 기록이다' },
      ],
    }),
  )

  await expect(pushSyncRecords({}, RECORDS)).resolves.toEqual({
    outcome: 'answered',
    results: [
      { ok: true, id: 'mvp-server' },
      { ok: false, code: 'record_deleted', reason: '다른 기기에서 지운 기록이다' },
    ],
  })
})

it('응답이 없으면 no-response, 2xx 가 아니면 상태 코드를 단 refused 다', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  await expect(pushSyncRecords({}, RECORDS)).resolves.toEqual({ outcome: 'no-response' })

  fetchMock.mockResolvedValueOnce(answer(401, { code: null }))
  await expect(pushSyncRecords({}, RECORDS)).resolves.toEqual({ outcome: 'refused', status: 401 })
})

// 결과를 차례로 짝짓는다. 수가 다르면 어느 결과가 어느 기록의 것인지 알 수 없다.
it('결과의 수가 보낸 수와 다르거나 모양이 틀리면 읽을 수 없는 본문으로 보고 refused 다', async () => {
  fetchMock.mockResolvedValueOnce(answer(200, { results: [{ ok: true, id: null }] }))
  await expect(pushSyncRecords({}, RECORDS)).resolves.toEqual({ outcome: 'refused', status: 200 })

  fetchMock.mockResolvedValueOnce(answer(200, { results: [{ ok: 'yes' }, { ok: true, id: null }] }))
  await expect(pushSyncRecords({}, RECORDS)).resolves.toEqual({ outcome: 'refused', status: 200 })
})

describe('받기', () => {
  const CURSORS = { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { ['a'.repeat(64)]: 5 } }
  const RESPONSE = {
    mapleIds: ['a'.repeat(64)],
    cursors: { nexonAccount: { id: 'account-1', changeSeq: 9 }, mapleIds: { ['a'.repeat(64)]: 9 } },
    purgedChangeSeq: 1828,
    hasMore: false,
    records: { mvpGradeHistory: [{ id: 'mvp-1', deletedAt: null }] },
  }

  it('신원 헤더와 번호를 `POST /sync/pull` 의 본문으로 보내고 응답을 그대로 돌려준다', async () => {
    fetchMock.mockResolvedValueOnce(answer(200, RESPONSE))

    await expect(pullSyncRecords({ 'x-maple-id-hash': 'h' }, CURSORS)).resolves.toEqual({ outcome: 'answered', response: RESPONSE })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/sync\/pull$/)
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ 'x-maple-id-hash': 'h', 'content-type': 'application/json' })
    expect(JSON.parse(String(init.body))).toEqual({ cursors: CURSORS })
  })

  // 로그인 뒤 받기는 표마다 전체 줄을 보인다. 평소의 받기는 서버가 세는 수고를 들이지 않게 묻지 않는다.
  it('남은 줄 수를 물으면 본문에 count 를 싣고 응답의 remaining 을 돌려준다. 수가 아닌 값이면 refused 다', async () => {
    const counted = { ...RESPONSE, remaining: { mvpGradeHistory: 12 } }
    fetchMock.mockResolvedValueOnce(answer(200, counted))

    await expect(pullSyncRecords({}, CURSORS, { count: true })).resolves.toEqual({ outcome: 'answered', response: counted })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ cursors: CURSORS, count: true })
    fetchMock.mockResolvedValueOnce(answer(200, { ...RESPONSE, remaining: { mvpGradeHistory: '12' } }))
    await expect(pullSyncRecords({}, CURSORS, { count: true })).resolves.toEqual({ outcome: 'refused', status: 200 })
  })

  it('범위를 주면 본문에 싣는다', async () => {
    const scope = { base: true, from: '2026-12-24', weeks: ['2026-11-26'], whole: ['drops'] as const }
    fetchMock.mockResolvedValueOnce(answer(200, RESPONSE))

    await pullSyncRecords({}, CURSORS, { scope })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ cursors: CURSORS, scope })
  })

  it('응답이 없으면 no-response, 2xx 가 아니면 상태 코드를 단 refused 다', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await expect(pullSyncRecords({}, CURSORS)).resolves.toEqual({ outcome: 'no-response' })

    fetchMock.mockResolvedValueOnce(answer(403, { code: 'account_deletion_pending' }))
    await expect(pullSyncRecords({}, CURSORS)).resolves.toEqual({ outcome: 'refused', status: 403 })
  })

  // 번호를 잘못 읽어 적으면 다음 받기가 엉뚱한 번호로 받아 줄을 놓친다.
  it('번호 · 목록 · 줄의 모양이 틀리면 읽을 수 없는 본문으로 보고 refused 다', async () => {
    for (const broken of [
      { ...RESPONSE, cursors: { mapleIds: {} } },
      { ...RESPONSE, cursors: { ...RESPONSE.cursors, mapleIds: { x: '9' } } },
      { ...RESPONSE, hasMore: 'no' },
      { ...RESPONSE, purgedChangeSeq: '3' },
      // 지운 번호를 싣지 않는 서버다. 없는 값을 null 로 읽으면 지운 줄을 놓친 주인을 비우지 못한다.
      { ...RESPONSE, purgedChangeSeq: undefined },
      { ...RESPONSE, records: { mvpGradeHistory: {} } },
      { ...RESPONSE, mapleIds: 'a' },
    ]) {
      fetchMock.mockResolvedValueOnce(answer(200, broken))
      await expect(pullSyncRecords({}, CURSORS)).resolves.toEqual({ outcome: 'refused', status: 200 })
    }
  })
})

describe('처음 올리기', () => {
  const ROWS = [{ id: 'total-1' }, { id: 'total-2' }]

  function busy(retryAfter: string | null) {
    return { ok: false, status: 503, json: async () => null, headers: new Headers(retryAfter === null ? {} : { 'retry-after': retryAfter }) }
  }

  it('신원 헤더와 표 · 줄을 `POST /sync/import` 의 본문으로 보내고 줄마다의 결과를 보낸 차례로 돌려준다', async () => {
    fetchMock.mockResolvedValueOnce(
      answer(200, { results: [{ recordId: 'total-1', ok: true, id: 'total-server' }, { recordId: 'total-2', ok: false, code: null, reason: 'r' }] }),
    )

    const outcome = await importSyncRows({ authorization: 'Bearer s' }, 'enhancementTotals', ROWS)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/sync\/import$/)
    expect(init.headers).toMatchObject({ authorization: 'Bearer s', 'content-type': 'application/json' })
    expect(JSON.parse(String(init.body))).toEqual({ table: 'enhancementTotals', rows: ROWS })
    expect(outcome).toEqual({
      outcome: 'answered',
      results: [
        { ok: true, id: 'total-server' },
        { ok: false, code: null, reason: 'r' },
      ],
    })
  })

  // 서버는 동시 상한을 넘으면 차례를 미룬다. 요청 전체의 거절로 읽으면 처음 동기화가 멈추고 잠금 패널이 못 함으로 바뀐다.
  it('503 은 다시 보낼 초를 단 busy 이고, Retry-After 가 없거나 초가 아니면 그 값이 null 이다', async () => {
    fetchMock.mockResolvedValueOnce(busy('12')).mockResolvedValueOnce(busy(null)).mockResolvedValueOnce(busy('Wed, 21 Oct 2026 07:28:00 GMT'))

    const outcomes = [
      await importSyncRows({}, 'enhancementTotals', ROWS),
      await importSyncRows({}, 'enhancementTotals', ROWS),
      await importSyncRows({}, 'enhancementTotals', ROWS),
    ]

    expect(outcomes).toEqual([
      { outcome: 'busy', retryAfterSeconds: 12 },
      { outcome: 'busy', retryAfterSeconds: null },
      { outcome: 'busy', retryAfterSeconds: null },
    ])
  })

  it('응답이 없으면 no-response, 503 이 아닌 거절과 결과 수가 다른 응답은 refused 다', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await expect(importSyncRows({}, 'enhancementTotals', ROWS)).resolves.toEqual({ outcome: 'no-response' })

    fetchMock.mockResolvedValueOnce(answer(400, null))
    await expect(importSyncRows({}, 'enhancementTotals', ROWS)).resolves.toEqual({ outcome: 'refused', status: 400 })

    fetchMock.mockResolvedValueOnce(answer(200, { results: [{ ok: true, id: null }] }))
    await expect(importSyncRows({}, 'enhancementTotals', ROWS)).resolves.toEqual({ outcome: 'refused', status: 200 })
  })
})

describe('요약', () => {
  const SUMMARY = {
    periods: { ['a'.repeat(64)]: { codes: ['W202647', 'M202611'], monthlyClearedDates: ['2026-11-20'] } },
    counts: { bossClears: 3, bossDrops: 1, cashbookEntries: 2, enhancementDays: 5 },
    earliestHandEntries: { cashbookDate: '2026-03-03', bossDate: null },
  }

  it('`GET /sync/summary` 의 본문을 돌려준다', async () => {
    fetchMock.mockResolvedValueOnce(answer(200, SUMMARY))

    await expect(fetchSyncSummary({ 'x-maple-id-hash': 'h' })).resolves.toEqual(SUMMARY)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/sync\/summary$/)
    expect(init).toMatchObject({ method: 'GET', headers: { 'x-maple-id-hash': 'h' } })
  })

  // 모르는 것을 0건이나 손입력 없음으로 읽으면 데이터 삭제가 실제보다 적게 적고, 기록 시작일이 손으로 적은 기록을 숨긴다.
  it('응답이 없거나 거절되거나 모양이 다르면 `null` 이다', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    fetchMock.mockResolvedValueOnce(answer(404, { message: 'Not Found' }))
    fetchMock.mockResolvedValueOnce(answer(200, { ...SUMMARY, counts: { bossClears: 3 } }))

    expect([await fetchSyncSummary({}), await fetchSyncSummary({}), await fetchSyncSummary({})]).toEqual([null, null, null])
  })
})

// 앱이 끊어도 서버는 그 요청을 끝까지 처리하고 자리도 쥔다. 동기화 경로를 10초에 끊으면 서버가 느린 때 다음 회차가 같은 일을 다시 시킨다.
describe('시간 제한', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('끊김')))),
    )
  })
  afterEach(() => jest.useRealTimers())

  /** 끝났는지 묻는 함수. 끊기기 전에는 답하지 않으므로 끝난 때가 끊긴 때 */
  function track(call: () => Promise<unknown>): () => boolean {
    let settled = false
    void call().finally(() => {
      settled = true
    })
    return () => settled
  }

  async function cutAt(call: () => Promise<unknown>, ms: number): Promise<[boolean, boolean]> {
    const settled = track(call)
    await jest.advanceTimersByTimeAsync(ms - 1)
    const before = settled()
    await jest.advanceTimersByTimeAsync(1)
    return [before, settled()]
  }

  it.each([
    ['올리기', () => pushSyncRecords({}, RECORDS)],
    ['처음 올리기', () => importSyncRows({}, 'enhancementTotals', [{ id: 'total-1' }])],
    ['받기', () => pullSyncRecords({}, { nexonAccount: null, mapleIds: {} })],
    ['요약', () => fetchSyncSummary({})],
  ])('%s 요청은 10초가 지나도 끊지 않고 20초에 끊는다', async (_name, call) => {
    await expect(cutAt(call, 20_000)).resolves.toEqual([false, true])
  })

  it('데이터 삭제 요청은 10초에 끊는다', async () => {
    await expect(cutAt(() => clearSyncRecords({}, ['boss']), 10_000)).resolves.toEqual([false, true])
  })
})

describe('바뀐 것이 있나', () => {
  const CURSORS = { nexonAccount: { id: 'account-1', changeSeq: 7 }, mapleIds: { m1: 3 } }

  // 서버가 신원을 찾지 않고 답한다. 신원 헤더를 실으면 웹이 사전 요청을 보낼 머리가 하나 더 는다.
  it('받은 번호를 신원 헤더 없이 `POST /sync/changed` 로 보내고, 바뀌었는지와 다시 물을 초를 돌려준다', async () => {
    fetchMock.mockResolvedValueOnce(answer(200, { changed: true, nextSeconds: 30 }))

    const outcome = await askSyncChanged(CURSORS)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/sync\/changed$/)
    expect(init.headers).toEqual({ 'content-type': 'application/json' })
    expect(JSON.parse(String(init.body))).toEqual({ cursors: CURSORS })
    expect(outcome).toEqual({ outcome: 'answered', changed: true, nextSeconds: 30 })
  })

  // 경로가 없는 서버와 잠깐 틀린 답을 가르지 않으면, 앱이 서버보다 먼저 나갔을 때 없는 경로에 계속 묻는다.
  it('경로가 없는 서버(404)와 읽을 수 없는 답과 응답 없음을 가른다', async () => {
    fetchMock
      .mockResolvedValueOnce(answer(404, { message: 'Not Found' }))
      .mockResolvedValueOnce(answer(200, { changed: true, nextSeconds: 0 }))
      .mockResolvedValueOnce(answer(503, null))
      .mockRejectedValueOnce(new Error('offline'))

    const outcomes = [
      await askSyncChanged(CURSORS),
      await askSyncChanged(CURSORS),
      await askSyncChanged(CURSORS),
      await askSyncChanged(CURSORS),
    ]

    expect(outcomes).toEqual([
      { outcome: 'missing' },
      { outcome: 'refused', status: 200 },
      { outcome: 'refused', status: 503 },
      { outcome: 'no-response' },
    ])
  })
})
