import { Users } from 'lucide-react'

import { tutorialAnchor } from '../../lib/tutorial-anchor'
import { CountBadge } from '../atoms/CountBadge'

/**
 * 파티 시간 정하기 창을 여는 머리 줄 버튼. 앱의 떠 있는 `PartyTimeFab` 자리를 웹은 파티 스케줄 제목 줄에 둔다. 등록한 파티가 있을 때만
 * 부르는 쪽이 세운다.
 *
 * 오른쪽 위에 그 주에 시간을 정하지 않은 파티 수가 선다. 0 은 배지를 세우지 않고, 배지가 `9+` 여도 화면 읽기 도구는 실제 수를 읽는다.
 *
 * @example <PartyTimeButton undecided={undecidedPartyCount(parties, stored, weekStart)} onClick={open} />
 */
export function PartyTimeButton({ undecided, onClick }: { readonly undecided: number; readonly onClick: () => void }) {
  return (
    <span className="relative flex shrink-0 pt-[3px] pr-[3px]">
      <button
        {...tutorialAnchor('party-time-button')}
        type="button"
        aria-label={undecided > 0 ? `파티 시간 정하기, 시간 미정 ${undecided}개` : '파티 시간 정하기'}
        onClick={onClick}
        className="flex h-[30px] items-center gap-[5px] rounded-full bg-accent pr-[13px] pl-[11px] text-sm font-bold whitespace-nowrap text-on-accent hover:brightness-95"
      >
        <Users size={16} strokeWidth={2} aria-hidden="true" />
        시간 미정
      </button>
      {undecided > 0 ? <CountBadge count={undecided} className="absolute -top-1.5 -right-1" /> : null}
    </span>
  )
}
