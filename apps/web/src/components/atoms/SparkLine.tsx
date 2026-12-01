import { sparkPath } from '../../lib/spark-path'

/** 선이 위아래 끝에 닿지 않게 비우는 폭 */
const INSET = 2

/**
 * 눈금 · 축이 없는 작은 꺾은선. 색은 `className` 의 글자 색이다. 값이 둘 미만이면 가운데에 평평한 선을 긋는다.
 *
 * @example <SparkLine values={values} width={56} height={20} className="text-fall" />
 */
export function SparkLine({
  values,
  width,
  height,
  className,
}: {
  readonly values: readonly number[]
  readonly width: number
  readonly height: number
  readonly className?: string
}) {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`shrink-0 ${className ?? ''}`}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={sparkPath(values, width, height, INSET)}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
