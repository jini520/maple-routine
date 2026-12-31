'use client'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useMvpAskStore, type MvpAskResult } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useTaskRunnerStore } from '@maple-routine/core/features/resumable-task/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { focusManager } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { MvpAskModal } from '../../components/organisms/MvpAskModal'

function evaluateNow(): void {
  void useMvpAskStore.getState().evaluate(new Date())
}

/**
 * MVP 등급을 물을 것이 있으면 묻는 창을 세우는 자리. 앱의 `MvpGradeHost` 와 같이 진입 단계를 마쳤을 때와 탭으로 돌아왔을 때 잰다.
 * 돌아올 때도 재는 것은 탭을 열어 둔 채 목요일을 넘긴 사용자에게 주간 확인이 서게 하려는 것이다. 캐릭터 관리의 저장도 잰다.
 *
 * 끝나지 않은 작업이 먼저다. 작업 확인을 마쳤고 도는 작업도 이어서 하기 창도 없을 때만 잰다. 묻는 창의 답이 새 작업을 만들어 줄이
 * 꼬이기 때문이다.
 *
 * @example {isReady ? <MvpGradeHost /> : null}
 */
export function MvpGradeHost() {
  const isReady = useAppEntryStore((state) => state.stage === 'ready')
  // 로그인이 만료되면 저장이 거절되어 이 창을 닫을 수 없다. 만료 창만 세운다.
  const signInExpired = useAuthStore((state) => state.apiKeyNotice?.kind === 'signInRequired')
  const tasksIdle = useTaskRunnerStore((state) => state.checked && !state.running && state.resume === null)
  const ask = useMvpAskStore((state) => state.ask)
  const accounts = useMvpAskStore((state) => state.accounts)
  const weeklyOff = useMvpAskStore((state) => state.weeklyOff)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isReady || !tasksIdle) return
    evaluateNow()
    return focusManager.subscribe((focused) => {
      if (focused) evaluateNow()
    })
  }, [isReady, tasksIdle])

  if (!isReady || signInExpired || ask === null) return null

  const done = async (result: MvpAskResult) => {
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
    <MvpAskModal
      // 물음이 바뀌면 고르던 값을 새로 세운다.
      key={`${ask.kind}:${ask.accountIds.join(',')}`}
      ask={ask}
      accounts={accounts}
      weeklyOff={weeklyOff}
      today={getCurrentKstDateKey(new Date())}
      busy={busy}
      onDone={(result) => void done(result)}
    />
  )
}
