/**
 * 보고 있는 주의 가격 미입력 건수. 아이템 가격 입력 버튼의 배지가 읽는다.
 *
 * @see docs/features/item-drop.md 의 `떠 있는 버튼` · `아이템 가격 입력 버튼`
 */
import { useEffect, useSyncExternalStore } from 'react'

import { useDropPriceStore } from './drop-price-store'
import { bossRecordsStamp, subscribeBossRecordsStamp } from './period-cache'
import { getAuthMethodsRevision, subscribeAuthMethods } from '../../storage/api-key'
import { useTrackedOcids } from '../schedule-sync/use-schedule-queries'

/**
 * 그 주 창을 채우고 판이나 추적 목록, 인증 수단이 바뀔 때마다 다시 채우는 훅. 다시 세는 동안과 다시 읽기가 실패했을 때는
 * 직전 수를 낸다. 한 번도 못 셌으면(첫 채우기 전 · 첫 읽기 실패) `null` 이다.
 *
 * @example
 * const unpriced = useUnpricedDropCount(periodKey)
 */
export function useUnpricedDropCount(periodKey: string): number | null {
  const stamp = useSyncExternalStore(subscribeBossRecordsStamp, bossRecordsStamp)
  const authRevision = useSyncExternalStore(subscribeAuthMethods, getAuthMethodsRevision)
  const tracked = useTrackedOcids()

  useEffect(() => {
    void useDropPriceStore.getState().warmWindow(periodKey)
  }, [periodKey, stamp, authRevision, tracked])

  return useDropPriceStore((state) => state.unpricedCounts[periodKey]) ?? null
}
