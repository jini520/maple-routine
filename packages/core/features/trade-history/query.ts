/**
 * 거래 내역 쿼리. 기기 DB 읽기라 저장하지 않고 신선함도 재지 않는다. 읽는 표의 판이 오르면 무효화되어(`features/query/invalidation.ts`),
 * `거래로 이동` 으로 고친 기록이 거래 내역을 다시 열면 바로 반영된다.
 */
import { queryOptions, useQuery } from '@tanstack/react-query'

import type { RecordNeed } from '../../lib/record-scope'
import { queryKeys } from '../query/keys'
import type { RecordTable } from '../query/meta'
import { useRecordFill } from '../server-sync/use-record-fill'
import { loadTradeHistory, type TradeHistoryData } from './load'

/** 보스 수익 표는 드롭의 처치 날짜를 준다. 드롭 · 수입 · 지출 표가 줄의 원천이다. 인증 수단은 숨는 메이플 ID 를 가른다. */
export const TRADE_HISTORY_TABLES: readonly RecordTable[] = [
  'auth_methods',
  'boss_profit_records',
  'boss_drop_records',
  'income_records',
  'spend_records',
]

export function tradeHistoryOptions(todayDateKey: string) {
  return queryOptions<TradeHistoryData>({
    queryKey: queryKeys.tradeHistory(todayDateKey),
    queryFn: () => loadTradeHistory(todayDateKey),
    staleTime: Number.POSITIVE_INFINITY,
    meta: { tables: TRADE_HISTORY_TABLES, dependsOn: ['tracked-ocids'] },
  })
}

/** 가계부 기록과 판 드롭의 전 기간 */
const TRADE_RECORDS: RecordNeed = { weeks: [], whole: ['cashbook', 'drops'] }

export interface TradeHistory {
  /** 아직 한 번도 못 읽었으면 `null` 이다. 화면은 그때 빈 목록을 사실처럼 그리지 않는다 */
  data: TradeHistoryData | null
  /** 서버에서 기록을 받지 못했다 */
  failed: boolean
  retry: () => void
}

/** 새로 로그인한 기기는 서버에서 기록을 받은 뒤에 읽는다. */
export function useTradeHistory(todayDateKey: string): TradeHistory {
  const { state, retry } = useRecordFill(TRADE_RECORDS)
  const { data } = useQuery({ ...tradeHistoryOptions(todayDateKey), enabled: state === 'ready' })
  return { data: state === 'ready' ? (data ?? null) : null, failed: state === 'failed', retry }
}
