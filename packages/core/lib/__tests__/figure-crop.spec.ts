import { FIGURE_BOX, UNKNOWN_FIGURE_BOX, figureCropStyle } from '../figure-crop'

/** 칸 크기 상자 안에서 그림의 서는 칸 가운데가 놓이는 x. 뒤집기는 그림의 가운데를 축으로 돈다 */
function boxCenterX(scale: number, known: boolean, mirrored: boolean): number {
  const crop = figureCropStyle(scale, known, mirrored)
  const sourceCenter = (known ? FIGURE_BOX.left : UNKNOWN_FIGURE_BOX.left) + FIGURE_BOX.width / 2
  return mirrored ? crop.left + crop.width - sourceCenter * scale : crop.left + sourceCenter * scale
}

describe('figureCropStyle', () => {
  const scale = 72 / FIGURE_BOX.width

  // 단상 그림을 웹 통계와 같은 방향으로 뒤집는다(사용자 지정 2026-11-30). 캐릭터가 서는 자리는 그대로여야 한다.
  // 실루엣의 칸은 그림 가운데에서 비켜 있어서, 그림 가운데로 뒤집기만 하면 발이 옆으로 밀린다.
  it('뒤집어도 서는 칸의 가운데가 상자 가운데에 남는다', () => {
    for (const known of [true, false]) {
      expect(figureCropStyle(scale, known, true).transform).toEqual([{ scaleX: -1 }])
      expect(boxCenterX(scale, known, true)).toBeCloseTo(boxCenterX(scale, known, false))
    }
  })
})
