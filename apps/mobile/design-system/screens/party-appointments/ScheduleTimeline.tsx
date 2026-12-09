/**
 * 목록 보기 위 시간표 카드의 브라우저 판. 가로축이 0 ~ 24시인 줄에 회차를 막대로 그린다.
 *
 * 처음에는 오늘 한 줄로 접혀 있고, 펼친 장면은 브라우저 판에만 있는 `initialExpanded` 로 그린다. 오늘이 없는 다른 주는 접을 줄이
 * 없어 펼친 채로 보인다. 캔버스는 한 장면이라 막대를 눌러도 카드로 가지 않는다
 */
import { useState } from 'react'

import type { TimelineDay, TimelineTone } from '@maple-routine/core/features/party-appointments/timeline'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'

import type { ScheduleTimelineProps } from '../../../src/app/party-appointments/ScheduleTimeline'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { Pressable, View } from '../../native'
import { ChevronDownIcon, ChevronUpIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'

export type { ScheduleTimelineProps } from '../../../src/app/party-appointments/ScheduleTimeline'

/** 눈금 글자를 적는 시. 그 사이는 3시간마다 바탕을 번갈아 칠한다 */
const HOUR_LABELS = [0, 6, 12, 18] as const
const BANDS = [3, 9, 15, 21] as const

const BAR_TONE_CLASS: Record<TimelineTone, string> = {
  accent: 'bg-primary',
  normal: 'bg-border-strong',
  ended: 'bg-border-strong opacity-50',
}

function percent(fraction: number): `${number}%` {
  return `${fraction * 100}%`
}

function DayLabel(props: { dateKey: string; today: boolean }): React.JSX.Element {
  const date = new Date(`${props.dateKey}T00:00:00Z`)
  return (
    <View className="h-[30px] flex-row items-center gap-0.5">
      <Text className={`text-xs font-bold ${props.today ? 'text-primary-ink' : 'text-text'}`}>
        {WEEKDAY_LABELS[date.getUTCDay()]}
      </Text>
      <Text className="text-10 text-text-muted" style={TABULAR_NUMS}>
        {date.getUTCDate()}
      </Text>
    </View>
  )
}

function TimelineRow(props: { day: TimelineDay; today: boolean }): React.JSX.Element {
  return (
    <View
      testID="timeline-row"
      className={`relative h-[30px] rounded-lg ${props.today ? 'bg-primary-tint' : 'bg-control-track'}`}
    >
      {/* 오늘 줄의 바탕은 불투명해서 카드에 깐 띠를 가린다. 그 줄에만 띠를 다시 그린다 */}
      {props.today &&
        BANDS.map((hour) => (
          <View
            key={hour}
            testID="timeline-row-band"
            style={{ left: percent(hour / 24), width: percent(3 / 24) }}
            className="absolute bottom-0 top-0 rounded-md bg-control-track"
          />
        ))}
      {props.day.segments.map((segment) => (
        <View
          key={`${segment.key}:${segment.from}`}
          testID="timeline-bar"
          style={{ left: percent(segment.from), width: percent(segment.to - segment.from), minWidth: 3 }}
          className={`absolute bottom-[5px] top-[5px] rounded-md ${BAR_TONE_CLASS[segment.tone]}`}
        />
      ))}
      {props.day.nowAt !== null && (
        <View
          testID="timeline-now"
          style={{ left: percent(props.day.nowAt) }}
          className="absolute -bottom-0.5 -top-0.5 -ml-px w-0.5 rounded-full bg-primary"
        />
      )}
    </View>
  )
}

/**
 * 시간표 카드. `initialExpanded` 면 요일 일곱 줄로 펼친 장면이다
 * @example <ScheduleTimeline days={timeline} todayKey="2026-11-26" onPressSegment={noop} initialExpanded />
 */
export function ScheduleTimeline(props: ScheduleTimelineProps & { initialExpanded?: boolean }): React.JSX.Element {
  const [expanded, setExpanded] = useState(props.initialExpanded === true)
  const todayDay = props.days.find((day) => day.dateKey === props.todayKey)
  const collapsible = todayDay !== undefined
  const shown = collapsible && !expanded ? [todayDay] : props.days
  const weekly = shown.length > 1

  return (
    <View testID="schedule-timeline" className="gap-1.5 rounded-[14px] bg-surface p-2.5">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-bold text-text">{weekly ? '주간 시간표' : '오늘 시간표'}</Text>
        {collapsible && (
          <Pressable
            role="button"
            aria-label={expanded ? '주간 시간표 접기' : '주간 시간표 펼치기'}
            onPress={() => setExpanded((open) => !open)}
            className="flex-row items-center gap-0.5"
          >
            <Text className="text-xs font-semibold text-text-muted">{expanded ? '오늘만' : '주간'}</Text>
            {expanded ? (
              <ChevronUpIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden />
            ) : (
              <ChevronDownIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden />
            )}
          </Pressable>
        )}
      </View>
      <View className="flex-row">
        <View className="w-10 gap-1 pt-5">
          {shown.map((day) => (
            <DayLabel key={day.dateKey} dateKey={day.dateKey} today={day.dateKey === props.todayKey} />
          ))}
        </View>
        <View className="relative flex-1">
          {BANDS.map((hour) => (
            <View
              key={hour}
              testID="timeline-band"
              style={{ left: percent(hour / 24), width: percent(3 / 24) }}
              className="absolute bottom-0 top-0 rounded-md bg-control-track"
            />
          ))}
          <View className="h-5">
            {HOUR_LABELS.map((hour) => (
              <Text key={hour} style={[TABULAR_NUMS, { left: percent(hour / 24) }]} className="absolute top-0 text-10 text-text-muted">
                {hour}
              </Text>
            ))}
          </View>
          <View className="gap-1">
            {shown.map((day) => (
              <TimelineRow key={day.dateKey} day={day} today={day.dateKey === props.todayKey} />
            ))}
          </View>
        </View>
      </View>
    </View>
  )
}
