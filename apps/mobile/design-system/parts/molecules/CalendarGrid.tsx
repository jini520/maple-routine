/**
 * 달력 격자 molecule 의 브라우저 판. 요일 머리 아래 주마다 날짜 원 · 수입 · 지출 두 줄을 세우고, 수입이 큰 날일수록 칸 바탕을 진하게 칠한 것
 */
import { WEEKDAY_LABELS, formatDayLabel, heatLevel } from '@maple-routine/core/lib/calendar'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { CalendarGridProps } from '../../../src/components/molecules/CalendarGrid/CalendarGrid'
import { CALENDAR_CELL } from '../../../src/components/molecules/CalendarGrid/calendar-cell'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Text } from '../atoms/Text'

const NO_AMOUNTS = { incomeMeso: 0, expenseMeso: 0 } as const

/** 단계 → 불투명도. 0 단계가 정확히 0 이어야 안 적은 날이 안 칠해진다 */
const HEAT_OPACITY: readonly number[] = [0, 0.1, 0.2, 0.3, 0.42]

/** 채움이 고른 날, 테두리가 오늘 */
function dayCircleClass(isSelected: boolean, isToday: boolean): string {
  const base = 'h-6 w-6 items-center justify-center rounded-full'
  if (isSelected) return `${base} bg-primary`
  if (isToday) return `${base} border border-primary`
  return base
}

function dayTextClass(isSelected: boolean, inPeriod: boolean): string {
  const base = 'text-xs'
  if (isSelected) return `${base} font-semibold text-on-primary`
  return inPeriod ? `${base} text-text` : `${base} text-text-disabled`
}

export function CalendarGrid(props: CalendarGridProps): React.JSX.Element {
  const weekdayLabels = props.weekdayLabels ?? WEEKDAY_LABELS
  const cell = CALENDAR_CELL[useDesignLayout().kind]
  return (
    <View>
      <View className="flex-row">
        {weekdayLabels.map((label) => (
          <Text key={label} className="flex-1 text-center text-xs text-text-muted">
            {label}
          </Text>
        ))}
      </View>
      <View>
        {props.weeks.map((week) => (
          <View key={week[0]?.dateKey} className="flex-row">
            {week.map((day) => {
              const isSelected = day.dateKey === props.selectedDateKey
              const isToday = day.dateKey === props.todayDateKey
              // 앞뒤 달 칸은 0 으로 본다. 그 돈은 기간 합계에도 열지도 기준선에도 안 들어간다
              const amounts = day.inPeriod ? (props.amounts[day.dateKey] ?? NO_AMOUNTS) : NO_AMOUNTS
              const heat = HEAT_OPACITY[heatLevel(amounts.incomeMeso, props.incomeMax)] ?? 0
              // 빈 값이 공백 한 칸인 것은 빈 글이 줄 높이를 0 으로 만들어서다
              const amountLines = (
                <>
                  <Text testID={`calendar-income-${day.dateKey}`} numberOfLines={1} className={cell.income} style={TABULAR_NUMS}>
                    {amounts.incomeMeso > 0 ? `+${formatMesoCompact(amounts.incomeMeso)}` : ' '}
                  </Text>
                  <Text testID={`calendar-expense-${day.dateKey}`} numberOfLines={1} className={cell.expense} style={TABULAR_NUMS}>
                    {amounts.expenseMeso > 0 ? `−${formatMesoCompact(amounts.expenseMeso)}` : ' '}
                  </Text>
                </>
              )
              return (
                <Pressable
                  key={day.dateKey}
                  testID={`calendar-day-${day.dateKey}`}
                  role="button"
                  aria-label={isToday ? `${formatDayLabel(day.dateKey)} 오늘` : formatDayLabel(day.dateKey)}
                  disabled={props.earliestDateKey != null && day.dateKey < props.earliestDateKey}
                  onPress={() => props.onSelectDate(day.dateKey)}
                  className={cell.cell}
                >
                  <View
                    testID={`calendar-heat-${day.dateKey}`}
                    style={{ opacity: heat }}
                    className="absolute bottom-0.5 left-0.5 right-0.5 top-0.5 rounded-lg bg-primary"
                  />
                  <View className={dayCircleClass(isSelected, isToday)}>
                    <Text className={dayTextClass(isSelected, day.inPeriod)} style={TABULAR_NUMS}>
                      {day.day}
                    </Text>
                  </View>
                  {cell.amounts === null ? amountLines : <View className={cell.amounts}>{amountLines}</View>}
                </Pressable>
              )
            })}
          </View>
        ))}
      </View>
    </View>
  )
}
