/**
 * @jest-environment jsdom
 */
// 바닥 고정 영역이 높이를 재서 폭 구간 상자에 적는지. 문서 끝 여백과 가방 단추의 자리가 이 값을 쓴다.
import { act } from 'react'
import { createRoot } from 'react-dom/client'

import { BottomDock } from '../BottomDock'

let resized: () => void
beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    constructor(callback: () => void) {
      resized = callback
    }
    observe() {}
    disconnect() {}
  }
})

// 단계마다 버튼 수가 달라 높이가 바뀐다. 늦게 따라가면 footer 끝이 영역에 가리고, 걷은 뒤에 남으면 다른 페이지 끝에 빈 자리가 생긴다.
it('높이를 폭 구간 상자에 적고, 바뀌면 다시 적고, 걷히면 지운다', () => {
  const height = jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(126)
  const frame = document.createElement('div')
  frame.dataset.frame = 'phone'
  const root = createRoot(frame)
  const written = () => frame.style.getPropertyValue('--bottom-dock-height')

  act(() => root.render(<BottomDock>저장</BottomDock>))
  expect(written()).toBe('126px')

  height.mockReturnValue(80)
  resized()
  expect(written()).toBe('80px')

  act(() => root.unmount())
  expect(written()).toBe('')
  height.mockRestore()
})
