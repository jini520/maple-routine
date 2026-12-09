// 파티 스케줄의 캐릭터 칸과 통계의 보스별 수입 타일이 같이 쓰는 보스 고리. 두 화면이 보스와 난이도를 같은 모양으로 보여 준다.
import { processColor, StyleSheet } from 'react-native'

import { renderAtom } from '../../../__tests__/render-atom'
import { difficultyBadgeStyle } from '../../../atoms'
import { bossRingBox } from '../boss-ring-box'
import { BossRingPortrait } from '../BossRingPortrait'

const 숨김포함 = { includeHiddenElements: true } as const

describe('BossRingPortrait', () => {
  // 고리 색이 배지와 다르면 같은 난이도가 두 색으로 보인다.
  it('고리의 테두리는 그 난이도 배지의 테두리색이고 아래에 난이도 배지를 걸친다', async () => {
    const view = await renderAtom(
      <BossRingPortrait portraitAssetId={null} label="하드 루시드" difficulty="hard" portraitSize={48} />,
    )

    const border = view.getByTestId('boss-ring-border', 숨김포함)
    expect(border.props.stroke.payload).toBe(processColor(difficultyBadgeStyle('hard').border.borderColor as string))
    expect(view.getByText('하드')).toBeTruthy()
  })

  // 통계의 보스별 보기는 난이도를 합쳐 고리가 없다. 자리를 줄이면 두 보기를 오갈 때마다 카드 높이가 바뀐다.
  it('난이도가 없으면 고리와 배지 없이 같은 크기의 자리 같은 곳에 초상만 그린다', async () => {
    const ring = await renderAtom(<BossRingPortrait portraitAssetId={null} label="루시드" difficulty="hard" portraitSize={48} />)
    const plain = await renderAtom(<BossRingPortrait portraitAssetId={null} label="루시드" difficulty={null} portraitSize={48} />)

    expect(plain.queryByTestId('boss-ring-stroke', 숨김포함)).toBeNull()
    expect(plain.queryByTestId('boss-ring-badge')).toBeNull()
    const box = (view: typeof ring): unknown => StyleSheet.flatten(view.getByTestId('boss-ring').props.style)
    expect(box(plain)).toEqual(box(ring))
    const portraitAt = (view: typeof ring): unknown => StyleSheet.flatten(view.getByTestId('boss-ring-portrait').props.style)
    expect(portraitAt(plain)).toEqual(portraitAt(ring))
  })

  // 파티 스케줄의 초상 40 이 52 × 58, 통계의 48 이 60 × 66 이다.
  it('고리 자리는 초상 둘레에 고리를 두를 정사각에 배지가 걸칠 높이를 더한 크기다', () => {
    for (const portraitSize of [32, 40, 48]) {
      const { width, height } = bossRingBox(portraitSize)
      expect([portraitSize, width, height]).toEqual([portraitSize, portraitSize + 12, portraitSize + 18])
    }
  })
})
