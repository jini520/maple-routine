'use client'

import { partyCharacterNames, partyRowsInWeek, partyWeekStartOf } from '@maple-routine/core/features/party-appointments/parties'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { Users } from 'lucide-react'
import { useId } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useNowMs } from '../../lib/use-now'
import { IconButton } from '../atoms/IconButton'
import { EmptyState } from '../molecules/EmptyState'
import { PartyTimeRow } from '../molecules/PartyTimeRow'
import { PeriodStepper } from '../molecules/PeriodStepper'
import type { AppointmentCharacter } from './AppointmentBossList'
import type { AppointmentModalParty } from './AppointmentModal'
import { ModalFrame } from './ModalFrame'
import { PageTitleRow } from './PageTitleRow'

const TITLE = '파티 시간 정하기'

/** 이번 주를 다시 세는 간격 */
const NOW_TICK_MS = 60_000

/**
 * 파티 시간 정하기 창(480). 앱의 `PartyTimeScreen` 을 창에 옮긴 것이다. 매주 시간을 정하는 파티를 한 줄씩 늘어놓고, 누르면 부르는 쪽이 그
 * 파티의 시간 정하기 창을 연다. 지난 주의 시간은 고칠 수 없어 이번 주보다 앞으로는 가지 않는다. 파티가 없으면 빈 상태를
 * 보인다.
 *
 * 보는 주는 부르는 쪽이 든다. 시간 정하기 창을 여는 동안 이 창이 내려가도 돌아왔을 때 보던 주다.
 *
 * 좁은 폭에서는 창이 아니라 본문 자리에 서는 페이지다. 본문을 숨기고 방문 기록을 더하는 것은 배선이 한다.
 *
 * @example <PartyTimeModal parties={parties} stored={stored} characters={characters} weekStart={week} onChangeWeek={setWeek} onSelect={openTime} onClose={close} />
 */
export function PartyTimeModal({
  parties,
  stored,
  characters,
  weekStart: viewed,
  onChangeWeek,
  onSelect,
  onClose,
}: {
  /** 화면이 보는 파티. 읽기 전이면 `null`. 빈 목록으로 그리면 파티가 있는 사람에게 빈 상태가 잠깐 보인다 */
  readonly parties: readonly Party[] | null
  /** 저장된 그대로의 스케줄 */
  readonly stored: readonly PartyAppointment[]
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly weekStart: string
  readonly onChangeWeek: (weekStart: string) => void
  readonly onSelect: (target: AppointmentModalParty) => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  const page = useFrame() === 'phone'
  const now = new Date(useNowMs(NOW_TICK_MS))
  const todayKey = getCurrentKstDateKey(now)
  // 열어 둔 채 목요일을 넘기면 보던 주가 지난 주가 된다. 그때도 이번 주로 옮긴다.
  const weekStart = partyWeekStartOf(viewed, todayKey)
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, now)
  const nameOf = (ocid: string) => characters.get(ocid)?.name ?? ''

  const stepper = (
    <div className="flex justify-center">
      <PeriodStepper
        size="sm"
        primary={periodLabel.primary}
        secondary={periodLabel.secondary}
        prev={{
          label: '이전 주',
          disabled: weekStart <= resetWeekStartOf(todayKey),
          onClick: () => onChangeWeek(shiftDateKey(weekStart, -7)),
        }}
        next={{ label: '다음 주', onClick: () => onChangeWeek(shiftDateKey(weekStart, 7)) }}
      />
    </div>
  )
  const rows =
    parties?.length === 0 ? (
      <EmptyState
        icon={Users}
        title="매주 시간을 정하는 파티가 없어요"
        description="매주 반복에서 ‘매주 시간 정하기’를 켜 보세요"
        surface={page ? 'panel' : 'field'}
      />
    ) : (
      partyRowsInWeek(parties ?? [], stored, weekStart, nameOf).map(({ party, occurrence }) => (
        <PartyTimeRow
          key={party.id}
          party={party}
          characterNames={partyCharacterNames(party, nameOf)}
          occurrence={occurrence}
          onClick={() => onSelect({ party, occurrence, weekStart })}
        />
      ))
    )

  if (page) {
    return (
      <div className="flex flex-col gap-4 px-4">
        <PageTitleRow title={TITLE} faq={null} onBack={onClose} />
        {stepper}
        <div className="flex flex-col gap-1.5">{rows}</div>
      </div>
    )
  }
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="h-[558px] gap-4 rounded-[28px] p-[22px]">
      <div className="flex items-center gap-[5px]">
        <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
          {TITLE}
        </h2>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      {stepper}
      <div className="-mx-[22px] flex min-h-0 flex-col gap-1.5 overflow-y-auto px-[22px]">{rows}</div>
    </ModalFrame>
  )
}
