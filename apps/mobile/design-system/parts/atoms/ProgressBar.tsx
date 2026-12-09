/**
 * 결정형 진행률 바 atom 의 브라우저 판. 값을 자르지 않고, 폭이 바뀌는 트랜지션은 그리지 않는다
 */
import type { ProgressBarProps } from '../../../src/components/atoms/ProgressBar/ProgressBar'
import { View } from '../../native'

/** 트랙 높이. 채움은 `h-full` 로 따라온다 */
const HEIGHT_CLASS = { base: 'h-1.5', thin: 'h-1' } as const
const TRACK_CLASS = 'w-full overflow-hidden rounded-full bg-track'
/** 채움 색. Tailwind 가 소스를 글로 훑어서 이름을 조립하지 않는다 */
const FILL_CLASS = {
  primary: 'h-full rounded-full bg-primary',
  third: 'h-full rounded-full bg-third',
} as const

export function ProgressBar(props: ProgressBarProps): React.JSX.Element {
  const tone = props.tone ?? 'primary'
  const height = props.height ?? 'base'
  return (
    <View className={`${HEIGHT_CLASS[height]} ${TRACK_CLASS}`}>
      <View testID={props.fillTestId} className={FILL_CLASS[tone]} style={{ width: `${props.percent}%` }} />
    </View>
  )
}
