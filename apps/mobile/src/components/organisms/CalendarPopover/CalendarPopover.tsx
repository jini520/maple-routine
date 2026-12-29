/**
 * 날짜를 고르는 달력 팝오버. `DateSelect` 를 누르면 그 아래로 열린다.
 *
 * 상자는 다른 팝오버와 같다(폭 248 · 반경 12 · 테두리 없음 · 꼬리 · 그림자). 칸의 생김새는 가계부 캘린더와 같다.
 * 고른 날은 채운 원이다. 같은 앱에서 날짜를 고르는 두 자리가 다르게 생기면 안 된다.
 *
 * 날을 눌러도 안에서만 칠하고, `확인` 을 눌러야 밖으로 내보낸다. 바깥을 누르면 고른 것을 버린다.
 * 시각 팝오버(`TimePopover`)와 같은 규칙이다. 한 시트에 날짜 칸과 시각 칸이 나란히 서므로 반영 방식이 갈리면 안 된다.
 * 바닥 줄 왼쪽의 고른 날이 `확인` 으로 무엇이 들어가는지 말한다. 버튼을 옅게 두어 채운 색은 고른 날 하나에만 남긴다.
 *
 * **고를 수 있는 범위를 받는다.** 그 밖의 날은 흐리고 눌러도 안 고른다. 범위 밖으로 나가는 달
 * 이동도 막는다 - 갈 수 없는 달을 열어 두면 빈 달력을 보고 왜 못 고르는지를 화면이 설명해야 한다.
 */
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { Button, ChevronLeftIcon, ChevronRightIcon, Text } from '../../atoms'
import { AnchoredPopover } from '../../molecules/Popover/Popover'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import {
  buildCalendarMonth,
  formatDayLabel,
  getAdjacentMonthKey,
  monthKeyOf,
  WEEKDAY_LABELS,
} from '@maple-routine/core/lib/calendar'
import type { PopoverAnchorRect } from '../../../hooks/useAnchoredPopover'
import { CALENDAR_POPOVER_WIDTH } from './popover-width'

export interface CalendarPopoverProps {
  /** 지금 고른 날(KST `YYYY-MM-DD`). 달력이 이 날이 든 달로 열린다. */
  selected: string
  /** 고를 수 있는 첫날·마지막 날(두 끝 포함). */
  min: string
  max: string
  /** 그리는 달. 사용자가 화살표로 옮긴다. */
  monthKey: string
  onChangeMonth: (monthKey: string) => void
  /** `확인` 을 누르면 고른 날 */
  onConfirm: (dateKey: string) => void
  /** 고른 날의 저장을 기다리는 중. `확인` 이 글자 대신 스피너를 그리고 눌리지 않는다 */
  busy?: boolean
  /** `null` 이면 아직 못 쟀다. 그리되 보이지 않는다(아이템 수익 팝오버와 같은 규약). */
  anchor: PopoverAnchorRect | null
  onClose: () => void
}

export function CalendarPopover(props: CalendarPopoverProps): React.JSX.Element {
  const [pending, setPending] = useState(props.selected)

  const weeks = buildCalendarMonth(props.monthKey)
  const previousMonth = getAdjacentMonthKey(props.monthKey, -1)
  const nextMonth = getAdjacentMonthKey(props.monthKey, 1)
  // 범위의 양 끝이 든 달 밖으로는 안 간다. 빈 달력을 열어 두면 왜 못 고르는지를 화면이 설명해야 한다.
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
          hitSlop={8}
          className={canGoPrevious ? undefined : 'opacity-40'}
        >
          <ChevronLeftIcon
            className={`h-4 w-4 ${canGoPrevious ? 'text-text-muted' : 'text-text-disabled'}`}
            strokeWidth={2}
            aria-hidden
          />
        </Pressable>
        <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
          {props.monthKey.replace('-', '년 ')}월
        </Text>
        <Pressable
          role="button"
          aria-label="다음달"
          disabled={!canGoNext}
          onPress={() => props.onChangeMonth(nextMonth)}
          hitSlop={8}
          className={canGoNext ? undefined : 'opacity-40'}
        >
          <ChevronRightIcon
            className={`h-4 w-4 ${canGoNext ? 'text-text-muted' : 'text-text-disabled'}`}
            strokeWidth={2}
            aria-hidden
          />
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
                aria-selected={isSelected}
                disabled={!selectable}
                onPress={() => setPending(day.dateKey)}
                className="h-7 flex-1 items-center justify-center"
              >
                {/* 채움과 테두리를 한 뷰에 겹치지 않는다. 고른 날이 오늘이기도 한 경우가 있어
                    둘이 같은 칸을 쓴다(가계부 캘린더와 같은 규칙). */}
                <View
                  collapsable={false}
                  className={`h-6 w-6 items-center justify-center rounded-full ${
                    isSelected ? 'bg-primary' : ''
                  }`}
                >
                  <Text
                    className={`text-xs ${
                      isSelected
                        ? 'font-semibold text-on-primary'
                        : selectable
                          ? 'text-text'
                          : 'text-text-disabled'
                    }`}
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
        <Button
          variant="soft"
          size="sm"
          aria-label="확인"
          hitSlop={8}
          busy={props.busy === true}
          disabled={props.busy === true}
          onPress={() => props.onConfirm(pending)}
        >
          확인
        </Button>
      </View>
    </AnchoredPopover>
  )
}
