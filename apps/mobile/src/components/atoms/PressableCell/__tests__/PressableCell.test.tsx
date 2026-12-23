/**
 * 칸 상자 전체를 누르는 자리로 만드는 누르개(`PressableCell`)와 그 안의 값 누르개(`CellButton`).
 *
 * 칸을 그리는 부품과 값 누르개를 그리는 부품이 따로라서, 상자는 안의 값 누르개가 맡긴 누름을 부른다.
 */
import { fireEvent } from '@testing-library/react-native'
import { Pressable } from 'react-native'

import { ThemeProvider } from '../../../../theme/ThemeProvider'
import { renderAtom } from '../../../__tests__/render-atom'
import { Text } from '../../Text/Text'
import { CellButton, PressableCell } from '../PressableCell'

function 칸(props: { onPress?: () => void; disabled?: boolean; showsButton?: boolean; onCheck?: () => void }) {
  return (
    <PressableCell testID="cell">
      <Text>금액</Text>
      {props.onCheck !== undefined && (
        <Pressable testID="check" role="checkbox" aria-label="같이 기록하기" onPress={props.onCheck}>
          <Text>체크</Text>
        </Pressable>
      )}
      {props.showsButton !== false && (
        <CellButton role="button" aria-label="금액" disabled={props.disabled} onPress={props.onPress}>
          <Text>0</Text>
        </CellButton>
      )}
    </PressableCell>
  )
}

describe('PressableCell', () => {
  it('상자의 칸 이름을 누르면 안의 값 누르개를 누른 것과 같다', async () => {
    const onPress = jest.fn()
    const view = await renderAtom(칸({ onPress }))

    fireEvent.press(view.getByText('금액'))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('값 누르개가 막히면 상자를 눌러도 불리지 않는다', async () => {
    const onPress = jest.fn()
    const view = await renderAtom(칸({ onPress, disabled: true }))

    fireEvent.press(view.getByText('금액'))

    expect(onPress).not.toHaveBeenCalled()
  })

  it('상자 안에 따로 선 누르개를 누르면 그것만 불린다', async () => {
    const onPress = jest.fn()
    const onCheck = jest.fn()
    const view = await renderAtom(칸({ onPress, onCheck }))

    fireEvent.press(view.getByTestId('check'))

    expect(onCheck).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
  })

  // 값 누르개의 `onPress` 는 그릴 때마다 새 함수다. 상자가 처음 받은 것을 쥐고 있으면 옛 값으로 카드를 연다.
  it('값 누르개를 다시 그리면 상자는 새로 받은 누름을 부른다', async () => {
    const before = jest.fn()
    const after = jest.fn()
    const view = await renderAtom(칸({ onPress: before }))

    await view.rerender(<ThemeProvider>{칸({ onPress: after })}</ThemeProvider>)
    fireEvent.press(view.getByText('금액'))

    expect(before).not.toHaveBeenCalled()
    expect(after).toHaveBeenCalledTimes(1)
  })

  it('값 누르개가 빠지면 상자를 눌러도 아무 일이 없다', async () => {
    const onPress = jest.fn()
    const view = await renderAtom(칸({ onPress }))

    await view.rerender(<ThemeProvider>{칸({ onPress, showsButton: false })}</ThemeProvider>)
    fireEvent.press(view.getByText('금액'))

    expect(onPress).not.toHaveBeenCalled()
  })

  it('`onPress` 를 준 상자는 그것을 부른다', async () => {
    const onPress = jest.fn()
    const view = await renderAtom(
      <PressableCell testID="cell" onPress={onPress}>
        <Text>판매가</Text>
      </PressableCell>,
    )

    fireEvent.press(view.getByText('판매가'))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  // 상자까지 읽히면 같은 칸이 버튼 둘로 읽힌다.
  it('상자는 스크린 리더에 읽히지 않고 값 누르개만 버튼으로 읽힌다', async () => {
    const view = await renderAtom(칸({ onPress: jest.fn() }))

    expect(view.getByTestId('cell').props.accessible).toBe(false)
    expect(view.getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual(['금액'])
  })
})
