/**
 * 날짜를 고르는 달력 팝오버 organism 의 브라우저 판. 앵커 팝오버 브라우저 판에 달 이동 · 요일 · 날짜 원 · 고른 날 · `확인` 을 싣는다.
 * 날을 누르면 안에서만 칠하고 `확인` 을 눌러야 밖으로 내보내는 것은 앱과 같다
 */
import { useState } from 'react'

import {
  buildCalendarMonth,
  formatDayLabel,
  getAdjacentMonthKey,
  monthKeyOf,
  WEEKDAY_LABELS,
} from '@maple-routine/core/lib/calendar'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { CalendarPopoverProps } from '../../../src/components/organisms/CalendarPopover/CalendarPopover'
import { CALENDAR_POPOVER_WIDTH } from '../../../src/components/organisms/CalendarPopover/popover-width'
import { Pressable, View } from '../../native'
import { Button } from '../atoms/Button'
import { ChevronLeftIcon, ChevronRightIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'
import { AnchoredPopover } from '../molecules/Popover'

/**
 * 앵커 아래로 열리는 달력. 고를 수 있는 범위 밖의 날은 흐리고, 범위 밖의 달로는 넘기지 않는다
 * @example <CalendarPopover selected={dateKey} min={min} max={max} monthKey={monthKey} anchor={anchor} onChangeMonth={setMonthKey} onConfirm={confirm} onClose={close} />
 */
export function CalendarPopover(props: CalendarPopoverProps): React.JSX.Element {
  const [pending, setPending] = useState(props.selected)

  const weeks = buildCalendarMonth(props.monthKey)
  const previousMonth = getAdjacentMonthKey(props.monthKey, -1)
  const nextMonth = getAdjacentMonthKey(props.monthKey, 1)
  const canGoPrevious = previousMonth >= monthKeyOf(props.min)
  const canGoNext = nextMonth <= monthKeyOf(props.max)

  return (
    <AnchoredPopover
      testID="calendar-popover"
      ariaLabel="날짜 고르기"
      closeLabel="날짜 고르기 닫기"
      anchor={props.anchor}
      width={CALENDAR_POPOVER_WIDTH}
      onClose={props.onClose}
      className="p-3"
    >
      <View className="mb-2 flex-row items-center justify-between">
        <Pressable
          role="button"
          aria-label="지난달"
          disabled={!canGoPrevious}
          onPress={() => props.onChangeMonth(previousMonth)}
          className={canGoPrevious ? undefined : 'opacity-40'}
        >
          <ChevronLeftIcon className={`h-4 w-4 ${canGoPrevious ? 'text-text-muted' : 'text-text-disabled'}`} strokeWidth={2} aria-hidden />
        </Pressable>
        <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
          {props.monthKey.replace('-', '년 ')}월
        </Text>
        <Pressable
          role="button"
          aria-label="다음달"
          disabled={!canGoNext}
          onPress={() => props.onChangeMonth(nextMonth)}
          className={canGoNext ? undefined : 'opacity-40'}
        >
          <ChevronRightIcon className={`h-4 w-4 ${canGoNext ? 'text-text-muted' : 'text-text-disabled'}`} strokeWidth={2} aria-hidden />
        </Pressable>
      </View>

      <View className="flex-row">
        {WEEKDAY_LABELS.map((label) => (
          <Text key={label} className="flex-1 text-center text-xs text-text-muted">
            {label}
          </Text>
        ))}
      </View>

      {weeks.map((week) => (
        <View key={week[0]?.dateKey} className="flex-row">
          {week.map((day) => {
            const selectable = day.dateKey >= props.min && day.dateKey <= props.max
            const isSelected = day.dateKey === pending
            return (
              <Pressable
                key={day.dateKey}
                role="button"
                aria-label={day.dateKey}
                disabled={!selectable}
                onPress={() => setPending(day.dateKey)}
                className="h-7 flex-1 items-center justify-center"
              >
                <View className={`h-6 w-6 items-center justify-center rounded-full ${isSelected ? 'bg-primary' : ''}`}>
                  <Text
                    className={`text-xs ${isSelected ? 'font-semibold text-on-primary' : selectable ? 'text-text' : 'text-text-disabled'}`}
                    style={TABULAR_NUMS}
                  >
                    {day.day}
                  </Text>
                </View>
              </Pressable>
            )
          })}
        </View>
      ))}

      <View className="mt-2 flex-row items-center justify-between gap-2">
        <Text testID="calendar-popover-pending" className="shrink text-xs font-bold text-text" style={TABULAR_NUMS}>
          {formatDayLabel(pending)}
        </Text>
        <Button variant="soft" size="sm" aria-label="확인" busy={props.busy === true} disabled={props.busy === true} onPress={() => props.onConfirm(pending)}>
          확인
        </Button>
      </View>
    </AnchoredPopover>
  )
}
