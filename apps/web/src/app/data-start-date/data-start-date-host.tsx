'use client'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useServerPullStore } from '@maple-routine/core/features/server-sync/pulled'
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
  const pulledToEnd = useServerPullStore((state) => state.pulledToEnd)
  const asking = useDataStartDateStore((state) => state.asking)
  const mvpAsking = useMvpAskStore((state) => state.ask !== null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isReady && pulledToEnd) void useDataStartDateStore.getState().evaluateAsk()
  }, [isReady, pulledToEnd])

  if (!isReady || !asking || mvpAsking) return null

  const confirm = async (dateKey: string) => {
    setBusy(true)
    try {
      await useDataStartDateStore.getState().apply(dateKey, new Date())
    } catch {
      useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return <DataStartAskModal busy={busy} onConfirm={(dateKey) => void confirm(dateKey)} />
}
