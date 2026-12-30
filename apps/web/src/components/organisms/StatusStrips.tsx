'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { MAINTENANCE_BANNER_DETAIL, MAINTENANCE_BANNER_TITLE } from '@maple-routine/core/features/nexon-maintenance/copy'
import { SETTLEMENT_BANNER_TITLE } from '@maple-routine/core/features/settlement/banner-text'
import type { FaqSheetKey } from '@maple-routine/core/lib/faq/faqs'
import type { NexonMaintenanceScope } from '@maple-routine/core/nexon/errors'
import { Clock, Wrench } from 'lucide-react'
import { useState, type ComponentProps } from 'react'

import { InfoStrip } from '../molecules/InfoStrip'
import { FaqModal } from './FaqModal'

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

/**
 * 본문 맨 위에 서는 결산 띠와 넥슨 점검 띠. 앱의 `SettlementBanner` · `NexonMaintenanceBanner` 다. 함께 서면 결산이 위다. 둘 다 `null` 이면
 * 자리도 없다.
 *
 * @example <StatusStrips settlement={{ detail, onClose: dismiss }} maintenance={null} />
 */
export function StatusStrips({
  settlement,
  maintenance,
}: {
  /** 결산 띠. `detail` 은 그 페이지에서 결산 중에 무엇이 빠지는지를 말하는 둘째 줄이다 */
  readonly settlement: { readonly detail: string; readonly onClose: () => void } | null
  readonly maintenance: { readonly scope: NexonMaintenanceScope; readonly onClose: () => void } | null
}) {
  if (settlement === null && maintenance === null) return null
  return (
    <div className="mb-4 flex flex-col gap-2 phone:mb-3 phone:gap-0">
      {settlement === null ? null : (
        <FaqStrip
          faqKey="settlement"
          icon={Clock}
          title={SETTLEMENT_BANNER_TITLE}
          detail={settlement.detail}
          infoLabel="결산이 무엇인지 보기"
          closeLabel="결산 안내 닫기"
          onClose={settlement.onClose}
        />
      )}
      {maintenance === null ? null : (
        <FaqStrip
          faqKey="nexon-maintenance"
          icon={Wrench}
          title={MAINTENANCE_BANNER_TITLE[maintenance.scope]}
          detail={MAINTENANCE_BANNER_DETAIL}
          infoLabel="점검이 무엇인지 보기"
          closeLabel="점검 안내 닫기"
          onClose={maintenance.onClose}
        />
      )}
    </div>
  )
}
