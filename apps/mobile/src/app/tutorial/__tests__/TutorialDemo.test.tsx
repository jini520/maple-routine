// 튜토리얼의 모든 동작에서 밝힐 곳이 그 데모 화면에 하나 있는지 본다. 없으면 3초 뒤에 튜토리얼이 닫히고, 둘이면 엉뚱한 줄을 밝힌다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { QueryClientProvider } from '@tanstack/react-query'

import { queryClient } from '@maple-routine/core/features/query/client'
import { useMvpGradeStore } from '@maple-routine/core/features/mvp-grade/store'
import { cashbook, type DemoScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { tutorialMovesOf, tutorialTopicsOf, type TutorialAnchor, type TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { TutorialDemo } from '../demo/TutorialDemo'

const mockRegistered: TutorialAnchor[] = []
jest.mock('../../../lib/tutorial-anchor-registry', () => ({
  ...jest.requireActual('../../../lib/tutorial-anchor-registry'),
  registerTutorialAnchor: (name: TutorialAnchor) => {
    mockRegistered.push(name)
    return () => void mockRegistered.splice(mockRegistered.indexOf(name), 1)
  },
  windowRectOfTutorialAnchor: async () => ({ left: 300, top: 300, width: 40, height: 40 }),
}))

const PAGES: readonly TutorialPage[] = ['boss-manage', 'boss-profit', 'calculator', 'party-schedule', 'hunt-income']
const MOVES = PAGES.flatMap((page) =>
  tutorialMovesOf(page, tutorialTopicsOf(page), 'app').map((move) => [`${page} ${move.step}-${move.action}`, move] as const),
)

beforeEach(() => {
  // 금액이 굴러가는 동안의 갱신이 테스트 밖에서 일어나지 않게 한다.
  jest.useFakeTimers()
  mockRegistered.length = 0
  installFakePreferences()
  installNoopNativePorts()
})

afterEach(() => jest.useRealTimers())

async function renderDemo(scene: DemoScene): ReturnType<typeof renderOverlay> {
  const view = await renderOverlay(
    <QueryClientProvider client={queryClient}>
      <TutorialDemo scene={scene} rises={false} moves={false} />
    </QueryClientProvider>,
  )
  // 인벤토리는 격자의 폭을 잰 뒤에 칸을 그린다.
  const grid = view.queryByTestId('inventory-grid', { includeHiddenElements: true })
  await act(async () => {
    if (grid !== null) fireEvent(grid, 'layout', { nativeEvent: { layout: { width: 360, height: 400 } } })
  })
  return view
}

describe('TutorialDemo', () => {
  it.each(MOVES)('%s 동작의 밝힐 곳이 하나 있다', async (_name, { scene, anchor }) => {
    await renderDemo(scene)
    expect(mockRegistered.filter((name) => name === anchor)).toEqual([anchor])
  })

  it.each(['auto', 'manual'] as const)('보스 관리는 추적 방식이 %s 여도 같은 보스를 밝힌다', async (mode) => {
    useTrackingModeStore.setState({ mode })
    const { scene } = tutorialMovesOf('boss-manage', ['party-setting'], 'app')[0]!
    await renderDemo(scene)
    expect(mockRegistered).toEqual(expect.arrayContaining(['boss-manage-party', 'boss-manage-difficulty']))
  })

  // 화면 전체를 덮는 층 밖에 서면 가계부와 높이를 나눠 가져, 어두운 배경이 화면 가운데에서 끊긴다.
  it('조각 가격의 입력 카드가 화면 전체를 덮는 층 안에 선다', async () => {
    const view = await renderDemo(cashbook({ sheet: 'sale', priceCard: true }))
    const layer = view.getByTestId('input-card-layer', { includeHiddenElements: true })
    expect(within(layer).getByTestId('input-card-scrim', { includeHiddenElements: true })).toBeTruthy()
  })

  // 섞이면 폼의 금액과 저장한 뒤 목록의 금액이 달라진다.
  it('판매 폼의 수수료에 내 MVP 등급이 섞이지 않는다', async () => {
    useMvpGradeStore.setState({
      context: { histories: new Map([['me', [{ startDate: '2020-01-01', grade: 'black' }]]]), sightings: [], fallbackOcid: null },
    })
    const view = await renderDemo(cashbook({ sheet: 'sale', priced: true }))
    expect(view.getByText('5%', { includeHiddenElements: true })).toBeTruthy()
  })
})
