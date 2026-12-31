'use client'

import { Users } from 'lucide-react'

import { useFrame } from '../../frame/use-frame'
import { CountBadge } from '../atoms/CountBadge'
import { FLOATING_BUTTON_ICON, FloatingButton } from '../atoms/FloatingButton'

/**
 * 파티 시간 정하기 창을 여는 버튼. 1024 미만은 앱의 `PartyTimeFab` 처럼 ＋ 위에 떠 있고, 넓은 폭은 파티 스케줄 제목 줄의 글자 버튼이다.
 * 등록한 파티가 없어도 선다.
 *
 * 오른쪽 위에 그 주에 시간을 정하지 않은 파티 수가 선다. 0 은 배지를 세우지 않고, 배지가 `9+` 여도 화면 읽기 도구는 실제 수를 읽는다.
 *
 * @example <PartyTimeButton undecided={undecidedPartyCount(parties, stored, weekStart)} onClick={open} />
 */
export function PartyTimeButton({ undecided, onClick }: { readonly undecided: number; readonly onClick: () => void }) {
  const label = undecided > 0 ? `파티 시간 정하기, 시간 미정 ${undecided}개` : '파티 시간 정하기'
  if (useFrame() !== 'wide') {
    return (
      <FloatingButton label={label} upper count={undecided} onClick={onClick}>
        <Users {...FLOATING_BUTTON_ICON} />
      </FloatingButton>
    )
  }
  return (
    <span className="relative flex shrink-0 pt-[3px] pr-[3px]">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="flex h-[30px] items-center gap-[5px] rounded-full bg-accent pr-[13px] pl-[11px] text-sm font-semibold whitespace-nowrap text-on-accent hover:brightness-95"
      >
        <Users size={16} strokeWidth={2} aria-hidden="true" />
        시간 미정
      </button>
      {undecided > 0 ? <CountBadge count={undecided} className="absolute -top-1.5 -right-1" /> : null}
    </span>
  )
}
