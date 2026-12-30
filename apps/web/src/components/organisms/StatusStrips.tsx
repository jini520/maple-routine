'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { MAINTENANCE_BANNER_DETAIL, MAINTENANCE_BANNER_TITLE } from '@maple-routine/core/features/nexon-maintenance/copy'
import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import {
  SETTLEMENT_BANNER_DETAIL_LEDGER,
  SETTLEMENT_BANNER_DETAIL_TODAY,
  SETTLEMENT_BANNER_TITLE,
} from '@maple-routine/core/features/settlement/banner-text'
import { useSettlementBanner } from '@maple-routine/core/features/settlement/query'
import type { FaqSheetKey } from '@maple-routine/core/lib/faq/faqs'
import { Clock, Wrench } from 'lucide-react'
import { useState, type ComponentProps } from 'react'

import { InfoStrip } from '../molecules/InfoStrip'
import { FaqModal } from './FaqModal'

/** 띠가 서는 페이지. 앱에서 띠가 서는 화면과 같다 */
export type StripPage = 'today' | 'content' | 'boss' | 'profit' | 'cashbook' | 'stats' | 'more'

/** 결산 띠가 서는 페이지와 그 둘째 줄. 그 페이지에서 결산 중에 무엇이 빠지는지를 말한다 */
const SETTLEMENT_DETAILS: Partial<Record<StripPage, string>> = {
  today: SETTLEMENT_BANNER_DETAIL_TODAY,
  cashbook: SETTLEMENT_BANNER_DETAIL_LEDGER,
  stats: SETTLEMENT_BANNER_DETAIL_LEDGER,
}

/** 글을 누르면 그 묶음의 FAQ 창을 여는 띠 */
function FaqStrip({ faqKey, ...strip }: { readonly faqKey: FaqSheetKey } & Omit<ComponentProps<typeof InfoStrip>, 'onInfo'>) {
  const [open, setOpen] = useState(false)
  const faq = useFaqSheet(faqKey)
  return (
    <>
      <InfoStrip {...strip} onInfo={faq === null ? undefined : () => setOpen(true)} />
      {open && faq !== null ? <FaqModal faq={faq} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function SettlementStrip({ detail }: { readonly detail: string }) {
  const { visible, dismiss } = useSettlementBanner()
  if (!visible) return null
  return (
    <FaqStrip
      faqKey="settlement"
      icon={Clock}
      title={SETTLEMENT_BANNER_TITLE}
      detail={detail}
      infoLabel="결산이 무엇인지 보기"
      closeLabel="결산 안내 닫기"
      onClose={() => void dismiss()}
    />
  )
}

function MaintenanceStrip() {
  const scope = useNexonMaintenanceStore((state) => state.scope)
  const dismiss = useNexonMaintenanceStore((state) => state.dismiss)
  if (scope === null) return null
  return (
    <FaqStrip
      faqKey="nexon-maintenance"
      icon={Wrench}
      title={MAINTENANCE_BANNER_TITLE[scope]}
      detail={MAINTENANCE_BANNER_DETAIL}
      infoLabel="점검이 무엇인지 보기"
      closeLabel="점검 안내 닫기"
      onClose={dismiss}
    />
  )
}

/**
 * 본문 맨 위에 서는 결산 띠와 넥슨 점검 띠. 앱의 `SettlementBanner` · `NexonMaintenanceBanner` 다. 함께 서면 결산이 위다. 둘 다 아니면 자리도
 * 없다. 앱처럼 통계에는 점검 띠가 서지 않는다.
 *
 * 로그인한 페이지의 본문에만 놓는다. 좁은 폭에서 본문 대신 여는 페이지(컨텐츠 관리 · 보스 관리)에는 놓지 않는다.
 *
 * @example <StatusStrips page="cashbook" />
 */
export function StatusStrips({ page }: { readonly page: StripPage }) {
  const settlementDetail = SETTLEMENT_DETAILS[page]
  return (
    <div className="mb-4 flex flex-col gap-2 empty:hidden phone:mb-3 phone:gap-0">
      {settlementDetail === undefined ? null : <SettlementStrip detail={settlementDetail} />}
      {page === 'stats' ? null : <MaintenanceStrip />}
    </div>
  )
}
