/**
 * 목록 묶음 위의 제목 줄. 묶음 이름, 그 옆의 흐린 수, 줄 오른쪽 끝에 붙일 것.
 */
import { View } from 'react-native'

import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { Text } from '../../atoms'

export interface GroupHeaderProps {
  label: string
  /** 이름 옆 흐린 수(`2/3` · `추적 1/12`). 없으면 이름만 선다. `0/0` 은 남은 일이 있다는 뜻으로 읽혀 부르는 쪽이 `null` 을 준다. */
  count?: string | null
  /** 줄 오른쪽 끝에 붙일 것(시즌 배지). */
  trailing?: React.ReactNode
  testID?: string
}

export function GroupHeader(props: GroupHeaderProps): React.JSX.Element {
  return (
    <View testID={props.testID ?? 'group-header'} className="flex-row items-center gap-1.5">
      <Text className="text-xs font-bold text-text">
        {props.label}
      </Text>
      {props.count != null && (
        <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
          {props.count}
        </Text>
      )}
      {props.trailing != null && <View className="ml-auto">{props.trailing}</View>}
    </View>
  )
}
