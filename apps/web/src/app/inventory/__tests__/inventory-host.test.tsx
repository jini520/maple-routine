/**
 * @jest-environment jsdom
 */
/**
 * 웹 인벤토리 창의 배선. 수입·지출 2차 메뉴 끝의 `인벤토리` 알약이 창을 여닫고, 칸 메뉴의 글자가 할 일로 이어지고, 접힘 · 탭 · 로그아웃이 창을 어떻게 두는지 본다.
 * 칸과 메뉴 글자는 core 가 낸다(core `cells.spec`).
 */
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import type { InventoryView } from '@maple-routine/core/features/inventory/load'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { useInventoryWindowStore } from '../../../features/inventory/window-store'
import { AccountActions, InventoryToggle } from '../account-actions'
import { InventoryHost } from '../inventory-host'

const mockSkipDrop = jest.fn<Promise<void>, [BossDropRecord]>(async () => {})
const mockRemove = jest.fn<Promise<void>, [string]>(async () => {})

jest.mock('@maple-routine/core/features/inventory/actions', () => ({
  skipDrop: (drop: BossDropRecord) => mockSkipDrop(drop),
  removeInventoryRemaining: (id: string) => mockRemove(id),
  editInventoryRemaining: jest.fn(async () => {}),
  addToInventory: jest.fn(async () => {}),
}))

const drop = { dropRecordId: 'drop-1', ocid: 'ocid-a', itemKey: 'soul_ether_1', category: 'consumable', quantity: 1, priceState: null, ringLevel: null } as BossDropRecord

const mockCells: InventoryCell[] = [
  { kind: 'drop', drop, itemKey: 'risk_taker_ring', itemKindKey: 'equipment', count: 1, ringLevel: 4, faceOcid: 'ocid-a', tag: null },
  {
    kind: 'item',
    item: { id: 'item-1', accountId: 'maple-a', worldKey: 'scania', itemKey: 'soul_ether_1', itemKindKey: 'consumable', quantity: 5, used: 0, purchased: 0, remaining: 5, ringLevel: null },
    itemKey: 'soul_ether_1',
    itemKindKey: 'consumable',
    count: 5,
    ringLevel: null,
    faceOcid: null,
    tag: null,
  },
]
const mockView: InventoryView = { cells: mockCells, faces: {}, owners: { 'item-1': '메이플ID-a · 스카니아' } }

jest.mock('@maple-routine/core/features/inventory/query', () => ({
  useInventory: () => ({ data: mockView, isError: false, refetch: () => undefined }),
}))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useTrackedOcids: () => ['ocid-a'],
  useCharacterProfiles: () => ({ 'ocid-a': { name: '낮잠곰', level: 280, imageUrl: 'https://example.com/a.png', accessFlag: true } }),
}))
jest.mock('next/navigation', () => ({ usePathname: () => '/today' }))

describe('웹 인벤토리 창의 배선', () => {
  let host: HTMLDivElement
  let root: Root

  const render = () =>
    act(() =>
      root.render(createElement('div', null, createElement(InventoryToggle), createElement(AccountActions), createElement(InventoryHost))),
    )
  const query = (selector: string) => host.ownerDocument.querySelector(selector)
  const pill = () => query('button[aria-pressed]') as HTMLButtonElement
  const windowOpen = () => query('[role="dialog"][aria-label="인벤토리"]') !== null
  const button = (label: string) => {
    const found = [...host.ownerDocument.querySelectorAll('button')].find((each) => each.getAttribute('aria-label') === label || each.textContent === label)
    if (found === undefined) throw new Error(`no button ${label}`)
    return found
  }
  const click = (element: HTMLElement) => act(() => element.click())

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    mockSkipDrop.mockClear()
    mockRemove.mockClear()
    useInventoryWindowStore.getState().reset()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    render()
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('인벤토리 알약을 누르면 창이 열리고 알약이 켜지며, 다시 누르면 닫힌다', () => {
    expect(windowOpen()).toBe(false)
    click(pill())
    expect(windowOpen()).toBe(true)
    expect(pill().getAttribute('aria-pressed')).toBe('true')

    click(pill())
    expect(windowOpen()).toBe(false)
  })

  // 드롭 기록 시트의 `가격 수정` 에서 되돌릴 수 있어 확인을 묻지 않는다.
  it('보스 드롭의 기록 안함은 확인 없이 바로 적는다', () => {
    click(pill())
    click(button('리스크테이커 링 4레벨'))
    click(button('기록 안함'))

    expect(mockSkipDrop).toHaveBeenCalledWith(drop)
    expect(query('[aria-modal="true"]')).toBeNull()
  })

  it('넣은 아이템의 삭제는 확인 창에서 삭제를 눌러야 지운다', () => {
    click(pill())
    click(button('1단계 소울 에테르 5개'))
    click(button('삭제'))

    expect(query('[aria-modal="true"]')?.textContent).toContain('아이템을 삭제할까요?')
    expect(mockRemove).not.toHaveBeenCalled()

    click(button('삭제'))
    expect(mockRemove).toHaveBeenCalledWith('item-1')
    expect(query('[aria-modal="true"]')).toBeNull()
  })

  it('접으면 탭과 판이 사라지고, 닫았다 알약으로 다시 열면 펼친 채 선다', () => {
    click(pill())
    click(button('접기'))
    expect(query('[role="tablist"]')).toBeNull()

    click(button('닫기'))
    click(pill())
    expect(query('[role="tablist"]')).not.toBeNull()
  })

  it('탭을 고르면 그 종류의 칸만 선다', () => {
    click(pill())
    const cellCount = () => host.querySelectorAll('button[aria-haspopup="menu"]').length
    expect(cellCount()).toBe(2)

    click(host.querySelector('[role="tab"]:nth-child(2)') as HTMLButtonElement)
    expect(cellCount()).toBe(1)
  })

  it('상단 바의 얼굴은 대표 캐릭터이고 설정의 캐릭터 관리 창으로 가는 링크다', () => {
    const link = query('a[aria-label="캐릭터 관리"]')

    expect(link?.getAttribute('href')).toBe('/settings/app#characters')
    expect(link?.querySelector('img')?.getAttribute('alt')).toBe('낮잠곰')
  })

  // 셸은 로그아웃하면 창의 층을 내린다. 다음에 로그인한 사람에게 앞 사람이 옮긴 자리 · 열린 창이 남지 않게 한다.
  it('창의 층이 내려가면 창을 닫고 처음 자리로 돌린다', () => {
    click(pill())
    act(() => useInventoryWindowStore.getState().moveTo({ x: 10, y: 10 }))
    act(() => root.render(createElement('div', null, createElement(InventoryToggle), createElement(AccountActions))))

    expect(useInventoryWindowStore.getState()).toMatchObject({ open: false, moved: null })
  })
})
