/**
 * @jest-environment jsdom
 */
// 웹 파티 창의 `적용` 이 서버 답을 기다리는 저장일 때. 창을 여닫는 값은 호출부가 쥐고, 창은 기다리는 동안 스피너를 그리고 닫기를 받지 않는다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { PartySizeModal } from '../PartySizeModal'

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())

function modal(onApply: () => void | Promise<void>, onClose: () => void): void {
  act(() =>
    root.render(
      <PartySizeModal
        bossKey="lotus"
        bossName="스우"
        difficulties={['normal', 'hard', 'extreme']}
        difficulty="hard"
        partySize={2}
        maxPartySize={6}
        shares={{ crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }}
        onApply={onApply}
        onClose={onClose}
      />,
    ),
  )
}

// 먼저 닫으면 실패했을 때 고친 값이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
it('적용이 약속을 돌려주면 끝날 때까지 스피너를 그리고, 닫기를 받지 않는다', async () => {
  let release: () => void = () => undefined
  const onApply = jest.fn(() => new Promise<void>((resolve) => (release = resolve)))
  const onClose = jest.fn()
  modal(onApply, onClose)

  await press('적용')

  expect(button('적용').getAttribute('aria-busy')).toBe('true')
  expect(button('닫기').disabled).toBe(true)
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => release())

  expect(button('적용').getAttribute('aria-busy')).toBe('false')
  expect(button('닫기').disabled).toBe(false)
})

// 실패 문구는 호출부가 띄운다. 창은 고친 값을 든 채 남아 다시 누를 수 있다.
it('적용이 던져도 창이 남고 다시 누를 수 있다', async () => {
  const onApply = jest.fn(async () => {
    throw new Error('서버가 받지 않았다')
  })
  modal(onApply, jest.fn())

  await press('적용')
  await press('적용')

  expect(onApply).toHaveBeenCalledTimes(2)
})
