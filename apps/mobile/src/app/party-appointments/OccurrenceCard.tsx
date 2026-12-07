/**
 * 회차 카드. 목록 보기와 보드 보기가 함께 쓴다. today 의 다음 파티 스케줄 위젯과 같은 시각 줄 · 캐릭터 칸 · 메모다.
 *
 * 맨 위 줄이 시각이고, 오늘 아직 시작 전이면 남은 시간을 붙인다. 알림 · 반복은 시각에 딸린 정보라 같은 줄에 이어 적고, 좁은
 * 카드에서는 다음 줄로 넘긴다. 그 아래에 캐릭터마다 칸 하나를 두고, 메모는 맨 아래에 두 줄까지다. 보드 열에서는 좌우 안쪽
 * 여백을 좁히고 작은 캐릭터 칸을 쓴다.
 */
import { Pressable, View } from 'react-native'

import { StickyNoteIcon, Text } from '../../components/atoms'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { endClockOf, remainingLabelOf } from '@maple-routine/core/features/party-appointments/agenda'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { OccurrenceCharacterCells } from './OccurrenceCharacterCells'
import { occurrenceCharactersOf, type OccurrenceCharacterInfo } from './occurrence-characters'
import { OccurrenceExtras } from './OccurrenceExtras'

export interface OccurrenceCardProps {
  occurrence: PartyAppointmentOccurrence
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  characters: ReadonlyMap<string, OccurrenceCharacterInfo>
  /** 끝난 회차를 흐리게 가르고 남은 시간을 재는 지금 */
  nowMs: number
  todayKey: string
  /** 시간표 막대를 눌러 이 카드로 왔을 때 잠깐 켠다 */
  highlighted?: boolean
  /** 좌우 안쪽 여백을 12 에서 6 으로 줄이고 작은 캐릭터 칸을 쓴다. 좁은 보드 열용 */
  compact?: boolean
  onPress: () => void
}

/**
 * 시각 줄. 시각과 `~ 종료` 에 남은 시간을 붙이고, 알림 · 반복을 8 띄워 이어 적는다. 좁으면 알림 · 반복이 다음 줄로 넘어간다.
 */
export function OccurrenceTimeRow(props: {
  testID: string
  timeKst: string
  /** 종료 시각 글자. 자정을 넘어도 시계 그대로(`00:30`) */
  endClock: string
  /** 오늘 시작 전인 회차의 남은 시간. 없으면 안 붙인다 */
  remaining?: string
  leadMinutes: number | null
  repeats: boolean
}): React.JSX.Element {
  return (
    <View testID={props.testID} className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
      <View className="flex-row items-baseline">
        <Text className="text-base font-bold text-text" style={TABULAR_NUMS}>
          {props.timeKst}
        </Text>
        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
          {` ~ ${props.endClock}${props.remaining === undefined ? '' : ' '}`}
        </Text>
        {props.remaining !== undefined && (
          <Text className="text-11 font-bold text-primary-ink" style={TABULAR_NUMS}>
            {props.remaining}
          </Text>
        )}
      </View>
      <OccurrenceExtras leadMinutes={props.leadMinutes} repeats={props.repeats} />
    </View>
  )
}

/** 메모 줄. 아이콘과 두 줄까지의 글자 */
export function OccurrenceMemo(props: { memo: string; testID?: string }): React.JSX.Element {
  return (
    <View className="flex-row items-start gap-1.5">
      <StickyNoteIcon className="mt-0.5 h-[13px] w-[13px] text-text-muted" strokeWidth={2} aria-hidden />
      <Text testID={props.testID} numberOfLines={2} className="flex-1 text-xs text-text">
        {props.memo}
      </Text>
    </View>
  )
}

export function OccurrenceCard(props: OccurrenceCardProps): React.JSX.Element {
  const { occurrence } = props
  const startsAtMs = occurrence.startsAt.getTime()
  const ended = occurrence.endsAt.getTime() <= props.nowMs
  const upcomingToday = occurrence.dateKey === props.todayKey && startsAtMs > props.nowMs
  const memo = occurrence.appointment.memo
  return (
    <Pressable
      testID="occurrence-card"
      role="button"
      aria-label={`${occurrence.timeKst} 스케줄 상세`}
      onPress={props.onPress}
      // 누르는 동안 흐리게 하지 않는다. 카드 하나가 통째로 흐려지면 다른 카드와 따로 논다.
      className={`gap-2 rounded-[14px] ${props.compact === true ? 'px-1.5 py-3' : 'p-3'} ${
        props.highlighted === true ? 'bg-primary-tint' : 'bg-surface'
      } ${ended ? 'opacity-50' : ''}`}
    >
      <OccurrenceTimeRow
        testID="occurrence-card-time-row"
        timeKst={occurrence.timeKst}
        endClock={endClockOf(occurrence)}
        remaining={upcomingToday ? remainingLabelOf(startsAtMs - props.nowMs) : undefined}
        leadMinutes={occurrence.leadMinutes}
        repeats={occurrence.appointment.schedule.type === 'weekly'}
      />
      <OccurrenceCharacterCells
        characters={occurrenceCharactersOf(occurrence.bosses, props.characters)}
        compact={props.compact}
      />
      {memo !== undefined && <OccurrenceMemo memo={memo} testID="occurrence-card-memo" />}
    </Pressable>
  )
}
