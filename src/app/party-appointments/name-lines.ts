/**
 * 캐릭터 칸의 이름을 몇 줄로 어떻게 나눌지 정하는 순수 함수. 폭은 화면이 기기에서 잰 값을 받는다.
 *
 * 넘치는지는 글자 수가 아니라 잰 폭으로 판단한다. 영문은 한글보다 좁아서 같은 칸에 더 많은 글자가 들어간다.
 */

/** 이름 칸의 폭을 재는 기준 글자. 칸 폭이 같은 글자 크기의 한글 네 글자 폭이다 */
export const CELL_REFERENCE_TEXT = '가나다라'

export interface NameLines {
  /** 줄마다의 글자. 한 줄이거나 두 줄이다 */
  lines: string[]
  /** 반으로 나눠도 넘쳐서 둘째 줄을 칸 폭에서 말줄임으로 자를 때 */
  clipped: boolean
}

/** 반에서 나눈 자리. 다섯 글자는 3 · 2, 여섯 글자는 3 · 3 이다 */
function halfOf(length: number): number {
  return Math.ceil(length / 2)
}

/**
 * `nameLinesOf` 가 폭을 물을 글자 전부. 앞에서부터 한 글자씩 늘린 글자들과 반에서 나눈 뒷부분이다.
 *
 * @example nameMeasureTexts('가나다') // ['가', '가나', '가나다', '다']
 */
export function nameMeasureTexts(name: string): string[] {
  const chars = Array.from(name)
  const prefixes = chars.map((_, index) => chars.slice(0, index + 1).join(''))
  const secondHalf = chars.slice(halfOf(chars.length)).join('')
  return [...new Set([...prefixes, secondHalf])].filter((text) => text !== '')
}

/**
 * 이름의 줄. 칸에 들면 한 줄, 넘치면 반에서 나눈 두 줄, 반으로 나눠도 넘치면 첫째 줄을 칸에 드는 만큼 채운 두 줄이다.
 *
 * @param cellWidth 같은 글자 크기의 `CELL_REFERENCE_TEXT` 폭
 * @param widthOf `nameMeasureTexts(name)` 의 글자만 묻는 잣대
 */
export function nameLinesOf(name: string, cellWidth: number, widthOf: (text: string) => number): NameLines {
  const chars = Array.from(name)
  if (chars.length === 0 || widthOf(name) <= cellWidth) return { lines: [name], clipped: false }

  const half = halfOf(chars.length)
  const first = chars.slice(0, half).join('')
  const second = chars.slice(half).join('')
  if (widthOf(first) <= cellWidth && (second === '' || widthOf(second) <= cellWidth)) {
    return { lines: [first, second], clipped: false }
  }

  // 세 줄로 늘리지 않는다. 첫째 줄에 한 글자는 둔다.
  let fit = 1
  while (fit < chars.length && widthOf(chars.slice(0, fit + 1).join('')) <= cellWidth) fit += 1
  return { lines: [chars.slice(0, fit).join(''), chars.slice(fit).join('')], clipped: true }
}
