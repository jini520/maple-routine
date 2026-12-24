import type { CacheDataCounts, CacheDataSelection } from '../../storage/cache-data'
import { clearCacheData, getCacheDataCounts } from '../../storage/cache-data'
import { consumePendingNotice, setPendingNotice } from '../../storage/pending-notice'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { closeBossProfitDb } from '../../storage/sqlite/db'
import { closeNativeModals } from '../../native/modal-gate'
import { showSplashScreen } from '../../native/splash-screen'
import { queryClient } from '../query/client'
import { shouldPersistQuery, stopQueryPersist } from '../query/persist'
import { fetchRecordSummary } from '../server-sync/record-summary'
import { useToastStore } from '../toast/store'

// 데이터 삭제의 오케스트레이션. 화면에서 이리로 옮겼다.
//
// 화면이 `storage/cache-data`·`storage/pending-notice`·`storage/sqlite/db`·`native/splash-screen`
// 을 직접 부르고 있었다. 화면은 `features/` 를 거치고 저장소·네이티브 접근은 어댑터가 맡는다.
// 화면에는 UI 상태(모달 열림·삭제 중·건수 표시)만 남는다.

/** 삭제가 끝나지 않아도(hang) 모달이 "삭제 중"에 갇히지 않도록 경쟁시키는 상한. */
const CLEAR_TIMEOUT_MS = 10_000

export type { CacheDataCounts }

/**
 * 일부만 받은 기기의 기록 건수를 서버의 것으로 바꾼다. 데이터 삭제는 서버의 기록까지 지운다. 아직 올리지 못한 기록이 있으면 기기의 것이
 * 더 많다.
 */
async function withServerCounts(counts: CacheDataCounts): Promise<CacheDataCounts> {
  if ((await getServerSyncScope()) === null) return counts
  const summary = await fetchRecordSummary()
  if (summary === null) throw new Error('서버의 기록 건수를 받지 못했다')
  const larger = (key: keyof typeof summary.counts) => Math.max(counts[key], summary.counts[key])
  return {
    ...counts,
    bossClears: larger('bossClears'),
    bossDrops: larger('bossDrops'),
    cashbookEntries: larger('cashbookEntries'),
    enhancementDays: larger('enhancementDays'),
  }
}

/** 그룹마다 지울 기록의 건수. 실패는 호출부가 자리표시로 처리하도록 그대로 던진다. */
export async function loadCacheDataCounts(): Promise<CacheDataCounts> {
  const counts = await withServerCounts(await getCacheDataCounts())
  // 저장된 쿼리는 표의 한 행에 JSON 으로 들어 있어 표로 셀 수 없다. 복원된 메모리 캐시가 같은 것을 든다.
  const storedQueries = queryClient.getQueryCache().getAll().filter(shouldPersistQuery).length
  return { ...counts, cacheEntries: counts.cacheEntries + storedQueries }
}

/**
 * 선택한 그룹을 지우고 앱을 다시 띄우는 회차.
 *
 * **항상 리로드한다**. 실패·타임아웃이어도. 지운 데이터가 화면 곳곳에 이미 반영돼 있어,
 * 어중간한 상태로 두는 것이 더 나쁘다.
 *
 * @param reload 리로드 실행부. 테스트가 주입할 수 있게 인자로 받는다.
 */
export async function clearCacheDataAndReload(
  selection: CacheDataSelection,
  reload: () => void,
): Promise<void> {
  // 메모리의 쿼리 캐시가 살아 있어 저장기를 두면 지운 표를 다시 쓴다. `queryClient.clear()` 로는 못 막는다. 저장기가 1초
  // 간격으로 돌아 비운 뒤의 쓰기가 DB 를 닫은 다음에 나가면 닫은 연결을 다시 연다. 메모리 값은 리로드가 없앤다.
  if (selection.cache) stopQueryPersist()

  // 실패를 삼키지 않는다. 다만 리로드가 화면 신호를 파괴하므로 여기서 토스트를 띄울 수 없다.
  // 플래그를 남기고 부팅 후에 띄운다. 타임아웃(응답 없음)도 삭제됐는지 알 수 없으므로 같이 알린다.
  let timer: ReturnType<typeof setTimeout> | undefined
  const outcome = await Promise.race([
    clearCacheData(selection).then(
      () => 'ok' as const,
      () => 'failed' as const,
    ),
    new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), CLEAR_TIMEOUT_MS)
    }),
  ])
  clearTimeout(timer)
  if (outcome !== 'ok') {
    await setPendingNotice('cacheClearFailed')
  }
  // 리로드가 JS 컨텍스트를 파괴하기 전에 SQLite 커넥션을 먼저 정상 종료한다. 안 그러면 네이티브
  // 쪽에 stale 커넥션이 남아 리로드 후 보스 수익 과거 기간 조회가 실패한다. 닫기는 던지지 않고
  // 5초 안에 끝난다.
  await closeBossProfitDb()
  // 확인 창이 떠 있는 채 리로드하면 iOS 에서 그 창의 빈 화면이 남아 리로드한 앱의 터치를 모두 막는다.
  await closeNativeModals()
  // 리로드 동안 네이티브 배경색이 깜빡 드러나므로 앱 실행 때처럼 스플래시로 덮고 리로드한다.
  // 리로드된 앱의 부팅 흐름이 스플래시를 내린다. 실패해도 리로드는 진행한다.
  //
  // 커버가 닫기 뒤인 것이 이 순서의 요점이다. 먼저 올리면 닫기가 매달리는 동안 사용자가 브랜드
  // 주황 화면에 갇히고 그 화면에서는 터치도 죽는다.
  await showSplashScreen().catch(() => {})
  reload()
}

/**
 * 지난 실행의 데이터 삭제가 실패했으면 오류 토스트를 띄우는 함수. 부팅이 한 번 부른다.
 *
 * 표시는 읽으면서 지워지므로 다시 불러도 토스트가 두 번 뜨지 않는다.
 */
export async function showPendingCacheClearNotice(): Promise<void> {
  if ((await consumePendingNotice()) === 'cacheClearFailed') {
    useToastStore.getState().showError('데이터를 일부만 삭제했습니다')
  }
}
