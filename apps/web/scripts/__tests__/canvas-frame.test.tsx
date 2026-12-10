/**
 * @jest-environment jsdom
 */
// 화면 캔버스의 장면 상자(`Pressed`)가 장면을 그린 뒤 하는 일. 칸에 들어가야 뜨는 판은 초점 신호와 친 글자로 열고, 같은 이름의 단추가 칸
// 밖에도 있으면 칸 안에 보이는 단추를 누르며, 늦게 서는 단추는 기다렸다 누르고, 누르기 전에 할 일(페이지 밀기)을 먼저 한다.
import { act, useEffect, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { Pressed } from '../../design-system/canvas/frame'

// jsdom 에는 글꼴 목록이 없다. 장면 상자는 글꼴을 다 실은 뒤 누른다.
Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true })

/** 화면 기준의 상자 */
function box(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.restoreAllMocks()
})

/** 장면 상자가 일을 다 할 때까지 그림 몇 장을 기다린다 */
async function settle(frames = 40): Promise<void> {
  for (let index = 0; index < frames; index += 1) {
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
    })
  }
}

/** 칸에 들어가면 판을 띄우고 친 글자를 판에 적는 칸 */
function SuggestField() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  return (
    <label>
      <input aria-label="판매 아이템" value={text} onFocus={() => setOpen(true)} onChange={(event) => setText(event.target.value)} />
      {open ? <p data-panel="">{text}</p> : null}
    </label>
  )
}

describe('장면 상자', () => {
  it('초점을 줄 칸에 초점 신호를 보내 판을 열고 글자를 넣되, 진짜 초점은 주지 않는다', async () => {
    act(() =>
      root.render(
        <Pressed focus={{ label: '판매 아이템', text: '익셉셔널' }}>
          <SuggestField />
        </Pressed>,
      ),
    )
    await settle()

    expect(container.querySelector('[data-panel]')?.textContent).toBe('익셉셔널')
    expect(document.activeElement).not.toBe(container.querySelector('input'))
  })

  it('같은 이름의 단추가 칸 밖에도 있으면 칸 안에 보이는 단추를 누른다', async () => {
    const pressed: string[] = []
    act(() =>
      root.render(
        <div className="canvas-theme" data-cell="">
          <Pressed names={['기록 추가']}>
            <button type="button" data-head="" onClick={() => pressed.push('머리 줄')}>
              기록 추가
            </button>
            <button type="button" aria-label="기록 추가" onClick={() => pressed.push('떠 있는 ＋')} />
          </Pressed>
        </div>,
      ),
    )
    // 칸은 화면 기준 (0, 0) 에서 1440 × 1006 이고, 머리 줄의 단추는 밀려 올라가 칸 위에 있다.
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.cell !== undefined) return box(0, 0, 1440, 1006)
      if (this.dataset.head !== undefined) return box(1200, -400, 90, 30)
      return box(1360, 926, 56, 56)
    })
    await settle()

    expect(pressed).toEqual(['떠 있는 ＋'])
  })

  it('누를 단추가 늦게 서면 기다렸다 누른다', async () => {
    const pressed: string[] = []
    function Late() {
      const [shown, setShown] = useState(false)
      useEffect(() => {
        const timer = setTimeout(() => setShown(true), 120)
        return () => clearTimeout(timer)
      }, [])
      return shown ? (
        <button type="button" aria-label="기록 추가" onClick={() => pressed.push('떠 있는 ＋')}>
          ＋
        </button>
      ) : null
    }
    act(() =>
      root.render(
        <Pressed names={['기록 추가']}>
          <Late />
        </Pressed>,
      ),
    )
    await settle()

    expect(pressed).toEqual(['떠 있는 ＋'])
    expect(container.textContent).not.toContain('누를 단추가 없다')
  })

  it('누르기 전에 할 일을 먼저 하고 단추를 누른다', async () => {
    const order: string[] = []
    act(() =>
      root.render(
        <Pressed names={['월간']} before={() => order.push('밀기')}>
          <button type="button" onClick={() => order.push('누르기')}>
            월간
          </button>
        </Pressed>,
      ),
    )
    await settle()

    expect(order).toEqual(['밀기', '누르기'])
  })
})
