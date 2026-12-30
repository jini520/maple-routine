// 태블릿에서 통계 카드가 서는 줄. 카드는 한 상자 안에서 폭만으로 줄이 나뉘므로, 어느 폭에서도 정한 카드끼리 한 줄에 서는지 본다.
import { resolveScreenLayout } from '../../../lib/resolve-screen-layout'
import { donutMaxHeight, statsCards } from '../stats-layout'

/** 카드 사이. 화면의 `gap-2` 와 같다 */
const GAP = 8

function 배치(width: number) {
  return resolveScreenLayout({ windowWidthPx: width, windowHeightPx: 1000, insetRightPx: 0, platform: 'ios' })
}

/** 본문 폭 안에서 `flex-wrap` 이 나누는 줄 */
function 줄들(width: number): string[][] {
  const layout = 배치(width)
  const lines: string[][] = []
  let used = Infinity
  for (const { id, widthPx } of statsCards(layout)) {
    const next = used + GAP + (widthPx ?? NaN)
    if (next <= layout.bodyWidthPx) {
      lines.at(-1)?.push(id)
      used = next
    } else {
      lines.push([id])
      used = widthPx ?? NaN
    }
  }
  return lines
}

describe('statsCards', () => {
  it('폰은 카드마다 한 줄이고 폭을 정하지 않는다', () => {
    const cards = statsCards(배치(390))

    expect(cards.map(({ id }) => id)).toEqual(['summary', 'trend', 'characters', 'income', 'expense', 'hunt', 'bosses', 'cumulative'])
    expect(cards.every(({ widthPx }) => widthPx === undefined)).toBe(true)
  })

  // 도넛의 바깥 글자와 누적 순수익의 날짜가 옆 글자와 겹치지 않는 가장 좁은 칸이 315 다. 웹의 중간 폭과 같다.
  it.each([600, 658.4, 685])('세로 폭 %i 는 한 칸이 315 보다 좁아 카드마다 한 줄이다', (width) => {
    expect(줄들(width)).toEqual([['summary'], ['trend'], ['characters'], ['income'], ['expense'], ['bosses'], ['hunt'], ['cumulative']])
  })

  it.each([686, 702, 744, 820, 834, 1023])('세로 폭 %i 는 수입과 지출, 사냥과 누적만 나란히 선다', (width) => {
    expect(줄들(width)).toEqual([['summary'], ['trend'], ['characters'], ['income', 'expense'], ['bosses'], ['hunt', 'cumulative']])
  })

  it.each([1024, 1133, 1180, 1194, 1366])('가로 폭 %i 는 추이와 캐릭터별, 수입과 보스별, 지출과 사냥과 누적이 나란히 선다', (width) => {
    expect(줄들(width)).toEqual([['summary'], ['trend', 'characters'], ['income', 'bosses'], ['expense', 'hunt', 'cumulative']])
  })

  // 보스별은 세 칸 가운데 두 칸을 써서, 아래 줄의 사냥 · 누적과 왼쪽 · 오른쪽 끝이 맞는다.
  it('가로의 보스별은 아래 줄의 사냥과 누적을 합친 폭이다', () => {
    const widthOf = (id: string) => statsCards(배치(1180)).find((card) => card.id === id)?.widthPx ?? NaN

    expect(widthOf('bosses')).toBeCloseTo(widthOf('hunt') + GAP + widthOf('cumulative'), 1)
    expect(widthOf('income')).toBe(widthOf('expense'))
  })
})

describe('donutMaxHeight', () => {
  it('폰의 도넛은 카드 폭만 따르고, 태블릿은 높이에 끝이 있다', () => {
    expect(donutMaxHeight(배치(390))).toBeUndefined()
    expect(donutMaxHeight(배치(820))).toBe(190)
    expect(donutMaxHeight(배치(1180))).toBe(143)
  })
})
