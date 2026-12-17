/**
 * 목록 묶음 제목 줄 molecule 의 브라우저 판. 묶음 이름, 그 옆의 흐린 수, 줄 오른쪽 끝에 붙일 것
 */
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { GroupHeaderProps } from '../../../src/components/molecules/GroupHeader/GroupHeader'
import { View } from '../../native'
import { Text } from '../atoms/Text'

export function GroupHeader(props: GroupHeaderProps): React.JSX.Element {
  return (
    <View testID={props.testID ?? 'group-header'} className="flex-row items-center gap-1.5">
      <Text className="text-xs font-bold text-text">{props.label}</Text>
      {props.count != null && (
        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
          {props.count}
        </Text>
      )}
      {props.trailing != null && <View className="ml-auto">{props.trailing}</View>}
    </View>
  )
}
