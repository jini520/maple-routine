/**
 * 페이지를 열 때 받지 않은 주와 묶음을 받는 훅. 히스토리 · 거래 내역 · 인벤토리가 쓴다. 가계부 · 통계는 강화 기록까지 모아야 해서
 * `ledger/useLedgerRecords.ts` 를 쓴다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { useCallback, useEffect } from 'react'

import { usePageState } from '../page-visit/page-state'
import { missingRecords, type RecordNeed } from '../../lib/record-scope'
import { useQuerySubscribed } from '../query/subscription'
import { tryFillRecords } from './fill'
import { useRecordScopeStore } from './scope'

export interface RecordFill {
  /** `ready` 가 아니면 기기의 기록으로 그리지 않는다. 기록이 없는 것으로 보인다 */
  state: 'ready' | 'loading' | 'failed'
  /** 받지 못한 것을 다시 받는다 */
  retry: () => void
}

/**
 * @param need 페이지가 읽는 주와 묶음
 * @example const records = useRecordFill({ weeks: [], whole: ['drops'] })
 */
export function useRecordFill(need: RecordNeed): RecordFill {
  const visible = useQuerySubscribed()
  const scope = useRecordScopeStore((state) => state.scope)
  const missing = missingRecords(scope, need)
  const missingKey = missing === null ? null : JSON.stringify(missing)
  const [failedKey, setFailedKey] = usePageState<string | null>(null)
  const failed = missingKey !== null && missingKey === failedKey

  useEffect(() => {
    if (!visible || failed || missingKey === null) return
    let alive = true
    void tryFillRecords(JSON.parse(missingKey) as RecordNeed).then((received) => {
      if (alive && !received) setFailedKey(missingKey)
    })
    return () => {
      alive = false
    }
  }, [visible, failed, missingKey, setFailedKey])

  const retry = useCallback(() => setFailedKey(null), [setFailedKey])
  return { state: missingKey === null ? 'ready' : failed ? 'failed' : 'loading', retry }
}
