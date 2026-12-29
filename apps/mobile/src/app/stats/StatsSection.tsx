/**
 * 통계 화면의 섹션 하나. 페이지 좌우 여백 안에 선 테두리 없는 카드이고 섹션 사이는 페이지 바탕색 틈이다.
 * 태블릿은 한 줄에 카드가 여럿이라, 놓인 칸을 채워 옆 카드와 아랫변을 맞춘다.
 */
import { View } from 'react-native'

import { Text } from '../../components/atoms'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'

export function StatsSection(props: {
  title: string
  /** 제목 바로 옆에 붙는 작은 글자. 추이의 구간 평균이다 */
  aside?: React.ReactNode
  trailing?: React.ReactNode
  children: React.ReactNode
  testID?: string
}): React.JSX.Element {
  const grow = isTabletLayout(useScreenLayout()) ? ' grow' : ''
  return (
    <View testID={props.testID} className={`gap-3 rounded-[14px] bg-stats-section px-4 py-[18px]${grow}`}>
      <View
        testID={props.testID === undefined ? undefined : `${props.testID}-head`}
        className="flex-row items-center justify-between gap-2"
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          <Text className="text-11 font-bold text-text-muted">{props.title}</Text>
          {props.aside}
        </View>
        {props.trailing}
      </View>
      {props.children}
    </View>
  )
}
