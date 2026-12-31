import type { ReactNode } from 'react'

import { CountBadge } from './CountBadge'

/** 떠 있는 단추의 원. 앱의 떠 있는 단추와 같은 지름 56 이다 */
export const FLOATING_BUTTON_SHAPE =
  'flex size-14 items-center justify-center rounded-full bg-accent text-on-accent drop-shadow-[0_4px_12px_rgba(4,1,0,0.23)] hover:brightness-105'

/** 떠 있는 단추 안의 아이콘 */
export const FLOATING_BUTTON_ICON = { size: 24, strokeWidth: 2.2, 'aria-hidden': true } as const

/**
 * 폭 1024 미만의 페이지에서 오른쪽 아래에 떠 있는 단추. 모달 · ＋ 를 펼친 막보다 아래다.
 *
 * `data-fab` 표시를 보고 `globals.css` 가 문서 끝에 여백을 둔다. 여백이 없으면 끝까지 내려도 footer 끝이 단추에 가린다.
 *
 * @param props.label 화면 읽기 도구가 읽는 이름. 배지의 수는 여기에 적는다
 * @param props.upper 같은 자리에 ＋ 가 있어 그 위에 서는가
 * @param props.count 배지의 수. 0 이면 배지가 없다
 * @example <FloatingButton label="아이템 넣기" onClick={openAdd}><Plus {...FLOATING_BUTTON_ICON} /></FloatingButton>
 */
export function FloatingButton({
  label,
  upper = false,
  count = 0,
  onClick,
  children,
}: {
  readonly label: string
  readonly upper?: boolean
  readonly count?: number
  readonly onClick: () => void
  readonly children: ReactNode
}) {
  return (
    <div data-fab={upper ? 'upper' : ''} className={`fixed right-[calc(1.5rem+var(--scrollbar-gap))] z-30 ${upper ? 'bottom-[92px]' : 'bottom-6'}`}>
      <button type="button" aria-label={label} onClick={onClick} className={FLOATING_BUTTON_SHAPE}>
        {children}
      </button>
      {count > 0 ? <CountBadge count={count} className="absolute top-0 right-0" /> : null}
    </div>
  )
}
