import { sparkAreaPath, sparkEnd, sparkPath } from '../../lib/spark-path'

/**
 * 눈금 · 축이 없는 작은 꺾은선. 색은 `className` 의 글자 색이다. 값이 둘 미만이면 가운데에 평평한 선을 긋는다. 앱 `SparkLine` 처럼 선
 * 아래 옅은 채움과 마지막 날의 점을 고를 수 있다.
 *
 * @example <SparkLine values={values} width={56} height={20} className="text-fall" />
 * @example <SparkLine values={values} width={372} height={48} strokeWidth={2} inset={5} fillOpacity={0.12} endDotRadius={3} className={tone} />
 */
export function SparkLine({
  values,
  width,
  height,
  strokeWidth = 1.5,
  inset = 2,
  fillOpacity,
  endDotRadius,
  className,
}: {
  readonly values: readonly number[]
  readonly width: number
  readonly height: number
  readonly strokeWidth?: number
  /** 선이 위아래 끝에 닿지 않게 비우는 폭. 채움은 이 폭과 상관없이 바닥까지 찬다 */
  readonly inset?: number
  /** 채움의 불투명도. 주지 않으면 채우지 않는다 */
  readonly fillOpacity?: number
  /** 마지막 날 점의 반지름. 주지 않으면 찍지 않는다 */
  readonly endDotRadius?: number
  readonly className?: string
}) {
  // 점이 그림 끝에서 반쪽 잘리지 않게 오른쪽을 반지름만큼 비운다.
  const lineWidth = width - (endDotRadius ?? 0)
  const end = endDotRadius === undefined ? null : sparkEnd(values, lineWidth, height, inset)
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`shrink-0 ${className ?? ''}`}
      aria-hidden="true"
      focusable="false"
    >
      {fillOpacity === undefined ? null : (
        <path d={sparkAreaPath(values, lineWidth, height, inset)} fill="currentColor" opacity={fillOpacity} />
      )}
      <path
        d={sparkPath(values, lineWidth, height, inset)}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {end === null ? null : <circle cx={end.x} cy={end.y} r={endDotRadius} fill="currentColor" />}
    </svg>
  )
}
