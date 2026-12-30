/**
 * @jest-environment jsdom
 */
/** 서버 대기실 창. 앱의 `WaitingRoomLock` 과 같은 문구와 칸이고, 닫는 수단이 없다. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { WaitingRoomLock } from '../WaitingRoomLock'

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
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

function show(ahead: number, etaSeconds: number): string {
  act(() => root.render(<WaitingRoomLock ahead={ahead} etaSeconds={etaSeconds} />))
  return document.body.textContent ?? ''
}

it('제목 · 설명 · 앞 기기 수 · 남은 시간을 적고, 버튼이 없다', () => {
  const text = show(1284, 214)

  expect(
    ['차례를 기다리고 있어요', '사람이 많아 잠시 기다려주세요. 차례가 오면 자동으로 열려요', '앞에', '1,284', '명', '약 4분'].map(
      (part) => text.includes(part),
    ),
  ).toEqual([true, true, true, true, true, true])
  expect(document.querySelectorAll('button')).toHaveLength(0)
})

// 차례는 앱이 다시 물어 정한다. Esc 로 닫히면 대기열 뒤에서 멈춘 요청만 남은 빈 페이지가 된다.
it('Esc 를 눌러도 닫히지 않는다', () => {
  show(0, 1)

  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })

  expect(document.body.textContent).toContain('차례를 기다리고 있어요')
})
