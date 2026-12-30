/**
 * 앱 전체의 쿼리 캐시 하나. 화면은 같은 열쇠로 같은 사본을 본다.
 *
 * React 밖에서 읽고 쓰는 코드(회차 · 저장 · 예열)는 이 인스턴스를 직접 쓴다. 화면 훅은 `QueryClientProvider` 로
 * 같은 인스턴스를 받는다.
 */
import { QueryClient } from '@tanstack/react-query'

import { installAppStateFocus } from './app-focus'
import { startRecordInvalidation } from './invalidation'
import { queryKeys } from './keys'
import { NEXON_QUERY_SOURCE, startResetBoundaryTimer } from './reset-timer'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 넥슨 · 서버 실패는 종류마다 처방이 달라 화면이 가른다. 세 번 다시 부르면 429 를 셀프로 만든다.
      retry: false,
      // 보는 화면이 없어도 캐시를 버리지 않는다. 저장된 캐시를 복원해 두고 5분 뒤 지우면 복원이 헛일이 된다.
      gcTime: Number.POSITIVE_INFINITY,
      // 돌아올 때 다시 받는 것은 넥슨 · 서버 쿼리가 각자 켠다. 기기 DB 읽기는 표의 판이 오를 때 무효화된다.
      refetchOnWindowFocus: false,
      // 기본값은 브라우저가 오프라인이면 기기 DB 를 읽는 쿼리까지 미룬다. 그동안 화면에 앞 기간의 값이 남는다.
      networkMode: 'always',
      // 위 값이면 꺼지는 기본값이다.
      refetchOnReconnect: true,
    },
  },
})

// 화면이 구독하지 않고 `setQueryData` 로만 넣는 쿼리. `meta` 는 옵저버나 `fetchQuery` 가 실어 주므로, 기본값으로 걸지
// 않으면 저장기가 이 쿼리를 건너뛴다.
for (const queryKey of [queryKeys.allMesoRates(), queryKeys.eventWorldNames()]) {
  queryClient.setQueryDefaults(queryKey, { meta: { persist: true, source: NEXON_QUERY_SOURCE } })
}

/**
 * 저장된 캐시를 올린 뒤 부른다. 기기에 남겨 둔 서버 데이터(공지 목록 · MASPI · 아이템 시세)를 만료로 표시해 처음 보일 때 한 번
 * 받게 한다. 앱을 켜거나 브라우저를 새로 고치는 것은 지금 상태를 보겠다는 뜻이라 받은 지 5분 안이어도 받는다.
 */
export async function expireRestoredServerData(): Promise<void> {
  await queryClient.invalidateQueries({ predicate: (query) => query.meta?.source === 'server', refetchType: 'none' })
}

/**
 * 앱 복귀 · KST 자정 · 표의 판을 캐시에 잇는다. 포트 주입 뒤, 첫 렌더 전에 한 번 부른다.
 *
 * @returns 셋을 떼는 함수. 테스트가 쓴다
 */
export function startQueryRuntime(): () => void {
  const stopFocus = installAppStateFocus()
  const stopTimer = startResetBoundaryTimer(queryClient)
  const stopInvalidation = startRecordInvalidation(queryClient)
  return () => {
    stopFocus()
    stopTimer()
    stopInvalidation()
  }
}
