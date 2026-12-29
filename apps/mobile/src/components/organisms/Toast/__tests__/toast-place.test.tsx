/**
 * 토스트가 서는 자리. 시트 · 가운데 창 · 입력 카드가 열려 있으면 그것에 가려지지 않는 위쪽으로 옮긴다.
 *
 * 스택은 하나다. 자리 셋(하단 바 위 · 화면 위쪽 · 가운데 창 안의 위쪽) 가운데 한 곳만 그린다.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { act, within } from '@testing-library/react-native'
import { Text } from 'react-native'

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../__tests__/bottom-sheet-internal-fake')>(
        '../../../__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

import { closeInputCard, openInputCard } from '@maple-routine/core/features/input-card/store'
import { __resetToastsForTest, useToastStore } from '@maple-routine/core/features/toast/store'

import { flattenStyle, flushAnimationFrame, renderOverlay, 테스트_안전영역 } from '../../../__tests__/render-atom'
import { BottomSheet } from '../../BottomSheet/BottomSheet'
import { Modal } from '../../Modal/Modal'
import { ToastStack } from '../ToastStack'

const noop = (): void => undefined

/** 앱 뿌리와 같은 차례. 하단 바 위의 스택이 먼저 서고, 시트와 창 뒤에 위쪽 스택이 선다 */
function Scene(props: { sheet?: boolean; modal?: boolean; second?: boolean }): React.JSX.Element {
  return (
    <>
      <ToastStack hasTabBar={false} />
      {props.sheet && (
        <BottomSheet label="시트" onClose={noop}>
          <Text>시트 내용</Text>
        </BottomSheet>
      )}
      {props.modal && (
        <Modal onClose={noop} testId="first">
          <Modal.Card>
            <Text>창</Text>
          </Modal.Card>
        </Modal>
      )}
      {props.second && (
        <Modal onClose={noop} testId="second">
          <Modal.Card>
            <Text>둘째 창</Text>
          </Modal.Card>
        </Modal>
      )}
      <ToastStack place="top" />
    </>
  )
}

type Opened = Parameters<typeof Scene>[0]

/** 열린 것을 바꾸는 손잡이. 다시 그리면 `renderOverlay` 가 두른 프로바이더를 잃어서 장면 안에서 바꾼다 */
let setOpened: (next: Opened) => void = noop

function Stage(props: { initial: Opened }): React.JSX.Element {
  const [opened, set] = useState(props.initial)
  useEffect(() => {
    setOpened = set
  }, [])
  return <Scene {...opened} />
}

async function show(props: Opened): ReturnType<typeof renderOverlay> {
  const view = await renderOverlay(<Stage initial={props} />)
  await act(async () => useToastStore.getState().showError('저장하지 못했습니다'))
  await flushAnimationFrame()
  return view
}

/** 위쪽 자리. 위 안전영역 아래 8 */
const TOP = 테스트_안전영역.insets.top + 8

afterEach(async () => {
  await act(async () => {
    closeInputCard()
    __resetToastsForTest()
  })
})

describe('토스트가 서는 자리', () => {
  it('열린 것이 없으면 하단 바 위에 선다', async () => {
    const view = await show({})

    const stacks = view.getAllByTestId('toast-stack')
    expect(stacks).toHaveLength(1)
    expect(flattenStyle(stacks[0]!.props.style).top).toBeUndefined()
    expect(flattenStyle(stacks[0]!.props.style).bottom).toEqual(expect.any(Number))
  })

  // 시트는 하단 바 위의 토스트보다 뒤에 그려져서 그 자리의 토스트를 가린다.
  it('시트가 열려 있으면 화면 위쪽에 선다', async () => {
    const view = await show({ sheet: true })

    const stacks = view.getAllByTestId('toast-stack')
    expect(stacks).toHaveLength(1)
    expect(flattenStyle(stacks[0]!.props.style).top).toBe(TOP)
    expect(flattenStyle(stacks[0]!.props.style).bottom).toBeUndefined()
  })

  // RN 의 `Modal` 은 다른 창이라 밖에서 그린 것은 그 창을 덮지 못한다.
  it('가운데 창이 열려 있으면 그 창 안의 위쪽에 선다', async () => {
    const view = await show({ modal: true })

    expect(view.getAllByTestId('toast-stack')).toHaveLength(1)
    const stack = within(view.getByTestId('first-modal')).getByTestId('toast-stack')
    expect(flattenStyle(stack.props.style).top).toBe(TOP)
  })

  it('시트 위에 가운데 창이 열려 있으면 창 안에만 선다', async () => {
    const view = await show({ sheet: true, modal: true })

    expect(view.getAllByTestId('toast-stack')).toHaveLength(1)
    expect(within(view.getByTestId('first-modal')).getByTestId('toast-stack')).toBeTruthy()
  })

  it('가운데 창이 둘이면 나중에 연 창 안에만 선다', async () => {
    const view = await show({ modal: true, second: true })

    expect(view.getAllByTestId('toast-stack')).toHaveLength(1)
    expect(within(view.getByTestId('second-modal')).getByTestId('toast-stack')).toBeTruthy()
  })

  // 입력 카드는 키보드 위에 붙어 서서, 하단 바 위의 토스트가 키보드와 카드에 가려진다.
  it('입력 카드가 열려 있으면 화면 위쪽에 선다', async () => {
    const view = await show({})
    await act(async () => openInputCard({ label: '조각 개수', value: '', onConfirm: noop }))
    await flushAnimationFrame()

    const stacks = view.getAllByTestId('toast-stack')
    expect(stacks).toHaveLength(1)
    expect(flattenStyle(stacks[0]!.props.style).top).toBe(TOP)

    await act(async () => closeInputCard())
    await flushAnimationFrame()
    expect(flattenStyle(view.getByTestId('toast-stack').props.style).top).toBeUndefined()
  })

  it('시트를 닫으면 하단 바 위로 돌아간다', async () => {
    const view = await show({ sheet: true })

    await act(async () => setOpened({}))
    // 자리를 옮긴 토스트는 새로 들어선다. 들어서는 갱신까지 마친다.
    await flushAnimationFrame()

    expect(flattenStyle(view.getByTestId('toast-stack').props.style).top).toBeUndefined()
  })
})
