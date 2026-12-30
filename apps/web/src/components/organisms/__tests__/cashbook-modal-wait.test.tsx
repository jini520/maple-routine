/**
 * @jest-environment jsdom
 */
// 웹 가계부 기록 창이 폼의 저장 · 삭제를 기다리는 동안. 창을 닫으면 실패했을 때 친 값이 사라지므로 X · Esc 로 닫히지 않고, 폼이 끝난 뒤에
// 스스로 닫는다.
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { CashbookModal } from '../CashbookModal'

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

function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())
const pressEscape = () => act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))

const SOLD: IncomeRecord = {
  id: 'income-1',
  recordedAt: '2026-11-26T03:00:00Z',
  ocid: 'ocid-eunho',
  earnedOn: '2026-11-26',
  category: 'item_sale',
  item: '몽환의 벨트',
  itemKey: null,
  mesoAmount: 3_369_780_000,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  quantity: null,
  itemKind: 'equipment',
  saleFeePercent: 3,
  saleFeeMeso: 104_220_000,
  saleFeeAuto: false,
  hunt: null,
}

type Props = ComponentProps<typeof CashbookModal>

/** 아이템 판매 한 건을 고쳐 여는 창. 폼이 쓰지 않는 조회는 부르지 않는다 */
function modal(over: Pick<Props, 'onDelete' | 'onClose'>): void {
  const unused = () => Promise.reject(new Error('부르지 않는 조회'))
  const props = {
    kind: 'income',
    editing: { kind: 'income', record: SOLD },
    dateKey: '2026-11-26',
    todayDateKey: '2026-11-26',
    floorDateKey: '2026-01-01',
    characters: [{ ocid: 'ocid-eunho', name: '강은호', level: 287, worldKey: 'scania' }],
    accounts: [],
    lastPointRate: null,
    lastHunts: {},
    typedMesoRates: {},
    lastBossIncomeTransfers: {},
    lastEpicDungeonRewards: {},
    hexaStorageChecks: { fragment: false, core: false },
    loadMesoRate: unused,
    loadFragmentStorage: unused,
    loadHuntCoreStorage: unused,
    loadHuntFragmentFloor: unused,
    loadHuntCoreFloors: unused,
    loadRememberedLevels: unused,
    loadHexaStorages: unused,
    onSave: async () => undefined,
    onSaveMany: async () => undefined,
    onSaveSpend: async () => undefined,
    ...over,
  } as unknown as Props
  act(() => root.render(<CashbookModal {...props} />))
}

it('삭제가 서버 답을 기다리는 동안에는 X 와 Esc 로 닫히지 않고, 서버가 받은 뒤에 닫는다', async () => {
  let received: () => void = () => undefined
  const onClose = jest.fn()
  modal({ onDelete: () => new Promise<void>((resolve) => (received = resolve)), onClose })

  await press('삭제')
  await press('닫기')
  await pressEscape()

  expect(onClose).not.toHaveBeenCalled()

  await act(async () => received())

  expect(onClose).toHaveBeenCalledTimes(1)
})

// 실패한 뒤에는 친 값을 버리고 나갈 수 있어야 한다.
it('서버가 받지 않으면 창을 연 채로 두고, 그 뒤에는 X 로 닫힌다', async () => {
  const onClose = jest.fn()
  modal({ onDelete: () => Promise.reject(new Error('network')), onClose })

  await press('삭제')

  expect(onClose).not.toHaveBeenCalled()

  await press('닫기')

  expect(onClose).toHaveBeenCalledTimes(1)
})
