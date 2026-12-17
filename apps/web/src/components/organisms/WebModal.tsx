'use client'

import { CircleQuestionMark } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { IconButton } from '../atoms/IconButton'
import { ModalFrame, type WebModalWidth } from './ModalFrame'

export type { WebModalWidth } from './ModalFrame'

/**
 * 제목이 있는 가운데 모달. 제목 · 오른쪽 위 닫기 X · 내용이고, X · 창 밖 누르기 · Esc 로 닫는다.
 *
 * 창은 화면 높이의 82% 를 넘지 않고, 넘치는 내용은 창 안에서 스크롤한다. 스크롤 막대는 오른쪽 여백에 선다. `footer`(버튼 줄)는
 * 스크롤 밖 맨 아래에 남는다. 내용이 길어도 누를 버튼이 창 밖으로 밀려나지 않게 하려는 것이다.
 *
 * `onOpenFaq` 를 주면 제목 옆에 그 자리의 FAQ 를 여는 물음표가 선다. FAQ 창은 부르는 쪽이 이 창 위에 연다.
 *
 * @example
 * <WebModal title="NOTICE" width={720} onClose={close}>…</WebModal>
 * @example
 * <WebModal title="테마" width={480} onClose={close} footer={<ModalActions action={…} />}>…</WebModal>
 * @example
 * <WebModal title="캐릭터 관리" width={720} onClose={close} onOpenFaq={openFaq}>…</WebModal>
 */
export function WebModal({
  title,
  width,
  onClose,
  onOpenFaq,
  footer,
  children,
}: {
  readonly title: string
  readonly width: WebModalWidth
  readonly onClose: () => void
  /** 제목 옆 물음표. 없으면 물음표를 그리지 않는다 */
  readonly onOpenFaq?: () => void
  /** 스크롤 밖 맨 아래의 버튼 줄 */
  readonly footer?: ReactNode
  readonly children: ReactNode
}) {
  const titleId = useId()

  return (
    <ModalFrame width={width} labelledBy={titleId} onClose={onClose} className="gap-[19px] rounded-[28px] p-[22px]">
      <div className="flex items-center gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-[5px]">
          <h2 id={titleId} className="min-w-0 truncate text-lg font-bold text-text">
            {title}
          </h2>
          {onOpenFaq === undefined ? null : (
            <button type="button" aria-label="자주 묻는 질문" onClick={onOpenFaq} className="shrink-0 text-text-muted opacity-70 hover:opacity-100">
              <CircleQuestionMark size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      <div className="-mr-4 min-h-0 overflow-y-auto pr-4">{children}</div>
      {footer}
    </ModalFrame>
  )
}
