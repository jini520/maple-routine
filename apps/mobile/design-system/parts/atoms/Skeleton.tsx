/**
 * 조회 중 자리를 잡는 회색 상자 atom 의 브라우저 판. 펄스가 돌지 않고 가장 진한 장면에 멈춘다. 크기는 호출부가 준다
 */
import type { SkeletonProps } from '../../../src/components/atoms/Skeleton/Skeleton'
import { View } from '../../native'

export function Skeleton(props: SkeletonProps): React.JSX.Element {
  return (
    <View testID={props.testID} aria-hidden className={props.className} style={props.style}>
      <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
        <View className={`flex-1 rounded-[4px] bg-surface-2 ${props.fillClassName ?? ''}`} />
      </View>
    </View>
  )
}
