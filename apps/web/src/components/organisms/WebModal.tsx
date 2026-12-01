'use client'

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
 * @example
 * <WebModal title="NOTICE" width={720} onClose={close}>…</WebModal>
 * @example
 * <WebModal title="테마" width={480} onClose={close} footer={<ModalActions action={…} />}>…</WebModal>
 */
export function WebModal({
  title,
  width,
  onClose,
  footer,
  children,
}: {
  readonly title: string
  readonly width: WebModalWidth
  readonly onClose: () => void
  /** 스크롤 밖 맨 아래의 버튼 줄 */
  readonly footer?: ReactNode
  readonly children: ReactNode
}) {
  const titleId = useId()

  return (
    <ModalFrame width={width} labelledBy={titleId} onClose={onClose} className="gap-[19px] rounded-[28px] p-[22px]">
      <div className="flex items-center gap-2.5">
        <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
          {title}
        </h2>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      <div className="-mr-4 min-h-0 overflow-y-auto pr-4">{children}</div>
      {footer}
    </ModalFrame>
  )
}
