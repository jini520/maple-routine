/** 이름 칸의 폭. 같은 글자 크기의 한글 네 글자다 */
const CELL_UNITS = 4
/** 한글 · 한자가 아닌 글자의 폭. 한글 한 글자에 견준 값이다 */
const NARROW_UNIT = 0.6

const WIDE = /[ᄀ-ᇿ㄰-㆏가-힣一-鿿]/u

function unitsOf(text: string): number {
  return Array.from(text).reduce((sum, char) => sum + (WIDE.test(char) ? 1 : NARROW_UNIT), 0)
}

/**
 * 캐릭터 칸 이름의 줄. 칸(한글 네 글자 폭)에 들면 한 줄, 넘치면 반에서 나눈 두 줄이다. 반으로 나눠도 넘치는 줄은 화면이 말줄임으로
 * 자른다. 앱의 회차 카드와 같은 규칙이고, 폭은 잰 값 대신 글자 종류로 어림한다. 영문은 한글보다 좁아 같은 칸에 더 들어간다.
 *
 * @example nameLinesOf('메이플루틴') // ['메이플', '루틴']
 */
export function nameLinesOf(name: string): string[] {
  if (unitsOf(name) <= CELL_UNITS) return [name]
  const chars = Array.from(name)
  const half = Math.ceil(chars.length / 2)
  return [chars.slice(0, half).join(''), chars.slice(half).join('')]
}
