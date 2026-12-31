/**
 * 이미 로그인해 둔 기기에 업데이트 뒤 한 번 기록 시작일을 묻는 자리. 이번 실행에서 서버를 끝까지 받은 뒤에 잰다.
 *
 * 내비게이터 밖(`AppShell`)이라 어느 화면에서든 뜬다. MVP 등급 창이 서 있으면 그 뒤에 선다. 온보딩의 차례와 같게 하려는 것이다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useEffect } from 'react'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useServerPullStore } from '@maple-routine/core/features/server-sync/pulled'
import { DataStartDateAskModal } from './DataStartDateAskModal'

export function DataStartDateHost(): React.JSX.Element | null {
  const isReady = useAppEntryStore((state) => state.stage === 'ready')
  const pulledToEnd = useServerPullStore((state) => state.pulledToEnd)
  // 업데이트 완료 안내가 먼저다. iOS 는 창이 떠 있는 동안 다른 창을 못 띄우고, 그 창이 닫혀도 다시 띄우지 않는다.
  const justUpdated = useLiveUpdateStore((state) => state.justUpdated)
  const asking = useDataStartDateStore((state) => state.asking)
  const mvpAsking = useMvpAskStore((state) => state.ask !== null)

  useEffect(() => {
    if (isReady && pulledToEnd) void useDataStartDateStore.getState().evaluateAsk()
  }, [isReady, pulledToEnd])

  if (!isReady || justUpdated || !asking || mvpAsking) return null
  return <DataStartDateAskModal />
}
