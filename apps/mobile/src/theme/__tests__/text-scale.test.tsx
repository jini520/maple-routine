// 글자 크기 페이지가 고른 배수를 페이지 안에서만 보여 주는 자리.
import { act } from '@testing-library/react-native'
import { Profiler } from 'react'
import { Dimensions } from 'react-native'

import { flattenStyle, renderAtom, renderOverlay } from '../../components/__tests__/render-atom'
import { Text } from '../../components/atoms'
import { TEXT_REFERENCE_WIDTH } from '@maple-routine/core/lib/text-size'
import { TextScaleScope } from '../text-scale'
import { __resetTextScaleForTest, setTextScale } from '@maple-routine/core/features/text-size/scale'

/** 화면 폭. 넓으면 상한이 걸리지 않는다. */
function useWidth(width: number): void {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height: 844, scale: 3, fontScale: 1 })
}

async function renderPair(scale: number): Promise<{ outside: number; inside: number }> {
  const view = await renderAtom(
    <>
      <Text testID="outside" className="text-sm">바깥</Text>
      <TextScaleScope scale={scale}>
        <Text testID="inside" className="text-sm">안쪽</Text>
      </TextScaleScope>
    </>,
  )
  const sizeOf = (testID: string): number => flattenStyle(view.getByTestId(testID).props.style).fontSize as number
  return { outside: sizeOf('outside'), inside: sizeOf('inside') }
}

beforeEach(() => {
  __resetTextScaleForTest()
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('TextScaleScope', () => {
  it('안쪽 글자만 준 배수를 받고 바깥은 지금 배수 그대로다', async () => {
    useWidth(TEXT_REFERENCE_WIDTH * 2)

    const { outside, inside } = await renderPair(1.2)

    expect(inside).toBeCloseTo(outside * 1.2)
  })

  it('지금 배수가 달라도 안쪽은 준 배수를 지킨다', async () => {
    useWidth(TEXT_REFERENCE_WIDTH * 2)
    setTextScale(0.9)

    const { outside, inside } = await renderPair(1)

    expect(outside).toBeCloseTo(inside * 0.9)
  })

  it('좁은 화면의 상한은 안쪽에도 걸린다', async () => {
    useWidth(TEXT_REFERENCE_WIDTH)

    const { outside, inside } = await renderPair(1.2)

    expect(inside).toBeCloseTo(outside)
  })
})

// 상한은 한 줄 라벨이 넘치지 않게 두었고, 오른쪽 레일 화면에서 글자가 놓이는 폭은 창 폭이 아니라 콘텐츠 폭이다.
describe('오른쪽 레일 화면', () => {
  it('글자 배수 상한이 창 폭(466)이 아니라 콘텐츠 폭(382)으로 걸린다', async () => {
    useWidth(466)

    const view = await renderOverlay(
      <>
        <TextScaleScope scale={1}>
          <Text testID="base" className="text-sm">기준</Text>
        </TextScaleScope>
        <TextScaleScope scale={1.2}>
          <Text testID="large" className="text-sm">크게</Text>
        </TextScaleScope>
      </>,
      { frame: { x: 0, y: 0, width: 466, height: 844 }, insets: { top: 0, left: 0, right: 84, bottom: 34 } },
    )
    const sizeOf = (testID: string): number => flattenStyle(view.getByTestId(testID).props.style).fontSize as number

    expect(sizeOf('large')).toBeCloseTo(sizeOf('base') * (382 / TEXT_REFERENCE_WIDTH))
  })
})

// 태블릿을 돌리면 폭은 바뀌지만 글자 크기는 그대로다. 폭을 구독하면 화면의 글자가 모두 다시 그려져 도는 것이 늦어진다.
describe('창 폭이 바뀔 때', () => {
  const 창 = (width: number) => ({ width, height: 844, scale: 2, fontScale: 1 })
  const 바꾼다 = (width: number): Promise<void> => act(async () => Dimensions.set({ window: 창(width), screen: 창(width) }))

  async function 그린다(): Promise<{ renders: () => number; size: () => number }> {
    const onRender = jest.fn()
    setTextScale(1.2)
    const view = await renderAtom(
      <Profiler id="text" onRender={onRender}>
        <Text testID="text" className="text-sm">글자</Text>
      </Profiler>,
    )
    return {
      renders: () => onRender.mock.calls.length,
      size: () => flattenStyle(view.getByTestId('text').props.style).fontSize as number,
    }
  }

  it('상한이 걸리지 않는 폭끼리면 글자를 다시 그리지 않는다', async () => {
    Dimensions.set({ window: 창(834), screen: 창(834) })
    const text = await 그린다()
    const before = text.renders()

    await 바꾼다(1194)

    expect(text.renders()).toBe(before)
  })

  it('좁은 폭에서는 상한을 따라 바뀐다', async () => {
    Dimensions.set({ window: 창(834), screen: 창(834) })
    const text = await 그린다()
    const wide = text.size()

    await 바꾼다(TEXT_REFERENCE_WIDTH)

    expect(text.size()).toBeCloseTo(wide / 1.2)
  })
})
