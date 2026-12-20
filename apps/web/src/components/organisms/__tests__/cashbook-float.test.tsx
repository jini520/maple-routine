/**
 * @jest-environment jsdom
 */
// 가계부 칸 아래 판의 자리. 판은 창의 스크롤 상자가 자르지 않게 화면에 붙어(`fixed`) 뜨는데, `transform` 을 단 조상(화면 캔버스의 칸
// 상자) 안에서는 그 조상을 기준으로 선다. 칸 자리는 화면 기준으로 재므로, 기준 상자가 놓인 자리를 빼야 판이 칸 바로 아래에 선다.
import { act, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AmountInput, ItemNameRow, SelectRow } from '../CashbookFields'

/** 화면 기준의 상자 */
function box(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }
}

// 기준 상자는 화면 (120, 80) 에 놓였고, 칸 줄은 화면 기준 (300, 400) 에서 480 × 36 이다. 기준 상자를 재는 보이지 않는 `fixed` 상자와 칸 줄
// 말고는 자리를 쓰지 않는다.
const FRAME = box(120, 80, 1440, 1006)
const ROW = box(300, 400, 480, 36)

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.style.position === 'fixed' && this.style.visibility === 'hidden') return FRAME
    if (this.dataset.row !== undefined || this.tagName === 'LABEL' || this.firstElementChild?.getAttribute('aria-haspopup') === 'listbox') return ROW
    return box(0, 0, 0, 0)
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.restoreAllMocks()
})

/** 칸 아래에 뜬 판의 자리 */
function floating(): { left: string; top: string; width: string } {
  const panel = [...container.querySelectorAll<HTMLElement>('div')].find((element) => element.className.split(' ').includes('fixed'))
  if (panel === undefined) throw new Error('칸 아래 판이 뜨지 않았다')
  return { left: panel.style.left, top: panel.style.top, width: panel.style.width }
}

function AmountRowHarness() {
  const row = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState('3474000000')
  return (
    <div ref={row} data-row="">
      <AmountInput anchor={row} label="판매 대금" value={value} onChange={setValue} chips={[]} reading />
    </div>
  )
}

describe('가계부 칸 아래 판', () => {
  it('금액 판은 칸 줄 바로 아래에 줄 폭으로 서고, 자리는 기준 상자 안에서 센다', () => {
    act(() => root.render(<AmountRowHarness />))
    act(() => container.querySelector('input')?.focus())

    // 줄 왼쪽 300 - 기준 120, 줄 아래 436 - 기준 80 + 간격 8
    expect(floating()).toEqual({ left: '180px', top: '364px', width: '480px' })
  })

  it('아이템 이름 목록도 같은 자리에 선다', () => {
    act(() => root.render(<ItemNameRow label="판매 아이템" placeholder="아이템 명" picked={null} name="익셉셔널" onPick={() => {}} onType={() => {}} />))
    act(() => container.querySelector('input')?.focus())

    expect(floating()).toEqual({ left: '180px', top: '364px', width: '480px' })
  })

  // 목록은 칸과 같은 폭으로 칸에 붙어 서서 어느 칸의 것인지 이미 보인다. 꼬리를 달면 떠 있는 안내로 읽힌다.
  it('고르는 칸의 목록은 꼬리 없이 칸 아래 6 에 서고, 보유 개수는 아이템 이름으로 읽힌다', () => {
    const notes = [{ id: 'fragment', name: '솔 에르다 조각', iconAssetId: null, text: '42개', widest: '120개' }]
    act(() => root.render(<SelectRow label="캐릭터" placeholder="캐릭터 선택" options={[{ value: 'a', label: '강은호', notes }]} selected={null} onSelect={() => {}} />))
    act(() => container.querySelector('button')?.click())

    expect(floating().top).toBe('362px')
    const list = container.querySelector('[role="dialog"]')
    expect(list?.querySelector('svg')).toBeNull()
    expect(list?.querySelector('[aria-label="솔 에르다 조각 42개"]')).not.toBeNull()
  })
})
