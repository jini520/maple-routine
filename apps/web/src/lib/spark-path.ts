/**
 * 작은 꺾은선의 SVG 경로. 눈금 · 축이 없는 모양만의 그래프라 값의 처음부터 끝까지를 폭에 고르게 놓는다.
 *
 * 값이 둘 미만이거나 모두 같으면 가운데에 평평한 선이다. 값을 받지 못한 MASPI 칩이 이 선을 그린다.
 *
 * @param inset 선이 위아래 끝에 닿지 않게 비우는 폭
 * @example <path d={sparkPath(values, 56, 20, 2)} />
 */
export function sparkPath(values: readonly number[], width: number, height: number, inset: number): string {
  const middle = height / 2
  if (values.length < 2) return `M0 ${round(middle)}L${round(width)} ${round(middle)}`

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min
  const step = width / (values.length - 1)
  // 큰 값이 위다. SVG 의 y 는 아래로 커진다.
  const yOf = (value: number) => (span === 0 ? middle : inset + ((max - value) / span) * (height - inset * 2))

  return values.map((value, index) => `${index === 0 ? 'M' : 'L'}${round(index * step)} ${round(yOf(value))}`).join('')
}

/** 소수 둘째 자리. 경로 글자가 길어지지 않게 한다 */
function round(value: number): number {
  return Math.round(value * 100) / 100
}
