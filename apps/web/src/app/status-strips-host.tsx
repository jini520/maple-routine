'use client'

import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { SETTLEMENT_BANNER_DETAIL_LEDGER, SETTLEMENT_BANNER_DETAIL_TODAY } from '@maple-routine/core/features/settlement/banner-text'
import { useSettlementBanner } from '@maple-routine/core/features/settlement/query'

import { StatusStrips } from '../components/organisms/StatusStrips'

/** 띠가 서는 페이지. 앱에서 띠가 서는 화면과 같다 */
export type StripPage = 'today' | 'content' | 'boss' | 'profit' | 'cashbook' | 'stats' | 'more'

/** 결산 띠가 서는 페이지와 그 둘째 줄 */
const SETTLEMENT_DETAILS: Partial<Record<StripPage, string>> = {
  today: SETTLEMENT_BANNER_DETAIL_TODAY,
  cashbook: SETTLEMENT_BANNER_DETAIL_LEDGER,
  stats: SETTLEMENT_BANNER_DETAIL_LEDGER,
}

function MaintenanceStrips({ page, settlement }: { readonly page: StripPage; readonly settlement: { readonly detail: string; readonly onClose: () => void } | null }) {
  const scope = useNexonMaintenanceStore((state) => state.scope)
  const dismiss = useNexonMaintenanceStore((state) => state.dismiss)
  // 통계는 기기와 서버에 있는 기록만 읽어 점검 중에도 비는 것이 없다.
  return <StatusStrips settlement={settlement} maintenance={scope === null || page === 'stats' ? null : { scope, onClose: dismiss }} />
}

function SettlementStrips({ page, detail }: { readonly page: StripPage; readonly detail: string }) {
  const { visible, dismiss } = useSettlementBanner()
  return <MaintenanceStrips page={page} settlement={visible ? { detail, onClose: () => void dismiss() } : null} />
}

/**
 * 결산 띠 · 넥슨 점검 띠의 배선. 로그인한 페이지의 본문에만 놓는다. 좁은 폭에서 본문 대신 여는 페이지(컨텐츠 관리 · 보스 관리)에는 놓지 않는다.
 * 결산 띠가 없는 페이지에서는 이 배선이 결산을 묻지 않는다
 *
 * @example <StatusStripsHost page="cashbook" />
 */
export function StatusStripsHost({ page }: { readonly page: StripPage }) {
  const detail = SETTLEMENT_DETAILS[page]
  return detail === undefined ? <MaintenanceStrips page={page} settlement={null} /> : <SettlementStrips page={page} detail={detail} />
}
