/**
 * 기록 시작일 날짜 줄. 누르면 달력이 열린다. 온보딩 단계 · 업데이트 뒤 창 · 설정 창이 함께 쓴다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useState } from 'react'
import { View } from 'react-native'

import { DATA_START_LABEL, dataStartDateText } from '@maple-routine/core/features/data-start-date/copy'
import type { DataStartChoiceRange } from '@maple-routine/core/features/cashbook/range'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'
import { Text } from '../../components/atoms'
import { DateSelect } from '../../components/molecules/DateSelect/DateSelect'
import { CalendarPopover } from '../../components/organisms/CalendarPopover/CalendarPopover'
import { useAnchoredPopover } from '../../hooks/useAnchoredPopover'

export function DataStartDateRow(props: {
  dateKey: string
  /** 고를 수 있는 날. `null` 이면 `onAskRange` 로 다시 묻고, 받아야 달력을 연다 */
  range: DataStartChoiceRange | null
  onAskRange: () => Promise<boolean>
  onChange: (dateKey: string) => void
  /** 줄 바탕. 화면 위 카드에서는 `bg-surface`, 창 안에서는 `bg-card-inset` */
  tone: string
}): React.JSX.Element {
  const { ref, isOpen, anchor, toggle, close } = useAnchoredPopover()
  const [monthKey, setMonthKey] = useState(monthKeyOf(props.dateKey))
  const { range } = props

  async function open(): Promise<void> {
    if (range === null && !(await props.onAskRange())) return
    setMonthKey(monthKeyOf(props.dateKey))
    toggle()
  }

  return (
    <View className={`flex-row items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 ${props.tone}`}>
      <Text className="text-sm font-semibold text-text">{DATA_START_LABEL}</Text>
      <DateSelect
        ref={ref}
        dateKey={props.dateKey}
        text={dataStartDateText(props.dateKey)}
        label={DATA_START_LABEL}
        onPress={() => void open()}
        testID="data-start-date-value"
      />
      {isOpen && range !== null && (
        <CalendarPopover
          selected={props.dateKey}
          min={range.min}
          max={range.max}
          monthKey={monthKey}
          onChangeMonth={setMonthKey}
          onConfirm={(next) => {
            props.onChange(next)
            close()
          }}
          anchor={anchor}
          onClose={close}
        />
      )}
    </View>
  )
}
