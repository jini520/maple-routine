/**
 * @jest-environment jsdom
 */
/**
 * 웹 인벤토리 창의 배선. 오른쪽 아래에 떠 있는 가방 단추가 창을 여닫고 가계부의 ＋ 를 피해 올라가며, 칸 메뉴의 글자가 할 일로 이어지고, 접힘 · 탭 · 로그아웃이 창을 어떻게 두는지 본다.
 * 칸과 메뉴 글자는 core 가 낸다(core `cells.spec`).
 */
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import type { InventoryView } from '@maple-routine/core/features/inventory/load'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { useInventoryWindowStore } from '../../../features/inventory/window-store'
import { AccountActions } from '../account-actions'
import { InventoryHost } from '../inventory-host'

const mockSkipDrop = jest.fn<Promise<void>, [BossDropRecord]>(async () => {})
const mockRemove = jest.fn<Promise<void>, [string]>(async () => {})
const mockEdit = jest.fn<Promise<void>, [string, number]>(async () => {})

// 사냥 판매 창은 캐릭터 관리의 캐릭터를 읽어 칸의 캐릭터만 넘긴다. 단풍줍기는 다른 메이플 ID · 월드이고, ocid-gone 은 캐릭터 관리에서 뺀
// 같은 월드의 캐릭터다.
jest.mock('@maple-routine/core/features/cashbook/records', () => ({
  ...jest.requireActual<typeof import('@maple-routine/core/features/cashbook/records')>('@maple-routine/core/features/cashbook/records'),
  loadFragmentStorage: async (ocid: string) => (ocid === 'ocid-gone' ? 8 : 42),
  loadHuntCoreStorage: async () => ({}),
}))
jest.mock('@maple-routine/core/features/cashbook/use-tracked-characters', () => {
  const characters = [
    { ocid: 'ocid-a', name: '낮잠곰', level: 280, worldKey: 'scania' },
    { ocid: 'ocid-b', name: '단풍줍기', level: 281, worldKey: 'luna' },
  ]
  return { useTrackedCharacters: () => characters }
})

jest.mock('@maple-routine/core/features/inventory/actions', () => ({
  skipDrop: (drop: BossDropRecord) => mockSkipDrop(drop),
  removeInventoryRemaining: (id: string) => mockRemove(id),
  editInventoryRemaining: (id: string, remaining: number) => mockEdit(id, remaining),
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
    faceOcid: 'ocid-a',
    tag: null,
  },
  {
    kind: 'hunt',
    owner: { key: 'maple-a/scania', faceOcid: 'ocid-a', ocids: ['ocid-a'], untracked: ['ocid-gone'] },
    itemKey: 'sol_erda_fragment',
    itemKindKey: 'etc',
    count: 50,
    ringLevel: null,
    faceOcid: 'ocid-a',
    tag: '사냥',
  },
]
const mockView: InventoryView = { cells: mockCells, faces: {}, owners: { 'item-1': '메이플ID-a · 스카니아' } }

let mockRecordState: 'ready' | 'loading' | 'failed' = 'ready'
const mockRetry = jest.fn()

jest.mock('@maple-routine/core/features/inventory/query', () => ({
  useInventory: () => (mockRecordState === 'ready' ? { data: mockView, records: { state: 'ready' } } : { data: undefined, records: { state: mockRecordState, retry: mockRetry } }),
}))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useTrackedOcids: () => ['ocid-a'],
  useCharacterProfiles: () => ({ 'ocid-a': { name: '낮잠곰', level: 280, imageUrl: 'https://example.com/a.png', accessFlag: true } }),
}))
jest.mock('next/navigation', () => ({ usePathname: () => '/today', useRouter: () => ({ replace: () => {} }) }))

describe('웹 인벤토리 창의 배선', () => {
  let host: HTMLDivElement
  let root: Root

  const render = () =>
    act(() =>
      root.render(createElement('div', null, createElement(AccountActions), createElement(InventoryHost))),
    )
  const query = (selector: string) => host.ownerDocument.querySelector(selector)
  const bag = () => query('button[aria-label="인벤토리"]') as HTMLButtonElement
  const windowOpen = () => query('[role="dialog"][aria-label="인벤토리"]') !== null
  const button = (label: string) => {
    const found = [...host.ownerDocument.querySelectorAll('button')].find((each) => each.getAttribute('aria-label') === label || each.textContent === label)
    if (found === undefined) throw new Error(`no button ${label}`)
    return found
  }
  const click = (element: HTMLElement) => act(() => element.click())

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      disconnect() {}
    }
  })

  beforeEach(() => {
    mockSkipDrop.mockClear()
    mockRemove.mockClear()
    mockEdit.mockClear()
    mockRecordState = 'ready'
    useInventoryWindowStore.getState().reset()
    useInventoryWindowStore.getState().setRaised(false)
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    render()
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('가방 단추를 누르면 창이 열리고 단추가 켜지며, 다시 누르면 닫힌다', () => {
    expect(windowOpen()).toBe(false)
    click(bag())
    expect(windowOpen()).toBe(true)
    expect(bag().getAttribute('aria-pressed')).toBe('true')

    click(bag())
    expect(windowOpen()).toBe(false)
  })

  // 받기 전의 빈 칸은 가진 것이 없다는 뜻이 된다. 넣기는 남은 개수를 봐야 해서 함께 숨는다.
  it('기록을 받는 동안과 받지 못했을 때는 칸과 아이템 넣기 대신 그 상태를 말한다', () => {
    mockRecordState = 'loading'
    click(bag())
    const dialog = () => query('[role="dialog"][aria-label="인벤토리"]')
    expect(dialog()?.textContent).toContain('불러오고 있어요')
    expect(query('ul[aria-label="칸"]')).toBeNull()
    expect(dialog()?.textContent).not.toContain('아이템 넣기')

    click(bag())
    mockRecordState = 'failed'
    click(bag())
    expect(dialog()?.textContent).toContain('인벤토리를 불러오지 못했습니다')
    click(button('다시 시도'))
    expect(mockRetry).toHaveBeenCalledTimes(1)
  })

  // 폰을 가로로 돌리면 화면 높이가 300 이 안 된다. 창이 화면보다 크면 바닥의 `＋ 아이템 넣기` 가 화면 밖으로 나가 누를 수 없다.
  it('창은 화면 높이를 넘지 않고, 줄어드는 것은 판뿐이라 머리 · 탭 · 바닥은 늘 보인다', () => {
    click(bag())
    const dialog = query('[role="dialog"][aria-label="인벤토리"]')
    const board = query('ul[aria-label="칸"]')
    const classes = (element: Element) => (element.getAttribute('class') ?? '').split(' ')

    expect(classes(dialog as Element)).toContain('max-h-dvh')
    // 창에서 판까지의 상자가 모두 줄어들 수 있어야 판이 안에서 구른다. 하나라도 내용 높이를 지키면 바닥이 밀려 나간다.
    const between: Element[] = []
    for (let each = board?.parentElement ?? null; each !== null && each !== dialog; each = each.parentElement) between.push(each)
    expect(between.length).toBeGreaterThan(0)
    for (const each of between) expect(classes(each)).toEqual(expect.arrayContaining(['flex', 'flex-col', 'min-h-0']))
    expect(classes(board as Element)).toContain('overflow-y-auto')
    const rest = [...(dialog?.children ?? []), ...(board?.parentElement?.children ?? [])].filter((each) => !each.contains(board))
    expect(rest).toHaveLength(3)
    for (const each of rest) expect(classes(each)).toContain('shrink-0')
  })

  // 드롭 기록 시트의 `가격 수정` 에서 되돌릴 수 있어 확인을 묻지 않는다.
  it('보스 드롭의 기록 안함은 확인 없이 바로 적는다', async () => {
    click(bag())
    click(button('리스크테이커 링 4레벨'))
    // 메뉴는 서버가 받은 뒤에 닫힌다.
    await act(async () => button('기록 안함').click())

    expect(mockSkipDrop).toHaveBeenCalledWith(drop)
    expect(query('[aria-modal="true"]')).toBeNull()
    expect(query('[role="menu"]')).toBeNull()
  })

  describe('칸 메뉴의 자리', () => {
    const MENU_HEIGHT = 106

    afterEach(() => jest.restoreAllMocks())

    /** jsdom 에는 `DOMRect` 생성자가 없다 */
    const rectOf = (left: number, top: number, width: number, height: number) =>
      ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect

    /**
     * 화면에서 `top` 에 선 한 변 `size` 의 칸을 눌러 연 메뉴의 꼬리 끝 높이. jsdom 은 배치를 하지 않아 칸 · 그림 · 화면의 자리를 준다.
     *
     * @param icon 칸 가운데에 서는 그림의 한 변
     */
    function caretTip(top: number, size: number, icon: number): number {
      click(bag())
      const cell = button('1단계 소울 에테르 5개')
      const place = new Map<Element | null, DOMRect>([
        [cell, rectOf(700, top, size, size)],
        [cell.querySelector('img'), rectOf(700 + (size - icon) / 2, top + (size - icon) / 2, icon, icon)],
      ])
      jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return place.get(this) ?? rectOf(0, 0, 1440, 900)
      })
      jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(MENU_HEIGHT)
      click(cell)

      const menu = query('[role="dialog"][aria-label="1단계 소울 에테르 메뉴"]') as HTMLElement
      const caret = (menu.querySelector(':scope > svg') as SVGElement).style
      const boxTop = parseFloat(menu.style.top)
      return caret.top === '' ? boxTop + MENU_HEIGHT - parseFloat(caret.bottom) : boxTop + parseFloat(caret.top)
    }

    // 칸 안의 그림 아래에 여백이 있어서, 칸에서 띄우면 누른 아이템에서 멀어 보인다. 페이지의 칸은 화면 폭을 따라 커진다.
    it.each([
      ['창', 52, 36],
      ['폭 390 의 페이지', 64.4, 40],
      ['폭 430 의 페이지', 72.4, 40],
    ])('%s 의 칸에서 아래로 열면 꼬리 끝이 아이템 그림의 아랫변에 닿는다', (_place, size, icon) => {
      expect(caretTip(300, size, icon)).toBeCloseTo(300 + (size + icon) / 2)
    })

    // 그림의 윗변에 맞추면 칸 위쪽의 얼굴과 경로 글자를 덮는다.
    it('화면 아래로 넘쳐 위로 열면 꼬리 끝이 칸 윗변에 닿는다', () => {
      expect(caretTip(830, 52, 36)).toBeCloseTo(830)
    })
  })

  it('넣은 아이템의 삭제는 확인 창에서 삭제를 눌러야 지운다', async () => {
    click(bag())
    click(button('1단계 소울 에테르 5개'))
    click(button('삭제'))

    expect(query('[aria-modal="true"]')?.textContent).toContain('아이템을 삭제할까요?')
    expect(mockRemove).not.toHaveBeenCalled()

    // 창은 서버가 받은 뒤에 닫힌다.
    await act(async () => button('삭제').click())
    expect(mockRemove).toHaveBeenCalledWith('item-1')
    expect(query('[aria-modal="true"]')).toBeNull()
  })

  // 칸의 개수와 `모든 캐릭터` 의 개수가 같아야, 칸에서 연 판매가 그 칸의 조각만 판다.
  it('사냥 칸의 판매 창에는 그 칸의 메이플 ID · 월드 캐릭터만 서고 모든 캐릭터가 그 앞이며, 칸에 든 뺀 캐릭터의 보유는 대표 캐릭터 줄에 더해 선다', async () => {
    click(bag())
    click(button('솔 에르다 조각 사냥 50개'))
    click(button('판매'))
    await act(async () => {})
    click(button('캐릭터 고르기'))
    await act(async () => {})

    const options = [...host.ownerDocument.querySelectorAll('[role="listbox"][aria-label="캐릭터"] [role="option"]')].map((option) => option.textContent ?? '')
    expect(options).toHaveLength(2)
    expect(options[0]).toContain('모든 캐릭터')
    expect(options[0]).toContain('50개')
    expect(options[1]).toContain('낮잠곰')
    expect(options[1]).toContain('50개')
  })

  it('접으면 탭과 판이 사라지고, 닫았다 가방으로 다시 열면 펼친 채 선다', () => {
    click(bag())
    click(button('접기'))
    expect(query('[role="tablist"]')).toBeNull()

    click(button('닫기'))
    click(bag())
    expect(query('[role="tablist"]')).not.toBeNull()
  })

  it('탭을 고르면 그 종류의 칸만 선다', () => {
    click(bag())
    const cellCount = () => host.querySelectorAll('button[aria-haspopup="menu"]').length
    expect(cellCount()).toBe(3)

    click(host.querySelector('[role="tab"]:nth-child(2)') as HTMLButtonElement)
    expect(cellCount()).toBe(1)
  })

  // 가계부의 ＋ 와 가운데 줄이 같아 ＋ 가 서면 가린다. ＋ 가 지면 원래 자리로 돌아온다.
  it('가계부의 ＋ 가 서 있는 동안 가방 단추가 그 위로 올라간다', () => {
    const place = () => bag().parentElement?.className ?? ''
    expect(place()).toContain('bottom-7')

    act(() => useInventoryWindowStore.getState().setRaised(true))
    expect(place()).toContain('bottom-[92px]')

    act(() => useInventoryWindowStore.getState().setRaised(false))
    expect(place()).toContain('bottom-7')
  })

  // 주소를 바꾸지 않고 보던 페이지 위에 창을 연다. 여는 것은 `character-manage-entry.test.tsx` 가 본다.
  it('상단 바의 얼굴은 대표 캐릭터이고 링크가 아닌 단추다', () => {
    const face = query('button[aria-label="캐릭터 관리"]')

    expect(query('a[aria-label="캐릭터 관리"]')).toBeNull()
    expect(face?.querySelector('img')?.getAttribute('alt')).toBe('낮잠곰')
  })

  // 셸은 로그아웃하면 가방 창을 내린다. 다음에 로그인한 사람에게 앞 사람이 옮긴 자리 · 열린 창이 남지 않게 한다.
  it('로그아웃하면 창을 닫고 처음 자리로 돌린다', () => {
    click(bag())
    act(() => useInventoryWindowStore.getState().moveTo({ x: 10, y: 10 }))
    act(() => root.render(createElement('div', null, createElement(AccountActions))))

    expect(useInventoryWindowStore.getState()).toMatchObject({ open: false, moved: null })
  })

  // 저장은 서버 답을 기다린다. 먼저 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
  describe('서버 답을 기다리는 저장', () => {
    /** 풀 때까지 끝나지 않는 저장 */
    function held(action: jest.Mock): { release: () => Promise<void>; fail: (error: Error) => Promise<void> } {
      let release: () => void = () => undefined
      let fail: (error: Error) => void = () => undefined
      action.mockImplementationOnce(
        () =>
          new Promise<void>((resolve, reject) => {
            release = resolve
            fail = reject
          }),
      )
      return { release: () => act(async () => release()), fail: (error) => act(async () => fail(error)) }
    }
    const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
    const menuOpen = () => query('[role="menu"]') !== null

    beforeEach(() => {
      useToastStore.setState({ toasts: [], queue: [] })
    })

    /** 창을 열고 그 칸의 메뉴를 연다. 0 은 보스 드롭 칸, 1 은 넣은 아이템 칸이다 */
    function openMenuOf(index: 0 | 1): void {
      click(bag())
      click(button(index === 0 ? '리스크테이커 링 4레벨' : '1단계 소울 에테르 5개'))
    }

    it('메뉴의 `기록 안함` 은 답이 올 때까지 그 줄에 스피너를 그리고 다른 줄을 잠그며, 받은 뒤에 메뉴를 닫는다', async () => {
      const save = held(mockSkipDrop)
      openMenuOf(0)

      click(button('기록 안함'))

      expect(button('기록 안함').getAttribute('aria-busy')).toBe('true')
      expect(button('판매').disabled).toBe(true)
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
      expect(menuOpen()).toBe(true)

      await save.release()

      expect(menuOpen()).toBe(false)
    })

    // 창을 닫으면 메뉴도 내려가, 실패 문구가 무엇에 대한 것인지 알 수 없다.
    it('`기록 안함` 을 기다리는 동안에는 창의 닫기와 접기를 눌러도 창과 메뉴가 그대로다', async () => {
      held(mockSkipDrop)
      openMenuOf(0)
      click(button('기록 안함'))

      click(button('닫기'))
      click(button('접기'))

      expect(windowOpen()).toBe(true)
      expect(menuOpen()).toBe(true)
      // 접혔으면 단추가 `펼치기` 로 바뀐다.
      expect(button('접기')).toBeDefined()
    })

    it('`기록 안함` 을 서버가 받지 않으면 메뉴를 연 채로 두고 알린다', async () => {
      const save = held(mockSkipDrop)
      openMenuOf(0)
      click(button('기록 안함'))

      await save.fail(new ManualSaveError('failed'))

      expect(menuOpen()).toBe(true)
      expect(button('기록 안함').getAttribute('aria-busy')).toBe('false')
      expect(toasts()).toEqual(['가격을 저장하지 못했습니다'])
    })

    it('삭제 확인 창은 답이 올 때까지 열려 있고 누른 `삭제` 가 스피너를 그리며, 받은 뒤에 닫힌다', async () => {
      const save = held(mockRemove)
      openMenuOf(1)
      click(button('삭제'))

      click(button('삭제'))

      expect(button('삭제').getAttribute('aria-busy')).toBe('true')
      expect(button('취소').disabled).toBe(true)

      await save.release()

      expect(host.ownerDocument.body.textContent).not.toContain('아이템을 삭제할까요?')
    })

    it('삭제를 서버가 받지 않으면 확인 창을 연 채로 두고 알린다', async () => {
      const save = held(mockRemove)
      openMenuOf(1)
      click(button('삭제'))
      click(button('삭제'))

      await save.fail(new ManualSaveError('failed'))

      expect(host.ownerDocument.body.textContent).toContain('아이템을 삭제할까요?')
      expect(toasts()).toEqual(['아이템을 삭제하지 못했습니다'])
    })

    // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
    it('삭제가 다른 기기 때문에 거절되면 문구 없이 확인 창을 닫는다', async () => {
      const save = held(mockRemove)
      openMenuOf(1)
      click(button('삭제'))
      click(button('삭제'))

      await save.fail(new ManualSaveError('rejected', 'record_deleted'))

      expect(host.ownerDocument.body.textContent).not.toContain('아이템을 삭제할까요?')
      expect(toasts()).toEqual([])
    })

    /** 넣은 아이템의 수정 창을 열어 남은 개수를 3 으로 고치고 `수정` 을 누른다 */
    async function editToThree(): Promise<void> {
      openMenuOf(1)
      click(button('수정'))
      const input = query('input[aria-label="수량"]') as HTMLInputElement
      await act(async () => input.focus())
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '3')
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => input.blur())
      click(button('수정'))
    }

    it('수정을 서버가 받지 않으면 창을 연 채로 두고 알린다', async () => {
      const save = held(mockEdit)
      await editToThree()

      await save.fail(new ManualSaveError('failed'))

      expect(host.ownerDocument.body.textContent).toContain('아이템 수정')
      expect(toasts()).toEqual(['아이템을 고치지 못했습니다'])
    })

    // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠고, 실패 문구를 겹치면 두 문구가 함께 선다.
    it('수정이 다른 기기 때문에 거절되면 문구 없이 창을 닫는다', async () => {
      const save = held(mockEdit)
      await editToThree()

      await save.fail(new ManualSaveError('rejected', 'record_deleted'))

      expect(host.ownerDocument.body.textContent).not.toContain('아이템 수정')
      expect(toasts()).toEqual([])
    })
  })
})
