import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'

import { flattenStyle, renderOverlay, 기본테마 } from '../../../components/__tests__/render-atom'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { resolveCardInset } from '../../../theme/theme-vars'
import { BossSection } from '../BossSection'

function 결정석(ocid: string, bosses: [string, 'hard' | 'normal' | 'extreme', number][]): unknown {
  return {
    kind: 'bossCrystal',
    ocid,
    characterName: ocid,
    payoutMeso: bosses.reduce((sum, [, , meso]) => sum + meso, 0),
    count: bosses.length,
    bosses: bosses.map(([bossKey, difficulty, payoutMeso]) => ({ bossKey, bossName: bossKey, difficulty, payoutMeso })),
  }
}

const days = {
  '2026-09-24': [결정석('a', [['chosen_seren', 'extreme', 720_000_000], ['lucid', 'hard', 300_000_000]])],
  '2026-09-25': [결정석('b', [['chosen_seren', 'hard', 610_000_000], ['lucid', 'hard', 300_000_000]])],
} as never
const range = { from: '2026-09-24', to: '2026-09-30' }

beforeEach(() => {
  installNoopNativePorts()
})

describe('BossSection', () => {
  it('난이도별은 큰 순서의 타일이고 난이도 배지와 처치 횟수를 적는다', async () => {
    const view = await renderOverlay(<BossSection days={days} range={range} />)

    const tiles = view.getAllByTestId(/^stats-boss-tile-/)
    expect(tiles.map((tile) => tile.props.testID)).toEqual([
      'stats-boss-tile-chosen_seren|extreme',
      'stats-boss-tile-chosen_seren|hard',
      'stats-boss-tile-lucid|hard',
    ])
    const lucid = view.getByTestId('stats-boss-tile-lucid|hard')
    expect(within(lucid).getByText('루시드')).toBeTruthy()
    expect(within(lucid).getByText('하드')).toBeTruthy()
    expect(within(lucid).getByText('2회 처치')).toBeTruthy()
    expect(within(lucid).getByText('6억')).toBeTruthy()
    expect(view.getByTestId('stats-boss-headline').props.children).toBe('처치 4회')
  })

  // 카드 안 칸은 앱 어디서나 card-inset 이다. card-body 는 다크에서 카드보다 어두워 칸이 파여 보인다
  it('타일은 card-inset 칸이다', async () => {
    const view = await renderOverlay(<BossSection days={days} range={range} />)

    const tile = view.getByTestId('stats-boss-tile-lucid|hard')
    expect(flattenStyle(tile.props.style).backgroundColor).toBe(resolveCardInset(기본테마))
  })

  // 파티 스케줄 회차 카드와 같은 고리다. 앱의 두 화면이 보스와 난이도를 같은 모양으로 보여 준다(사용자 지정 2026-11-30).
  it('난이도별은 초상에 난이도 고리를 두르고 아래에 난이도 배지를 걸친다', async () => {
    const view = await renderOverlay(<BossSection days={days} range={range} />)

    const lucid = view.getByTestId('stats-boss-tile-lucid|hard')
    expect(within(lucid).getByTestId('boss-ring-stroke', { includeHiddenElements: true })).toBeTruthy()
    expect(within(within(lucid).getByTestId('boss-ring-badge')).getByText('하드')).toBeTruthy()
  })

  it('보스별은 난이도를 합치고 고리와 배지를 안 단다', async () => {
    const view = await renderOverlay(<BossSection days={days} range={range} />)

    await act(async () => {
      fireEvent.press(view.getByLabelText('보스별'))
    })

    const seren = view.getByTestId('stats-boss-tile-chosen_seren')
    expect(within(seren).getByText('세렌')).toBeTruthy()
    expect(within(seren).getByText('2회 처치')).toBeTruthy()
    expect(within(seren).getByText('13.3억')).toBeTruthy()
    expect(within(seren).queryByText('하드')).toBeNull()
    expect(within(seren).queryByTestId('boss-ring-stroke', { includeHiddenElements: true })).toBeNull()
  })

  // 자리를 줄이면 두 보기를 오갈 때마다 카드 높이가 바뀐다.
  it('보스별로 바꿔도 초상 자리는 고리와 배지가 서는 난이도별과 같은 크기다', async () => {
    const view = await renderOverlay(<BossSection days={days} range={range} />)
    const 자리 = (tileId: string): { width?: unknown; height?: unknown } => {
      const { width, height } = StyleSheet.flatten(within(view.getByTestId(tileId)).getByTestId('stats-boss-portrait-slot').props.style)
      return { width, height }
    }

    const 난이도별 = 자리('stats-boss-tile-lucid|hard')
    await act(async () => {
      fireEvent.press(view.getByLabelText('보스별'))
    })

    expect(난이도별).toEqual({ width: 60, height: 66 })
    expect(자리('stats-boss-tile-lucid')).toEqual(난이도별)
  })
})

describe('BossSection 태블릿', () => {
  afterEach(() => jest.restoreAllMocks())

  it('합계와 처치 횟수가 제목 줄의 세그먼트 옆에 선다. 폰은 제목 줄 아래다', async () => {
    const phone = await renderOverlay(<BossSection days={days} range={range} />)
    expect(within(phone.getByTestId('stats-bosses-head')).queryByTestId('stats-boss-headline')).toBeNull()

    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 820, height: 1180, scale: 2, fontScale: 1 })
    const tablet = await renderOverlay(<BossSection days={days} range={range} />)
    const head = within(tablet.getByTestId('stats-bosses-head'))
    expect(head.getByTestId('stats-boss-headline')).toHaveTextContent('처치 4회')
    expect(head.getByLabelText('보스별')).toBeTruthy()
    expect(tablet.getAllByTestId('stats-boss-headline')).toHaveLength(1)
  })

  it('결정석을 판 보스가 없으면 제목 줄에 합계를 두지 않는다', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 820, height: 1180, scale: 2, fontScale: 1 })
    const view = await renderOverlay(<BossSection days={{}} range={range} />)

    expect(view.queryByTestId('stats-boss-headline')).toBeNull()
    expect(view.getByLabelText('보스별')).toBeTruthy()
  })
})
