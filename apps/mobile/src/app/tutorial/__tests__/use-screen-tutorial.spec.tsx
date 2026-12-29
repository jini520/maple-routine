// 화면의 튜토리얼이 화면 전환이 끝난 뒤에 시작하는가. 화면이 처음 그려질 때는 전환이 시작했다는 신호가 아직 오지 않아서, 전환 중이 아닌 것으로
// 보면 미끄러져 들어오는 화면 위에 첫 화면이 뜬다.
import { NavigationContext } from '@react-navigation/native'
import { act, render } from '@testing-library/react-native'

import { holdTutorial } from '@maple-routine/core/features/tutorial/store'
import { 초점가짜 } from '../../../hooks/__tests__/screen-focus-fake'
import { useScreenTutorial } from '../use-screen-tutorial'

const mockEnter = jest.fn<Promise<void>, [string, string]>(async () => undefined)
jest.mock('@maple-routine/core/features/tutorial/store', () => ({
  ...jest.requireActual('@maple-routine/core/features/tutorial/store'),
  enterTutorial: (page: string, layout: string) => mockEnter(page, layout),
}))
jest.mock('../use-tutorial-layout', () => ({ useTutorialLayout: () => 'app' }))

const drawn = jest.fn()

function Screen(props: { ready: boolean }): null {
  drawn()
  useScreenTutorial('boss-manage', props)
  return null
}

async function push() {
  const stack = 초점가짜(true)
  const own = 초점가짜(true, stack)
  const at = (ready: boolean) => (
    <NavigationContext.Provider value={own.navigation as never}>
      <Screen ready={ready} />
    </NavigationContext.Provider>
  )
  const view = await render(at(true))
  return { stack, own, setReady: (ready: boolean) => view.rerender(at(ready)) }
}

const later = () => act(async () => jest.advanceTimersByTime(1000))

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
})
afterEach(() => jest.useRealTimers())

it('새로 연 화면은 전환이 끝난 뒤에 시작하고, 기다리느라 화면을 다시 그리지 않는다', async () => {
  const { stack } = await push()
  await stack.보내기('transitionStart')
  expect(mockEnter).not.toHaveBeenCalled()
  await stack.보내기('transitionEnd')
  expect(mockEnter).toHaveBeenCalledWith('boss-manage', 'app')
  await later()
  expect(mockEnter).toHaveBeenCalledTimes(1)
  expect(drawn).toHaveBeenCalledTimes(1)
})

it('탭처럼 전환이 없는 화면은 잠시 뒤에 시작한다', async () => {
  await push()
  await later()
  expect(mockEnter).toHaveBeenCalledTimes(1)
})

it('기다리는 동안 다른 화면으로 가거나 시트를 열면 시작하지 않는다', async () => {
  const left = await push()
  await left.own.보내기('blur')
  await later()
  const covered = await push()
  await covered.setReady(false)
  await later()
  expect(mockEnter).not.toHaveBeenCalled()
})

it('다른 창이 떠 있으면 닫힌 뒤에 시작한다', async () => {
  const release = holdTutorial()
  await push()
  await later()
  expect(mockEnter).not.toHaveBeenCalled()
  await act(async () => release())
  await later()
  expect(mockEnter).toHaveBeenCalledTimes(1)
})
