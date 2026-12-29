/**
 * 파티 스케줄 보드 보기의 브라우저 판. 요일 일곱 열(목 → 수)을 가로로 넘긴다. 앱의 가로 `ScrollView` 자리에 가로로 넘치는 상자를 두고,
 * 앱처럼 오늘 열이 왼쪽에 오고 앞 열이 조금 비치게 굴려 둔다. 태블릿은 본문 좌우의 여백 밖 화면 끝까지 넘긴다. 다른 열로 넘긴 장면은 브라우저 판에만 있는 `initialDateKey` 로 그린다
 */
import { useLayoutEffect, useRef } from 'react'

import type { TimelineDay, TimelineTone } from '@maple-routine/core/features/party-appointments/timeline'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'

import type { AppointmentBoardProps } from '../../../src/app/party-appointments/AppointmentBoard'
import { boardLaneWidthOf, LANE_GAP, LEFT_PEEK, SIDE_PADDING } from '../../../src/app/party-appointments/board-metrics'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { CalendarClockIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { OccurrenceCard } from './OccurrenceCard'

export type { AppointmentBoardProps } from '../../../src/app/party-appointments/AppointmentBoard'

const STRIP_TONE_CLASS: Record<TimelineTone, string> = {
  accent: 'bg-primary',
  normal: 'bg-border-strong',
  ended: 'bg-border-strong opacity-50',
}

function percent(fraction: number): `${number}%` {
  return `${fraction * 100}%`
}

/** 그 날 시작한 회차. 자정을 넘어 이어진 부분은 막대로만 서고 카드는 시작한 날에만 있다 */
function startedOn(day: TimelineDay): PartyAppointmentOccurrence[] {
  return day.segments.filter((segment) => segment.occurrence.dateKey === day.dateKey).map((segment) => segment.occurrence)
}

function LaneStrip(props: { day: TimelineDay }): React.JSX.Element {
  return (
    <View testID="board-strip" className="relative mx-1.5 mb-0.5 h-3 rounded-full bg-control-track">
      {props.day.segments.map((segment) => (
        <View
          key={`${segment.key}:${segment.from}`}
          testID="board-strip-bar"
          style={{ left: percent(segment.from), width: percent(segment.to - segment.from), minWidth: 3 }}
          className={`absolute bottom-0.5 top-0.5 rounded-full ${STRIP_TONE_CLASS[segment.tone]}`}
        />
      ))}
      {props.day.nowAt !== null && (
        <View
          testID="board-strip-now"
          style={{ left: percent(props.day.nowAt) }}
          className="absolute -bottom-0.5 -top-0.5 -ml-px w-0.5 rounded-full bg-primary"
        />
      )}
    </View>
  )
}

function Lane(props: AppointmentBoardProps & { day: TimelineDay; width: number }): React.JSX.Element {
  const { day } = props
  const today = day.dateKey === props.todayKey
  const occurrences = startedOn(day)
  const date = new Date(`${day.dateKey}T00:00:00Z`)
  return (
    <View
      testID="board-lane"
      style={{ width: props.width }}
      className={`shrink-0 gap-1.5 rounded-2xl p-1.5 ${today ? 'bg-primary-tint' : 'bg-control-track'}`}
    >
      <View className="flex-row items-center gap-1 px-1.5 pb-0.5 pt-1">
        <Text className="text-sm font-bold text-text">{WEEKDAY_LABELS[date.getUTCDay()]}</Text>
        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
          {date.getUTCMonth() + 1}/{date.getUTCDate()}
        </Text>
        {today && (
          <View className="ml-0.5 rounded-full bg-primary px-1.5">
            <Text className="text-10 font-bold text-on-primary">오늘</Text>
          </View>
        )}
        {occurrences.length > 0 && (
          <Text className="ml-auto text-11 text-text-muted" style={TABULAR_NUMS}>
            {occurrences.length}개
          </Text>
        )}
      </View>
      <LaneStrip day={day} />
      {occurrences.length === 0 ? (
        <Text className="py-5 text-center text-xs text-text-muted">스케줄 없음</Text>
      ) : (
        occurrences.map((occurrence) => (
          <OccurrenceCard
            key={`${occurrence.appointment.id}:${occurrence.dateKey}`}
            occurrence={occurrence}
            characters={props.characters}
            nowMs={props.nowMs}
            todayKey={props.todayKey}
            compact
            onPress={() => props.onPressOccurrence(occurrence)}
          />
        ))
      )}
    </View>
  )
}

/**
 * 보드 보기. `initialScrollX` 를 주면 오늘 열 대신 그만큼 가로로 굴린 자리에서 연다
 * @example <AppointmentBoard {...props} initialScrollX={600} />
 */
export function AppointmentBoard(props: AppointmentBoardProps & { initialScrollX?: number }): React.JSX.Element {
  const layout = useDesignLayout()
  const laneWidth = boardLaneWidthOf(layout.contentWidthPx)
  const outsetPx = isTabletLayout(layout) ? layout.bodyInsetPx : 0
  const scroller = useRef<HTMLDivElement>(null)
  const todayIndex = props.days.findIndex((day) => day.dateKey === props.todayKey)
  const startX = props.initialScrollX ?? (todayIndex <= 0 ? 0 : todayIndex * (laneWidth + LANE_GAP) - LEFT_PEEK)
  useLayoutEffect(() => {
    if (scroller.current !== null) scroller.current.scrollLeft = startX
  }, [startX])

  if (props.days.every((day) => startedOn(day).length === 0)) {
    return (
      <View className="px-4">
        <EmptyState
          icon={CalendarClockIcon}
          title={`${props.weekLabel} 파티 스케줄이 없어요`}
          description="파티 보스 스케줄을 적어 두면 시작 전에 알려 드려요"
        />
      </View>
    )
  }
  return (
    <div ref={scroller} data-testid="board-scroll" className="rn-view" style={{ overflowX: 'auto', ...(outsetPx > 0 && { marginLeft: -outsetPx, marginRight: -outsetPx }) }}>
      <View className="flex-row items-start self-start" style={{ paddingHorizontal: SIDE_PADDING + outsetPx, gap: LANE_GAP }}>
        {props.days.map((day) => (
          <Lane key={day.dateKey} {...props} day={day} width={laneWidth} />
        ))}
      </View>
    </div>
  )
}
