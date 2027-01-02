import { QueryClient, type QueryKey } from '@tanstack/react-query'
import { persistQueryClientRestore, persistQueryClientSave } from '@tanstack/react-query-persist-client'

import { queryClient } from '../client'
import { queryKeys } from '../keys'
import { QUERY_CACHE_BUSTER, createQueryPersistOptions, shouldPersistQuery, stopQueryPersist, type QueryShapes } from '../persist'

jest.mock('../../../storage/query-cache', () => ({
  getQueryCache: jest.fn(),
  setQueryCache: jest.fn(),
  removeQueryCache: jest.fn(),
}))
const storage = jest.requireMock('../../../storage/query-cache') as Record<string, jest.Mock>

/** 쿼리를 지우는 타이머(기본 5분)가 남으면 테스트가 끝나도 jest 작업 프로세스가 끝나지 않는다. */
function testClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } } })
}

describe('shouldPersistQuery', () => {
  it('meta.persist 가 참이고 성공한 쿼리만 저장한다', () => {
    const client = testClient()
    client.setQueryData(['schedule', 'a'], { v: 1 })
    const persisted = client.getQueryCache().find({ queryKey: ['schedule', 'a'] })!
    persisted.setOptions({ queryKey: ['schedule', 'a'], meta: { persist: true } })
    client.setQueryData(['tracked-ocids'], ['a'])
    const notPersisted = client.getQueryCache().find({ queryKey: ['tracked-ocids'] })!

    expect(shouldPersistQuery(persisted)).toBe(true)
    expect(shouldPersistQuery(notPersisted)).toBe(false)
  })

  // 넥슨 공지는 받은 지 30일 안에 기기에서 지운다(넥슨 AI 에이전트 가이드). 저장에서 빠지면 다음 저장 때 기기에서 사라진다.
  it('meta.retainMs 가 있으면 받은 지 그만큼 지난 쿼리는 저장하지 않는다', () => {
    const client = testClient()
    const DAY = 24 * 60 * 60 * 1000
    client.setQueryData(['notices', 'event'], [], { updatedAt: Date.now() - 31 * DAY })
    client.setQueryData(['notices', 'game'], [], { updatedAt: Date.now() - DAY })
    for (const kind of ['event', 'game']) {
      client.getQueryCache().find({ queryKey: ['notices', kind] })!.setOptions({
        queryKey: ['notices', kind],
        meta: { persist: true, retainMs: 30 * DAY },
      })
    }

    expect(shouldPersistQuery(client.getQueryCache().find({ queryKey: ['notices', 'event'] })!)).toBe(false)
    expect(shouldPersistQuery(client.getQueryCache().find({ queryKey: ['notices', 'game'] })!)).toBe(true)
  })
})

// `meta` 는 옵저버가 붙거나 `fetchQuery` 가 돌 때 쿼리에 실린다. 둘 다 없는 쿼리는 저장기가 조용히 건너뛴다.
describe('화면이 구독하지 않는 쿼리', () => {
  it.each([
    ['메소 획득량', queryKeys.mesoRate('ocid-1'), 0],
    ['이벤트 월드 이름', queryKeys.eventWorldNames(), []],
  ])('%s 은 `setQueryData` 로만 넣어도 저장 대상이다', (_name, queryKey, value) => {
    queryClient.setQueryData(queryKey, value)

    expect(shouldPersistQuery(queryClient.getQueryCache().find({ queryKey })!)).toBe(true)
  })
})

describe('createQueryPersistOptions', () => {
  it('저장소 어댑터는 storage/query-cache 를 부르고 판이 다르면 버린다', async () => {
    const options = createQueryPersistOptions()
    expect(options.buster).toBe(QUERY_CACHE_BUSTER)
    expect(options.maxAge).toBe(Number.POSITIVE_INFINITY)

    storage.getQueryCache.mockResolvedValue(null)
    storage.removeQueryCache.mockResolvedValue(undefined)
    await options.persister.restoreClient()
    expect(storage.getQueryCache).toHaveBeenCalledWith('query-cache')

    await options.persister.removeClient()
    expect(storage.removeQueryCache).toHaveBeenCalledWith('query-cache')
  })
})

// 쿼리 하나의 모양을 바꿨다고 전체를 버리면, 업데이트 직후 오프라인이거나 넥슨 점검일 때 화면이 모두 빈다.
describe('모양 번호', () => {
  const MASPI = queryKeys.marketMaspi()
  const ITEMS = queryKeys.marketItems()
  const ROUND = queryKeys.scheduleRound()
  const SCHEDULE = queryKeys.schedule('a')
  const BASIC = queryKeys.characterBasic('a')

  let saved: string | null = null

  beforeEach(() => {
    saved = null
    storage.getQueryCache.mockReset().mockImplementation(async () => saved)
    storage.setQueryCache.mockReset().mockImplementation(async (_key: string, value: string) => {
      saved = value
    })
    storage.removeQueryCache.mockReset().mockImplementation(async () => {
      saved = null
    })
  })

  /** 쿼리마다 값 하나씩 넣은 캐시를 그 모양 번호로 기기에 쓴다. */
  async function save(shapes: QueryShapes, queryKeysToSave: readonly QueryKey[], value: unknown = '옛 값'): Promise<void> {
    const client = testClient()
    for (const queryKey of queryKeysToSave) {
      client.setQueryData(queryKey, value)
      client.getQueryCache().find({ queryKey })!.setOptions({ queryKey, meta: { persist: true } })
    }
    await persistQueryClientSave({ queryClient: client, ...createQueryPersistOptions(shapes) })
  }

  /** 기기에 쓴 캐시를 그 모양 번호로 올렸을 때 남은 쿼리의 열쇠. */
  async function restoredKeys(shapes: QueryShapes): Promise<QueryKey[]> {
    const client = testClient()
    await persistQueryClientRestore({ queryClient: client, ...createQueryPersistOptions(shapes) })
    return client.getQueryCache().getAll().map((query) => query.queryKey)
  }

  it('번호를 올린 종류의 쿼리만 버리고 나머지는 올린다', async () => {
    await save({}, [MASPI, ITEMS, BASIC])

    expect(await restoredKeys({ 'market-items': 2 })).toEqual([MASPI, BASIC])
  })

  it('새 번호로 다시 저장한 쿼리는 버리지 않는다', async () => {
    await save({ 'market-items': 2 }, [ITEMS])

    expect(await restoredKeys({ 'market-items': 2 })).toEqual([ITEMS])
  })

  // 이 규칙이 생기기 전의 앱이 저장한 캐시. 버리면 이 업데이트가 모든 기기의 캐시를 지운다.
  it('번호 없이 저장된 캐시는 첫 모양으로 보고 올린다', async () => {
    await save({}, [MASPI, ITEMS])
    const { shapes: _shapes, ...old } = JSON.parse(saved!)
    saved = JSON.stringify(old)

    expect(await restoredKeys({ 'market-items': 2 })).toEqual([MASPI])
  })

  // 둘은 회차만 채운다. 웹은 받은 지 5분 안인 회차를 다시 받지 않아서, 회차만 남으면 그동안 빈 채로 선다.
  it.each([
    ['스케줄', { schedule: 2 }, [BASIC, MASPI]],
    ['캐릭터 기본 정보', { 'character-basic': 2 }, [SCHEDULE, MASPI]],
  ] as const)('%s 쿼리를 버리면 회차도 버린다', async (_name, shapes, kept) => {
    await save({}, [ROUND, SCHEDULE, BASIC, MASPI])

    expect(await restoredKeys(shapes)).toEqual(kept)
  })
})

// 이 파일의 맨 뒤에 둔다. 멈춘 저장기는 앱을 다시 띄워야 풀린다.
describe('stopQueryPersist', () => {
  const client = { buster: QUERY_CACHE_BUSTER, timestamp: 0, clientState: { mutations: [], queries: [] } }

  beforeEach(() => {
    storage.setQueryCache.mockReset().mockResolvedValue(undefined)
  })

  it('멈추기 전에는 표에 쓴다', async () => {
    await createQueryPersistOptions().persister.persistClient(client)

    expect(storage.setQueryCache).toHaveBeenCalledTimes(1)
  })

  it('멈추면 표에 쓰지 않는다', async () => {
    stopQueryPersist()

    await createQueryPersistOptions().persister.persistClient(client)

    expect(storage.setQueryCache).not.toHaveBeenCalled()
  })
})
