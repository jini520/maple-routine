import { queryClient } from '../../query/client'
import {
  collectEnhancementHistory,
  collectEnhancementRefetches,
  measureEnhancementHistory,
  planEnhancementHistory,
} from '../collect'

jest.mock('../../../storage/api-key', () => ({ getAuthConfig: jest.fn() }))
jest.mock('../../auth/legacy-account-ids', () => ({ fillLegacyAccountIds: jest.fn() }))
jest.mock('../../../nexon/history/client', () => ({ fetchEnhancementHistory: jest.fn() }))
jest.mock('../../../nexon/character', () => ({ fetchCharacterList: jest.fn() }))
jest.mock('../event-world-names', () => ({ saveEventWorldNames: jest.fn() }))
jest.mock('../../../storage/enhancement-history', () => ({
  checkKey: (kind: string, dateKey: string) => `${kind}|${dateKey}`,
  loadEnhancementChecks: jest.fn(),
  markEnhancementChecked: jest.fn(),
}))
jest.mock('../../../storage/enhancement-totals', () => ({ replaceEnhancementTotals: jest.fn(), findPreLeapWorldKey: jest.fn() }))
jest.mock('../../../storage/character-accounts', () => ({
  getOwnerSightings: jest.fn(),
  recordCharacterAccounts: jest.fn(async () => undefined),
}))
jest.mock('../../../storage/character-world-leaps', () => ({ getCharacterWorldLeaps: jest.fn() }))
jest.mock('../../../storage/enhancement-refetches', () => ({
  loadEnhancementRefetches: jest.fn(),
  removeEnhancementRefetch: jest.fn(),
}))
// 줄을 캐릭터에 붙이는 판정은 `owners.spec.ts` 가 본다. 여기서는 이름을 그대로 ocid 로 붙이고, 이름마다 결과를 바꿔 본다.
jest.mock('../owners', () => ({ createOwnerResolver: jest.fn() }))
jest.mock('../legacy-totals', () => ({ ensureEnhancementTotals: jest.fn() }))
jest.mock('../../../storage/enhancement-recomputes', () => ({
  loadRecomputeProgress: jest.fn(),
  saveRecomputeProgress: jest.fn(),
}))
jest.mock('../anomalies', () => ({ ...jest.requireActual('../anomalies'), reportEnhancementAnomalies: jest.fn() }))
jest.mock('../../../lib/enhancement/recompute-requests', () => ({ ...jest.requireActual('../../../lib/enhancement/recompute-requests'), RECOMPUTE_REQUESTS: [] }))
jest.mock('../../settlement/store', () => ({ settlingYesterdayOf: jest.fn() }))
jest.mock('../../../storage/data-start-date', () => ({ getDataStartDate: jest.fn() }))
jest.mock('../../../storage/server-sync-scope', () => ({ getServerSyncScope: jest.fn() }))
jest.mock('../../server-sync/fill', () => ({ tryFillRecords: jest.fn() }))

const { getAuthConfig } = jest.requireMock('../../../storage/api-key') as Record<string, jest.Mock>
const { fetchEnhancementHistory } = jest.requireMock('../../../nexon/history/client') as Record<string, jest.Mock>
const { fetchCharacterList } = jest.requireMock('../../../nexon/character') as Record<string, jest.Mock>
const store = jest.requireMock('../../../storage/enhancement-history') as Record<string, jest.Mock>
const { saveEventWorldNames } = jest.requireMock('../event-world-names') as Record<string, jest.Mock>
const { fillLegacyAccountIds } = jest.requireMock('../../auth/legacy-account-ids') as Record<string, jest.Mock>
const { replaceEnhancementTotals, findPreLeapWorldKey } = jest.requireMock('../../../storage/enhancement-totals') as Record<string, jest.Mock>
const { getOwnerSightings } = jest.requireMock('../../../storage/character-accounts') as Record<string, jest.Mock>
const { getCharacterWorldLeaps } = jest.requireMock('../../../storage/character-world-leaps') as Record<string, jest.Mock>
const refetches = jest.requireMock('../../../storage/enhancement-refetches') as Record<string, jest.Mock>
const { createOwnerResolver } = jest.requireMock('../owners') as Record<string, jest.Mock>

/** 이름마다 판정 결과를 바꾼다. 없는 이름은 일반 월드 캐릭터 `ocid-이름` 이고, 목록을 못 받았으면 다시 받을 실패다. */
let ownerTable: Record<string, unknown> = {}
const { ensureEnhancementTotals } = jest.requireMock('../legacy-totals') as Record<string, jest.Mock>
const recomputes = jest.requireMock('../../../storage/enhancement-recomputes') as Record<string, jest.Mock>
const { RECOMPUTE_REQUESTS } = jest.requireMock('../../../lib/enhancement/recompute-requests') as { RECOMPUTE_REQUESTS: unknown[] }
const { reportEnhancementAnomalies } = jest.requireMock('../anomalies') as Record<string, jest.Mock>
const { settlingYesterdayOf } = jest.requireMock('../../settlement/store') as Record<string, jest.Mock>
const { getDataStartDate } = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>
const { getServerSyncScope } = jest.requireMock('../../../storage/server-sync-scope') as Record<string, jest.Mock>
const { tryFillRecords } = jest.requireMock('../../server-sync/fill') as Record<string, jest.Mock>
const setRequests = (requests: unknown[]) => RECOMPUTE_REQUESTS.splice(0, RECOMPUTE_REQUESTS.length, ...requests)

const NOW = new Date('2026-09-06T12:00:00+09:00')
const KINDS = ['cube', 'starforce', 'potential']

const page = (ids: string[], nextCursor: string | null = null) => ({
  rows: ids.map((id) => ({
    id,
    characterName: '낟낟',
    createdAt: '2026-09-05T07:00:00.000+09:00',
    dateKey: '2026-09-05',
    targetItem: '아케인셰이드 클로',
    itemKey: 'arcane_umbra_knuckle',
    itemLevel: 200,
    payload: { id },
  })),
  nextCursor,
})

beforeEach(() => {
  queryClient.clear()
  settlingYesterdayOf.mockReset().mockResolvedValue(null)
  getDataStartDate.mockReset().mockResolvedValue(null)
  getServerSyncScope.mockReset().mockResolvedValue(null)
  tryFillRecords.mockReset().mockResolvedValue(true)
  getAuthConfig.mockReset().mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'k', loginId: null }] })
  fetchCharacterList.mockReset().mockResolvedValue([
    { accountId: 'a', characters: [{ ocid: '1', name: '머리맨들맨둘', world: '스페셜', worldKey: 'special', jobClass: '', level: 1 }] },
  ])
  fetchEnhancementHistory.mockReset().mockResolvedValue(page([]))
  store.loadEnhancementChecks.mockReset().mockResolvedValue(new Map())
  store.markEnhancementChecked.mockReset().mockResolvedValue(undefined)
  replaceEnhancementTotals.mockReset().mockResolvedValue(undefined)
  findPreLeapWorldKey.mockReset().mockResolvedValue(null)
  getOwnerSightings.mockReset().mockResolvedValue([])
  getCharacterWorldLeaps.mockReset().mockResolvedValue([])
  refetches.loadEnhancementRefetches.mockReset().mockResolvedValue([])
  refetches.removeEnhancementRefetch.mockReset().mockResolvedValue(undefined)
  ownerTable = {}
  createOwnerResolver.mockReset().mockImplementation((context: { accounts: unknown }) => async (name: string) => {
    if (name in ownerTable) return ownerTable[name]
    if (context.accounts === null) return 'retry'
    return {
      ocid: `ocid-${name}`,
      worldName: name === '머리맨들맨둘' ? '스페셜' : '엘리시움',
      worldKey: name === '머리맨들맨둘' ? 'special' : 'elysium',
      preLeap: false,
      leapDate: null,
    }
  })
  ensureEnhancementTotals.mockReset().mockResolvedValue(undefined)
  recomputes.loadRecomputeProgress.mockReset().mockResolvedValue(new Map())
  recomputes.saveRecomputeProgress.mockReset().mockResolvedValue(undefined)
  setRequests([])
  reportEnhancementAnomalies.mockReset().mockResolvedValue(undefined)
  saveEventWorldNames.mockReset()
})

describe('계획', () => {
  // 분모가 여기서 확정된다. 콜은 한 건도 안 나간다.
  // 채우기 전에 읽으면 옛 조회 기록이 안 보여 이미 받은 날짜를 모두 다시 받는다.
  it('옛 조회 기록을 메인 계정으로 채운 뒤에 그 계정의 기록을 읽는다', async () => {
    const order: string[] = []
    fillLegacyAccountIds.mockImplementation(async () => {
      order.push('fill')
    })
    store.loadEnhancementChecks.mockImplementation(async () => {
      order.push('load')
      return new Map()
    })

    await planEnhancementHistory('account-key', ['2026-09-05'], '2026-09-06')

    expect(order).toEqual(['fill', 'load'])
    expect(store.loadEnhancementChecks).toHaveBeenCalledWith('account-key', ['2026-09-05'])
  })

  it('날짜마다 세 종류를 센다', async () => {
    expect(await planEnhancementHistory('account-key', ['2026-09-04', '2026-09-05'], '2026-09-06')).toHaveLength(6)
    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
  })

  it('굳은 날짜는 안 센다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(
      new Map(KINDS.map((kind) => [`${kind}|2026-09-04`, { nextCursor: null, settled: true }])),
    )

    expect(await planEnhancementHistory('account-key', ['2026-09-04', '2026-09-05'], '2026-09-06')).toHaveLength(3)
  })

  // 오늘은 굳을 수 없다. 원장에 settled 가 서 있어도 다시 센다.
  it('오늘은 언제나 센다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(
      new Map(KINDS.map((kind) => [`${kind}|2026-09-06`, { nextCursor: 'c', settled: true }])),
    )

    expect(await planEnhancementHistory('account-key', ['2026-09-06'], '2026-09-06')).toHaveLength(3)
  })

  it('기록 시작일 앞의 날은 안 센다', async () => {
    getDataStartDate.mockResolvedValue('2026-09-05')

    const jobs = await planEnhancementHistory('account-key', ['2026-09-04', '2026-09-05'], '2026-09-06')

    expect(new Set(jobs.map((job) => job.dateKey))).toEqual(new Set(['2026-09-05']))
  })

  it('내일 이후는 안 센다', async () => {
    expect(await planEnhancementHistory('account-key', ['2026-09-07'], '2026-09-06')).toHaveLength(0)
  })

  // 소울 잠재능력은 2026-09-17 패치로 생겼다. 그 전 날짜는 부를 것이 없다.
  it('소울은 2026-09-17 부터만 센다', async () => {
    const jobs = await planEnhancementHistory('account-key', ['2026-09-16', '2026-09-17'], '2026-09-19')

    expect(jobs.filter((job) => job.kind === 'soul_potential')).toEqual([
      { kind: 'soul_potential', dateKey: '2026-09-17' },
    ])
    expect(jobs).toHaveLength(7)
  })
})

// 층이 이것으로 두 가지를 정한다. 모달을 띄울지(`hasPast`)와 **진행 바의 분모**(`total`)다.
// 분모를 회차 안에서 다시 세면 바가 모달보다 늦게 뜬다.
describe('회차 크기 미리 재기', () => {
  const 굳음 = (dateKeys: string[]) =>
    new Map(
      dateKeys.flatMap((dateKey) =>
        KINDS.map((kind) => [`${kind}|${dateKey}`, { nextCursor: null, settled: true }] as const),
      ),
    )

  it('원장이 비어 있으면 전부 할 일이다', async () => {
    expect(await measureEnhancementHistory(['2026-09-04', '2026-09-05'], NOW)).toEqual({
      total: 6,
      hasPast: true,
    })
    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
  })

  it('지난 날이 전부 굳었으면 안 띄운다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(굳음(['2026-09-04', '2026-09-05']))

    expect(await measureEnhancementHistory(['2026-09-04', '2026-09-05'], NOW)).toEqual({
      total: 0,
      hasPast: false,
    })
  })

  // 오늘은 굳을 수 없어 어느 회차에나 든다. 세면 이미 받아 둔 달로 돌아올 때도 참이 된다.
  // 다만 **분모에는 든다**. 그 셋도 실제로 부르는 일이다.
  it('오늘만 남으면 분모는 있고 모달은 없다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(굳음(['2026-09-05']))

    expect(await measureEnhancementHistory(['2026-09-05', '2026-09-06'], NOW)).toEqual({
      total: 3,
      hasPast: false,
    })
  })

  // 월간 격자는 앞뒤 달의 날을 함께 그린다. 지난 달에서 한 칸 더 물러나면 꼬리에 **이미 받아 둔
  // 다음 달**의 며칠이 들어오는데, 굳은 칸이 하나라도 있나 로 물으면 처음 여는 달에서 모달이 영영
  // 안 뜬다(실기기 2026-09-07).
  it('이웃 달의 굳은 칸이 꼬리에 섞여 있어도 띄운다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(굳음(['2026-09-01', '2026-09-02']))

    const grid = ['2026-08-30', '2026-08-31', '2026-09-01', '2026-09-02']
    expect(await measureEnhancementHistory(grid, NOW)).toEqual({ total: 6, hasPast: true })
  })

  // 격자 꼬리의 미래 날짜는 계획이 이미 뺀다. 분모에도 안 든다.
  it('아직 오지 않은 날은 안 센다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(굳음(['2026-09-05']))

    expect(await measureEnhancementHistory(['2026-09-05', '2026-09-07', '2026-09-08'], NOW)).toEqual({
      total: 0,
      hasPast: false,
    })
  })
})

describe('수집', () => {
  it('분모를 콜 전에 알린다', async () => {
    const seen: [number, number][] = []
    await collectEnhancementHistory(['2026-09-05'], NOW, (done, total) => seen.push([done, total]))

    expect(seen[0]).toEqual([0, 3])
    expect(seen[seen.length - 1]).toEqual([3, 3])
  })

  it('부를 것이 없어도 한 번은 알린다', async () => {
    const seen: [number, number][] = []
    await collectEnhancementHistory([], NOW, (done, total) => seen.push([done, total]))

    expect(seen).toEqual([[0, 0]])
  })

  it('패치 뒤의 날짜는 소울 사용 내역도 부른다', async () => {
    await collectEnhancementHistory(['2026-09-18'], new Date('2026-09-19T12:00:00+09:00'))

    expect(fetchEnhancementHistory.mock.calls.map((call) => call[1]).sort()).toEqual(
      ['cube', 'potential', 'soul_potential', 'starforce'],
    )
  })

  // 넥슨 AI 에이전트 가이드는 00009 를 되풀이해 부르지 말라고 한다. 건너뛴 날은 굳지 않아 결산이 끝난 뒤의 회차가 받는다.
  it('서버가 결산 중이라고 하면 어제의 내역은 받지 않고 굳히지도 않는다', async () => {
    settlingYesterdayOf.mockResolvedValue('2026-09-05')

    await collectEnhancementHistory(['2026-09-04', '2026-09-05'], NOW)

    expect(settlingYesterdayOf).toHaveBeenCalledWith(NOW)
    const asked = fetchEnhancementHistory.mock.calls.map(([, , , query]) => (query as { dateKey?: string }).dateKey)
    expect(asked).not.toContain('2026-09-05')
    expect(asked).toContain('2026-09-04')
    expect(store.markEnhancementChecked.mock.calls.map(([, , dateKey]) => dateKey)).not.toContain('2026-09-05')
  })

  it('받은 줄을 합계로 묶어 그 날 그 종류를 바꿔 적는다', async () => {
    fetchEnhancementHistory.mockImplementation((_key: string, kind: string) =>
      Promise.resolve(kind === 'cube' ? page(['a', 'b']) : page([])),
    )
    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(replaceEnhancementTotals).toHaveBeenCalledWith(
      'account-key',
      'cube',
      '2026-09-05',
      [expect.objectContaining({ itemName: '아케인셰이드 클로', attempts: 2, eventWorld: false, ocid: 'ocid-낟낟' })],
      NOW,
      expect.any(Array),
    )
  })

  // 합계에는 응답 줄의 id 가 없어 이미 받은 쪽을 가릴 수 없다. 앞쪽에서 멈추면 그 날 합계가 모자란다.
  it('커서가 있으면 끝까지 받아 모든 쪽을 한 합계로 묶는다', async () => {
    fetchEnhancementHistory.mockImplementation((_key, kind, _itemKeyOf, query) => {
      if (kind !== 'cube') return Promise.resolve(page([]))
      return Promise.resolve(query.cursor === undefined ? page(['a'], 'c1') : page(['b'], null))
    })

    await collectEnhancementHistory(['2026-09-05'], NOW)

    const cube = fetchEnhancementHistory.mock.calls.filter((call) => call[1] === 'cube')
    expect(cube.map((call) => call[3])).toEqual([{ dateKey: '2026-09-05' }, { cursor: 'c1' }])
    const cubeTotals = replaceEnhancementTotals.mock.calls.find((call) => call[1] === 'cube')
    expect(cubeTotals?.[3]).toEqual([expect.objectContaining({ attempts: 2 })])
  })

  // 안전핀. 커서가 영영 안 끊기고 아는 id 도 안 나오면 그 칸이 무한히 돈다.
  it('쪽수에 상한이 있다', async () => {
    fetchEnhancementHistory.mockResolvedValue(page(['x'], 'endless'))

    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(fetchEnhancementHistory).toHaveBeenCalledTimes(150)
  })

  it('지난 날짜는 다 받으면 굳힌다', async () => {
    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(store.markEnhancementChecked).toHaveBeenCalledWith(
      'account-key', 'cube', '2026-09-05', null, true, expect.any(String),
    )
  })

  it('오늘은 안 굳힌다', async () => {
    await collectEnhancementHistory(['2026-09-06'], NOW)

    expect(store.markEnhancementChecked).toHaveBeenCalledWith(
      'account-key', 'cube', '2026-09-06', null, false, expect.any(String),
    )
  })

  // 읽는 쪽이 이것을 쓴다. 칸 하나 그릴 때마다 계정 목록을 부를 수는 없다.
  it('받은 스페셜 이름을 남긴다', async () => {
    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(saveEventWorldNames).toHaveBeenCalledWith(new Set(['머리맨들맨둘']))
  })

  it('5분 안의 회차는 계정 목록을 다시 안 부른다. 캐릭터 관리와 같은 응답을 쓴다', async () => {
    await collectEnhancementHistory(['2026-09-05'], NOW)
    await collectEnhancementHistory(['2026-09-04'], NOW)

    expect(fetchCharacterList).toHaveBeenCalledTimes(1)
    expect(saveEventWorldNames).toHaveBeenCalledTimes(2)
  })

  // 목록이 없으면 넥슨에서 그날 이름을 찾을 캐릭터를 모른다. 그 이름의 줄을 지운 채 굳히면 다시 오지 않는다.
  it('계정 목록을 못 받아 붙이지 못한 이름이 있으면 그 날을 갈아 끼우지도 굳히지도 않는다', async () => {
    fetchCharacterList.mockRejectedValue(new Error('boom'))
    fetchEnhancementHistory.mockResolvedValue(page(['a']))
    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(replaceEnhancementTotals).not.toHaveBeenCalled()
    expect(store.markEnhancementChecked).toHaveBeenCalledWith(
      'account-key', 'cube', '2026-09-05', null, false, expect.any(String),
    )
  })

  // 던지면 원장에 안 적혀 다음 회차가 다시 온다.
  it('한 종류가 던져도 나머지는 나간다', async () => {
    fetchEnhancementHistory
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(page(['a']))

    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(store.markEnhancementChecked).toHaveBeenCalledTimes(2)
  })

  it('키가 없으면 아무것도 안 부른다', async () => {
    getAuthConfig.mockResolvedValue(null)
    const seen: [number, number][] = []
    await collectEnhancementHistory(['2026-09-05'], NOW, (d, t) => seen.push([d, t]))

    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
    expect(seen).toEqual([[0, 0]])
  })
})

// 계산 코드나 비용 표를 고친 기간은 굳은 날이라도 넥슨 API 에서 다시 받아야 지난 합계가 바뀐다.
/** 그 월드에서 한 스타포스 한 줄. 값을 매길 수 있는 줄이라 합계에 든다. */
const starforceRow = (characterName: string, worldName: string) => ({
  id: `${characterName}-${worldName}`,
  characterName,
  createdAt: '2026-09-05T07:00:00.000+09:00',
  dateKey: '2026-09-05',
  targetItem: '아케인셰이드 클로',
  itemKey: 'arcane_umbra_knuckle',
  itemLevel: null,
  payload: { world_name: worldName, before_starforce_count: 10, after_starforce_count: 11, upgrade_item: '' },
})

const starforceDay = (...rows: ReturnType<typeof starforceRow>[]) =>
  fetchEnhancementHistory.mockImplementation(async (_credential: unknown, kind: string) =>
    kind === 'starforce' ? { rows, nextCursor: null } : page([]),
  )

describe('이벤트 월드 판정', () => {
  // 표에 넣으면 다음 회차가 다시 받아 판정해야 한다. 굳히면 그 기회가 사라진다.
  it('표에 없는 월드의 줄이 있는 날은 굳히지 않고 그 월드 이름을 알린다', async () => {
    starforceDay(starforceRow('새캐릭', '스페셜3'))

    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(store.markEnhancementChecked).toHaveBeenCalledWith(
      'account-key', 'starforce', '2026-09-05', null, false, expect.any(String),
    )
    expect(store.markEnhancementChecked).toHaveBeenCalledWith(
      'account-key', 'cube', '2026-09-05', null, true, expect.any(String),
    )
    expect(reportEnhancementAnomalies).toHaveBeenCalledWith([
      expect.objectContaining({ apiType: 'starforce', reason: 'event_world_unknown', detail: '스페셜3' }),
    ])
  })
})

// 강화 응답은 그때의 이름만 준다. 줄은 그날 그 이름이었던 캐릭터(ocid)에 붙인다.
describe('캐릭터에 붙이기', () => {
  // 어느 캐릭터의 기록인지 모르는 줄은 남기지 않는다. 넥슨이 답한 결과라 다시 받아도 같다.
  it('붙일 곳이 없는 이름의 줄은 버리고, 그 날은 굳힌다', async () => {
    ownerTable = { 지운캐릭: 'none' }
    starforceDay(starforceRow('지운캐릭', '엘리시움'), starforceRow('낟낟', '엘리시움'))

    await collectEnhancementHistory(['2026-09-05'], NOW)

    const starforceTotals = replaceEnhancementTotals.mock.calls.find((call) => call[1] === 'starforce')
    expect(starforceTotals?.[3].map((total: { ocid: string }) => total.ocid)).toEqual(['ocid-낟낟'])
    expect(store.markEnhancementChecked).toHaveBeenCalledWith(
      'account-key', 'starforce', '2026-09-05', null, true, expect.any(String),
    )
  })

  // 한 번 받으면 그 넥슨 계정의 그날 줄이 모두 온다. 옛 계정 번호로 적힌 같은 캐릭터의 줄도 갈아 끼워야 두 번 세지 않는다.
  it('그 넥슨 계정의 캐릭터를 갈아 끼우는 범위로 넘긴다', async () => {
    getOwnerSightings.mockResolvedValue([
      { ocid: 'o-본', name: '본캐', accountId: 'a', nexonAccountId: 'account-key', firstSeenOn: '2026-09-01', lastSeenOn: '2026-09-05', worldKey: null },
      { ocid: 'o-남', name: '남캐', accountId: 'b', nexonAccountId: 'account-다른', firstSeenOn: '2026-09-01', lastSeenOn: '2026-09-05', worldKey: null },
    ])

    await collectEnhancementHistory(['2026-09-05'], NOW)

    const accountOcids = replaceEnhancementTotals.mock.calls[0]?.[5] as string[]
    expect(accountOcids).toEqual(expect.arrayContaining(['1', 'o-본']))
    expect(accountOcids).not.toContain('o-남')
  })

  // 앱이 직접 본 기간의 줄은 옛 ocid 로 찾는다. 그대로 적으면 새 ocid 로 옮긴 줄이 지워지며 대리강화로 보정한 금액이 사라진다.
  it('리프로 이어진 옛 ocid 로 찾은 줄은 새 ocid 에 적고 월드는 옛 월드로 둔다', async () => {
    ownerTable = { 낟낟: { ocid: 'o-옛', worldName: null, worldKey: 'bera', preLeap: false, leapDate: null } }
    getCharacterWorldLeaps.mockResolvedValue([{ fromOcid: 'o-옛', toOcid: 'o-새' }])
    fetchEnhancementHistory.mockImplementation(async (_credential: unknown, kind: string) => (kind === 'cube' ? page(['a']) : page([])))

    await collectEnhancementHistory(['2026-09-05'], NOW)

    const cubeTotals = replaceEnhancementTotals.mock.calls.find((call) => call[1] === 'cube')
    expect(cubeTotals?.[3]).toEqual([expect.objectContaining({ ocid: 'o-새', worldKey: 'bera' })])
  })

  // 리프 전 줄은 리프 뒤 ocid 에 붙지만, 그 줄의 월드는 리프 전 월드다.
  it('리프 전 줄에는 같은 기간 스타포스 줄의 월드를 적고 이벤트 월드로 세지 않는다', async () => {
    ownerTable = {
      낟낟: { ocid: 'o-새', worldName: null, worldKey: null, preLeap: true, leapDate: '2026-09-11' },
    }
    findPreLeapWorldKey.mockResolvedValue('challengers_2')
    fetchEnhancementHistory.mockImplementation(async (_credential: unknown, kind: string) => (kind === 'cube' ? page(['a']) : page([])))

    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(findPreLeapWorldKey).toHaveBeenCalledWith('o-새', '2026-09-11', '2026-09-05')
    const cubeTotals = replaceEnhancementTotals.mock.calls.find((call) => call[1] === 'cube')
    expect(cubeTotals?.[3]).toEqual([expect.objectContaining({ ocid: 'o-새', worldKey: 'challengers_2', eventWorld: false })])
  })
})

// 1.0.14 이관이 캐릭터에 붙이지 못해 지운 줄의 날. 화면이 연 기간만 받으면 열지 않은 달의 지출이 빈 채로 남는다.
describe('이관이 지운 날 다시 받기', () => {
  /** 받아 굳히면 지워지는 다시 받을 날. 지운 만큼 다음 읽기에서 빠진다. */
  function storedRefetches(days: { kind: string; dateKey: string }[]): void {
    const left = [...days]
    refetches.loadEnhancementRefetches.mockImplementation(async () => [...left])
    refetches.removeEnhancementRefetch.mockImplementation(async (_account: string, kind: string, dateKey: string) => {
      const at = left.findIndex((one) => one.kind === kind && one.dateKey === dateKey)
      if (at >= 0) left.splice(at, 1)
    })
  }

  const loginDays = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      kind: 'cube',
      dateKey: new Date(Date.UTC(2026, 5, 1 + index)).toISOString().slice(0, 10),
    }))

  const fetchedDays = () =>
    new Set(fetchEnhancementHistory.mock.calls.map((call) => (call[3] as { dateKey?: string }).dateKey).filter(Boolean))

  // 화면이 이 받기를 기다리면 사용자 기기에서 60일에 8분 넘게 불러오는 중으로 남았다(2026-11-10).
  it('화면 회차는 다시 받을 날을 받지 않고 분모에도 넣지 않는다', async () => {
    storedRefetches([{ kind: 'cube', dateKey: '2026-09-01' }])

    await expect(measureEnhancementHistory([], NOW)).resolves.toEqual({ total: 0, hasPast: false })
    await collectEnhancementHistory([], NOW)

    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
  })

  it('뒤에서 따로 받고, 받아 굳히면 지운다', async () => {
    storedRefetches([{ kind: 'cube', dateKey: '2026-09-01' }])

    await collectEnhancementRefetches(NOW)

    expect(fetchEnhancementHistory).toHaveBeenCalledWith(expect.anything(), 'cube', expect.anything(), { dateKey: '2026-09-01' })
    expect(refetches.removeEnhancementRefetch).toHaveBeenCalledWith('account-key', 'cube', '2026-09-01')
  })

  // 시작일을 다시 앞당기면 그 날을 받아야 한다. 18개월 하한 앞의 날만 받을 길이 없어 지운다.
  it('기록 시작일 앞의 날은 받지 않고 지우지도 않는다', async () => {
    getDataStartDate.mockResolvedValue('2026-09-02')
    storedRefetches([
      { kind: 'cube', dateKey: '2026-09-01' },
      { kind: 'cube', dateKey: '2026-09-03' },
    ])

    await collectEnhancementRefetches(NOW)

    expect(fetchedDays()).toEqual(new Set(['2026-09-03']))
    expect(refetches.removeEnhancementRefetch).not.toHaveBeenCalledWith('account-key', 'cube', '2026-09-01')
  })

  // 스트림 요청 하나의 한도(16MB) 안에서 받게 다시 매기기와 같은 한도로 나누되, 남은 날은 다음 화면 회차를 기다리지 않고 이어서 받는다.
  it('넥슨 로그인 계정은 한 번에 60일씩 받고, 남은 날이 줄어드는 동안 이어서 받는다', async () => {
    getAuthConfig.mockResolvedValue({ login: { type: 'login', id: 'account-login', session: 's' }, mainKeyId: null, apiKeys: [] })
    storedRefetches(loginDays(70))

    await collectEnhancementRefetches(NOW)

    expect(fetchedDays().size).toBe(70)
    expect(fetchEnhancementHistory).toHaveBeenCalledTimes(70)
  })

  // 넥슨이 실패하는 동안 같은 날을 끝없이 부르지 않는다. 다음 화면 회차가 다시 시작한다.
  it('한 번 받고도 남은 날이 줄지 않으면 멈춘다', async () => {
    getAuthConfig.mockResolvedValue({ login: { type: 'login', id: 'account-login', session: 's' }, mainKeyId: null, apiKeys: [] })
    storedRefetches(loginDays(70))
    fetchEnhancementHistory.mockRejectedValue(new Error('down'))

    await collectEnhancementRefetches(NOW)

    expect(fetchEnhancementHistory).toHaveBeenCalledTimes(60)
  })

  // 화면 회차가 끝날 때마다 부른다. 겹쳐 돌면 같은 날을 두 번 받는다.
  it('한 번에 한 받기만 돈다', async () => {
    storedRefetches([{ kind: 'cube', dateKey: '2026-09-01' }])

    await Promise.all([collectEnhancementRefetches(NOW), collectEnhancementRefetches(NOW)])

    expect(fetchEnhancementHistory).toHaveBeenCalledTimes(1)
  })
})

describe('다시 매기기 요청', () => {
  const cubeRequest = (from: string, to: string) => ({ id: 'r1', from, to, kinds: ['cube'] })
  const settledDay = (dateKey: string) =>
    new Map(KINDS.map((kind) => [`${kind}|${dateKey}`, { nextCursor: null, settled: true }]))

  it('굳은 날도 요청이면 다시 받고 분모에 든다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(settledDay('2026-09-04'))
    setRequests([cubeRequest('2026-09-04', '2026-09-04')])

    const jobs = await planEnhancementHistory('account-key', ['2026-09-05'], '2026-09-06')

    expect(jobs).toHaveLength(4)
    expect(jobs).toContainEqual({ kind: 'cube', dateKey: '2026-09-04' })
  })

  // 다시 매기기의 날은 이미 합계가 있어 화면에 그릴 것이 있다. 모달로 화면을 막을 이유가 없다.
  it('다시 매기기의 날만 남으면 분모에는 들고 모달은 없다', async () => {
    store.loadEnhancementChecks.mockResolvedValue(settledDay('2026-09-05'))
    setRequests([cubeRequest('2026-09-01', '2026-09-03')])

    expect(await measureEnhancementHistory(['2026-09-05'], NOW)).toEqual({ total: 3, hasPast: false })
  })

  // 범위의 날이 아직 안 받은 날이면 다시 매기기와 겹쳐도 그릴 것이 없다.
  it('다시 매기기와 겹친 범위의 날이 받을 날이면 모달을 띄운다', async () => {
    setRequests([cubeRequest('2026-09-04', '2026-09-04')])

    expect(await measureEnhancementHistory(['2026-09-04'], NOW)).toEqual({ total: 3, hasPast: true })
  })

  it('화면 범위의 일과 겹치면 한 번만 받는다', async () => {
    setRequests([cubeRequest('2026-09-05', '2026-09-05')])

    expect(await planEnhancementHistory('account-key', ['2026-09-05'], '2026-09-06')).toHaveLength(3)
  })

  it('끝난 요청은 다시 돌지 않는다', async () => {
    recomputes.loadRecomputeProgress.mockResolvedValue(new Map([['r1', { doneThroughDate: '2026-09-04', completed: true }]]))
    setRequests([cubeRequest('2026-09-04', '2026-09-04')])

    expect(await planEnhancementHistory('account-key', ['2026-09-05'], '2026-09-06')).toHaveLength(3)
  })

  it('요청의 날을 모두 받으면 마지막 날과 끝을 적는다', async () => {
    setRequests([cubeRequest('2026-09-03', '2026-09-04')])

    await collectEnhancementHistory([], NOW)

    expect(recomputes.saveRecomputeProgress).toHaveBeenCalledWith('account-key', 'r1', '2026-09-04', true, NOW)
  })

  // 적으면 실패한 날을 다시 받을 계기가 사라진다.
  it('하루라도 실패하면 진행을 적지 않는다', async () => {
    setRequests([cubeRequest('2026-09-03', '2026-09-04')])
    fetchEnhancementHistory.mockImplementation((_key, _kind, _itemKeyOf, query) =>
      query.dateKey === '2026-09-03' ? Promise.reject(new Error('boom')) : Promise.resolve(page([])),
    )

    await collectEnhancementHistory([], NOW)

    expect(recomputes.saveRecomputeProgress).not.toHaveBeenCalled()
  })

  // 로그인 계정의 강화 내역은 서버 스트림을 거친다. 스트림 요청 하나가 16MB 를 넘으면 남은 날이 실패해 같은 날들을 끝없이 다시 받는다.
  it('넥슨 로그인 계정은 한 회차에 60일만 받고 끝을 적지 않는다', async () => {
    getAuthConfig.mockResolvedValue({ login: { id: 'account-login', session: 's' }, mainKeyId: null, apiKeys: [] })
    setRequests([cubeRequest('2026-06-01', '2026-08-20')])

    await collectEnhancementHistory([], NOW)

    expect(fetchEnhancementHistory.mock.calls.map((call) => call[3].dateKey)).toHaveLength(60)
    expect(recomputes.saveRecomputeProgress).toHaveBeenCalledWith('account-login', 'r1', '2026-07-30', false, NOW)
  })

  it('기간이 통째로 조회 하한 앞이면 받지 않고 끝을 적는다', async () => {
    setRequests([cubeRequest('2020-01-01', '2020-01-02')])

    await collectEnhancementHistory([], NOW)

    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
    expect(recomputes.saveRecomputeProgress).toHaveBeenCalledWith('account-key', 'r1', null, true, NOW)
  })
})

// 원본을 버리므로 빠진 줄은 받은 회차에서 알려야 원인을 볼 수 있다.
// 2026-09-03 은 목요일이다. 받지 않은 주에 쓰면 그 주에 이 기기가 받은 날만 남아 합계가 모자라 보이고, 다른 기기가 이미 받은 날을
// 넥슨에서 다시 받는다.
describe('서버의 기록을 일부만 받은 기기', () => {
  const SCOPE = { from: '2026-09-03', weeks: [], whole: [] }
  const dates = () => [...new Set(fetchEnhancementHistory.mock.calls.map((call) => (call[3] as { dateKey: string }).dateKey))].sort()

  it('화면이 넘긴 날 가운데 받은 주의 날만 세고 받는다', async () => {
    getServerSyncScope.mockResolvedValue(SCOPE)

    expect((await measureEnhancementHistory(['2026-08-20', '2026-09-04'], NOW)).total).toBe(3)
    await collectEnhancementHistory(['2026-08-20', '2026-09-04'], NOW)

    expect(dates()).toEqual(['2026-09-04'])
  })

  it('이관이 지운 날도 받은 주의 날만 받고, 받지 않은 주의 날은 지우지 않는다', async () => {
    getServerSyncScope.mockResolvedValue(SCOPE)
    refetches.loadEnhancementRefetches.mockResolvedValue([{ kind: 'cube', dateKey: '2026-08-20' }])

    await collectEnhancementRefetches(NOW)

    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
    expect(refetches.removeEnhancementRefetch).not.toHaveBeenCalled()
  })

  // 요청의 날은 화면이 연 달과 상관없다. 받지 않고 진행을 적으면 그 날은 옛 계산으로 남는다.
  it('다시 매기기의 날은 그 주를 먼저 받고, 받지 못한 요청은 진행을 적지 않고 다음 회차에 맡긴다', async () => {
    setRequests([{ id: 'r-1', from: '2026-08-20', to: '2026-08-21', kinds: ['cube'], superiorOnly: false }])
    getServerSyncScope.mockResolvedValue(SCOPE)
    tryFillRecords.mockResolvedValue(false)

    await collectEnhancementHistory([], NOW)

    expect(tryFillRecords).toHaveBeenCalledWith({ weeks: ['2026-08-20'], whole: [] })
    expect(fetchEnhancementHistory).not.toHaveBeenCalled()
    expect(recomputes.saveRecomputeProgress).not.toHaveBeenCalled()

    tryFillRecords.mockImplementation(async () => {
      getServerSyncScope.mockResolvedValue({ ...SCOPE, weeks: ['2026-08-20'] })
      return true
    })
    await collectEnhancementHistory([], NOW)

    expect(dates()).toEqual(['2026-08-20', '2026-08-21'])
    expect(recomputes.saveRecomputeProgress).toHaveBeenCalledWith('account-key', 'r-1', '2026-08-21', true, NOW)
  })
})

describe('합계에서 빠진 줄 알리기', () => {
  it('받은 날의 빠진 줄을 세어 알린다', async () => {
    // 이 줄은 시도 전 성수가 없어 비용을 못 매긴다.
    fetchEnhancementHistory.mockImplementation((_key: string, kind: string) =>
      Promise.resolve(kind === 'starforce' ? page(['sf']) : page([])),
    )

    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(reportEnhancementAnomalies).toHaveBeenCalledWith([
      expect.objectContaining({ historyDate: '2026-09-05', apiType: 'starforce', reason: 'no_star', rowCount: 1 }),
    ])
  })

  // 날마다 보내면 요청이 받은 날 수만큼 나간다. 로그인은 날들을 한꺼번에 받아 같은 순간에 몰려 nginx 속도 제한에 걸린다.
  it('회차에 받은 날들의 빠진 줄을 회차가 끝날 때 한 번에 알린다', async () => {
    fetchEnhancementHistory.mockImplementation((_key: string, kind: string) =>
      Promise.resolve(kind === 'starforce' ? page(['sf']) : page([])),
    )

    await collectEnhancementHistory(['2026-09-04', '2026-09-05'], NOW)

    expect(reportEnhancementAnomalies).toHaveBeenCalledTimes(1)
    expect(reportEnhancementAnomalies.mock.calls[0]?.[0]).toHaveLength(2)
  })
})

// 동시 3건은 API 키가 넥슨을 직접 부를 때의 한도다. 로그인 조회는 서버 스트림이 요청 하나로 묶고 넥슨을 부르는 속도도
// 서버가 정하므로, 3건씩 넘기면 작은 요청이 잦아질 뿐이다.
describe('자격마다 동시에 부르는 수', () => {
  const 닷새 = ['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05']

  function 동시최대(): () => number {
    let inFlight = 0
    let max = 0
    fetchEnhancementHistory.mockImplementation(async () => {
      inFlight += 1
      max = Math.max(max, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 0))
      inFlight -= 1
      return page([])
    })
    return () => max
  }

  it('API 키는 한 번에 3건까지 부른다', async () => {
    const max = 동시최대()

    await collectEnhancementHistory(닷새, NOW)

    expect(max()).toBe(3)
  })

  it('로그인은 회차의 일을 한꺼번에 부른다', async () => {
    getAuthConfig.mockResolvedValue({ login: { id: 'account-login', session: 's' }, mainKeyId: null, apiKeys: [] })
    const max = 동시최대()

    await collectEnhancementHistory(닷새, NOW)

    expect(max()).toBe(닷새.length * KINDS.length)
  })
})

// 강화 내역은 계정 단위 API 다. 넥슨 계정마다 그 계정의 자격으로 받고, 조회 기록과 합계도 계정 id 로 나뉜다.
describe('넥슨 계정이 여럿', () => {
  beforeEach(() => {
    getAuthConfig.mockResolvedValue({
      login: { type: 'login', id: 'account-login', session: 's' },
      mainKeyId: null,
      apiKeys: [{ type: 'key', id: 'account-부', label: '', value: '부-키', loginId: 'account-login' }],
    })
    fetchCharacterList.mockImplementation(async (credential: { accountId: string }) => [
      {
        accountId: `maple-${credential.accountId}`,
        characters: [{ ocid: credential.accountId, name: `스페셜-${credential.accountId}`, world: '스페셜', worldKey: 'special', jobClass: '', level: 1 }],
      },
    ])
  })

  it('계정마다 그 계정의 자격으로 받아 그 계정 id 로 적고, 분모는 모든 계정의 합이다', async () => {
    const seen: [number, number][] = []

    await collectEnhancementHistory(['2026-09-05'], NOW, (done, total) => seen.push([done, total]))

    const pairs = fetchEnhancementHistory.mock.calls.map(([credential, kind]: [{ accountId: string }, string]) => `${credential.accountId}:${kind}`)
    expect(pairs.sort()).toEqual(
      ['account-login', 'account-부'].flatMap((account) => KINDS.map((kind) => `${account}:${kind}`)).sort(),
    )
    expect(new Set(replaceEnhancementTotals.mock.calls.map(([accountId]) => accountId))).toEqual(new Set(['account-login', 'account-부']))
    expect(seen[0]).toEqual([0, 6])
    expect(seen[seen.length - 1]).toEqual([6, 6])
    await expect(measureEnhancementHistory(['2026-09-05'], NOW)).resolves.toEqual({ total: 6, hasPast: true })
  })

  // 한 계정의 실패로 다른 계정의 강화 내역까지 멈추면 안 된다.
  it('한 계정의 날을 못 받아도 다른 계정의 날은 굳힌다', async () => {
    fetchEnhancementHistory.mockImplementation(async (credential: { accountId: string }) => {
      if (credential.accountId === 'account-부') throw new Error('401')
      return page([])
    })

    await collectEnhancementHistory(['2026-09-05'], NOW)

    const marked = store.markEnhancementChecked.mock.calls.map(([accountId]) => accountId)
    expect(new Set(marked)).toEqual(new Set(['account-login']))
    expect(marked).toHaveLength(3)
  })

  // 서버는 상황을 그 내역을 받은 넥슨 계정의 줄에 적는다. 계정을 모르면 부계정의 상황이 메인의 같은 상황을 덮는다.
  it.each([
    ['화면 회차', () => collectEnhancementHistory(['2026-09-05'], NOW)],
    [
      '다시 받을 날',
      () => {
        refetches.loadEnhancementRefetches.mockResolvedValue([{ kind: 'starforce', dateKey: '2026-09-05' }])
        return collectEnhancementRefetches(NOW)
      },
    ],
  ])('%s에 계정마다 받은 상황에 그 넥슨 계정을 붙여 한 번에 알린다', async (_label, collect) => {
    // 이 줄은 시도 전 성수가 없어 비용을 못 매긴다.
    fetchEnhancementHistory.mockImplementation((_credential: unknown, kind: string) =>
      Promise.resolve(kind === 'starforce' ? page(['sf']) : page([])),
    )

    await collect()

    expect(reportEnhancementAnomalies).toHaveBeenCalledTimes(1)
    const reported = reportEnhancementAnomalies.mock.calls[0]?.[0] as { nexonAccountId: string; reason: string }[]
    expect(reported.map((one) => [one.nexonAccountId, one.reason]).sort()).toEqual([
      ['account-login', 'no_star'],
      ['account-부', 'no_star'],
    ])
  })

  // 옛 원본은 계정 칸이 생기기 전의 메인 계정 기록이라, 부계정의 스페셜 이름이 섞이면 메인 계정의 줄을 잘못 가른다.
  it('옛 원본을 옮기는 단계에 남기는 스페셜 이름은 메인 계정의 목록에서만 온다', async () => {
    await collectEnhancementHistory(['2026-09-05'], NOW)

    expect(saveEventWorldNames).toHaveBeenCalledTimes(1)
    expect(saveEventWorldNames).toHaveBeenCalledWith(new Set(['스페셜-account-login']))
  })
})

// 기기는 값을 못 매긴 줄을 버려, 그날 슈페리얼 장비가 있었는지는 다시 받아야 안다. 다른 날의 합계는 받은 때 그대로 둔다(사용자 지정 2026-11-15).
describe('슈페리얼 장비가 있는 날만 갈아 끼우는 요청', () => {
  const superiorRequest = { id: 's1', from: '2026-09-03', to: '2026-09-04', kinds: ['starforce'], superiorOnly: true }
  const starforcePage = (dateKey: string, targetItem: string) => ({
    rows: [
      {
        id: `${dateKey}-${targetItem}`,
        characterName: '낟낟',
        createdAt: `${dateKey}T07:00:00.000+09:00`,
        dateKey,
        targetItem,
        itemKey: null,
        itemLevel: null,
        payload: { before_starforce_count: 12, after_starforce_count: 15, upgrade_item: '' },
      },
    ],
    nextCursor: null,
  })
  const starforceDays = (calls: unknown[][]) =>
    calls.filter((call) => call[1] === 'starforce').map((call) => call[2])

  it('슈페리얼 장비의 줄이 있는 날만 갈아 끼우고, 없는 날은 합계 · 굳음 원장 · 이상 보고를 그대로 두되 진행은 적는다', async () => {
    setRequests([superiorRequest])
    fetchEnhancementHistory.mockImplementation((_key, kind, _itemKeyOf, query) => {
      if (kind !== 'starforce') return Promise.resolve(page([]))
      return Promise.resolve(
        query.dateKey === '2026-09-03'
          ? starforcePage('2026-09-03', '타일런트 리카온 벨트')
          : starforcePage('2026-09-04', '왕푸'),
      )
    })

    await collectEnhancementHistory([], NOW)

    expect(starforceDays(replaceEnhancementTotals.mock.calls)).toEqual(['2026-09-03'])
    expect(replaceEnhancementTotals).toHaveBeenCalledWith(
      'account-key',
      'starforce',
      '2026-09-03',
      [expect.objectContaining({ attempts: 1, attemptCostMeso: 0, superiorCostMeso: 55_382_200 })],
      NOW,
      expect.any(Array),
    )
    expect(starforceDays(store.markEnhancementChecked.mock.calls)).toEqual(['2026-09-03'])
    // 9-04 의 왕푸는 장비 표에 없는 15성 줄이라 그 날을 갈아 끼웠다면 알렸을 것이다.
    expect(reportEnhancementAnomalies).toHaveBeenCalledWith([])
    expect(recomputes.saveRecomputeProgress).toHaveBeenCalledWith('account-key', 's1', '2026-09-04', true, NOW)
  })

  it('같은 날을 화면 회차나 superiorOnly 가 없는 요청이 함께 받으면 통째로 갈아 끼운다', async () => {
    setRequests([superiorRequest, { id: 'r2', from: '2026-09-03', to: '2026-09-03', kinds: ['starforce'] }])
    fetchEnhancementHistory.mockImplementation((_key, kind, _itemKeyOf, query) =>
      Promise.resolve(kind === 'starforce' ? starforcePage(query.dateKey, '왕푸') : page([])),
    )

    await collectEnhancementHistory(['2026-09-04'], NOW)

    expect(starforceDays(replaceEnhancementTotals.mock.calls).sort()).toEqual(['2026-09-03', '2026-09-04'])
  })
})
