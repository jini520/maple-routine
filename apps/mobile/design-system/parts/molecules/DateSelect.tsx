/**
 * 날짜 하나를 고르는 누르개 molecule 의 브라우저 판. 달력 아이콘 · 날짜 · 아래 화살표가 선 알약이고, 바꿀 수 없는 날짜는 화살표가 빠진다
 */
import { formatDayLabel } from '@maple-routine/core/lib/calendar'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { DateSelectProps } from '../../../src/components/molecules/DateSelect/DateSelect'
import { Pressable, View } from '../../native'
import { CalendarIcon, ChevronDownIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

export function DateSelect(props: DateSelectProps): React.JSX.Element {
  const pill = (
    <View
      testID="date-select-pill"
      className={`flex-row items-center gap-1.5 rounded-full bg-control-track py-1 pl-2.5 ${props.readOnly === true ? 'pr-2.5' : 'pr-2'}`}
    >
      <CalendarIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden />
      <Text testID={props.testID} className={`text-xs ${props.placeholder === true ? 'text-text-disabled' : 'text-text'}`} style={TABULAR_NUMS}>
        {props.text ?? formatDayLabel(props.dateKey)}
      </Text>
      {props.readOnly !== true && <ChevronDownIcon className="h-3 w-3 text-text-muted" strokeWidth={2.25} aria-hidden />}
    </View>
  )
  if (props.readOnly === true) {
    return (
      <View className="shrink-0" aria-label={props.text ?? formatDayLabel(props.dateKey)}>
        {pill}
      </View>
    )
  }
  return (
    <Pressable role="button" aria-label={`${props.label} 고르기`} onPress={props.onPress} className="shrink-0">
      {pill}
    </Pressable>
  )
}
