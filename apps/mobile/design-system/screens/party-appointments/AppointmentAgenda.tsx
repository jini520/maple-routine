/**
 * 목록 보기 요일별 목록의 브라우저 판. 스케줄이 있는 날만 요일 머리를 세우고 그 아래에 회차 카드를 시작 순으로 쌓는다. 그 주에
 * 스케줄이 없으면 빈 상태를 둔다. 캔버스는 한 장면이라 카드의 자리를 재지 않는다
 */
import { occurrenceKeyOf } from '@maple-routine/core/features/party-appointments/timeline'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'

import type { AppointmentAgendaProps } from '../../../src/app/party-appointments/AppointmentAgenda'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { CalendarClockIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { OccurrenceCard } from './OccurrenceCard'

export type { AppointmentAgendaProps } from '../../../src/app/party-appointments/AppointmentAgenda'

function DayHeader(props: { dateKey: string; today: boolean }): React.JSX.Element {
  const date = new Date(`${props.dateKey}T00:00:00Z`)
  return (
    <View className="flex-row items-center gap-1">
      <Text className="text-sm font-bold text-text">{WEEKDAY_LABELS[date.getUTCDay()]}</Text>
      <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
        {date.getUTCMonth() + 1}/{date.getUTCDate()}
      </Text>
      {props.today && (
        <View className="ml-0.5 rounded-full bg-primary px-1.5">
          <Text className="text-10 font-bold text-on-primary">오늘</Text>
        </View>
      )}
    </View>
  )
}

export function AppointmentAgenda(props: AppointmentAgendaProps): React.JSX.Element {
  if (props.days.length === 0) {
    return (
      <EmptyState
        icon={CalendarClockIcon}
        title={`${props.weekLabel} 파티 스케줄이 없어요`}
        description="파티 보스 스케줄을 적어 두면 시작 전에 알려 드려요"
      />
    )
  }
  return (
    <View className="gap-4">
      {props.days.map((day) => (
        <View key={day.dateKey} className="gap-2">
          <DayHeader dateKey={day.dateKey} today={day.dateKey === props.todayKey} />
          {day.occurrences.map((occurrence) => {
            const key = occurrenceKeyOf(occurrence)
            return (
              <OccurrenceCard
                key={key}
                occurrence={occurrence}
                characters={props.characters}
                nowMs={props.nowMs}
                todayKey={props.todayKey}
                highlighted={props.highlightedKey === key}
                onPress={() => props.onPressOccurrence(occurrence)}
              />
            )
          })}
        </View>
      ))}
    </View>
  )
}
