// 스케줄러 타일의 배치. 폭마다 한 줄에 몇 개를 놓는지와 묶음을 어느 줄에 놓는지만 묻는다.
import { resolveScreenLayout, type ScreenLayout } from '../../../lib/resolve-screen-layout'
import { placeTileGroups, type TileGroupPlacement } from '../scheduler-board-layout'

const screenOf = (windowWidthPx: number, insetRightPx = 0): ScreenLayout =>
  resolveScreenLayout({ windowWidthPx, windowHeightPx: 1000, insetRightPx, platform: 'ios' })

/** 묶음 하나뿐일 때 한 줄의 타일 수. 묶음이 판의 폭을 다 쓴다 */
const columnsOf = (layout: ScreenLayout, textScale = 1): number => placeTileGroups([30], layout, textScale)[0][0].columns

/** 줄마다 놓인 묶음과 그 칸 수 */
const shape = (rows: TileGroupPlacement[][]): [index: number, columns: number][][] =>
  rows.map((row) => row.map(({ index, columns }) => [index, columns]))

describe('한 줄의 타일 수', () => {
  it.each([360, 390, 430])('폭 %i 의 폰은 둘이다', (width) => {
    expect(columnsOf(screenOf(width))).toBe(2)
  })

  // 외부 화면은 폭이 폰과 같다. 안쪽 화면은 폰 배치지만 넓어서 둘로 나누면 그림의 위아래가 대부분 잘린다.
  it('아이폰 듀오의 외부 화면은 둘, 안쪽 화면은 다섯이다', () => {
    expect(columnsOf(screenOf(466, 84))).toBe(2)
    expect(columnsOf(screenOf(951, 84))).toBe(5)
  })

  // 148 이면 긴 이름도 한 줄에 들어간다. 본문이 1040 에서 멈춰 1088 부터는 늘지 않는다.
  it.each([
    [600, 4],
    [851, 4],
    [852, 5],
    [1007, 5],
    [1008, 6],
    [1376, 6],
  ])('폭 %i 의 태블릿은 %i 개다', (width, columns) => {
    expect(columnsOf(screenOf(width))).toBe(columns)
  })

  it('글자를 키우면 그만큼 타일을 넓히고, 줄여도 타일은 좁아지지 않는다', () => {
    expect(columnsOf(screenOf(1180), 1.1)).toBe(5)
    expect(columnsOf(screenOf(1007), 0.9)).toBe(5)
  })
})

describe('묶음 배치', () => {
  const FOUR = screenOf(820)

  it('폰은 묶음을 위아래로 쌓는다', () => {
    expect(shape(placeTileGroups([1, 1], screenOf(390), 1))).toEqual([[[0, 2]], [[1, 2]]])
  })

  it('앞 묶음의 오른쪽에 남은 칸이 있으면 다음 묶음이 거기 서고, 줄의 마지막 묶음이 남은 칸을 모두 쓴다', () => {
    expect(shape(placeTileGroups([1, 2], FOUR, 1))).toEqual([
      [
        [0, 1],
        [1, 3],
      ],
    ])
  })

  it('옆에 서면 판이 더 높아지는 묶음은 아래 줄에서 시작한다. 차례는 그대로다', () => {
    expect(shape(placeTileGroups([3, 5, 1], FOUR, 1))).toEqual([[[0, 4]], [[1, 4]], [[2, 4]]])
  })

  it.each([820, 930, 1180])('폭 %i 에서 월간 하나와 주간 열둘은 월간이 왼쪽, 주간이 오른쪽이다', (width) => {
    const layout = screenOf(width)
    const columns = columnsOf(layout)
    expect(shape(placeTileGroups([1, 12], layout, 1))).toEqual([
      [
        [0, 1],
        [1, columns - 1],
      ],
    ])
  })

  // 묶음의 폭이 어긋나면 위아래 줄의 타일 끝이 한 선에 맞지 않는다. 820 의 판 안쪽은 740 이고 타일은 179 다.
  it('줄의 마지막이 아닌 묶음의 폭은 타일과 사이의 합이고, 마지막 묶음은 남은 폭을 쓴다', () => {
    expect(placeTileGroups([2, 1], FOUR, 1)[0].map((group) => group.widthPx)).toEqual([179 * 2 + 8, null])
  })
})
