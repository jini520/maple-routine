/**
 * 통계 카드의 차례와 폭, 그래프의 태블릿 치수. 화면과 스켈레톤, 디자인 시스템의 브라우저 판이 같은 값을 쓴다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 계산을 베끼지 않고 가져다 쓰기 때문이다.
 */
import { CHART_COLUMN_MIN_WIDTH_PX, isTabletLayout, type ScreenLayout } from '../../lib/resolve-screen-layout'

export type StatsCardId = 'summary' | 'trend' | 'characters' | 'income' | 'expense' | 'hunt' | 'bosses' | 'cumulative'

/** 카드 사이. 화면의 `gap-2` 와 같은 값 */
const CARD_GAP_PX = 8
/** 카드 폭에서 더는 값. 소수 폭의 합이 반올림으로 본문을 넘으면 마지막 카드가 다음 줄로 밀린다 */
const WRAP_SLACK_PX = 0.01

/** 카드 하나와 그 줄의 칸 수, 카드가 쓰는 칸 수(안 적으면 하나) */
type Placement = readonly [id: StatsCardId, columns: number, span?: number]

const PHONE_CARDS: readonly StatsCardId[] = ['summary', 'trend', 'characters', 'income', 'expense', 'hunt', 'bosses', 'cumulative']

const MID_CARDS: readonly Placement[] = [
  ['summary', 1],
  ['trend', 1],
  ['characters', 1],
  ['income', 2],
  ['expense', 2],
  ['bosses', 1],
  ['hunt', 2],
  ['cumulative', 2],
]

const WIDE_CARDS: readonly Placement[] = [
  ['summary', 1],
  ['trend', 2],
  ['characters', 2],
  ['income', 3],
  ['bosses', 3, 2],
  ['expense', 3],
  ['hunt', 3],
  ['cumulative', 3],
]

/**
 * 카드의 차례와 폭. 카드는 모두 한 상자에 서고 폭이 줄을 나눈다. 줄마다 상자로 묶으면 화면을 돌릴 때 카드가 다른 상자로 옮겨 가며 고른 막대와 보기가 사라진다.
 *
 * 폰은 폭을 정하지 않는다. 카드가 콘텐츠 폭을 채운다. 태블릿도 두 열로 나눈 칸이 너무 좁으면 카드마다 한 줄을 쓴다.
 *
 * @example statsCards(layout).map(({ id, widthPx }) => <View key={id} style={{ width: widthPx }}>{cards[id]}</View>)
 */
export function statsCards(layout: Pick<ScreenLayout, 'kind' | 'bodyWidthPx'>): { id: StatsCardId; widthPx: number | undefined }[] {
  if (!isTabletLayout(layout)) return PHONE_CARDS.map((id) => ({ id, widthPx: undefined }))
  const pairs = (layout.bodyWidthPx - CARD_GAP_PX) / 2 >= CHART_COLUMN_MIN_WIDTH_PX
  return (layout.kind === 'wide' ? WIDE_CARDS : MID_CARDS).map(([id, placedColumns, span = 1]) => {
    const columns = pairs ? placedColumns : 1
    const column = (layout.bodyWidthPx - CARD_GAP_PX * (columns - 1)) / columns
    return { id, widthPx: column * span + CARD_GAP_PX * (span - 1) - WRAP_SLACK_PX }
  })
}

/** 추이 그래프의 높이. 축 글자 자리까지 든다 */
export function trendChartHeight(layout: Pick<ScreenLayout, 'kind'>): number {
  return isTabletLayout(layout) ? 190 : 162
}

/** 수입 · 지출 도넛 그림이 멈추는 높이. 폰은 없다. 가로는 한 줄에 카드 셋이라 더 낮다 */
export function donutMaxHeight(layout: Pick<ScreenLayout, 'kind'>): number | undefined {
  if (!isTabletLayout(layout)) return undefined
  return layout.kind === 'wide' ? 143 : 190
}
