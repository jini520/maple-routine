'use client'

import { ExternalLink, type LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Button } from '../atoms/Button'
import { IconBadge, type IconBadgeTone } from '../atoms/IconBadge'
import { IconButton } from '../atoms/IconButton'
import { ModalFrame } from './ModalFrame'

export interface NoticeAction {
  readonly label: string
  readonly onClick: () => void
  readonly busy?: boolean
  readonly disabled?: boolean
}

/** 주 버튼 아래의 글자 한 줄. 다른 동작(`danger` 면 빨강)이거나 다른 사이트로 가는 링크다 */
export type NoticeSecondary =
  | (NoticeAction & { readonly danger?: boolean; readonly href?: undefined })
  | { readonly label: string; readonly href: string }

/**
 * 묻거나 알리는 400 창. 앱의 `NoticeModal` 과 같은 모양이다. 위에서부터 아이콘 배지 · 제목 · 설명 · 내용 · 주 버튼 · 아래 글자 한
 * 줄이다.
 *
 * `onClose` 를 주면 오른쪽 위에 닫기 X 가 서고 창 밖 누르기와 Esc 로도 닫힌다. 주지 않는 창은 골라야 지나가는 창이다. 닫으면 뒤에 있는
 * 화면이 제 기능을 못 하거나, 하던 일이 끝나지 않은 채 남는다.
 *
 * @example
 * <NoticeModal icon={KeyRound} tone="accent" title="이 키로는 연결할 수 없습니다" action={{ label: '다시 입력하기', onClick: back }} onClose={back} />
 */
export function NoticeModal({
  icon,
  tone,
  title,
  description,
  content,
  action,
  secondary,
  onClose,
}: {
  /** 아이콘 배지. 저장 확인처럼 묻기만 하는 창은 두지 않는다 */
  readonly icon?: LucideIcon
  readonly tone?: IconBadgeTone
  readonly title: string
  readonly description?: string
  readonly content?: ReactNode
  readonly action: NoticeAction
  readonly secondary?: NoticeSecondary
  readonly onClose?: () => void
}) {
  const titleId = useId()
  return (
    <ModalFrame
      width={400}
      labelledBy={titleId}
      onClose={onClose}
      className="items-center gap-1.5 rounded-[24px] px-[19px] pt-[22px] pb-[13px] shadow-[0_8px_12px_rgba(0,0,0,0.18)]"
    >
      {icon === undefined ? null : <IconBadge icon={icon} tone={tone ?? 'accent'} size={48} />}
      <h2 id={titleId} className="text-center text-lg font-bold text-text">
        {title}
      </h2>
      {description === undefined ? null : <p className="text-center text-sm text-text-muted">{description}</p>}
      {content === undefined ? null : <div className="flex w-full flex-col gap-1.5">{content}</div>}
      <div className="h-3 shrink-0" />
      <Button
        variant="primary"
        onClick={action.onClick}
        busy={action.busy}
        disabled={action.disabled}
        className="h-[43px] w-full"
      >
        {action.label}
      </Button>
      {secondary === undefined ? null : <Secondary secondary={secondary} />}
      {onClose === undefined ? null : <IconButton label="닫기" icon="x" onClick={onClose} className="absolute top-3.5 right-3.5" />}
    </ModalFrame>
  )
}

function Secondary({ secondary }: { readonly secondary: NoticeSecondary }) {
  const lineClass = 'flex items-center gap-1 pt-2 pb-[5px] text-sm font-bold'
  if (secondary.href !== undefined) {
    return (
      <a href={secondary.href} target="_blank" rel="noopener noreferrer" className={`${lineClass} text-accent-ink hover:underline`}>
        {secondary.label}
        <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
      </a>
    )
  }
  return (
    <button
      type="button"
      onClick={secondary.onClick}
      disabled={secondary.disabled}
      className={`${lineClass} disabled:opacity-50 ${secondary.danger === true ? 'text-rise' : 'text-text-muted'}`}
    >
      {secondary.label}
    </button>
  )
}
