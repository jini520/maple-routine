/**
 * 쿼리 캐시를 기기에 두는 저장기. `meta.persist` 가 참인 쿼리만 쓴다.
 *
 * 기기 DB 를 읽은 쿼리는 저장하지 않는다. 원본이 SQLite 라 저장하면 같은 기록이 두 벌이 되고, 둘이 어긋날 때 무엇이
 * 맞는지 가를 수 없다.
 *
 * 저장소 실패는 삼킨다. 캐시는 다음 조회가 다시 채우는 값이라, 못 썼다고 화면이 서지 않으면 안 된다.
 */
import type { Query } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import type { PersistedClient, PersistQueryClientOptions } from '@tanstack/react-query-persist-client'

import { getQueryCache, removeQueryCache, setQueryCache } from '../../storage/query-cache'
import type { queryKeys } from './keys'

/** 저장된 캐시 전체의 판. 올리면 모든 쿼리를 버리므로 TanStack 이 저장하는 틀이 바뀔 때만 올린다. 쿼리의 모양은 `QUERY_SHAPES` 몫. */
export const QUERY_CACHE_BUSTER = '2'

/** 쿼리의 종류. 쿼리 열쇠의 첫 칸. */
type QueryKind = ReturnType<(typeof queryKeys)[keyof typeof queryKeys]>[0]

/** 쿼리 종류마다의 데이터 모양 번호. 없는 종류는 1. */
export type QueryShapes = Readonly<Partial<Record<QueryKind, number>>>

/**
 * 지금 코드가 읽는 모양 번호. 쿼리의 데이터 모양을 바꾸면 그 종류의 번호를 하나 올린다. 기기에 저장된 그 종류의 옛 데이터만 버려진다.
 *
 * 적은 줄은 지우지 않는다. 지우면 1 로 돌아가 새 모양으로 저장된 데이터를 버린다.
 *
 * @example { 'market-items': 2 }
 */
const QUERY_SHAPES: QueryShapes = {}

/** 회차만 채우는 종류. 이것을 버리고 회차를 남기면 회차가 신선한 동안 다시 받지 않아 빈 채로 선다. */
const FILLED_BY_ROUND: readonly QueryKind[] = ['schedule', 'character-basic']

/** 저장할 때의 모양 번호를 함께 적은 캐시. 이 번호를 적기 전의 앱이 저장한 캐시에는 `shapes` 가 없다. */
interface ShapedClient extends PersistedClient {
  shapes?: QueryShapes
}

/** 저장된 캐시에서 모양 번호가 지금과 다른 종류의 쿼리를 뺀 것. */
function dropChangedShapes(saved: ShapedClient, shapes: QueryShapes): PersistedClient {
  const isChanged = (kind: QueryKind): boolean => (saved.shapes?.[kind] ?? 1) !== (shapes[kind] ?? 1)
  const isRoundDropped = isChanged('schedule-round') || FILLED_BY_ROUND.some(isChanged)
  const queries = saved.clientState.queries.filter(({ queryKey }) => {
    const kind = queryKey[0] as QueryKind
    return kind === 'schedule-round' ? !isRoundDropped : !isChanged(kind)
  })
  return { ...saved, clientState: { ...saved.clientState, queries } }
}

const STORAGE_KEY = 'query-cache'

let stopped = false

/** 더는 표에 쓰지 않게 멈추는 함수. 데이터 삭제가 `query_cache` 를 지우기 전에 부른다. 앱을 다시 띄우면 풀린다. */
export function stopQueryPersist(): void {
  stopped = true
}

export function shouldPersistQuery(query: Query): boolean {
  if (query.meta?.persist !== true || query.state.status !== 'success') return false
  // 보관 기한이 지난 데이터는 저장에서 빼, 다음 저장 때 기기에서 사라지게 한다.
  const retainMs = query.meta.retainMs
  return retainMs === undefined || Date.now() - query.state.dataUpdatedAt < retainMs
}

/** @param shapes 저장하며 적고 올리며 견줄 모양 번호. 테스트만 따로 준다 */
export function createQueryPersistOptions(shapes: QueryShapes = QUERY_SHAPES): Omit<PersistQueryClientOptions, 'queryClient'> {
  return {
    persister: createAsyncStoragePersister({
      key: STORAGE_KEY,
      storage: {
        getItem: (key) => getQueryCache(key).catch(() => null),
        setItem: async (key, value) => {
          if (!stopped) await setQueryCache(key, value).catch(() => undefined)
        },
        removeItem: (key) => removeQueryCache(key).catch(() => undefined),
      },
      serialize: (client) => JSON.stringify({ ...client, shapes } satisfies ShapedClient),
      deserialize: (value) => dropChangedShapes(JSON.parse(value) as ShapedClient, shapes),
    }),
    buster: QUERY_CACHE_BUSTER,
    // 오래된 데이터도 그 시각과 함께 그린다. 버리면 오프라인이나 점검 중에 켠 화면이 빈다.
    maxAge: Number.POSITIVE_INFINITY,
    dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
  }
}

let resolveRestored: (() => void) | null = null
const restored = new Promise<void>((resolve) => {
  resolveRestored = resolve
})

/** 저장된 캐시를 다 올렸다고(또는 못 올렸다고) 알린다. 복원이 끝나기 전에 읽는 화면 밖 코드가 이것을 기다린다. */
export function markQueryCacheRestored(): void {
  resolveRestored?.()
  resolveRestored = null
}

export function whenQueryCacheRestored(): Promise<void> {
  return restored
}
