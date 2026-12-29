// 튜토리얼의 모든 데모 화면에 그때 밝힐 곳이 하나씩 있는지 본다. 없으면 3초 뒤에 튜토리얼이 닫히고, 둘이면 엉뚱한 줄을 밝힌다.
import { act, fireEvent } from '@testing-library/react-native'
import { QueryClientProvider } from '@tanstack/react-query'

import { queryClient } from '@maple-routine/core/features/query/client'
import { useMvpGradeStore } from '@maple-routine/core/features/mvp-grade/store'
import { cashbook, type DemoScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { TUTORIAL_LIST, tutorialMovesOf, type TutorialAnchor, type TutorialLayout } from '@maple-routine/core/features/tutorial/steps'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { 태블릿_창, 폰_창으로 } from '../../today/widgets/__tests__/tablet-window'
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

/** 데모 화면마다 그 화면에서 밝히는 곳들. 여러 동작이 같은 화면을 쓴다 */
function scenesOf(layout: TutorialLayout): (readonly [string, DemoScene, TutorialAnchor[]])[] {
  return TUTORIAL_LIST.flatMap(({ page }) => {
    const scenes = new Map<string, readonly [string, DemoScene, TutorialAnchor[]]>()
    for (const { step, action, scene, anchor } of tutorialMovesOf(page, layout)) {
      const key = JSON.stringify(scene)
      const anchors = scenes.get(key)?.[2] ?? []
      scenes.set(key, [scenes.get(key)?.[0] ?? `${page} ${step}-${action}`, scene, anchors.includes(anchor) ? anchors : [...anchors, anchor]])
    }
    return [...scenes.values()]
  })
}

const { default: nativeMethods } = jest.requireActual<{ default: { measureInWindow: jest.Mock } }>('@react-native/jest-preset/jest/MockNativeMethods')

beforeEach(() => {
  nativeMethods.measureInWindow.mockImplementation((done: (...box: number[]) => void) => done(300, 300, 40, 40))
  // 금액이 굴러가는 동안의 갱신이 테스트 밖에서 일어나지 않게 한다.
  jest.useFakeTimers()
  mockRegistered.length = 0
  installFakePreferences()
  installNoopNativePorts()
})

afterEach(() => {
  nativeMethods.measureInWindow.mockReset()
  jest.useRealTimers()
})

async function renderDemo(scene: DemoScene): ReturnType<typeof renderOverlay> {
  const view = await renderOverlay(
    <QueryClientProvider client={queryClient}>
      <TutorialDemo scene={scene} rises={false} moves={false} />
    </QueryClientProvider>,
  )
  // 난이도 줄은 고른 보스의 위치를 잰 뒤에 열린다.
  await act(async () => jest.advanceTimersByTime(200))
  // 인벤토리는 격자의 폭을, 난이도 줄은 자기 크기를 잰 뒤에 그린다.
  for (const id of ['inventory-grid', 'boss-difficulty-popover']) {
    const measured = view.queryByTestId(id, { includeHiddenElements: true })
    await act(async () => {
      if (measured !== null) fireEvent(measured, 'layout', { nativeEvent: { layout: { width: 360, height: 400 } } })
    })
  }
  return view
}

describe('TutorialDemo', () => {
  const registered = (anchors: readonly TutorialAnchor[]) => mockRegistered.filter((name) => anchors.includes(name)).sort()

  it.each(scenesOf('app'))('폰 · %s 화면에 밝힐 곳이 하나씩 있다', async (_name, scene, anchors) => {
    await renderDemo(scene)
    expect(registered(anchors)).toEqual([...anchors].sort())
  })

  describe.each(['세로', '가로'] as const)('태블릿 %s', (side) => {
    beforeEach(() => 태블릿_창(side))
    afterEach(폰_창으로)

    it.each(scenesOf('tablet'))('%s 화면에 밝힐 곳이 하나씩 있다', async (_name, scene, anchors) => {
      await renderDemo(scene)
      expect(registered(anchors)).toEqual([...anchors].sort())
    })
  })

  // 버튼 이름만 바꾸면 튜토리얼이 화면에 없는 버튼을 누르라고 말한다.
  it.each(TUTORIAL_LIST)('$label 의 문구가 따옴표로 부르는 이름이 그 튜토리얼의 화면에 있다', async ({ page }) => {
    const moves = tutorialMovesOf(page, 'app')
    // `⋯` 는 그림으로 그린 버튼이다.
    const names = new Set(moves.flatMap(({ title, text }) => [...`${title} ${text}`.matchAll(/‘([^’⋯]+)’/g)].map(([, name]) => name!)))
    for (const [, scene] of scenesOf('app').filter(([name]) => name.startsWith(`${page} `))) {
      const view = await renderDemo(scene)
      const seen = (name: string) => [view.queryAllByText, view.queryAllByLabelText].some((find) => find(name, { includeHiddenElements: true, exact: false }).length > 0)
      for (const name of names) if (seen(name)) names.delete(name)
      await view.unmount()
    }
    expect([...names]).toEqual([])
  })

  it.each(['auto', 'manual'] as const)('보스 관리는 추적 방식이 %s 여도 같은 보스를 밝힌다', async (mode) => {
    useTrackingModeStore.setState({ mode })
    const { scene } = tutorialMovesOf('boss-manage', 'app')[0]!
    await renderDemo(scene)
    expect(mockRegistered).toEqual(expect.arrayContaining(['boss-manage-party', 'boss-manage-difficulty']))
  })

  // 섞이면 폼의 금액과 저장한 뒤 목록의 금액이 달라진다.
  it('판매 폼의 수수료에 내 MVP 등급이 섞이지 않는다', async () => {
    useMvpGradeStore.setState({
      context: { histories: new Map([['me', [{ startDate: '2020-01-01', grade: 'black' }]]]), sightings: [], fallbackOcid: null },
    })
    const view = await renderDemo(cashbook({ sheet: 'sale' }))
    expect(view.getByText('5%', { includeHiddenElements: true })).toBeTruthy()
  })
})
