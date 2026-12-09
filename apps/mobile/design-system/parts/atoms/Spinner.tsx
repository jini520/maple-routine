/**
 * 대기 표시 atom 의 브라우저 판. 옅은 트랙 위에 호 하나를 그리고, 돌지 않고 3시에서 시작하는 한 장면에 멈춘다
 */
import { Circle } from 'react-native-svg'

import { Svg } from '../../../src/lib/nativewind-interop'
import type { SpinnerProps } from '../../../src/components/atoms/Spinner/Spinner'
import { View } from '../../native'

/** 24 격자에서의 반지름 · 두께. 호는 둘레의 4분의 1 이다 */
const RADIUS = 9.5
const STROKE = 3
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
/** 버튼 안에서 트랙을 흐리는 정도. 트랙이 호와 같은 라벨 색이라 흐려야 호가 보인다 */
const IN_BUTTON_TRACK_OPACITY = 0.3

export function Spinner(props: SpinnerProps): React.JSX.Element {
  const arcClassName = props.className ?? 'text-primary'
  return (
    <View testID="spinner" aria-hidden style={{ width: props.size, height: props.size }}>
      <Svg width={props.size} height={props.size} viewBox="0 0 24 24" className={props.inButton === true ? arcClassName : 'text-track'}>
        <Circle
          cx={12}
          cy={12}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          strokeOpacity={props.inButton === true ? IN_BUTTON_TRACK_OPACITY : undefined}
        />
      </Svg>
      <View style={{ position: 'absolute', inset: 0 }}>
        <Svg width={props.size} height={props.size} viewBox="0 0 24 24" className={arcClassName}>
          <Circle
            cx={12}
            cy={12}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={[CIRCUMFERENCE / 4, CIRCUMFERENCE]}
          />
        </Svg>
      </View>
    </View>
  )
}
