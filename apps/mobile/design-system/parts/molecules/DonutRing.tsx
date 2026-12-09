/**
 * 비중 도넛 molecule 의 브라우저 판. 조각 경로는 앱과 같은 core `donutSlicePaths` 로 만들고 SVG 로 그린다. 가운데 자식은 도넛 위에 겹친다
 */
import { donutSlicePaths } from '@maple-routine/core/lib/donut-paths'

import type { DonutRing as AppDonutRing } from '../../../src/components/molecules/DonutRing/DonutRing'
import { View } from '../../native'

/** 조각 사이 틈과 조각 모서리 반지름. 앱 부품과 같은 값 */
const SLICE_GAP = 2
const CORNER_RADIUS = 5
/** 조각이 없을 때 링이 상자 끝에서 띄우는 거리. 조각 경로가 멈추는 자리와 같다 */
const RING_INSET = 3

export function DonutRing(props: Parameters<typeof AppDonutRing>[0]): React.JSX.Element {
  const shown = props.slices.filter((slice) => slice.value > 0)
  const paths = donutSlicePaths(
    shown.map((slice) => slice.value),
    { size: props.size, thickness: props.thickness, gap: SLICE_GAP, cornerRadius: CORNER_RADIUS },
  )
  const center = props.size / 2

  return (
    <View role="img" aria-label={props.label} style={{ width: props.size, height: props.size }}>
      <svg width={props.size} height={props.size} viewBox={`0 0 ${props.size} ${props.size}`}>
        {shown.length === 0 ? (
          <circle
            data-testid="donut-empty"
            cx={center}
            cy={center}
            r={center - RING_INSET - props.thickness / 2}
            fill="none"
            stroke={props.emptyColor}
            strokeWidth={props.thickness}
          />
        ) : (
          shown.map((slice, index) => (
            <path
              key={slice.key}
              data-testid={`donut-slice-${slice.key}`}
              d={paths[index]!.d}
              fill={slice.color}
              stroke={slice.color}
              strokeWidth={paths[index]!.strokeWidth}
              strokeLinejoin="round"
            />
          ))
        )}
      </svg>
      <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
        {props.children}
      </View>
    </View>
  )
}
