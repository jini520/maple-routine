/**
 * @jest-environment jsdom
 */
// 웹 인벤토리의 수정 창이 서버 답을 기다리는 저장일 때. 기다리는 동안에는 닫히지 않고, 다른 기기 때문에 거절된 저장은 다시 눌러도 같은
// 답이라 닫는다.
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { InventoryEditModal } from '../InventoryModals'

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

const STORED = {
  id: 'item-1',
  accountId: 'maple-a',
  worldKey: 'scania',
  itemKey: 'soul_ether_1',
  itemKindKey: 'consumable',
  quantity: 5,
  used: 0,
  purchased: 0,
  remaining: 5,
  ringLevel: null,
} as const
const CELL: InventoryItemCell = { kind: 'item', item: STORED, itemKey: STORED.itemKey, itemKindKey: 'consumable', count: 5, ringLevel: null, faceOcid: 'ocid-face', tag: null }

function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())

/** 남은 개수를 3 으로 고친 수정 창. 고쳐야 `수정` 이 눌린다 */
async function editing(onSave: (remaining: number) => Promise<void>, onClose: () => void): Promise<void> {
  await act(async () => root.render(<InventoryEditModal cell={CELL} owner="은호 · 스카니아" onSave={onSave} onClose={onClose} />))
  const input = document.body.querySelector<HTMLInputElement>('input[aria-label="수량"]')!
  await act(async () => input.focus())
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '3')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => input.blur())
}

// 닫으면 실패했을 때 고친 개수가 사라진다.
it('서버 답을 기다리는 동안에는 X 와 Esc 로 닫히지 않고, 서버가 받은 뒤에 닫는다', async () => {
  let received: () => void = () => undefined
  const onClose = jest.fn()
  await editing(() => new Promise<void>((resolve) => (received = resolve)), onClose)

  await press('수정')
  await press('닫기')
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))

  expect(onClose).not.toHaveBeenCalled()

  await act(async () => received())

  expect(onClose).toHaveBeenCalledTimes(1)
})

it('서버가 받지 않으면 창을 연 채로 두고 다시 누를 수 있다', async () => {
  const onClose = jest.fn()
  await editing(() => Promise.reject(new ManualSaveError('failed')), onClose)

  await press('수정')

  expect(onClose).not.toHaveBeenCalled()
  expect(button('수정').disabled).toBe(false)
})

it('다른 기기 때문에 거절되면 창을 닫는다', async () => {
  const onClose = jest.fn()
  await editing(() => Promise.reject(new ManualSaveError('rejected', 'record_deleted')), onClose)

  await press('수정')

  expect(onClose).toHaveBeenCalledTimes(1)
})
