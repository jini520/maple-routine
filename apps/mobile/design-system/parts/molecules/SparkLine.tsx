/**
 * 작은 꺾은선 molecule 의 브라우저 판. 앱은 victory-native 차트로 그리고, 여기서는 같은 자리 계산을 SVG 로 그린다.
 *
 * 폭은 부모가 정해서 그리는 동안 알 수 없다. 그래서 가로는 SVG 의 `viewBox` 를 폭에 맞춰 늘이고, 선 굵기는 늘이지 않는다. 끝 점은 늘이면
 * 타원이 되어 SVG 밖의 원으로 그린다. 앱 차트는 끝 점 반지름만큼 오른쪽을 비우므로 SVG 도 그만큼 오른쪽을 비운다
 */
import type { SparkLineProps } from '../../../src/components/molecules/SparkLine/SparkLine'
import { View } from '../../native'

/** 가로 `viewBox` 의 길이. 폭에 맞춰 늘이므로 값은 아무것이어도 된다 */
const SPAN = 100

/** 값이 둘 미만일 때 그리는 평평한 선의 값 */
const FLAT = [0, 0]

export function SparkLine(props: SparkLineProps): React.JSX.Element {
  const values = props.values.length < 2 ? FLAT : props.values
  const min = Math.min(...values)
  const max = Math.max(...values)
  // 값이 모두 같으면 범위가 0 이라 선이 위나 아래로 붙는다. 위아래로 1 씩 벌려 가운데에 둔다
  const [low, high] = min === max ? [min - 1, max + 1] : [min, max]
  const reach = props.height - props.inset * 2
  const points = values.map((value, index) => ({
    x: (index / (values.length - 1)) * SPAN,
    y: props.inset + ((high - value) / (high - low)) * reach,
  }))
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const dot = props.endDotRadius
  const last = points.at(-1)!

  return (
    <View testID={props.testID} aria-hidden style={{ height: props.height, alignSelf: 'stretch' }}>
      <svg
        viewBox={`0 0 ${SPAN} ${props.height}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', left: 0, top: 0, right: dot ?? 0, height: props.height, width: `calc(100% - ${dot ?? 0}px)`, overflow: 'visible' }}
      >
        {props.fillOpacity !== undefined && (
          <path d={`${line} L ${SPAN} ${props.height} L 0 ${props.height} Z`} fill={props.color} fillOpacity={props.fillOpacity} />
        )}
        <path
          d={line}
          fill="none"
          stroke={props.color}
          strokeWidth={props.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={props.lineOpacity ?? 1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {dot !== undefined && props.values.length >= 2 && (
        <View
          style={{ position: 'absolute', right: 0, top: last.y - dot, width: dot * 2, height: dot * 2, borderRadius: dot, backgroundColor: props.color }}
        />
      )}
    </View>
  )
}
