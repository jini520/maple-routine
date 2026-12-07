/**
 * @jest-environment jsdom
 */
/** 주소 꼬리를 읽는 훅. 꼬리를 지우는 `history.replaceState` 는 `hashchange` 를 내지 않아, 지운 뒤에도 꼬리로 연 창이 남지 않는지 본다. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { clearLocationHash, useLocationHash } from '../location-hash'

function Probe() {
  return <span>{`hash:${useLocationHash()}`}</span>
}

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  window.history.replaceState(null, '', '/settings/app#characters')
  host = document.createElement('div')
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
})

describe('useLocationHash', () => {
  it('들어온 주소의 꼬리를 읽는다', () => {
    act(() => root.render(<Probe />))

    expect(host.textContent).toBe('hash:#characters')
  })

  it('꼬리를 지우면 읽는 화면이 다시 그려지고 방문 기록은 늘지 않는다', () => {
    act(() => root.render(<Probe />))
    const visits = window.history.length

    act(() => clearLocationHash())

    expect(host.textContent).toBe('hash:')
    expect(window.location.pathname).toBe('/settings/app')
    expect(window.history.length).toBe(visits)
  })
})
