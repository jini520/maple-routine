/**
 * 일부만 받은 기기가 받지 않은 기록을 아는 자리. 서버에 기록이 있는 기간 · 데이터 삭제 건수 · 가장 이른 손입력의 날을 묻는다. 전부 받은
 * 기기는 묻지 않는다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchSyncSummary, type SyncSummary } from '../../server/sync'
import { serverIdentityHeaders } from '../auth/server-identity'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { useQuerySubscribed } from '../query/subscription'
import { useRecordScopeStore } from './scope'

/** 다른 기기가 새 기간에 기록을 적으면 화살표가 그 기간을 이만큼 늦게 안다. */
const STALE_MS = 5 * 60_000

const recordSummaryOptions = queryOptions<SyncSummary>({
  queryKey: queryKeys.recordSummary(),
  queryFn: async () => {
    const headers = await serverIdentityHeaders()
    const summary = headers === null ? null : await fetchSyncSummary(headers)
    if (summary === null) throw new Error('기록의 요약을 받지 못했다')
    return summary
  },
  staleTime: STALE_MS,
  // 기본값은 오프라인이면 실패도 알리지 않고 연결될 때까지 미룬다. 그동안 화살표가 눌리지 않는 것처럼 보인다.
  networkMode: 'always',
})

/** 받아 둔 요약. 없으면 `null` 이고 서버에 묻지 않는다. */
export function cachedRecordSummary(): SyncSummary | null {
  return queryClient.getQueryData<SyncSummary>(queryKeys.recordSummary()) ?? null
}

/** 받아 둔 요약을 주고, 없으면 서버에 묻는다. 받지 못하면 `null` 이다. */
export function askRecordSummary(): Promise<SyncSummary | null> {
  return queryClient.ensureQueryData(recordSummaryOptions).catch(() => null)
}

/** 서버에 새로 묻는다. 지금 건수가 필요한 데이터 삭제와 기록 시작일이 쓴다. 받지 못하면 `null` 이다. */
export function fetchRecordSummary(): Promise<SyncSummary | null> {
  return queryClient.fetchQuery({ ...recordSummaryOptions, staleTime: 0 }).catch(() => null)
}

/** 보스 수익을 열 때 요약을 미리 받는 훅. 화살표를 눌렀을 때 서버를 기다리지 않게 한다. */
export function useRecordSummaryPrefetch(): void {
  const partial = useRecordScopeStore((state) => state.scope !== null)
  useQuery({ ...recordSummaryOptions, enabled: partial, subscribed: useQuerySubscribed() })
}
