'use client'

import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useRefreshProgress } from '@maple-routine/core/features/refresh/progress'
import { useEffect, useState } from 'react'

import { LoadingWindow } from '../components/organisms/LoadingWindow'

/** 이만큼 끌고 나서야 불러오는 창을 띄운다. 원장이 이미 찬 회차는 몇백 밀리초에 끝나 그 사이 창을 세우면 번쩍일 뿐이다. 앱과 같은 값이다 */
const SHOW_AFTER_MS = 400

/**
 * 수익 · 지출 회차가 지난 날을 채우는 동안의 불러오는 창. 앱의 `LedgerLoadingModal` 과 같은 때에 선다. 길이를 모르는 회차는 400ms 를 끌고
 * 나서야 서고, 시작 전에 오래 걸릴 것을 안 회차는 곧장 선다. 가계부와 통계가 같은 창을 띄운다.
 *
 * @example <LedgerDataProvider><CashbookContent /><LedgerLoading /></LedgerDataProvider>
 */
export function LedgerLoading() {
  const { status, knownLong } = useLedgerData()
  const done = useRefreshProgress((state) => state.done)
  const total = useRefreshProgress((state) => state.total)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (status !== 'filling' || knownLong) return
    const timer = setTimeout(() => setSlow(true), SHOW_AFTER_MS)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [status, knownLong])

  if (status !== 'filling' || !(knownLong || slow)) return null
  return <LoadingWindow title="기록을 불러오고 있어요" done={done} total={total} />
}
