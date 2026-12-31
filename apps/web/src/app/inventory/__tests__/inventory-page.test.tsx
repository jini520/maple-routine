/**
 * @jest-environment jsdom
 */
/**
 * 좁음 · 중간 폭의 인벤토리 페이지. `/inventory` 의 본문 자리에 서는지, 떠 있는 ＋ 가 넣기 창을 여는지, 넓히면 보스 수입으로 옮겨 창이 되는지,
 * 창을 연 채 줄이면 창만 사라지는지, 페이지 위의 창과 뒤로 가기를 본다. 떠 있는 창은 `inventory-host.test.tsx` 가 본다.
 */
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import type { InventoryView } from '@maple-routine/core/features/inventory/load'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { useInventoryWindowStore } from '../../../features/inventory/window-store'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { InventoryHost } from '../inventory-host'
import { InventoryPageSlot } from '../inventory-page-slot'

const item = (id: string, itemKey: string, itemKindKey: 'consumable' | 'etc'): InventoryCell => ({
  kind: 'item',
  item: { id, accountId: 'maple-a', worldKey: 'scania', itemKey, itemKindKey, quantity: 5, used: 0, purchased: 0, remaining: 5, ringLevel: null },
  itemKey,
  itemKindKey,
  count: 5,
  ringLevel: null,
  faceOcid: 'ocid-a',
  tag: null,
})
const mockView: InventoryView = {
  cells: [item('item-1', 'soul_ether_1', 'consumable'), item('item-2', 'spell_trace', 'etc')],
  faces: {},
  owners: { 'item-1': '메이플ID-a · 스카니아' },
}
const mockFaq: FaqSheetContent = { title: '인벤토리', sections: [], items: [] } as unknown as FaqSheetContent
let mockRecordState: 'ready' | 'loading' | 'failed' = 'ready'
let mockPathname = '/inventory'
/** Next 처럼 방문 기록을 더하지 않고 주소를 바꾼다. 페이지는 `show` 가 다시 그린다 */
const mockReplace = jest.fn((path: string) => {
  mockPathname = path
  window.history.replaceState({ at: path }, '', path)
})

jest.mock('@maple-routine/core/features/inventory/query', () => ({
  useInventory: () => (mockRecordState === 'ready' ? { data: mockView, records: { state: 'ready' } } : { data: undefined, records: { state: mockRecordState, retry: () => {} } }),
}))
jest.mock('@maple-routine/core/features/inventory/add-form', () => ({
  ...jest.requireActual<object>('@maple-routine/core/features/inventory/add-form'),
  useInventoryOwners: () => [],
}))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => mockFaq }))
jest.mock('../../../components/organisms/FaqModal', () => ({
  FaqModal: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-modal="true" aria-label="자주 묻는 질문 창">
      <button type="button" onClick={onClose}>
        질문 닫기
      </button>
    </div>
  ),
}))
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname, useRouter: () => ({ replace: mockReplace }) }))

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
})

beforeEach(() => {
  mockRecordState = 'ready'
  mockReplace.mockClear()
  goTo('/inventory')
  useInventoryWindowStore.getState().reset()
  useInventoryWindowStore.getState().setRaised(false)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function goTo(path: string): void {
  mockPathname = path
  window.history.replaceState({ at: path }, '', path)
}
const show = (frame: FrameKind) =>
  act(async () =>
    root.render(
      <FrameScope value={frame}>
        <main>{mockPathname === '/inventory' ? <InventoryPageSlot /> : <h1>다른 페이지</h1>}</main>
        <InventoryHost />
      </FrameScope>,
    ),
  )
function button(label: string): HTMLButtonElement {
  const found = [...host.querySelectorAll('button')].filter((each) => each.getAttribute('aria-label') === label || each.textContent === label).at(-1)
  if (found === undefined) throw new Error(`${label} 단추가 없다`)
  return found
}
const has = (label: string) => host.querySelector(`button[aria-label="${label}"]`) !== null
const press = (label: string) => act(async () => button(label).click())
const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
async function afterPop(run: () => unknown): Promise<void> {
  const popped = nextPop()
  await act(async () => {
    void run()
    await popped
  })
}
const goBack = () => afterPop(() => window.history.back())
const pageEntries = () => (window.history.state as { mapleClosablePage?: number }).mapleClosablePage ?? 0

/** 본문 자리에 선 페이지의 제목 */
const pageTitle = () => host.querySelector('main h1')?.textContent ?? null
const floating = () => host.querySelector('[role="dialog"][aria-label="인벤토리"]')
const modal = () => host.querySelector('[role="dialog"][aria-modal="true"]')
const bag = () => host.querySelector<HTMLButtonElement>('[data-inventory-toggle] button')
const tab = (name: string) => [...host.querySelectorAll<HTMLElement>('[role="tab"]')].find((one) => one.textContent === name)!
async function openEdit(): Promise<void> {
  await act(async () => tab('기타').click())
  await press('주문의 흔적 5개')
  await press('수정')
}

describe('페이지', () => {
  it.each(['phone', 'mid'] as const)('%s: 본문 자리에 서고, 창의 머리 · 접기와 뒤로 단추 · 가방 단추가 없다', async (frame) => {
    await show(frame)
    expect(pageTitle()).toBe('인벤토리')
    expect(host.querySelectorAll('main ul[aria-label="칸"] > li').length).toBeGreaterThanOrEqual(30)
    expect(floating()).toBeNull()
    expect(['접기', '닫기', '뒤로'].filter(has)).toEqual([])
    expect(bag()).toBeNull()
  })

  it('떠 있는 ＋ 는 메뉴를 펴지 않고 넣기 창을 바로 연다', async () => {
    await show('phone')
    expect(button('아이템 넣기').closest('[data-fab]')).not.toBeNull()
    await press('아이템 넣기')
    expect(host.querySelector('[role="menu"]')).toBeNull()
    expect(modal()?.textContent).toContain('아이템 넣기')
  })

  // 받기 전의 빈 칸은 가진 것이 없다는 뜻이 된다. 넣기는 남은 개수를 봐야 해서 함께 숨는다.
  it.each(['loading', 'failed'] as const)('기록이 %s 이면 칸도 ＋ 도 없다', async (state) => {
    mockRecordState = state
    await show('phone')
    expect(pageTitle()).toBe('인벤토리')
    expect(host.querySelector('ul[aria-label="칸"]')).toBeNull()
    expect(has('아이템 넣기')).toBe(false)
  })

  it('다른 페이지에는 가방 단추도 인벤토리도 없다', async () => {
    goTo('/today')
    for (const frame of ['phone', 'mid'] as const) {
      await show(frame)
      expect(bag()).toBeNull()
      expect(host.querySelector('[role="tablist"]')).toBeNull()
    }
  })
})

describe('넓은 폭', () => {
  // 방문 기록을 더하면 뒤로 가기가 다시 이 주소로 오고, 거기서 또 옮겨져 앞 페이지로 돌아갈 수 없다.
  it('페이지를 보다가 넓히면 방문 기록을 더하지 않고 보스 수입으로 옮겨 창을 연다. 고른 탭과 연 창이 남는다', async () => {
    await show('mid')
    await openEdit()
    const visits = window.history.length

    await show('wide')
    expect(mockReplace).toHaveBeenCalledWith('/profit')
    await show('wide')
    expect(pageTitle()).toBe('다른 페이지')
    expect(floating()).not.toBeNull()
    expect(bag()?.getAttribute('aria-pressed')).toBe('true')
    expect(tab('기타').getAttribute('aria-selected')).toBe('true')
    expect(modal()?.textContent).toContain('수정')
    expect(window.history.length).toBe(visits)
  })

  it('주소를 바로 열어도 같다. 접어 둔 창도 펼친다', async () => {
    useInventoryWindowStore.getState().setCollapsed(true)
    await show('wide')
    await show('wide')
    expect(mockReplace.mock.calls).toEqual([['/profit']])
    expect(floating()).not.toBeNull()
    expect(host.querySelector('[role="tablist"]')).not.toBeNull()
  })

  // 좁은 폭에서 연 창은 방문 기록을 하나 더한다. 걷기 전에 옮기면 걷는 뒤로 가기가 옮긴 주소를 되돌린다.
  it('좁은 폭에서 창을 연 채 넓히면 더한 방문 기록을 걷은 뒤에 옮긴다', async () => {
    await show('phone')
    await openEdit()
    expect(pageEntries()).toBe(1)

    const popped = nextPop()
    await show('wide')
    expect(mockReplace).not.toHaveBeenCalled()
    await act(async () => popped)
    expect(mockReplace).toHaveBeenCalledWith('/profit')
    expect(window.history.state).toEqual({ at: '/profit' })
    await show('wide')
    expect(modal()?.textContent).toContain('수정')
  })
})

describe('창을 연 채 줄이면', () => {
  // 창은 보던 페이지 옆에 열어 둔 것이라, 창 때문에 보던 페이지를 떠나지 않는다.
  it('창만 사라지고 보던 페이지에 남으며, 다시 넓히면 창이 그대로 보인다', async () => {
    goTo('/today')
    await show('wide')
    await act(async () => bag()!.click())
    await act(async () => tab('기타').click())

    for (const frame of ['mid', 'phone'] as const) {
      await show(frame)
      expect(floating()).toBeNull()
      expect(bag()).toBeNull()
      expect(pageTitle()).toBe('다른 페이지')
    }
    await show('wide')
    expect(floating()).not.toBeNull()
    expect(tab('기타').getAttribute('aria-selected')).toBe('true')
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('칸 메뉴는 닫히고, 칸 메뉴로 연 창은 남는다', async () => {
    goTo('/today')
    await show('wide')
    await act(async () => bag()!.click())
    await press('주문의 흔적 5개')
    expect(host.querySelector('[role="menu"]')).not.toBeNull()
    await show('mid')
    expect(host.querySelector('[role="menu"]')).toBeNull()

    await show('wide')
    await openEdit()
    await show('mid')
    expect(floating()).toBeNull()
    expect(modal()?.textContent).toContain('수정')
  })
})

describe('페이지 위의 창', () => {
  it('좁은 폭의 뒤로 가기는 창만 닫고 페이지에 남는다', async () => {
    await show('phone')
    for (const open of [openEdit, () => press('자주 묻는 질문'), () => press('아이템 넣기')]) {
      await open()
      expect(modal()).not.toBeNull()
      expect(pageEntries()).toBe(1)
      await goBack()
      expect(modal()).toBeNull()
      expect(pageTitle()).toBe('인벤토리')
      expect(window.history.state).toEqual({ at: '/inventory' })
    }
  })

  it('중간 폭의 창은 방문 기록을 더하지 않고, 다른 페이지로 옮기면 함께 닫힌다', async () => {
    await show('mid')
    await openEdit()
    expect(pageEntries()).toBe(0)

    goTo('/today')
    await show('mid')
    expect(modal()).toBeNull()
  })
})
