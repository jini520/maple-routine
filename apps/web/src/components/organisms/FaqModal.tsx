'use client'

import type { FaqSheetContent } from '@maple-routine/core/types/faq'

import { WebModal } from './WebModal'

/**
 * 그 자리의 자주 묻는 질문을 펼친 480 창. 앱의 `FaqSheet` 와 같이 질문과 답을 모두 펼친다. 여는 사람이 이미 질문을 들고 왔기 때문이다.
 *
 * 다른 창 위에 열려도 Esc 는 이 창만 닫는다(`ModalFrame`).
 *
 * @example
 * {faq !== null && open ? <FaqModal faq={faq} onClose={close} /> : null}
 */
export function FaqModal({ faq, onClose }: { readonly faq: FaqSheetContent; readonly onClose: () => void }) {
  return (
    <WebModal title={faq.title} width={480} onClose={onClose}>
      <div className="flex flex-col gap-6 pb-2">
        {faq.items.map((item) => (
          <div key={item.question}>
            <p className="flex items-start text-base font-bold text-text">
              <span className="w-5 shrink-0 text-accent-ink">Q</span>
              <span className="min-w-0">{item.question}</span>
            </p>
            <div className="mt-2 flex flex-col gap-2 pl-5">
              {item.answer.map((block) => (
                <p key={block.text} className="text-sm text-text-muted">
                  {block.text}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </WebModal>
  )
}
