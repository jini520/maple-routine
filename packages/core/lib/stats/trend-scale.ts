/**
 * 추이 막대의 눈금. 눈금 끝과 0 선의 자리를 막대 값으로 정한다.
 *
 * @see docs/features/stats.md
 */

/** 눈금 끝이 되는 수의 앞자리. 1 · 2 · 5 단계로는 가장 큰 막대가 눈금 끝의 반을 조금 넘는 기간이 많아 차트 위쪽이 빈다 */
const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] as const

/** 눈금 끝. `STEPS` × 10ⁿ 가운데 값을 덮는 가장 작은 수 */
function niceCeil(value: number): number {
  if (value <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  return (STEPS.find((step) => step * power >= value) ?? 10) * power
}

/**
 * 막대 값들의 눈금. 음수가 없으면 0 선이 바닥이고, 있으면 0 선이 가운데이고 위아래가 같은 눈금이다.
 * 음수가 없는데 0 선을 가운데에 두면 아래 반이 비어 막대가 반 높이밖에 자라지 못한다.
 *
 * @returns 그리는 높이의 아래 끝 값 · 위 끝 값과 눈금 선을 그을 값들
 */
export function trendScale(values: readonly number[]): { low: number; high: number; ticks: number[] } {
  const top = niceCeil(Math.max(...values.map(Math.abs), 1))
  return values.some((value) => value < 0)
    ? { low: -top, high: top, ticks: [-top, -top / 2, 0, top / 2, top] }
    : { low: 0, high: top, ticks: [0, top / 2, top] }
}
