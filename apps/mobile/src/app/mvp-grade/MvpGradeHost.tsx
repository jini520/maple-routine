/**
 * MVP 등급을 물을 것이 있으면 모달을 띄우는 자리. 앱이 열릴 때와 앱으로 돌아올 때 잰다.
 *
 * 내비게이터 밖(`AppShell`)이라 어느 화면에서든 뜬다. 돌아올 때도 재는 것은 켜 둔 채 목요일을 넘긴
 * 사용자에게 주간 확인이 뜨게 하려는 것이다.
 */
import { useCallback, useEffect, useState } from 'react'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'
import { useMvpAskStore, type MvpAskResult } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useTaskRunnerStore } from '@maple-routine/core/features/resumable-task/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useReturnToForeground } from '../../hooks/useReturnToForeground'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { MvpGradeModal } from './MvpGradeModal'

export function MvpGradeHost(): React.JSX.Element | null {
  const isReady = useAppEntryStore((state) => state.stage === 'ready')
  // 끝나지 않은 작업이 먼저다. 등급 모달의 답이 새 작업을 만들어 줄이 꼬인다.
  const tasksIdle = useTaskRunnerStore((state) => state.checked && !state.running && state.resume === null)
  // 업데이트 완료 안내가 먼저다. iOS 는 창이 떠 있는 동안 다른 창을 못 띄우고, 그 창이 닫혀도 다시 띄우지 않는다.
  const justUpdated = useLiveUpdateStore((state) => state.justUpdated)
  const ask = useMvpAskStore((state) => state.ask)
  const accounts = useMvpAskStore((state) => state.accounts)
  const weeklyOff = useMvpAskStore((state) => state.weeklyOff)
  const [busy, setBusy] = useState(false)

  const evaluate = useCallback(() => {
    if (isReady && tasksIdle) void useMvpAskStore.getState().evaluate(new Date())
  }, [isReady, tasksIdle])

  useEffect(evaluate, [evaluate])
  useReturnToForeground(evaluate)

  if (!isReady || justUpdated || ask === null) return null

  async function done(result: MvpAskResult): Promise<void> {
    setBusy(true)
    try {
      await useMvpAskStore.getState().complete(result, new Date())
    } catch {
      useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <MvpGradeModal
      // 물음이 바뀌면 고르던 값을 새로 세운다.
      key={`${ask.kind}:${ask.accountIds.join(',')}`}
      ask={ask}
      accounts={accounts}
      weeklyOff={weeklyOff}
      todayDateKey={getCurrentKstDateKey(new Date())}
      busy={busy}
      onDone={(result) => void done(result)}
    />
  )
}
