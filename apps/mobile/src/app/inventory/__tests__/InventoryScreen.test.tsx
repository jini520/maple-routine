import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions, View } from 'react-native'

// 시트 껍데기는 가계부 시트 테스트와 같은 방식으로 세운다. 라이브러리를 목으로 갈아 끼우고 내용만 본다.
jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, { testID: 'sheet-backdrop', ...props }),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

jest.mock('@maple-routine/core/features/inventory/query', () => ({ useInventory: jest.fn() }))
jest.mock('@maple-routine/core/features/inventory/load', () => ({
  loadInventoryOwners: jest.fn(async () => [
    { accountId: 'maple-a', worldKey: 'scania', mapleIdName: '메이플ID-maple-a', characterName: '낮잠곰', label: '메이플ID-maple-a · 스카니아' },
    { accountId: 'maple-a', worldKey: 'bera', mapleIdName: '메이플ID-maple-a', characterName: '단풍줍기', label: '메이플ID-maple-a · 베라' },
  ]),
}))
jest.mock('@maple-routine/core/features/cashbook/records', () => ({
  ...jest.requireActual<typeof import('@maple-routine/core/features/cashbook/records')>('@maple-routine/core/features/cashbook/records'),
  loadFragmentStorage: jest.fn(async () => 120),
  loadHuntCoreStorage: jest.fn(async () => ({ 'i-core-ultima': 42 })),
}))
jest.mock('@maple-routine/core/features/cashbook/use-tracked-characters', () => {
  const characters = [
    { ocid: 'ocid-a', name: '낮잠곰', level: 304, worldKey: 'scania' },
    { ocid: 'ocid-b', name: '단풍줍기', level: 281, worldKey: 'luna' },
  ]
  return { useTrackedCharacters: () => characters }
})
jest.mock('@maple-routine/core/features/inventory/actions', () => ({
  loadDropForSale: jest.fn(),
  sellDrop: jest.fn(async () => undefined),
  skipDrop: jest.fn(async () => undefined),
  removeInventoryRemaining: jest.fn(async () => undefined),
  editInventoryRemaining: jest.fn(async () => undefined),
  addToInventory: jest.fn(async () => undefined),
}))

import { flattenStyle, flushAnimationFrame, renderOverlay } from '../../../components/__tests__/render-atom'
import { seedCoreRegions, ULTIMA_CORE, ULTIMA_POLIS } from '@maple-routine/core/__fixtures__/game-data/core-regions'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { InventoryView } from '@maple-routine/core/features/inventory/load'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { InventoryScreen } from '../InventoryScreen'

const { useInventory } = jest.requireMock('@maple-routine/core/features/inventory/query') as { useInventory: jest.Mock }
const actions = jest.requireMock('@maple-routine/core/features/inventory/actions') as Record<string, jest.Mock>

const 드롭 = { dropRecordId: 'drop-1', ocid: 'ocid-a', itemKey: 'stone', category: 'consumable', quantity: 1 } as BossDropRecord
const 넣은것 = { id: 'item-1', accountId: 'maple-a', worldKey: 'scania', itemKey: 'stone', itemKindKey: 'consumable', quantity: 3, used: 0, purchased: 0, remaining: 3, ringLevel: null }
const 넣은장비 = { ...넣은것, id: 'item-2', itemKey: 'belt', itemKindKey: 'equipment', quantity: 1, remaining: 1 }

const CELLS: InventoryCell[] = [
  { kind: 'item', item: 넣은장비, itemKey: 'belt', itemKindKey: 'equipment', count: 1, ringLevel: null, faceOcid: 'ocid-a', tag: null },
  { kind: 'drop', drop: 드롭, itemKey: 'stone', itemKindKey: 'consumable', count: 1, ringLevel: null, faceOcid: 'ocid-a', tag: null },
  { kind: 'item', item: 넣은것, itemKey: 'stone', itemKindKey: 'consumable', count: 3, ringLevel: null, faceOcid: 'ocid-a', tag: null },
]

/** 주계정 · 스카니아의 사냥 칸. 판매 시트에는 낮잠곰만 서야 한다. `뺀캐릭터` 는 캐릭터 관리에서 뺀 같은 월드의 캐릭터다 */
function 사냥칸(itemKey: string, 뺀캐릭터: readonly string[] = []): InventoryCell {
  return {
    kind: 'hunt',
    owner: { key: 'maple-a/scania', faceOcid: 'ocid-a', ocids: ['ocid-a'], untracked: 뺀캐릭터 },
    itemKey,
    itemKindKey: 'etc',
    count: 42,
    ringLevel: null,
    faceOcid: 'ocid-a',
    tag: '사냥',
  }
}

const VIEW: InventoryView = {
  cells: CELLS,
  faces: { 'ocid-a': { name: '낮잠곰', imageUrl: null, unavailable: false } },
  owners: { 'item-1': '메이플ID-maple-a · 스카니아', 'item-2': '메이플ID-maple-a · 스카니아' },
}

type 화면 = Awaited<ReturnType<typeof renderOverlay>>

async function 열기(): Promise<화면> {
  const view = await renderOverlay(<InventoryScreen />)
  await act(async () => {
    fireEvent(view.getByTestId('inventory-grid'), 'layout', { nativeEvent: { layout: { width: 360, height: 400 } } })
  })
  return view
}

async function 누르기(view: 화면, 대상: string): Promise<void> {
  await act(async () => {
    fireEvent.press(/^(inventory|input-card)-/.test(대상) ? view.getByTestId(대상) : view.getByLabelText(대상))
  })
}

/**
 * 창에서 `top` 에 선 한 변 `size` 의 칸을 눌러 연 메뉴의 꼬리 끝 높이. jest 의 `measureInWindow` 와 `onLayout` 은 스스로 오지 않아 값을 준다.
 *
 * @returns 창 위 끝에서 꼬리 끝까지
 */
async function 꼬리끝(top: number, size: number): Promise<number> {
  const view = await 열기()
  const measure = View.prototype.measureInWindow as jest.Mock
  measure.mockImplementation((done: (...rect: number[]) => void) => done(100, top, size, size))
  await 누르기(view, 'inventory-cell-2')
  measure.mockReset()
  await act(async () => {
    fireEvent(view.getByTestId('inventory-cell-menu'), 'layout', { nativeEvent: { layout: { width: 120, height: MENU_HEIGHT } } })
  })
  const box = flattenStyle(view.getByTestId('inventory-cell-menu').props.style)
  const caret = flattenStyle(view.getByTestId('inventory-cell-menu-caret', { includeHiddenElements: true }).props.style)
  return caret.top === undefined ? Number(box.top) + MENU_HEIGHT - Number(caret.bottom) : Number(box.top) + Number(caret.top)
}

/** `판매` · `수정` · `삭제` 세 줄 메뉴의 높이 */
const MENU_HEIGHT = 132
/** 칸 가운데에 서는 그림의 한 변 */
const ICON_SIZE = 36

const 받음 = { state: 'ready', retry: jest.fn() }

beforeEach(() => {
  installNoopNativePorts()
  useInventory.mockReset().mockReturnValue({ data: VIEW, records: 받음 })
  for (const mock of Object.values(actions)) mock.mockClear()
})

describe('InventoryScreen', () => {
  // 받기 전의 빈 칸은 가진 것이 없다는 뜻이 된다. 넣기는 남은 개수를 봐야 해서 함께 숨는다.
  it('기록을 받는 동안에는 칸과 아이템 넣기 대신 불러오는 중이 선다', async () => {
    useInventory.mockReturnValue({ data: undefined, records: { state: 'loading', retry: jest.fn() } })
    const view = await renderOverlay(<InventoryScreen />)

    expect(view.getByText('불러오고 있어요')).toBeTruthy()
    expect(view.queryByTestId('inventory-cell-0')).toBeNull()
    expect(view.queryByLabelText('아이템 넣기')).toBeNull()
  })

  it('기록을 받지 못하면 실패를 말하고, 다시 시도하면 다시 받는다', async () => {
    const retry = jest.fn()
    useInventory.mockReturnValue({ data: undefined, records: { state: 'failed', retry } })
    const view = await renderOverlay(<InventoryScreen />)

    expect(view.getByText('인벤토리를 불러오지 못했습니다')).toBeTruthy()
    await act(async () => {
      fireEvent.press(view.getByText('다시 시도'))
    })
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('칸을 누르면 그 칸의 글자가 선다. 보스 드롭은 판매 · 기록 안함이다', async () => {
    const view = await 열기()

    await 누르기(view, 'inventory-cell-1')

    expect(view.getByLabelText('판매')).toBeTruthy()
    expect(view.getByLabelText('기록 안함')).toBeTruthy()
    expect(view.queryByLabelText('삭제')).toBeNull()
  })

  // 칸 안의 그림 아래에 여백이 있어서, 칸에서 띄우면 누른 아이템에서 멀어 보인다. 칸은 화면 폭을 따라 커진다.
  it.each([
    ['폭 390', 62.8],
    ['폭 440', 72.8],
  ])('%s 의 칸에서 아래로 연 메뉴의 꼬리 끝은 아이템 그림의 아랫변에 닿는다', async (_폭, size) => {
    expect(await 꼬리끝(200, size)).toBeCloseTo(200 + (size + ICON_SIZE) / 2)
  })

  // 그림의 윗변에 맞추면 칸 위쪽의 얼굴과 경로 글자를 덮는다.
  it('화면 아래쪽 칸이라 위로 연 메뉴의 꼬리 끝은 칸 윗변에 닿는다', async () => {
    const top = Dimensions.get('window').height - 150
    expect(await 꼬리끝(top, 62.8)).toBeCloseTo(top)
  })

  it('보스 드롭의 기록 안함은 확인을 묻지 않고 바로 저장한다', async () => {
    const view = await 열기()
    await 누르기(view, 'inventory-cell-1')

    await 누르기(view, '기록 안함')

    expect(actions.skipDrop).toHaveBeenCalledWith(드롭)
    expect(view.queryByTestId('inventory-delete')).toBeNull()
  })

  it('넣은 장비는 판매 · 삭제만 서고, 넣은 소비 아이템은 판매 · 수정 · 삭제가 선다', async () => {
    const view = await 열기()

    await 누르기(view, 'inventory-cell-0')
    expect(view.queryByLabelText('수정')).toBeNull()
    expect(view.getByLabelText('삭제')).toBeTruthy()

    await 누르기(view, '메뉴 닫기')
    await 누르기(view, 'inventory-cell-2')
    expect(view.getByLabelText('수정')).toBeTruthy()
  })

  it('넣은 아이템의 삭제는 확인을 한 번 더 묻고, 확인해야 남은 것을 지운다', async () => {
    const view = await 열기()
    await 누르기(view, 'inventory-cell-2')
    await 누르기(view, '삭제')

    expect(view.getByText('아이템을 삭제할까요?')).toBeTruthy()
    expect(view.getByText('메이플ID-maple-a · 스카니아')).toBeTruthy()
    expect(actions.removeInventoryRemaining).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.press(view.getByText('삭제'))
    })
    expect(actions.removeInventoryRemaining).toHaveBeenCalledWith('item-1')
  })

  it('넣기에는 종류 칸이 없고 찾아 고른 아이템의 종류로 넣는다. 특수스킬 반지는 목록에서 레벨째 골라 레벨 칸 · 수량 칸이 없다', async () => {
    const view = await 열기()
    await 누르기(view, 'inventory-add-fab')
    expect(view.queryByTestId('inventory-add-kind')).toBeNull()

    await 누르기(view, 'inventory-add-owner-open')
    await 누르기(view, 'inventory-add-owner-option-maple-a|scania')
    await 누르기(view, 'inventory-add-item')
    await act(async () => {
      fireEvent.changeText(view.getByTestId('input-card-value'), '리스크테이커')
    })
    expect(view.getByTestId('input-card-suggestion-risk_taker_ring@3')).toHaveTextContent('리스크테이커 링 Lv.3')
    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-suggestion-risk_taker_ring@4'))
    })

    expect(view.queryByTestId('inventory-add-quantity')).toBeNull()
    expect(view.queryByTestId('inventory-add-ring-level')).toBeNull()
    expect(view.getByTestId('inventory-add-item')).toHaveTextContent('리스크테이커 링 Lv.4')

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: '저장' }))
    })

    expect(actions.addToInventory).toHaveBeenCalledWith({
      accountId: 'maple-a',
      worldKey: 'scania',
      itemKey: 'risk_taker_ring',
      itemKindKey: 'equipment',
      quantity: 1,
      ringLevel: 4,
    })
  })

  it('특수스킬 반지 칸은 레벨 배지를 달고, 장비는 칸과 삭제 확인에 수량을 적지 않는다', async () => {
    useInventory.mockReturnValue({ data: { ...VIEW, cells: [{ ...CELLS[0], ringLevel: 4 }] }, records: 받음 })
    const view = await 열기()

    // 배지는 읽기 도구에서 숨기고 칸의 이름표가 레벨을 읽는다.
    expect(within(view.getByTestId('inventory-cell-0')).getByText('lv4', { includeHiddenElements: true })).toBeTruthy()
    expect(view.getByLabelText('belt 4레벨')).toBeTruthy()

    await 누르기(view, 'inventory-cell-0')
    await 누르기(view, '삭제')
    expect(view.getByText('아이템을 삭제할까요?')).toBeTruthy()
    expect(view.queryByText('1개')).toBeNull()
  })

  it('메이플 ID · 월드 보기는 메이플 ID 이름과 그 월드 대표 캐릭터 두 줄이고, 같은 메이플 ID 라도 월드마다 따로 선다', async () => {
    const view = await 열기()
    await 누르기(view, 'inventory-add-fab')

    await 누르기(view, 'inventory-add-owner-open')

    expect(view.getByTestId('inventory-add-owner-option-maple-a|scania')).toHaveTextContent('메이플ID-maple-a낮잠곰')
    expect(view.getByTestId('inventory-add-owner-option-maple-a|bera')).toHaveTextContent('메이플ID-maple-a단풍줍기')
  })

  // 드롭다운은 열기 전에 높이 auto 상자에서 목록을 재고 자리를 정한다. 보기에 flex-1(기준 크기 0)이 있으면 거기서 접혀 짧게 재지고,
  // 아래에 다 들어간다고 보고 열어 보기 둘에도 스크롤이 생긴다.
  it('메이플 ID · 월드 보기의 상자는 기준 크기가 0 이 아니라 목록을 잴 때 접히지 않는다', async () => {
    const view = await 열기()
    await 누르기(view, 'inventory-add-fab')
    await 누르기(view, 'inventory-add-owner-open')

    for (const row of view.getAllByTestId(/^inventory-add-owner-row-/, { includeHiddenElements: true })) {
      expect(flattenStyle(row.props.style).flexBasis).toBeUndefined()
    }
  })

  // 사냥 조각과 코어는 같은 판매 시트를 연다. 누른 칸과 다른 분류가 골라져 있으면 한 번 더 눌러야 한다.
  it.each([
    ['sol_erda_fragment', 'income-sheet-fragment-storage'],
    [ULTIMA_CORE.key, `income-sheet-core-storage-${ULTIMA_CORE.key}`],
  ])('사냥에서 생긴 %s 칸의 판매는 그 아이템의 분류가 골라진 채 열린다', async (itemKey, 보유줄) => {
    const 되돌리기 = seedCoreRegions([ULTIMA_POLIS])
    useInventory.mockReturnValue({
      data: { ...VIEW, cells: [사냥칸(itemKey)] },
      records: 받음,
    })
    const view = await 열기()
    await 누르기(view, 'inventory-cell-0')
    await 누르기(view, '판매')

    expect(view.getByTestId(보유줄)).toBeTruthy()
    되돌리기()
  })

  // 칸의 개수와 `모든 캐릭터` 의 개수가 같아야, 칸에서 연 판매가 그 칸의 조각만 판다.
  it('사냥 칸의 판매 시트에는 그 칸의 메이플 ID · 월드 캐릭터만 서고 모든 캐릭터가 그 앞이며, 칸에 든 뺀 캐릭터의 보유는 대표 캐릭터 줄에 더해 선다', async () => {
    useInventory.mockReturnValue({ data: { ...VIEW, cells: [사냥칸('sol_erda_fragment', ['ocid-gone'])] }, records: 받음 })
    const view = await 열기()
    await 누르기(view, 'inventory-cell-0')
    await 누르기(view, '판매')

    await act(async () => {
      fireEvent.press(view.getByTestId('income-sheet-chain-open'))
    })

    // 목록 줄의 그림 · 레벨 · 보유 글자가 같은 머리의 testID 를 따로 든다.
    const 목록 = view
      .getAllByTestId(/^income-sheet-chain-option-/)
      .map((option) => String(option.props.testID).slice('income-sheet-chain-option-'.length))
      .filter((value) => !/-(icon|level|note)(-|$)/.test(value))
    expect(목록).toEqual(['all', 'ocid-a'])
    // 보유 조회는 캐릭터마다 120개를 낸다. 낮잠곰 줄과 모든 캐릭터가 뺀 캐릭터의 120개를 함께 센다.
    expect(view.getAllByText('240개')).toHaveLength(2)
    expect(view.queryByText('120개')).toBeNull()
  })

  // 인벤토리에서 캐릭터는 어느 창고의 아이템인지 보이는 표시라, 칸과 카드가 같은 캐릭터를 말해야 누른 칸의 카드로 읽힌다.
  it('보스 드롭의 판매 카드 머리는 드롭을 가진 캐릭터가 아니라 칸 얼굴의 캐릭터 이름이다', async () => {
    const 뺀드롭 = { ...드롭, ocid: 'ocid-gone' }
    actions.loadDropForSale!.mockResolvedValueOnce({
      ocid: 'ocid-gone',
      bossKey: 'lucid',
      bossName: '루시드',
      difficulty: 'hard',
      periodKey: '2026-12-17',
      drop: { itemKey: 'stone', itemName: null, priceMeso: null },
      defaultShare: { mode: 'equal', partySize: 1, myShare: 1, sharesTotal: 1 },
    })
    useInventory.mockReturnValue({
      data: { ...VIEW, cells: [{ ...CELLS[1]!, drop: 뺀드롭, faceOcid: 'ocid-a' } as InventoryCell] },
      records: 받음,
    })
    const view = await 열기()
    await 누르기(view, 'inventory-cell-0')
    await 누르기(view, '판매')

    expect(useInputCardStore.getState().request?.context).toBe('낮잠곰 · 루시드')
  })

  it('탭을 고르면 그 종류의 칸만 선다', async () => {
    const view = await 열기()

    await 누르기(view, 'inventory-tabs-equipment')

    expect(view.getByTestId('inventory-cell-0')).toBeTruthy()
    expect(view.queryByTestId('inventory-cell-1')).toBeNull()
  })

  // 저장은 서버 답을 기다린다. 먼저 닫으면 실패했을 때 실패 문구가 무엇에 대한 것인지 알 수 없다.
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

    beforeEach(() => {
      useToastStore.setState({ toasts: [], queue: [] })
    })

    it('메뉴의 `기록 안함` 은 답이 올 때까지 그 줄에 스피너를 그리고 다른 줄을 잠그며, 받은 뒤에 메뉴를 닫는다', async () => {
      const save = held(actions.skipDrop!)
      const view = await 열기()
      await 누르기(view, 'inventory-cell-1')

      await 누르기(view, '기록 안함')

      expect(view.getByLabelText('기록 안함').props.accessibilityState).toMatchObject({ busy: true })
      expect(view.getByLabelText('판매').props.accessibilityState).toMatchObject({ disabled: true })
      await 누르기(view, '메뉴 닫기')
      expect(view.getByTestId('inventory-cell-menu')).toBeTruthy()

      await save.release()

      expect(view.queryByTestId('inventory-cell-menu')).toBeNull()
    })

    it('`기록 안함` 을 서버가 받지 않으면 메뉴를 연 채로 두고 알린다', async () => {
      const save = held(actions.skipDrop!)
      const view = await 열기()
      await 누르기(view, 'inventory-cell-1')
      await 누르기(view, '기록 안함')

      await save.fail(new ManualSaveError('failed'))

      expect(view.getByTestId('inventory-cell-menu')).toBeTruthy()
      expect(view.getByLabelText('기록 안함').props.accessibilityState).toMatchObject({ busy: false })
      expect(toasts()).toEqual(['가격을 저장하지 못했습니다'])
    })

    it('삭제 확인 창은 답이 올 때까지 열려 있고 누른 `삭제` 가 스피너를 그리며, 받은 뒤에 닫힌다', async () => {
      const save = held(actions.removeInventoryRemaining!)
      const view = await 열기()
      await 누르기(view, 'inventory-cell-2')
      await 누르기(view, '삭제')

      await 누르기(view, 'inventory-delete-secondary')

      expect(view.getByTestId('inventory-delete-secondary').props.accessibilityState).toMatchObject({ busy: true })
      expect(view.getByTestId('inventory-delete-primary').props.accessibilityState).toMatchObject({ disabled: true })

      await save.release()

      expect(view.queryByTestId('inventory-delete')).toBeNull()
    })

    it('삭제를 서버가 받지 않으면 확인 창을 연 채로 두고 알린다', async () => {
      const save = held(actions.removeInventoryRemaining!)
      const view = await 열기()
      await 누르기(view, 'inventory-cell-2')
      await 누르기(view, '삭제')
      await 누르기(view, 'inventory-delete-secondary')

      await save.fail(new ManualSaveError('failed'))
      // 창 안에 선 토스트가 다음 프레임에 들어선다. 그 갱신까지 마친다.
      await flushAnimationFrame()

      expect(view.getByTestId('inventory-delete')).toBeTruthy()
      expect(toasts()).toEqual(['아이템을 삭제하지 못했습니다'])
    })

    // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
    it('삭제가 다른 기기 때문에 거절되면 문구 없이 확인 창을 닫는다', async () => {
      const save = held(actions.removeInventoryRemaining!)
      const view = await 열기()
      await 누르기(view, 'inventory-cell-2')
      await 누르기(view, '삭제')
      await 누르기(view, 'inventory-delete-secondary')

      await save.fail(new ManualSaveError('rejected', 'record_deleted'))

      expect(view.queryByTestId('inventory-delete')).toBeNull()
      expect(toasts()).toEqual([])
    })

    it('넣기가 다른 기기 때문에 거절되면 문구 없이 시트를 닫는다', async () => {
      const save = held(actions.addToInventory!)
      const view = await 열기()
      await 누르기(view, 'inventory-add-fab')
      await 누르기(view, 'inventory-add-owner-open')
      await 누르기(view, 'inventory-add-owner-option-maple-a|scania')
      await 누르기(view, 'inventory-add-item')
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '리스크테이커')
      })
      await 누르기(view, 'input-card-suggestion-risk_taker_ring@4')
      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: '저장' }))
      })

      await save.fail(new ManualSaveError('rejected', 'duplicate_record'))

      expect(view.queryByTestId('inventory-add-sheet')).toBeNull()
      expect(toasts()).toEqual([])
    })

    it('수정이 다른 기기 때문에 거절되면 문구 없이 시트를 닫는다', async () => {
      const save = held(actions.editInventoryRemaining!)
      const view = await 열기()
      await 누르기(view, 'inventory-cell-2')
      await 누르기(view, '수정')
      await 누르기(view, 'inventory-edit-quantity')
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '2')
      })
      await 누르기(view, 'input-card-confirm')
      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: '수정' }))
      })

      await save.fail(new ManualSaveError('rejected', 'record_deleted'))

      expect(view.queryByTestId('inventory-edit-sheet')).toBeNull()
      expect(toasts()).toEqual([])
    })

    describe('보스 드롭의 판매 카드', () => {
      async function 값을친카드(): Promise<화면> {
        actions.loadDropForSale!.mockResolvedValueOnce({
          ocid: 'ocid-a',
          bossKey: 'lucid',
          bossName: '루시드',
          difficulty: 'hard',
          periodKey: '2026-12-17',
          drop: { itemKey: 'stone', itemName: null, priceMeso: null },
          defaultShare: { mode: 'even', partySize: 1, myShare: 1, sharesTotal: 1 },
        })
        const view = await 열기()
        await 누르기(view, 'inventory-cell-1')
        await 누르기(view, '판매')
        await act(async () => {
          fireEvent.changeText(view.getByTestId('input-card-value'), '100000000')
        })
        return view
      }

      it('확인은 답이 올 때까지 카드를 연 채 스피너를 그리고, 받은 뒤에 닫는다', async () => {
        const save = held(actions.sellDrop!)
        const view = await 값을친카드()

        await 누르기(view, 'input-card-confirm')

        expect(view.getByTestId('input-card-confirm-busy')).toBeTruthy()

        await save.release()

        expect(view.queryByTestId('input-card')).toBeNull()
      })

      it('서버가 받지 않으면 카드가 친 값을 든 채 남고 알린다', async () => {
        const save = held(actions.sellDrop!)
        const view = await 값을친카드()
        await 누르기(view, 'input-card-confirm')

        await save.fail(new ManualSaveError('failed'))

        expect(view.getByTestId('input-card-value').props.value).toBe('100,000,000')
        expect(toasts()).toEqual(['가격을 저장하지 못했습니다'])
      })

      it('카드의 `기록 안함` 은 답이 올 때까지 그 버튼에 스피너를 그리고, 받은 뒤에 카드를 닫는다', async () => {
        const save = held(actions.skipDrop!)
        const view = await 값을친카드()

        await 누르기(view, 'input-card-exclude')

        expect(view.getByTestId('input-card-exclude-busy')).toBeTruthy()

        await save.release()

        expect(view.queryByTestId('input-card')).toBeNull()
      })
    })
  })
})

describe('격자의 열 수', () => {
  const 폰 = Dimensions.get('window')
  const 창 = (width: number, height: number) => {
    const size = { width, height, scale: 2, fontScale: 1 }
    return act(async () => Dimensions.set({ window: size, screen: size }))
  }
  afterEach(() => act(async () => Dimensions.set({ window: 폰, screen: 폰 })))

  const 칸크기 = (view: 화면) => flattenStyle(view.getByTestId('inventory-cell-0').props.style).width as number
  /** 안쪽 여백 10 · 칸 사이 6 인 판에 한 줄로 드는 칸 수 */
  const 열수 = (view: 화면, width: number) => Math.floor((width - 20 + 6 + 0.01) / (칸크기(view) + 6))
  const 칸수 = (view: 화면) => view.getByTestId('inventory-grid').children.length

  it.each([
    ['폰은 다섯 칸', 390, 844, 358, 5],
    ['접는 폰의 안쪽 화면은 칸이 64 이상인 가장 많은 열', 702, 930, 654, 9],
    ['태블릿 세로는 열 칸', 820, 1180, 772, 10],
    ['태블릿 가로는 열네 칸', 1180, 820, 1040, 14],
  ])('%s이고, 마지막 줄까지 빈 칸으로 채운다', async (_name, width, height, bodyWidth, columns) => {
    await 창(width, height)
    const view = await renderOverlay(<InventoryScreen />)
    await act(async () => {
      fireEvent(view.getByTestId('inventory-grid'), 'layout', { nativeEvent: { layout: { width: bodyWidth, height: 400 } } })
    })

    expect(열수(view, bodyWidth)).toBe(columns)
    expect(칸수(view) % columns).toBe(0)
    if (columns > 5) expect(칸크기(view)).toBeGreaterThanOrEqual(64)
  })

  it('돌리면 칸의 자리가 바뀌므로 열린 메뉴가 닫힌다', async () => {
    await 창(820, 1180)
    const view = await 열기()
    await 누르기(view, 'inventory-cell-0')
    expect(view.getByTestId('inventory-cell-menu')).toBeTruthy()

    await 창(1180, 820)

    expect(view.queryByTestId('inventory-cell-menu')).toBeNull()
  })
})
