'use client'

import type { FaqSheetContent } from '@maple-routine/core/types/faq'

import { FaqItems } from '../molecules/FaqItems'
import { WebModal } from './WebModal'

/**
 * 그 자리의 자주 묻는 질문을 펼친 480 창. 질문과 답은 자주 묻는 질문 페이지와 같은 부품이다.
 *
 * 다른 창 위에 열려도 Esc 는 이 창만 닫는다(`ModalFrame`).
 *
 * @example
 * {faq !== null && open ? <FaqModal faq={faq} onClose={close} /> : null}
 */
export function FaqModal({ faq, onClose }: { readonly faq: FaqSheetContent; readonly onClose: () => void }) {
  return (
    <WebModal title={faq.title} width={480} onClose={onClose}>
      <div className="pb-2">
        <FaqItems items={faq.items} />
      </div>
    </WebModal>
  )
}
