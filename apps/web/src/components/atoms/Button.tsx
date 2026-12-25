import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import type { ReactNode } from 'react'

import { tutorialAnchor } from '../../lib/tutorial-anchor'
import { Spinner } from './Spinner'

/** 버튼의 무게. 주 버튼은 한 창에 하나다 */
export type ButtonVariant = 'primary' | 'tint' | 'danger'

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent',
  tint: 'bg-accent-soft text-accent-ink',
  danger: 'text-rise',
}

/**
 * 알약 버튼. `primary` 는 창 바닥의 주 버튼이고, `tint` 는 넥슨 로그인보다 가벼워야 하는 키 확인처럼 옅은 바탕이며, `danger` 는
 * 바탕 없는 빨간 글자(삭제)다.
 *
 * `busy` 면 글자 대신 스피너를 그리고 누를 수 없다. 글자를 지우면 버튼 폭이 바뀌어 옆이 흔들려서, 글자는 숨기기만 하고 자리를 둔다.
 *
 * @example
 * <Button variant="primary" onClick={next} className="w-full">계속하기</Button>
 */
export function Button({
  variant,
  onClick,
  disabled = false,
  busy = false,
  className = '',
  guide = null,
  children,
}: {
  readonly variant: ButtonVariant
  readonly onClick: () => void
  readonly disabled?: boolean
  readonly busy?: boolean
  readonly className?: string
  /** 튜토리얼이 이 버튼을 가리키는 이름 */
  readonly guide?: TutorialAnchor | null
  readonly children: ReactNode
}) {
  return (
    <button
      {...tutorialAnchor(guide)}
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`relative flex items-center justify-center rounded-full px-[19px] py-2.5 text-base font-bold ${
        disabled && !busy ? 'opacity-50' : ''
      } ${VARIANT_CLASS[variant]} ${className}`}
    >
      <span className={busy ? 'invisible' : undefined}>{children}</span>
      {busy ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size={16} inButton />
        </span>
      ) : null}
    </button>
  )
}
