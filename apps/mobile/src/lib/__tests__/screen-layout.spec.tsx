// 화면을 돌렸을 때 새 폭이 언제, 누구에게 닿는가. 모두 한 번에 그리면 다 그릴 때까지 옛 배치가 보인다.
import { act, render, screen } from '@testing-library/react-native'
import { useLayoutEffect, type ReactNode } from 'react'
import { Dimensions, Platform, Text, type LayoutChangeEvent } from 'react-native'

import { QuerySubscribedContext } from '@maple-routine/core/features/query/subscription'
import { ScreenLayoutProvider, isTabletLayout, syncWindowSize, useScreenLayout } from '../screen-layout'

const 세로 = { width: 834, height: 1194, scale: 2, fontScale: 1 }
const 가로 = { width: 1194, height: 834, scale: 2, fontScale: 1 }

async function 돌린다(window: typeof 세로): Promise<void> {
  await act(async () => Dimensions.set({ window, screen: window }))
}

async function 기다린다(ms: number): Promise<void> {
  await act(async () => jest.advanceTimersByTimeAsync(ms))
}

/** 이름마다 화면에 나간 폭을 차례로 */
const shown = new Map<string, number[]>()

function Probe(props: { name: string }): React.JSX.Element {
  const { name } = props
  const width = useScreenLayout((layout) => layout.windowWidthPx)
  useLayoutEffect(() => {
    shown.set(name, [...(shown.get(name) ?? []), width])
  }, [name, width])
  return <Text testID={name}>{width}</Text>
}

function 화면(props: { visible: boolean; children: ReactNode }): React.JSX.Element {
  return (
    <QuerySubscribedContext.Provider value={props.visible}>
      <ScreenLayoutProvider>{props.children}</ScreenLayoutProvider>
    </QuerySubscribedContext.Provider>
  )
}

beforeEach(() => {
  jest.useFakeTimers()
  shown.clear()
  Dimensions.set({ window: 세로, screen: 세로 })
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

describe('useScreenLayout', () => {
  it('고른 값이 그대로면 화면을 돌려도 다시 그리지 않는다', async () => {
    const rendered = jest.fn()
    function TabletOnly(): React.JSX.Element {
      rendered()
      return <Text testID="태블릿">{String(useScreenLayout(isTabletLayout))}</Text>
    }
    await render(
      <화면 visible>
        <TabletOnly />
        <Probe name="폭" />
      </화면>,
    )
    rendered.mockClear()

    await 돌린다(가로)

    expect(screen.getByTestId('폭')).toHaveTextContent(String(가로.width))
    expect(screen.getByTestId('태블릿')).toHaveTextContent('true')
    expect(rendered).not.toHaveBeenCalled()
  })
})

describe('ScreenLayoutProvider', () => {
  it('보이는 화면은 바로 새 폭을 받고, 가려진 화면은 창이 다 돈 뒤에 하나씩 받는다', async () => {
    await render(
      <>
        <화면 visible={false}>
          <Probe name="가려짐1" />
        </화면>
        <화면 visible={false}>
          <Probe name="가려짐2" />
        </화면>
        <화면 visible>
          <Probe name="보임" />
        </화면>
      </>,
    )

    await 돌린다(가로)
    expect(shown.get('보임')).toEqual([세로.width, 가로.width])
    await 기다린다(500)
    expect(shown.get('가려짐1')).toEqual([세로.width])

    await 기다린다(100)
    expect(shown.get('가려짐1')).toEqual([세로.width, 가로.width])
    expect(shown.get('가려짐2')).toEqual([세로.width])

    await 기다린다(100)
    expect(shown.get('가려짐2')).toEqual([세로.width, 가로.width])
  })

  it('차례가 오기 전에 그 화면을 열면 바로 새 폭이다', async () => {
    const view = await render(
      <화면 visible={false}>
        <Probe name="탭" />
      </화면>,
    )
    await 돌린다(가로)

    await view.rerender(
      <화면 visible>
        <Probe name="탭" />
      </화면>,
    )

    expect(screen.getByTestId('탭')).toHaveTextContent(String(가로.width))
  })

  it('가려진 화면의 차례가 오기 전에 되돌리면 그 화면은 다시 그리지 않는다', async () => {
    await render(
      <화면 visible={false}>
        <Probe name="가려짐" />
      </화면>,
    )

    await 돌린다(가로)
    await 기다린다(300)
    await 돌린다(세로)
    await 기다린다(2000)

    expect(shown.get('가려짐')).toEqual([세로.width])
  })

  it('감싸개 밖에서는 바로 받는다', async () => {
    await render(<Probe name="시트" />)
    await 돌린다(가로)
    expect(screen.getByTestId('시트')).toHaveTextContent(String(가로.width))
  })
})

describe('syncWindowSize', () => {
  const 놓인다 = (width: number, height: number): Promise<void> =>
    act(async () => syncWindowSize({ nativeEvent: { layout: { x: 0, y: 0, width, height } } } as LayoutChangeEvent))

  it('React Native 가 직전 방향의 크기를 알려도 앱이 놓인 크기로 그린다', async () => {
    await render(<Probe name="화면" />)
    // 앱이 배경에서 먼저 켜졌을 때의 차례. 가로로 돌리면 세로 크기가 오고 그 뒤에 창이 돈다.
    await 돌린다({ ...세로 })
    await 놓인다(가로.width, 가로.height)

    expect(screen.getByTestId('화면')).toHaveTextContent(String(가로.width))
    expect(Dimensions.get('window')).toEqual(가로)
  })

  it('크기가 같으면 알리지 않는다', async () => {
    const onChange = jest.fn()
    const subscription = Dimensions.addEventListener('change', onChange)
    await 놓인다(세로.width, 세로.height)
    subscription.remove()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('안드로이드는 그대로 둔다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    await 놓인다(가로.width, 가로.height)
    expect(Dimensions.get('window')).toEqual(세로)
  })
})
