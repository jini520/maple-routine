/**
 * @jest-environment jsdom
 */
// 가계부의 떠 있는 ＋. 제목 줄의 버튼이 화면 밖일 때만 서고, 섰는지를 바깥(인벤토리 가방 단추)에 알린다.
import { act, createRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { SpeedDial } from '../SpeedDial'

let host: HTMLDivElement
let root: Root
let report: (isIntersecting: boolean) => void = () => {}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  // jsdom 에는 IntersectionObserver 가 없다. 제목 줄이 화면에 드나드는 것을 손으로 알린다.
  ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      report = (isIntersecting) => callback([{ isIntersecting }])
    }
    observe() {}
    disconnect() {}
  }
})

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function renderDial(onShownChange: (shown: boolean) => void) {
  const watch = createRef<HTMLElement>()
  const title = document.createElement('div')
  ;(watch as { current: HTMLElement | null }).current = title
  act(() => root.render(<SpeedDial label="기록 추가" items={[]} watch={watch} onSelect={() => {}} onShownChange={onShownChange} />))
}

const plus = () => host.querySelector('button[aria-label="기록 추가"]')

describe('가계부의 떠 있는 ＋', () => {
  it('제목 줄이 화면 밖으로 나가면 서서 섰다고 알리고, 돌아오면 지고 졌다고 알린다', () => {
    const onShownChange = jest.fn()
    renderDial(onShownChange)
    expect(plus()).toBeNull()

    act(() => report(false))
    expect(plus()).not.toBeNull()
    expect(onShownChange).toHaveBeenLastCalledWith(true)

    act(() => report(true))
    expect(plus()).toBeNull()
    expect(onShownChange).toHaveBeenLastCalledWith(false)
  })

  // 가계부를 떠나면 ＋ 도 사라진다. 알리지 않으면 다른 페이지에서 가방 단추가 없는 ＋ 위에 떠 있다.
  it('선 채로 페이지를 떠나면 졌다고 알린다', () => {
    const onShownChange = jest.fn()
    renderDial(onShownChange)
    act(() => report(false))

    act(() => root.render(<div />))
    expect(onShownChange).toHaveBeenLastCalledWith(false)
  })
})
