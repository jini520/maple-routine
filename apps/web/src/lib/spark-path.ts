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

  const step = width / (values.length - 1)
  const yOf = heightScale(values, height, inset)
  return values.map((value, index) => `${index === 0 ? 'M' : 'L'}${round(index * step)} ${round(yOf(value))}`).join('')
}

/**
 * 작은 꺾은선 아래의 옅은 채움 경로. 선을 따라간 뒤 바닥의 양 끝으로 닫는다. 선의 위아래 여백과 상관없이 바닥까지 찬다.
 *
 * @example <path d={sparkAreaPath(values, 372, 48, 5)} className="fill-current opacity-[0.12]" />
 */
export function sparkAreaPath(values: readonly number[], width: number, height: number, inset: number): string {
  return `${sparkPath(values, width, height, inset)}L${round(width)} ${round(height)}L0 ${round(height)}Z`
}

/**
 * 작은 꺾은선의 마지막 점. MASPI 카드가 마지막 날에 점을 찍는다. 값이 둘 미만이면 점이 없다.
 *
 * @example const end = sparkEnd(values, 366, 48, 5)
 */
export function sparkEnd(values: readonly number[], width: number, height: number, inset: number): { x: number; y: number } | null {
  if (values.length < 2) return null
  return { x: width, y: heightScale(values, height, inset)(values[values.length - 1]) }
}

/** 값을 세로 자리로 옮기는 함수. 큰 값이 위다. SVG 의 y 는 아래로 커진다. 값이 모두 같으면 가운데다 */
function heightScale(values: readonly number[], height: number, inset: number): (value: number) => number {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min
  return (value) => (span === 0 ? height / 2 : inset + ((max - value) / span) * (height - inset * 2))
}

/** 소수 둘째 자리. 경로 글자가 길어지지 않게 한다 */
function round(value: number): number {
  return Math.round(value * 100) / 100
}
