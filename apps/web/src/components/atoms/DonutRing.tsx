import { donutSlicePaths } from '@maple-routine/core/lib/donut-paths'
import type { ReactNode } from 'react'

export interface DonutSlice {
  readonly key: string
  readonly value: number
  /** 조각 색. `var(--color-donut-slice-0)` 처럼 색 변수로 준다 */
  readonly color: string
}

/**
 * 비중 도넛. 앱의 `DonutRing` 과 같은 core `donutSlicePaths` 로 조각 사이에 틈을 두고 모서리를 둥글게 깎는다. 가운데에는 받은 자식을 놓는다.
 * 조각이 없으면 `hover` 색 링만 그린다. 도넛 자리가 비면 카드가 무너져 보인다.
 *
 * @example <DonutRing size={112} thickness={14} slices={slices} label="캐릭터별 수입 분포">{center}</DonutRing>
 */
export function DonutRing({
  size,
  thickness,
  slices,
  label,
  children,
}: {
  readonly size: number
  readonly thickness: number
  readonly slices: readonly DonutSlice[]
  /** 읽어 주는 이름. 조각의 뜻은 화면이 안다 */
  readonly label: string
  readonly children?: ReactNode
}) {
  const shown = slices.filter((slice) => slice.value > 0)
  const paths = donutSlicePaths(
    shown.map((slice) => slice.value),
    { size, thickness, gap: 2, cornerRadius: 5 },
  )
  const center = size / 2
  return (
    <div role="img" aria-label={label} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        {shown.length === 0 ? (
          <circle cx={center} cy={center} r={center - 3 - thickness / 2} fill="none" strokeWidth={thickness} className="stroke-hover" />
        ) : (
          shown.map((slice, index) => (
            <path
              key={slice.key}
              data-slice={slice.key}
              d={paths[index].d}
              fill={slice.color}
              stroke={slice.color}
              strokeWidth={paths[index].strokeWidth}
              strokeLinejoin="round"
            />
          ))
        )}
      </svg>
      <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">{children}</span>
    </div>
  )
}
