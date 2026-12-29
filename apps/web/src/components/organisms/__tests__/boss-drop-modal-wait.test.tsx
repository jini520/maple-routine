/**
 * @jest-environment jsdom
 */
// 웹 드롭 기록 창의 `추가 완료` 가 서버 답을 기다리는 저장일 때. 창은 서버가 받은 뒤에 닫히고, 받지 않으면 고른 드롭을 든 채 남는다.
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { BossDropModal } from '../BossDropModal'

jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))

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

function modal(onSave: () => void | Promise<void>, onClose: () => void): void {
  act(() =>
    root.render(
      <BossDropModal
        bossKey="gloom"
        difficulty="chaos"
        periodKey="2026-09-10"
        isComplete
        initialDrops={[]}
        onSave={onSave}
        onClose={onClose}
        dropEffect={{ enabled: false, setEnabled: async () => {} }}
      />,
    ),
  )
}

// 먼저 닫으면 실패했을 때 고른 드롭이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
it('추가 완료는 답이 올 때까지 스피너를 그리고, 서버가 받은 뒤에 창을 닫는다', async () => {
  let release: () => void = () => undefined
  const onClose = jest.fn()
  modal(() => new Promise<void>((resolve) => (release = resolve)), onClose)

  await press('추가 완료')

  expect(button('추가 완료').getAttribute('aria-busy')).toBe('true')
  expect(button('닫기').disabled).toBe(true)
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => release())

  expect(onClose).toHaveBeenCalledTimes(1)
})

it('저장이 던지면 창을 연 채로 두고, 추가 완료를 다시 누를 수 있다', async () => {
  const onClose = jest.fn()
  const onSave = jest.fn(async () => Promise.reject(new ManualSaveError('failed')))
  modal(onSave, onClose)

  await press('추가 완료')

  expect(onClose).not.toHaveBeenCalled()
  expect(button('추가 완료').getAttribute('aria-busy')).toBe('false')
  expect(button('추가 완료').disabled).toBe(false)
})

// 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
it('다른 기기 때문에 거절되면 창을 닫는다', async () => {
  const onClose = jest.fn()
  modal(async () => Promise.reject(new ManualSaveError('rejected', 'duplicate_record')), onClose)

  await press('추가 완료')

  expect(onClose).toHaveBeenCalledTimes(1)
})
