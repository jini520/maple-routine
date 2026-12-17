/**
 * 닫기 버튼을 두르는 남은 시간 링. 꽉 찬 링이 지속시간 동안 12시 쪽으로 줄어드는 부품.
 *
 * 색은 `className` 이 정한다. `stroke="currentColor"` 가 `Svg` 의 `color` 프롭을 읽는다.
 *
 * @example
 * <TimerRing durationMs={2500} className="text-info-ink" />
 */
import { useEffect } from 'react'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import { Circle } from 'react-native-svg'

import { Svg } from '../../../lib/nativewind-interop'
import { RING_CIRCUMFERENCE, RING_RADIUS, RING_SIZE, RING_STROKE } from './toast-metrics'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

export interface TimerRingProps {
  durationMs: number
  /** 링 색을 정하는 `text-*`. */
  className: string
}

export function TimerRing(props: TimerRingProps): React.JSX.Element {
  const dashOffset = useSharedValue(0)
  const { durationMs } = props

  useEffect(() => {
    dashOffset.value = withTiming(RING_CIRCUMFERENCE, { duration: durationMs, easing: Easing.linear })
  }, [dashOffset, durationMs])

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: dashOffset.value }))

  return (
    <Svg
      width={RING_SIZE}
      height={RING_SIZE}
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      className={props.className}
      // SVG 원의 경로는 3시에서 시작한다.
      style={{ transform: [{ rotate: '270deg' }] }}
    >
      <AnimatedCircle
        cx={RING_SIZE / 2}
        cy={RING_SIZE / 2}
        r={RING_RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth={RING_STROKE}
        strokeLinecap="round"
        strokeDasharray={[RING_CIRCUMFERENCE, RING_CIRCUMFERENCE]}
        animatedProps={animatedProps}
      />
    </Svg>
  )
}
