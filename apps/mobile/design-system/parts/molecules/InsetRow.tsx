/**
 * 가운데 모달의 `card-inset` 칸 molecule 의 브라우저 판. 이름과 값을 한 줄에 둔 칸(`InsetRow`)과 설명 문단 칸(`InsetNote`)
 */
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { InsetRowProps } from '../../../src/components/molecules/InsetRow/InsetRow'
import { INSET_ROW_CLASS } from '../../../src/components/molecules/InsetRow/inset-row-class'
import { View } from '../../native'
import { Text } from '../atoms/Text'

export { INSET_ROW_CLASS }

export function InsetRow(props: InsetRowProps): React.JSX.Element {
  return (
    <View testID={props.testID} className={`flex-row items-center gap-2.5 ${INSET_ROW_CLASS}`}>
      {props.leading}
      <View className="min-w-0 flex-1 gap-px">
        <Text className="text-xs font-semibold text-text">{props.label}</Text>
        {props.sub !== undefined && <Text className="text-11 text-text-muted">{props.sub}</Text>}
      </View>
      {props.trailing}
      {props.value !== undefined && (
        <Text className={props.valueClassName ?? 'text-xs font-bold text-text'} style={TABULAR_NUMS}>
          {props.value}
        </Text>
      )}
    </View>
  )
}

export function InsetNote(props: { children: string; testID?: string }): React.JSX.Element {
  return (
    <View testID={props.testID} className={INSET_ROW_CLASS}>
      <Text className="text-xs text-text-muted">{props.children}</Text>
    </View>
  )
}
