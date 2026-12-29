import { groupBossesByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { endClockOf, remainingLabelOf } from '@maple-routine/core/features/party-appointments/agenda'
import { formatLead } from '@maple-routine/core/features/party-appointments/draft'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { Bell, Repeat, StickyNote } from 'lucide-react'

import { useFrame } from '../../frame/use-frame'
import { LIST_GROUP_COLUMNS, MID_TODAY_GROUP_COLUMNS, OccurrenceGroup } from '../molecules/OccurrenceGroup'
import type { AppointmentCharacter } from './AppointmentBossList'

/** 목록 카드(`list`)는 판 위의 넓은 카드, 보드 카드(`board`)는 요일 칸 안의 좁은 카드다 */
export type OccurrenceCardVariant = 'list' | 'board'

/**
 * 회차 카드. 목록 보기와 보드 보기가 함께 쓴다. 앱의 `OccurrenceCard` 와 같은 시각 줄 · 캐릭터 칸 · 메모다.
 *
 * 맨 위 줄이 시각이고, 오늘 아직 시작 전이면 남은 시간을 붙인다. 알림 · 반복은 시각에 딸린 정보라 같은 줄에 이어 적고, 좁은 보드 카드에서는
 * 다음 줄로 넘긴다. 그 아래에 캐릭터마다 칸 하나를 두고 메모는 맨 아래다. 끝난 회차는 흐리고, 시간표 막대를 눌러 온 카드는 잠깐 주황 바탕이다.
 *
 * 좁은 폭의 목록 카드는 앱 카드의 치수이고 캐릭터 칸을 보드 카드처럼 놓는다. 중간 폭은 캐릭터 칸의 열만 240 이다.
 *
 * @example <OccurrenceCard occurrence={occurrence} characters={characters} nowMs={nowMs} todayKey={todayKey} variant="list" onClick={open} />
 */
export function OccurrenceCard({
  occurrence,
  characters,
  nowMs,
  todayKey,
  variant,
  highlighted = false,
  onClick,
}: {
  readonly occurrence: PartyAppointmentOccurrence
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  /** 끝난 회차를 흐리게 가르고 남은 시간을 재는 지금 */
  readonly nowMs: number
  readonly todayKey: string
  readonly variant: OccurrenceCardVariant
  readonly highlighted?: boolean
  readonly onClick: () => void
}) {
  const startsAtMs = occurrence.startsAt.getTime()
  const ended = occurrence.endsAt.getTime() <= nowMs
  const remaining = occurrence.dateKey === todayKey && startsAtMs > nowMs ? remainingLabelOf(startsAtMs - nowMs) : null
  const memo = occurrence.appointment.memo
  const board = variant === 'board'
  const frame = useFrame()
  /** 폭이 좁은 카드. 요일 칸 안의 카드와 좁은 폭의 목록 카드다 */
  const narrow = board || frame === 'phone'
  const surface = highlighted ? 'bg-accent-soft' : board ? 'bg-bg' : 'bg-panel'
  return (
    <button
      type="button"
      aria-label={`${occurrence.timeKst} 스케줄 상세`}
      onClick={onClick}
      className={`flex w-full flex-col text-left transition-colors ${surface} ${ended ? 'opacity-50' : ''} ${
        board ? 'gap-2 rounded-[16px] px-1.5 py-2.5' : 'gap-2.5 rounded-[24px] px-[19px] pt-[18px] pb-[19px] phone:rounded-[20px] phone:p-3'
      }`}
    >
      <span className={`flex items-center ${board ? 'flex-wrap gap-x-[5px] gap-y-[3px]' : 'gap-[11px] phone:flex-wrap phone:gap-x-2 phone:gap-y-1'}`}>
        <span className={`font-bold whitespace-nowrap text-text tabular-nums ${board ? 'text-sm' : 'text-lg phone:text-base'}`}>
          {`${occurrence.timeKst} ~ ${endClockOf(occurrence)}`}
        </span>
        {remaining === null ? null : <span className="text-xs font-bold whitespace-nowrap text-accent-ink tabular-nums">{remaining}</span>}
        {occurrence.leadMinutes === null ? null : (
          <span className="flex items-center gap-[5px] text-xs font-bold whitespace-nowrap text-accent-ink">
            <Bell size={16} strokeWidth={2} aria-hidden="true" />
            {formatLead(occurrence.leadMinutes)}
          </span>
        )}
        {occurrence.appointment.schedule.type === 'weekly' ? (
          <span className="flex items-center gap-[5px] text-xs whitespace-nowrap text-text-muted">
            <Repeat size={16} strokeWidth={2} aria-hidden="true" />
            매주
          </span>
        ) : null}
      </span>
      <span className="flex w-full flex-wrap gap-1.5">
        {groupBossesByCharacter(occurrence.bosses).map((group) => {
          const character = characters.get(group.ocid)
          return (
            <OccurrenceGroup
              key={group.ocid}
              name={character?.name ?? ''}
              imageUrl={character?.imageUrl ?? null}
              worldKey={character?.worldKey ?? null}
              bosses={group.bosses}
              fit={narrow ? 'pair' : frame === 'mid' ? MID_TODAY_GROUP_COLUMNS : LIST_GROUP_COLUMNS}
            />
          )
        })}
      </span>
      {memo === undefined ? null : (
        <span className={`flex w-full gap-1.5 text-xs text-text-muted ${narrow ? 'items-start' : 'items-center'}`}>
          <StickyNote size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          <span className={`min-w-0 break-words ${narrow ? 'line-clamp-2' : 'truncate'}`}>{memo}</span>
        </span>
      )}
    </button>
  )
}
