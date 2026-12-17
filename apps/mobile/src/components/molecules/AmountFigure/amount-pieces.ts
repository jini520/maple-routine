/** 접힌 금액을 숫자 · 단위 · 틈 토막으로 가르는 계산과 틈의 폭. 앱 부품과 디자인 시스템의 브라우저 판이 함께 쓴다 */

/** 단위 왼쪽 틈(dp). 폭만 있는 `View` 로 낸다. */
export const FIGURE_UNIT_GAP = 2

/** 단위 글자를 가르는 정규식. 잡는 괄호라 `split` 이 단위 글자도 함께 돌려준다. */
const AMOUNT_UNIT = /([조억만천])/

/** 금액을 가른 토막 하나. 숫자 · 단위 글자 · 단위 앞 틈 */
export type Piece = { text: string; kind: 'digits' | 'unit' | 'gap' }

/**
 * 접힌 금액(`8억 5천만`)을 그릴 토막으로 가르는 계산.
 *
 * 숫자 뒤에 오는 단위 앞에는 **빈 토막**(`text === ''`)이 하나 끼워진다. 그리는 쪽이 단위 글자를
 * 한 단계 작게 그리고, 빈 토막은 폭만 있는 `View` 로 낸다.
 *
 * 단위끼리 붙은 자리(`5천만`)에는 안 끼운다. 한 낱말이라 벌리면 `5천 만` 으로 읽힌다.
 */
export function amountPieces(text: string): Piece[] {
  const parts = text.split(AMOUNT_UNIT).filter((part) => part !== '')
  const pieces: Piece[] = []
  parts.forEach((part, index) => {
    if (AMOUNT_UNIT.test(part)) {
      pieces.push({ text: part, kind: 'unit' })
      return
    }
    pieces.push({ text: part, kind: 'digits' })
    // 만 미만 나머지는 뒤에 단위가 없다. 틈을 만들 자리가 아니다.
    if (index + 1 < parts.length && AMOUNT_UNIT.test(parts[index + 1])) {
      pieces.push({ text: '', kind: 'gap' })
    }
  })
  return pieces
}
