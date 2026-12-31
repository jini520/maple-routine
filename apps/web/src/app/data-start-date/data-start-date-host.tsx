'use client'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useServerPullStore } from '@maple-routine/core/features/server-sync/pulled'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useEffect, useState } from 'react'

import { DataStartAskModal } from '../../components/organisms/DataStartDateModals'

/**
 * 이미 로그인해 둔 브라우저에 업데이트 뒤 한 번 기록 시작일을 묻는 자리. 앱의 `DataStartDateHost` 와 같이 이번 실행에서 서버를 끝까지 받은
 * 뒤에 잰다. 받기 전에 물으면 다른 기기에서 이미 고른 사람에게도 묻고, 그 답이 서버 값을 덮는다.
 *
 * MVP 등급을 묻는 창이 서 있으면 그 뒤에 선다. 온보딩의 차례와 같게 하려는 것이다.
 *
 * @example <DataStartDateHost />
 */
export function DataStartDateHost() {
  const isReady = useAppEntryStore((state) => state.stage === 'ready')
  // 로그인이 만료되면 저장이 거절되어 이 창을 닫을 수 없다. 만료 창만 세운다.
  const signInExpired = useAuthStore((state) => state.apiKeyNotice?.kind === 'signInRequired')
  const pulledToEnd = useServerPullStore((state) => state.pulledToEnd)
  const asking = useDataStartDateStore((state) => state.asking)
  const mvpAsking = useMvpAskStore((state) => state.ask !== null)

  useEffect(() => {
    if (isReady && pulledToEnd) void useDataStartDateStore.getState().evaluateAsk()
  }, [isReady, pulledToEnd])

  if (!isReady || signInExpired || !asking || mvpAsking) return null
  return <AskWindow />
}

/** 묻는 창. 뜰 때만 고를 수 있는 날을 읽게 호스트에서 뗐다 */
function AskWindow() {
  const choice = useDataStartChoice(null)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await useDataStartDateStore.getState().apply(choice.selected, new Date())
    } catch (error) {
      // 다른 기기 때문에 거절된 저장은 스토어가 창을 닫았고 저장이 이미 알렸다.
      if (!isSaveRejected(error)) useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <DataStartAskModal
      selected={choice.selected}
      range={choice.range}
      failed={choice.failed}
      onAskRange={choice.askRange}
      onSelect={choice.setSelected}
      busy={busy}
      onConfirm={() => void confirm()}
    />
  )
}
