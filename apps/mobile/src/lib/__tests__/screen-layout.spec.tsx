// 화면을 돌렸을 때 새 폭이 언제 닿는가. 보이는 화면과 가려진 탭을 한꺼번에 그리면 다 그릴 때까지 옛 배치가 보인다.
import { act, render, screen } from '@testing-library/react-native'
import { useLayoutEffect } from 'react'
import { Dimensions, Text } from 'react-native'

import { QuerySubscribedContext } from '@maple-routine/core/features/query/subscription'
import { ScreenLayoutProvider, useScreenLayout } from '../screen-layout'

const 세로 = { width: 834, height: 1194, scale: 2, fontScale: 1 }
const 가로 = { width: 1194, height: 834, scale: 2, fontScale: 1 }

async function 돌린다(window: typeof 세로): Promise<void> {
  await act(async () => Dimensions.set({ window, screen: window }))
}

/** 이름마다 마지막으로 화면에 나간 폭 */
const shown = new Map<string, number>()

function Probe(props: { name: string; onShow?: () => void }): React.JSX.Element {
  const { name, onShow } = props
  const width = useScreenLayout().windowWidthPx
  useLayoutEffect(() => {
    shown.set(name, width)
    onShow?.()
  }, [name, width, onShow])
  return <Text testID={name}>{width}</Text>
}

beforeEach(() => {
  shown.clear()
  Dimensions.set({ window: 세로, screen: 세로 })
})

describe('ScreenLayoutProvider', () => {
  it('보이는 화면이 새 폭으로 나갈 때 가려진 화면은 아직 옛 폭이고, 그 뒤에 따라온다', async () => {
    const hiddenWhenShown: (number | undefined)[] = []
    const onShow = (): void => {
      hiddenWhenShown.push(shown.get('가려짐'))
    }
    // 가려진 화면을 앞에 둔다. 한꺼번에 나가면 보이는 화면의 차례에 이미 새 폭이 적혀 있다.
    await render(
      <>
        <QuerySubscribedContext.Provider value={false}>
          <ScreenLayoutProvider>
            <Probe name="가려짐" />
          </ScreenLayoutProvider>
        </QuerySubscribedContext.Provider>
        <ScreenLayoutProvider>
          <Probe name="보임" onShow={onShow} />
        </ScreenLayoutProvider>
      </>,
    )

    await 돌린다(가로)

    expect(hiddenWhenShown).toEqual([세로.width, 세로.width])
    expect(screen.getByTestId('보임')).toHaveTextContent(String(가로.width))
    expect(screen.getByTestId('가려짐')).toHaveTextContent(String(가로.width))
  })

  it('감싸개 밖에서는 바로 받는다', async () => {
    await render(<Probe name="시트" />)
    await 돌린다(가로)
    expect(screen.getByTestId('시트')).toHaveTextContent(String(가로.width))
  })
})
