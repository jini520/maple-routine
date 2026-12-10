/**
 * 카드 하나를 덮는 제목 줄의 브라우저 판. 더보기와 설정이 같이 쓴다
 */
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'

export function SectionTitle(props: { children: string; testID?: string }): React.JSX.Element {
  return (
    <View className="px-1">
      <Text testID={props.testID} className="text-sm font-bold text-text">
        {props.children}
      </Text>
    </View>
  )
}
