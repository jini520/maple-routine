/**
 * @jest-environment jsdom
 */
// 웹 계정 설정 창의 메이플 ID 이름 저장이 서버 답을 기다리는 동안. 창을 닫거나 API 키 창으로 넘어가면 실패했을 때 친 이름이 사라지므로
// 그동안 닫기와 API 키 행을 눌러도 아무 일도 없다.
import type { ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AccountSettingsModal } from '../AccountManageModals'

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  window.matchMedia = (() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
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

const SUB: ManagedAccount = {
  key: 'n2',
  kind: 'subKey',
  label: 'API 키 1 계정',
  apiKey: null,
  invalid: false,
  mapleIds: [{ accountId: 'm2', representative: '도토리' }],
  mapleIdHashes: [],
}

function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())

/** 이름을 `본캐 계정` 으로 고치고 `저장` 을 누른 창 */
async function savingNames(onSaveNames: () => Promise<void>, handlers: { onChangeKey: () => void; onDeleteKey: () => void; onClose: () => void }): Promise<void> {
  await act(async () => root.render(<AccountSettingsModal account={SUB} names={{}} onSaveNames={onSaveNames} {...handlers} />))
  const input = document.body.querySelector<HTMLInputElement>('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '본캐 계정')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await press('저장')
}

it('이름 저장을 기다리는 동안에는 닫기 · Esc · API 키 행을 눌러도 아무 일도 없고, 답이 온 뒤에는 API 키 행이 열린다', async () => {
  let received: () => void = () => undefined
  const handlers = { onChangeKey: jest.fn(), onDeleteKey: jest.fn(), onClose: jest.fn() }
  await savingNames(() => new Promise<void>((resolve) => (received = resolve)), handlers)

  await press('닫기')
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  await press('API 키 변경')
  await press('API 키 삭제')

  expect(handlers.onClose).not.toHaveBeenCalled()
  expect(handlers.onChangeKey).not.toHaveBeenCalled()
  expect(handlers.onDeleteKey).not.toHaveBeenCalled()

  await act(async () => received())
  await press('API 키 변경')

  expect(handlers.onChangeKey).toHaveBeenCalledTimes(1)
})
