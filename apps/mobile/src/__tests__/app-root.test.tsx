// 앱 맨 바깥의 배선. 화면을 돌릴 때 창 크기가 어디서 오고, 무엇이 다시 그려지는가.
import { act, render, screen } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import App from '../../App'

/** 색을 쓰는 부품이 다시 그려진 횟수 */
const mockPaints = { count: 0 }

// Tailwind 입력 파일. 컴파일한 스타일은 `jest.setup.js` 가 넣는다.
jest.mock('../../global.css', () => ({}))
jest.mock('../app/AppShell', () => ({ AppShell: () => null }))
jest.mock('../app/tutorial/TutorialHost', () => ({ TutorialHost: () => null }))
jest.mock('../components/organisms/InputCard/InputCardHost', () => ({ InputCardHost: () => null }))
jest.mock('../components/organisms/Toast/ToastStack', () => ({ ToastStack: () => null }))
// 앱 본문 자리. NativeWind 의 변수 묶음이 바뀌면 `className` 으로 색을 쓰는 부품은 부모와 상관없이 다시 그려진다.
jest.mock('../app/QueryCacheProvider', () => {
  const { Profiler } = jest.requireActual('react') as typeof import('react')
  const { View } = jest.requireActual('react-native') as typeof import('react-native')
  return {
    QueryCacheProvider: () => (
      <Profiler id="본문" onRender={() => (mockPaints.count += 1)}>
        <View className="bg-surface" testID="본문" />
      </Profiler>
    ),
  }
})

const 세로 = { width: 834, height: 1194 }
const 가로 = { width: 1194, height: 834 }

type Handler = (event: { nativeEvent: unknown }) => void

/** 그 프롭을 가진 가장 바깥 네이티브 뷰에 이벤트를 보낸다 */
async function 보낸다(prop: string, nativeEvent: unknown): Promise<void> {
  const [outermost] = screen.container.queryAll((node) => typeof node.props[prop] === 'function')
  await act(async () => (outermost!.props[prop] as Handler)({ nativeEvent }))
}

const 안전영역 = (bottom: number): Promise<void> =>
  보낸다('onInsetsChange', { insets: { top: 32, right: 0, bottom, left: 0 }, frame: { x: 0, y: 0, ...세로 } })

beforeEach(async () => {
  const size = { ...세로, scale: 2, fontScale: 1 }
  Dimensions.set({ window: size, screen: size })
  await render(<App />)
  await 안전영역(20)
})

it('앱 맨 바깥 화면이 놓인 크기가 창 크기가 된다', async () => {
  await 보낸다('onLayout', { layout: { x: 0, y: 0, ...가로 } })

  expect(Dimensions.get('window')).toMatchObject(가로)
})

it('안전영역이 바뀌어도 색을 쓰는 부품을 다시 그리지 않는다', async () => {
  expect(screen.getByTestId('본문')).toBeOnTheScreen()
  const before = mockPaints.count

  await 안전영역(0)
  await 안전영역(20)

  expect(mockPaints.count).toBe(before)
})
