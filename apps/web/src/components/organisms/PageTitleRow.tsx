'use client'

import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { CircleQuestionMark } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { FaqModal } from './FaqModal'

/**
 * 페이지 본문 맨 위의 제목 줄. 앱의 `PageHeaderTitleRow` 자리다. 왼쪽에 굵은 24 제목과 그 페이지의 자주 묻는 질문을 여는 물음표, 오른쪽에
 * 세그먼트 · ＋ 같은 할 일을 둔다.
 *
 * 물음표는 문항 묶음이 없으면 그리지 않는다. 문항이 아직 없는 페이지에도 미리 달아 두는 입구라서다.
 *
 * @example <PageTitleRow title="파티 스케줄" faq={useFaqSheet('appointments')}><Segment … /><AddMenu … /></PageTitleRow>
 */
export function PageTitleRow({ title, faq, children }: { readonly title: string; readonly faq: FaqSheetContent | null; readonly children?: ReactNode }) {
  const [faqOpen, setFaqOpen] = useState(false)
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-[5px]">
        <h1 className="truncate text-2xl font-bold text-text">{title}</h1>
        {faq === null ? null : (
          <button
            type="button"
            aria-label="자주 묻는 질문"
            onClick={() => setFaqOpen(true)}
            className="shrink-0 text-text-muted opacity-70 hover:opacity-100"
          >
            <CircleQuestionMark size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
      {children}
      {faqOpen && faq !== null ? <FaqModal faq={faq} onClose={() => setFaqOpen(false)} /> : null}
    </div>
  )
}
