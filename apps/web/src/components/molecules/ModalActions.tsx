import { ExternalLink } from 'lucide-react'

import { Button } from '../atoms/Button'

/** 창 아래 버튼 하나의 할 일 */
export interface ModalAction {
  readonly label: string
  readonly onClick: () => void
  readonly busy?: boolean
  readonly disabled?: boolean
}

/** 주 버튼 아래의 글자 한 줄. 다른 동작(`danger` 면 빨강)이거나 다른 사이트로 가는 링크다 */
export type ModalSecondary =
  | (ModalAction & { readonly danger?: boolean; readonly href?: undefined })
  | { readonly label: string; readonly href: string }

/**
 * 주 버튼 아래 글자 한 줄. 알림 창(`NoticeModal`)과 제목 창의 버튼 줄(`ModalActions`)이 같은 줄을 쓴다.
 *
 * @example <ModalSecondaryLine secondary={{ label: '삭제', onClick: remove, danger: true }} />
 */
export function ModalSecondaryLine({ secondary }: { readonly secondary: ModalSecondary }) {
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
      disabled={secondary.disabled === true || secondary.busy === true}
      aria-busy={secondary.busy}
      className={`${lineClass} disabled:cursor-default disabled:opacity-50 ${secondary.danger === true ? 'text-rise' : 'text-text-muted'}`}
    >
      {secondary.label}
    </button>
  )
}

/**
 * 제목 창(`WebModal`) 아래의 버튼 줄. 창 폭의 주 버튼과 그 아래 글자 한 줄이다. 되돌릴 수 없는 일은 주 버튼을 `취소` 로 두고 그 일을
 * 빨간 글자로 내린다. 안전한 쪽을 채운 버튼이 가리키게 하려는 것이다.
 *
 * @example <ModalActions action={{ label: '적용', onClick: apply, disabled: unchanged }} secondary={{ label: '취소', onClick: close }} />
 */
export function ModalActions({ action, secondary }: { readonly action: ModalAction; readonly secondary?: ModalSecondary }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <Button variant="primary" onClick={action.onClick} busy={action.busy} disabled={action.disabled} className="h-[43px] w-full">
        {action.label}
      </Button>
      {secondary === undefined ? null : <ModalSecondaryLine secondary={secondary} />}
    </div>
  )
}
