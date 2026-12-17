/**
 * 굴러가는 숫자 atom 의 브라우저 판. 굴러가는 동안이 아니라 목표 값에 닿은 장면을 그린다. 글자만 내므로 `Text` 안에서 쓴다
 */
import type { AnimatedNumberProps } from '../../../src/components/atoms/AnimatedNumber/AnimatedNumber'

export function AnimatedNumber(props: AnimatedNumberProps): React.JSX.Element {
  return <>{props.value.toLocaleString()}</>
}
