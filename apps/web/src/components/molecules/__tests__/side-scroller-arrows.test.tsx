/**
 * @jest-environment jsdom
 */
// 가로로 넘기는 띠의 화살표가 판 바깥에 서는지 판 끝에 걸치는지. 넘기는 폭과 막힘은 `side-scroller.test.tsx` 가 본다.
import { act } from 'react'
import { createRoot } from 'react-dom/client'

import { SideScroller } from '../SideScroller'

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
})

// 창이 1312 보다 좁으면 판 바깥 56 이 화면 밖이라 화살표가 잘린다.
it('판 바깥에 56 이 있으면 바깥에 서고, 모자라면 판 끝에 반쯤 걸친다', () => {
  /** 창 폭과 판 폭을 주고 그린 왼쪽 화살표의 자리. `inset` 은 띠가 판 끝에서 들어간 폭이다 */
  const leftIn = (windowWidth: number, panelWidth: number, inset = 0, zoom = 1) => {
    const margin = (windowWidth - panelWidth) / 2
    const spies = [
      jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const [left, width] = this.hasAttribute('data-frame') ? [0, windowWidth] : [margin + inset, panelWidth - inset * 2]
        return { left: left * zoom, right: (left + width) * zoom, width: width * zoom, top: 0, height: 0 } as DOMRect
      }),
      jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(panelWidth - inset * 2),
    ]
    const box = document.createElement('div')
    box.dataset.frame = 'wide'
    const root = createRoot(box)
    act(() =>
      root.render(
        <SideScroller labels={{ prev: '앞 날', next: '뒤 날' }} stepOf={() => 312} inset={inset} className="flex gap-2">
          <span>칸</span>
        </SideScroller>,
      ),
    )
    const left = box.querySelector<HTMLElement>('[aria-label="앞 날"]')!.style.left
    act(() => root.unmount())
    for (const spy of spies) spy.mockRestore()
    return left
  }
  expect(leftIn(1312, 1200)).toBe('-56px')
  expect(leftIn(1311, 1200)).toBe('-20px')
  expect(leftIn(820, 772)).toBe('-20px')
  // 띠가 판 안쪽에 있어도 판 끝에서 잰다.
  expect(leftIn(1312, 1200, 19)).toBe('-75px')
  expect(leftIn(1280, 1200, 19)).toBe('-39px')
  // 화면 캔버스는 장면을 줄여 그린다. 줄인 크기로 재면 여백이 넉넉한 장면도 걸친다.
  expect(leftIn(1440, 1200, 0, 0.4)).toBe('-56px')
})
