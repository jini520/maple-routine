'use client'

import {
  partyBossNames,
  partyCharacterNames,
  partyRowsInWeek,
  partyTimeLabel,
  partyWeekStartOf,
  type PartyRow,
} from '@maple-routine/core/features/party-appointments/parties'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { Plus } from 'lucide-react'
import { useId } from 'react'

import { useNowMs } from '../../lib/use-now'
import { IconButton } from '../atoms/IconButton'
import { BossRingPortrait } from '../molecules/BossRingPortrait'
import { PeriodStepper } from '../molecules/PeriodStepper'
import type { AppointmentCharacter } from './AppointmentBossList'
import type { AppointmentModalParty } from './AppointmentModal'
import { ModalFrame } from './ModalFrame'

/** 이번 주를 다시 세는 간격 */
const NOW_TICK_MS = 60_000

/** 줄 오른쪽 끝. 정한 시간은 색 칸, 시간 미정은 누를 것을 적은 글자다 */
function TimePill({ occurrence }: { readonly occurrence: PartyRow['occurrence'] }) {
  if (occurrence === null) {
    return (
      <span className="flex h-[26px] shrink-0 items-center gap-0.5 pr-[3px] pl-1.5 text-xs font-bold text-accent-ink">
        <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
        시간 정하기
      </span>
    )
  }
  return (
    <span className="flex h-[26px] shrink-0 items-center rounded-full bg-accent-soft px-2.5 text-xs font-bold text-accent-ink tabular-nums">
      {partyTimeLabel(occurrence)}
    </span>
  )
}

/**
 * 파티 시간 정하기 창(480). 앱의 `PartyTimeScreen` 을 창에 옮긴 것이다. 매주 시간을 정하는 파티를 한 줄씩 늘어놓고, 누르면 부르는 쪽이 그
 * 파티의 시간 정하기 창을 연다. 지난 주의 시간은 고칠 수 없어 이번 주보다 앞으로는 가지 않는다.
 *
 * 보는 주는 부르는 쪽이 든다. 시간 정하기 창을 여는 동안 이 창이 내려가도 돌아왔을 때 보던 주다.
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
  /** 화면이 보는 파티 */
  readonly parties: readonly Party[]
  /** 저장된 그대로의 스케줄 */
  readonly stored: readonly PartyAppointment[]
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly weekStart: string
  readonly onChangeWeek: (weekStart: string) => void
  readonly onSelect: (target: AppointmentModalParty) => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  const now = new Date(useNowMs(NOW_TICK_MS))
  const todayKey = getCurrentKstDateKey(now)
  // 열어 둔 채 목요일을 넘기면 보던 주가 지난 주가 된다. 그때도 이번 주로 옮긴다.
  const weekStart = partyWeekStartOf(viewed, todayKey)
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, now)
  const nameOf = (ocid: string) => characters.get(ocid)?.name ?? ''

  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="h-[558px] gap-4 rounded-[28px] p-[22px]">
      <div className="flex items-center gap-[5px]">
        <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
          파티 시간 정하기
        </h2>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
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
      <div className="-mx-[22px] flex min-h-0 flex-col gap-1.5 overflow-y-auto px-[22px]">
        {partyRowsInWeek(parties, stored, weekStart, nameOf).map(({ party, occurrence }) => {
          const first = party.bosses[0]!
          return (
            <button
              key={party.id}
              type="button"
              onClick={() => onSelect({ party, occurrence, weekStart })}
              className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-[10px] bg-field px-2.5 py-2 text-left hover:bg-hover"
            >
              <BossRingPortrait
                portraitAssetId={bossPortraitAssetIdOf(first.bossKey)}
                label={partyBossNames(party)}
                difficulty={first.difficulty as BossDifficulty}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="truncate text-sm font-bold text-text">{partyBossNames(party)}</span>
                <span className="truncate text-xs text-text-muted">{partyCharacterNames(party, nameOf)}</span>
              </span>
              <TimePill occurrence={occurrence} />
            </button>
          )
        })}
      </div>
    </ModalFrame>
  )
}
