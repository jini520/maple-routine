/**
 * 가계부 · 통계가 그릴 기간의 기록이 기기에 있는지 묻고, 없으면 받게 하는 훅. 받는 일과 불러오는 창은 `LedgerDataProvider` 가 맡는다.
 *
 * 화면은 `ready` 일 때만 값을 그린다. 받지 않은 기간을 기기의 기록으로 그리면 기록이 없는 기간으로 보인다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { useCallback, useEffect } from 'react'

import { missingRecords, type RecordNeed } from '../../lib/record-scope'
import { useQuerySubscribed } from '../query/subscription'
import { useRecordScopeStore } from '../server-sync/scope'
import { useLedgerData } from './useLedgerData'

export interface LedgerRecords {
  state: 'ready' | 'loading' | 'failed'
  /** 받지 못한 것을 다시 받는다 */
  retry: () => void
}

/**
 * @param need 화면이 그리는 주와 묶음
 * @example const records = useLedgerRecords({ weeks: weeksOfMonth(monthKey), whole: ['cashbook'] })
 */
export function useLedgerRecords(need: RecordNeed): LedgerRecords {
  const { failedRecords, requestRecords } = useLedgerData()
  const visible = useQuerySubscribed()
  const scope = useRecordScopeStore((state) => state.scope)
  const missing = missingRecords(scope, need)
  const missingKey = missing === null ? null : JSON.stringify(missing)
  const failed = missingKey !== null && missingKey === failedRecords

  const request = useCallback(() => {
    requestRecords(missingKey === null ? null : (JSON.parse(missingKey) as RecordNeed))
  }, [requestRecords, missingKey])

  // 받을 것이 없어도 범위가 바뀌면 부른다. 다른 화면이 받은 주의 강화 기록을 모아야 한다.
  useEffect(() => {
    if (visible && !failed) request()
  }, [visible, failed, scope, request])

  return { state: missingKey === null ? 'ready' : failed ? 'failed' : 'loading', retry: request }
}
