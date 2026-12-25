/**
 * @jest-environment jsdom
 */
/**
 * 좁은 폭의 인벤토리. 떠 있는 창 대신 보던 페이지의 본문 자리에 페이지로 서고 본문은 가려 두는지, 뒤로 가기 · 뒤로 단추 · 가방 단추 ·
 * 메뉴가 닫는지, 칸 메뉴가 여는 창과 폭이 바뀔 때를 본다. 떠 있는 창은 `inventory-host.test.tsx` 가 본다.
 */
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import type { InventoryView } from '@maple-routine/core/features/inventory/load'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { useInventoryWindowStore } from '../../../features/inventory/window-store'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { usePhonePages } from '../../../navigation/phone-pages'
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
let mockPathname = '/today'

jest.mock('@maple-routine/core/features/inventory/query', () => ({ useInventory: () => ({ data: mockView, records: { state: 'ready' } }) }))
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
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))

/** 보던 페이지. 넣던 글자와, 좁은 폭에서 페이지로 여는 목록 하나를 든다 */
function ViewedPage() {
  const [listOpen, setListOpen] = useState(false)
  usePhonePages(listOpen ? 1 : 0, true, () => setListOpen(false))
  return (
    <section aria-label="보던 페이지">
      <input aria-label="넣던 글자" />
      <button type="button" onClick={() => setListOpen(true)}>
        목록 열기
      </button>
      {listOpen ? <p>열린 목록</p> : null}
    </section>
  )
}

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
  mockPathname = '/today'
  window.history.replaceState({ at: 'today' }, '', '/today')
  window.scrollTo = jest.fn()
  setScrollY(0)
  useInventoryWindowStore.getState().reset()
  useInventoryWindowStore.getState().setRaised(false)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  jest.restoreAllMocks()
})

const show = (frame: FrameKind) =>
  act(async () =>
    root.render(
      <FrameScope value={frame}>
        <a href="/today">오늘 메뉴</a>
        <a href="/profit">보스 수입 메뉴</a>
        <main>
          <InventoryPageSlot>
            <ViewedPage />
          </InventoryPageSlot>
        </main>
        <InventoryHost />
      </FrameScope>,
    ),
  )
function button(label: string): HTMLButtonElement {
  const found = [...host.querySelectorAll('button')].filter((each) => each.getAttribute('aria-label') === label || each.textContent === label).at(-1)
  if (found === undefined) throw new Error(`${label} 단추가 없다`)
  return found
}
const press = (label: string) => act(async () => button(label).click())
const bag = () => host.querySelector<HTMLButtonElement>('[data-inventory-toggle] button')!
const pressBag = () => act(async () => bag().click())
const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
async function afterPop(run: () => void): Promise<void> {
  const popped = nextPop()
  await act(async () => {
    run()
    await popped
  })
}
const goBack = () => afterPop(() => window.history.back())
const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 80)))
function setScrollY(value: number): void {
  Object.defineProperty(window, 'scrollY', { value, configurable: true })
}
const pageEntries = () => (window.history.state as { mapleClosablePage?: number }).mapleClosablePage ?? 0

/** 인벤토리가 본문 자리에 페이지로 서 있는가 */
const pageTitle = () => host.querySelector('main h1')?.textContent ?? null
const viewed = () => host.querySelector<HTMLElement>('section[aria-label="보던 페이지"]')!
const viewedHidden = () => viewed().closest('.hidden') !== null
const floating = () => host.querySelector('[role="dialog"][aria-label="인벤토리"]')
const modal = () => host.querySelector('[role="dialog"][aria-modal="true"]')

describe('여는 페이지', () => {
  it('가방 단추를 누르면 본문 자리에 페이지로 서고, 떠 있는 창의 머리 · 접기는 없다', async () => {
    await show('phone')
    await pressBag()
    expect(pageTitle()).toBe('인벤토리')
    expect(floating()).toBeNull()
    expect(host.querySelector('button[aria-label="접기"]')).toBeNull()
    expect(host.querySelectorAll('ul[aria-label="칸"] > li')).toHaveLength(30)
    expect(button('아이템 넣기')).toBeDefined()
    expect(bag().getAttribute('aria-pressed')).toBe('true')
    expect(pageEntries()).toBe(1)
  })

  // 떼어 냈다가 다시 그리면 넣던 글자 · 고른 날 · 필터가 처음 값으로 돌아간다.
  it('보던 페이지는 떼지 않고 가려 두어, 닫으면 넣던 글자가 그대로다', async () => {
    await show('phone')
    const typed = host.querySelector<HTMLInputElement>('input[aria-label="넣던 글자"]')!
    typed.value = '벨트'
    await pressBag()
    expect(viewedHidden()).toBe(true)

    await goBack()
    expect(viewedHidden()).toBe(false)
    expect(host.querySelector<HTMLInputElement>('input[aria-label="넣던 글자"]')).toBe(typed)
    expect(typed.value).toBe('벨트')
  })

  // 가려진 가계부의 ＋ 는 제목 줄이 안 보인다고 여겨 서 있다고 알린다.
  it('가계부의 ＋ 가 가려진 동안은 가방 단추를 올리지 않는다', async () => {
    await show('phone')
    act(() => useInventoryWindowStore.getState().setRaised(true))
    expect(bag().parentElement?.className).toContain('bottom-[92px]')
    await pressBag()
    expect(bag().parentElement?.className).toContain('bottom-7')
  })
})

describe('닫는 것', () => {
  it('뒤로 가기 · 뒤로 단추 · 가방 단추가 닫고, 더한 방문 기록이 남지 않는다', async () => {
    await show('phone')
    for (const close of [() => window.history.back(), () => button('뒤로').click(), () => bag().click()]) {
      await pressBag()
      await afterPop(close)
      expect(pageTitle()).toBeNull()
      expect(viewedHidden()).toBe(false)
      expect(window.history.state).toEqual({ at: 'today' })
    }
  })

  it('맨 위에서 열리고, 닫으면 열기 전에 보던 위치로 돌아간다', async () => {
    await show('phone')
    setScrollY(640)
    await pressBag()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
    setScrollY(0)
    await afterPop(() => button('뒤로').click())
    await settle()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  // 페이지처럼 서 있는데 메뉴를 골라도 남으면, 옮긴 페이지를 볼 수 없다.
  it('메뉴로 다른 페이지에 가면 닫히고, 옮긴 페이지는 앞 페이지의 위치로 굴리지 않는다', async () => {
    await show('phone')
    setScrollY(640)
    await pressBag()
    // Next 는 새 주소의 칸을 더한 뒤에 페이지를 바꾼다.
    window.history.pushState({ at: 'profit' }, '', '/profit')
    mockPathname = '/profit'
    await show('phone')
    await settle()

    expect(pageTitle()).toBeNull()
    expect(viewedHidden()).toBe(false)
    expect(window.history.state).toEqual({ at: 'profit' })
    expect(jest.mocked(window.scrollTo).mock.calls).not.toContainEqual([0, 640])
  })

  // 주소가 그대로라 옮긴 것으로 치지 않으면, 보던 페이지의 메뉴를 눌러도 아무 일이 없다.
  it('보던 페이지의 메뉴를 다시 눌러도 닫힌다', async () => {
    await show('phone')
    await pressBag()
    const link = [...host.querySelectorAll('a')].find((one) => one.textContent === '오늘 메뉴')!
    link.addEventListener('click', (event) => event.preventDefault())
    await afterPop(() => link.click())
    expect(pageTitle()).toBeNull()
  })
})

describe('겹쳐 연 것', () => {
  it('칸 메뉴가 연 창은 뒤로 가기에 창만 닫히고 인벤토리가 남는다', async () => {
    await show('phone')
    await pressBag()
    await press('1단계 소울 에테르 5개')
    await press('수정')
    expect(modal()?.textContent).toContain('수정')
    expect(pageEntries()).toBe(2)

    await goBack()
    expect(modal()).toBeNull()
    expect(pageTitle()).toBe('인벤토리')
    expect(pageEntries()).toBe(1)
  })

  it('자주 묻는 질문 창도 같다', async () => {
    await show('phone')
    await pressBag()
    await press('자주 묻는 질문')
    expect(modal()).not.toBeNull()
    await goBack()
    expect(modal()).toBeNull()
    expect(pageTitle()).toBe('인벤토리')
  })

  it('보던 페이지가 연 목록 위에서도 인벤토리만 닫히고, 한 번 더 뒤로 가면 목록이 닫힌다', async () => {
    await show('phone')
    await press('목록 열기')
    await pressBag()
    expect(pageEntries()).toBe(2)

    await goBack()
    expect(pageTitle()).toBeNull()
    expect(viewed().textContent).toContain('열린 목록')
    await goBack()
    expect(viewed().textContent).not.toContain('열린 목록')
  })
})

describe('연 채로 폭이 바뀔 때', () => {
  const tab = (name: string) => [...host.querySelectorAll<HTMLElement>('[role="tab"]')].find((one) => one.textContent === name)!

  // 폰을 가로로 돌리면 폭 구간이 바뀐다.
  it('지금 폭의 모양으로 바뀌고 고른 탭과 위에 연 창이 남는다. 더한 방문 기록은 닫을 때 걷는다', async () => {
    await show('phone')
    await pressBag()
    await act(async () => tab('기타').click())
    await press('주문의 흔적 5개')
    await press('수정')

    await show('mid')
    expect(pageTitle()).toBeNull()
    expect(viewedHidden()).toBe(false)
    expect(floating()).not.toBeNull()
    expect(tab('기타').getAttribute('aria-selected')).toBe('true')
    expect(modal()).not.toBeNull()

    await goBack()
    expect(modal()).toBeNull()
    await afterPop(() => button('닫기').click())
    expect(floating()).toBeNull()
    expect(window.history.state).toEqual({ at: 'today' })
  })

  // 떠 있는 창 뒤의 페이지는 그대로 굴러간다. 방문 기록을 걷으면 브라우저가 열기 전의 위치로 되돌린다.
  it('중간 폭의 떠 있는 창이 된 뒤에 닫으면 뒤 페이지가 지금 보던 자리에 있다', async () => {
    await show('phone')
    setScrollY(640)
    await pressBag()
    await show('mid')
    await settle()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640)

    setScrollY(900)
    await afterPop(() => button('닫기').click())
    await settle()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 900)
  })

  it('떠 있는 창을 연 채 좁아지면 페이지가 된다', async () => {
    await show('mid')
    await pressBag()
    expect(floating()).not.toBeNull()
    expect(pageEntries()).toBe(0)
    await show('phone')
    expect(floating()).toBeNull()
    expect(pageTitle()).toBe('인벤토리')
    await goBack()
    expect(pageTitle()).toBeNull()
  })
})
