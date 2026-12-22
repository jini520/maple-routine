// 가계부 캘린더. **아직 기록이 없다**, 그래서 여기서 보는 것은 격자·달 이동·
// 날짜 선택 셋이다. 그 셋은 데이터 없이도 진짜로 동작해야 한다(앞선 껍데기 둘과 갈리는 지점).
import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'

// 화면은 `storage/` 를 직접 안 부른다(CLAUDE.md CRITICAL). 그 층을 목으로 갈아 끼운다.
jest.mock('@maple-routine/core/features/cashbook/records', () => {
  const actual = jest.requireActual('@maple-routine/core/features/cashbook/records')
  return {
    // **순수 함수는 진짜를 쓴다**. 줄에 무엇이 적히나는 그 함수들이 정하고, 목으로 덮으면
    // 화면 테스트가 **화면이 무엇을 그리나** 를 못 본다.
    recordCardOf: actual.recordCardOf,
    recordMesoOf: actual.recordMesoOf,
    recordCashOf: actual.recordCashOf,
    spendMesoOf: actual.spendMesoOf,
    recordTileOf: actual.recordTileOf,
    dayTotalsOf: actual.dayTotalsOf,
    isManualRecord: actual.isManualRecord,
    rowKeyOf: actual.rowKeyOf,
    amountsOfDays: actual.amountsOfDays,
    loadMonthDays: jest.fn(),
    loadLastPointRate: jest.fn(),
    loadLastHunts: jest.fn(),
    loadHexaStorageChecks: jest.fn(),
    loadLastBossIncomeTransfers: jest.fn(),
    loadLastEpicDungeonRewards: jest.fn(),
    // 저장 뒤 화면이 드는 값은 저장이 쓰는 그 규칙으로 낸다. 두 자리가 갈리면 안 되므로 진짜를 쓴다.
    nextLastHunts: actual.nextLastHunts,
    nextLastBossIncomeTransfers: actual.nextLastBossIncomeTransfers,
    nextLastEpicDungeonRewards: actual.nextLastEpicDungeonRewards,
    loadTrackedCharacters: jest.fn(),
    recordIncome: jest.fn(),
    recordSpend: jest.fn(),
    editIncome: jest.fn(),
    editSpend: jest.fn(),
    editMesoMarketExchange: jest.fn(),
    // 수입으로 저장된 환전 기록을 지출 시트에 여는 모양이다. 시트가 무엇을 그리나가 이 함수에 달려 진짜를 쓴다.
    exchangeSpendViewOf: actual.exchangeSpendViewOf,
    removeRecord: jest.fn(),
    loadHuntFragmentFloor: jest.fn(async () => 0),
    loadHuntCoreFloors: jest.fn(async () => ({})),
    loadHuntCoreStorage: jest.fn(async () => ({})),
    // 저장이 조각이나 코어 때문에 막혔는지는 저장소의 에러가 정한다. 화면이 그 에러를 고르는 규칙이라 진짜를 쓴다.
    isFragmentShortage: actual.isFragmentShortage,
    isCoreShortage: actual.isCoreShortage,
  }
})

// 보정 저장은 합계 표에 적는 일이다. 화면이 무엇을 넘기는지만 본다.
jest.mock('@maple-routine/core/features/cashbook/enhancement-correction', () => ({
  ...jest.requireActual('@maple-routine/core/features/cashbook/enhancement-correction'),
  saveEnhancedItemCorrection: jest.fn(async () => undefined),
}))

// 창의 소유자는 부모 층이다. 이 화면은 진행 상태를 구독하고 다시 채워 달라고 부탁만 한다. 기록은 쿼리가 든다.
const mockWindow = {
  status: 'ready' as 'idle' | 'filling' | 'ready',
  collecting: false,
  reload: jest.fn(),
}
const mockRequestDateRange = jest.fn()

jest.mock('@maple-routine/core/features/ledger/useLedgerData', () => ({
  useLedgerData: () => ({
    status: mockWindow.status,
    collecting: mockWindow.collecting,
    reload: mockWindow.reload,
    requestDateRange: mockRequestDateRange,
  }),
}))

// 머리 아래 `hh:mm:ss 기준` 은 회차 쿼리를 읽는다. 이 화면의 일이 아니라 비워 둔다.
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))
// 메이플 ID 보기는 시트 테스트가 본다. 여기서는 기기 저장소를 안 읽게 빈 목록을 준다.
jest.mock('@maple-routine/core/features/cashbook/account-names', () => ({ loadSheetAccounts: jest.fn(async () => []) }))
// 결산 안내 줄은 서버 쿼리를 본다. 줄 자체의 동작은 `SettlementBanner.test.tsx` 가 보고, 여기서는 선 자리와 둘째 줄만 본다.
jest.mock('@maple-routine/core/features/settlement/query', () => ({
  useSettlementBanner: jest.fn(() => ({ visible: false, dismiss: jest.fn() })),
}))

// 자동 줄은 **보스 수익 탭으로 간다**. 그 이동을 목으로 받아 **어디로 갔나** 를 본다.
// 이름이 `mock` 으로 시작해야 팩토리 안에서 참조할 수 있다(jest 의 호이스팅 가드).
const mockOpenTab = jest.fn()
jest.mock('../../../hooks/useOpenTab', () => ({ useOpenTab: () => mockOpenTab }))

// today 빠른 이동이 넘기는 분류 파라미터는 케이스마다 다르므로 변수로 준다. 화면이 지우는 것은 `setParams` 로 본다.
let mockRouteParams: { incomeCategory?: string; trade?: unknown } | undefined
const mockSetParams = jest.fn()
const mockNavigate = jest.fn()
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ params: mockRouteParams }),
}))
jest.mock('../../../hooks/useScreenNavigation', () => ({
  useScreenNavigation: () => ({ setParams: mockSetParams, navigate: mockNavigate }),
}))
// 전환이 끝난 뒤 부르는 일. 기본은 바로 부르고, 미루는 케이스만 일을 잡아 둔다. 기다리는 규칙은 그 훅의 테스트가 본다.
const mockRunAfterTransition = jest.fn((task: () => void) => task())
jest.mock('../../../hooks/useRunAfterTransition', () => ({ useRunAfterTransition: () => mockRunAfterTransition }))
// 드롭의 가격 입력 카드는 인벤토리 · 가격 입력 화면과 같은 카드라 그 테스트가 본다. 여기서는 무엇을 열었나만 본다.
jest.mock('@maple-routine/core/features/server-sync/discard', () => ({
  ...jest.requireActual('@maple-routine/core/features/server-sync/discard'),
  discardKeyLostMapleId: jest.fn(),
}))
jest.mock('@maple-routine/core/features/server-sync/keyless', () => ({
  ...jest.requireActual('@maple-routine/core/features/server-sync/keyless'),
  loadKeyRegisterTarget: jest.fn(),
}))

jest.mock('../open-drop-price-card', () => ({ openDropPriceCardOf: jest.fn(async () => undefined) }))

// 시트 껍데기는 `BossDropSheet.test.tsx` 와 같은 방식으로 세운다.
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
    BottomSheetScrollView: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, props),
    // 넘긴 것을 그대로 돌려준다. 시트가 무엇을 넘겼는지는 프롭에서 본다.
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useAccountManageOpenStore } from '@maple-routine/core/features/account-manage/open-request'
import { CoreShortageError, FragmentShortageError } from '@maple-routine/core/storage/fragment-ledger'
import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useSettlementBanner } from '@maple-routine/core/features/settlement/query'
import { clearCountUpMemory } from '../../../hooks/useCountUp'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { setHapticsPort } from '@maple-routine/core/native/ports'
import { BOSS_SLOT_GAP_PX, BOSS_SLOT_PX, CashbookScreen } from '../CashbookScreen'

const records = jest.requireMock('@maple-routine/core/features/cashbook/records') as Record<string, jest.Mock>
const discard = jest.requireMock('@maple-routine/core/features/server-sync/discard') as Record<string, jest.Mock>
const keyless = jest.requireMock('@maple-routine/core/features/server-sync/keyless') as Record<string, jest.Mock>

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

/** `거래로 이동` 이 넘기는 아이템 판매 기록. 아이템 판매는 캐릭터가 있어야 고쳐 저장된다. */
const 거래수입 = {
  id: 'trade-inc-1',
  ocid: 'ocid-1',
  earnedOn: '2026-08-23',
  category: 'item_sale',
  item: '앱솔랩스 케이프',
  itemKey: null,
  mesoAmount: 1_200_000_000,
  saleFeePercent: null,
  saleFeeMeso: null,
  saleFeeAuto: false,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  quantity: null,
  itemKind: null,
  hunt: null,
  recordedAt: '2026-08-23T01:00:00.000Z',
}

// KST 2026-08-23(일) 14:00. UTC 로는 05:00 이라 날짜가 안 넘어간다.
const 지금 = Date.parse('2026-08-23T05:00:00Z')
/** 들어오면 오늘이 고른 날이다. 그날 줄을 넣는 자리가 이 날짜를 쓴다. */
const 고른날 = '2026-08-23'

beforeEach(() => {
  useDataStartDateStore.setState({ startDateKey: null })
  // 시트의 큰 숫자는 카운트업을 타고, 그 기억은 **모듈 수준**이라 케이스 사이로 샌다.
  clearCountUpMemory()
  jest.useFakeTimers({ now: 지금 })
  records.loadMonthDays.mockReset().mockResolvedValue({})
  records.loadLastPointRate.mockReset().mockResolvedValue(null)
  records.loadLastHunts.mockReset().mockResolvedValue({})
  records.loadHexaStorageChecks.mockReset().mockResolvedValue({ useStorage: false, storageAsSpend: false, storageUses: [] })
  records.loadLastBossIncomeTransfers.mockReset().mockResolvedValue({})
  records.loadLastEpicDungeonRewards.mockReset().mockResolvedValue({})
  records.loadTrackedCharacters.mockReset().mockResolvedValue([])
  records.recordIncome.mockReset().mockResolvedValue(undefined)
  records.recordSpend.mockReset().mockResolvedValue(undefined)
  mockWindow.status = 'ready'
  mockWindow.collecting = false
  mockWindow.reload.mockReset().mockResolvedValue(undefined)
  mockOpenTab.mockReset()
  mockRouteParams = undefined
  mockSetParams.mockReset()
  mockNavigate.mockReset()
  mockRunAfterTransition.mockReset().mockImplementation((task: () => void) => task())
  records.editIncome.mockReset().mockResolvedValue(undefined)
  records.editSpend.mockReset().mockResolvedValue(undefined)
  records.removeRecord.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  jest.useRealTimers()
  queryClient.clear()
})

/**
 * 칸 금액 모양을 **그날 줄로 바꿔** 목에 넣는다.
 *
 * 달 읽기 하나가 격자와 그날 목록을 함께 내므로 목이 돌려주는 것도 그날 줄이다. 칸 금액은
 * 진짜 `amountsOfDays` 가 그것을 접어 낸다. 케이스는 여전히 **이 날 얼마** 로만 말한다.
 */
function 칸금액을(amounts: Record<string, { incomeMeso: number; expenseMeso: number }>): void {
  const byDate: Record<string, unknown[]> = {}
  for (const [dateKey, amount] of Object.entries(amounts)) {
    byDate[dateKey] = [
      {
        kind: 'income',
        characterName: '',
        record: { ...그날수입, id: `i-${dateKey}`, earnedOn: dateKey, mesoAmount: amount.incomeMeso },
      },
      {
        kind: 'spend',
        characterName: '',
        record: {
          id: `s-${dateKey}`, spentOn: dateKey, category: 'etc', item: null, itemKey: null, formItemKeys: null,
          itemKind: null, quantity: null, mesoAmount: amount.expenseMeso, tariffMeso: null,
          pointAmount: null, pointPer100mMeso: null, cashAmount: null,
          recordedAt: dateKey,
        },
      },
    ]
  }
  records.loadMonthDays.mockResolvedValue(byDate)
}

/**
 * 그날 줄을 목에 넣는다. **달 읽기가 그것을 든다.**
 *
 * 화면은 창 안의 날을 달 읽기가 든 표에서 꺼낸다. 하루 범위의 쿼리는 창 밖의 날에만
 * 쓰이므로, 여기 넣지 않으면 케이스가 그 길을 안 지난다.
 */
function 그날줄을(dateKey: string, rows: unknown[]): void {
  records.loadMonthDays.mockResolvedValue({ [dateKey]: rows })
}

/** `loadMonthDays` 가 어느 달을 읽었나. 부른 순서 그대로. */
function 읽은달(): string[] {
  return records.loadMonthDays.mock.calls.map((call: string[]) => call[0].slice(0, 7))
}

/** `loadMonthDays` 를 하루 범위로 부른 날. 창 밖의 날만 이 길로 읽는다. */
function 하루읽은날(): string[] {
  return records.loadMonthDays.mock.calls
    .filter((call: string[]) => call[0] === call[1])
    .map((call: string[]) => call[0])
}

/** 그릴 때마다 새 캐시다. 한 케이스 안에서 두 번 그려도 둘째가 첫째의 달을 물려받지 않는다. */
let queryClient = new QueryClient()

async function 그리기(): Promise<Rendered> {
  // 쿼리를 지우는 타이머(기본 5분)가 남으면 테스트가 끝나도 jest 작업 프로세스가 끝나지 않는다. `afterEach` 의 `clear()` 만으로는 남는다.
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Number.POSITIVE_INFINITY } } })
  const view = await renderOverlay(
    <QueryClientProvider client={queryClient}>
      <CashbookScreen />
    </QueryClientProvider>,
  )
  // 마운트 직후의 읽기 둘(칸 금액· 기억된 시세)이 끝난 뒤에 본다.
  await act(async () => {})
  return view
}

async function 누르기(view: Rendered, testID: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByTestId(testID))
  })
}

/**
 * **기본이 주간이다**. 월간의 거동을 보는 테스트는 들어와서 한 번 옮긴다.
 * 그 한 줄이 이 테스트가 어느 보기를 말하는가 를 본문에 드러내 준다.
 */
async function 월간으로(view: Rendered): Promise<void> {
  await 이름으로누르기(view, '월간')
}

async function 이름으로누르기(view: Rendered, label: string | RegExp): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByLabelText(label))
  })
}

/**
 * 수입 시트 기타 폼의 금액 칸에 **친다**. OS 숫자 키보드다.
 *
 * 시트는 **분류를 고르는 1차로 열리므로** 부르는 쪽이 기타를 먼저 고른다.
 */
async function 금액치기(view: Rendered, text: string): Promise<void> {
  // 기타의 금액은 입력 카드로 옮겨갔다. 줄을 눌러 카드를 열고 쳐서 확인한다.
  // 저장 흐름만 보는 자리라 칸이 가장 적은 기타로 적는다.
  await 누르기(view, 'income-sheet-unit-price')
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-value'), text)
  })
  await 누르기(view, 'input-card-confirm')
}

/** 저장 흐름을 보는 케이스의 추적 캐릭터. 모든 분류가 캐릭터나 메이플 ID 를 골라야 저장된다. */
const 루디 = { ocid: 'ocid-1', name: '루디', level: 280, worldKey: null, jobClass: null }

/** 시트의 캐릭터 칸에서 루디를 고른다. */
async function 루디고르기(view: Rendered, chain: 'income-sheet-chain' | 'spend-sheet-chain'): Promise<void> {
  await 누르기(view, `${chain}-open`)
  await 누르기(view, `${chain}-option-ocid-1`)
}


// 기간 이동은 **보스 수익 탭의 그것과 같은 모양**이다. 화살촉 둘 사이에
// 두 줄(**이번 주** + 그 이레의 날짜)이 선다. 라벨은 `formatBossProfitPeriodLabel` 이 만든다.
/**
 * **올해가 아니면 기간 위에 작게 연도가 선다**(사용자 지시). 주간 라벨은 두 줄이 다 연도를
 * 안 들어(`8월 1주차` · `8월 6일 ~ 8월 12일`) 해를 넘기면 어느 해인지가 화면에서 사라진다.
 */
describe('CashbookScreen: 연도 표시', () => {
  it('올해면 안 뜬다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('cashbook-period-year')).toBeNull()
  })

  it('해를 넘겨 거슬러 가면 뜬다', async () => {
    const view = await 그리기()
    // 2026-08-20 에서 뒤로 서른넷이면 2025-12-25 다.
    for (let count = 0; count < 34; count += 1) await 이름으로누르기(view, '이전 주')

    expect(view.getByTestId('cashbook-period-year')).toHaveTextContent('2025')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('12월 25일 ~ 12월 31일')
  })

  // 월간은 두 줄이 이미 `2025년 12월` 이라 여기서 또 적으면 같은 말이 두 번 선다.
  it('월간에는 안 뜬다. 라벨이 이미 연도를 든다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    for (let count = 0; count < 8; count += 1) await 이름으로누르기(view, '이전 달')

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('2025년 12월')
    expect(view.queryByTestId('cashbook-period-year')).toBeNull()
  })
})

// today 빠른 이동의 `사냥` · `전리품 판매` 칸이 분류를 파라미터로 넘겨 이 탭을 연다.
describe('CashbookScreen: 빠른 이동의 분류 파라미터', () => {
  it('받으면 그 분류의 수입 폼을 오늘 날짜로 바로 열고 파라미터를 지운다. 분류를 다시 고르는 누르개는 없다', async () => {
    mockRouteParams = { incomeCategory: 'hunting' }

    const view = await 그리기()

    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('사냥')
    expect(view.getByTestId('income-sheet-date')).toHaveTextContent('8월 23일 (일)')
    expect(view.queryByTestId('income-sheet-back')).toBeNull()
    expect(mockSetParams).toHaveBeenCalledWith({ incomeCategory: undefined })
  })

  it('파라미터 없이 들어오면 시트를 열지 않는다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('income-sheet')).toBeNull()
    expect(mockSetParams).not.toHaveBeenCalled()
  })
})

// 머리의 `거래 내역` 이 하위 페이지를 열고, 그 페이지의 `거래로 이동` 이 기록을 파라미터로 넘겨 이 탭으로 돌아온다.
describe('CashbookScreen: 거래 내역', () => {
  it('머리의 `거래 내역` 을 누르면 거래 내역 페이지를 연다', async () => {
    const view = await 그리기()

    await 누르기(view, 'cashbook-trade-history')

    expect(mockNavigate).toHaveBeenCalledWith('TradeHistory')
  })

  it('`거래로 이동` 으로 받은 손입력 기록은 그 날짜를 고르고 그 기록의 수정 시트를 연 뒤 파라미터를 지운다', async () => {
    const record = { ...거래수입, earnedOn: '2026-08-10' }
    mockRouteParams = { trade: { kind: 'entry', dateKey: '2026-08-10', entry: { kind: 'income', record, characterName: '루디' } } }

    const view = await 그리기()

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 10일 (월)')
    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('아이템 판매')
    expect(view.getByTestId('income-sheet-date')).toHaveTextContent('8월 10일 (월)')
    expect(mockSetParams).toHaveBeenCalledWith({ trade: undefined })
  })

  // 기간을 옮기면 조회 회차와 달 읽기가 시작된다. 거래 내역이 빠지는 전환 · 시트가 열리는 때와 겹치지 않게 뒤로 미룬다.
  it('수정 시트는 바로 열고, 기간을 옮겨 날짜를 고르는 일은 전환이 끝난 뒤에 한다', async () => {
    let 미룬일: (() => void) | null = null
    mockRunAfterTransition.mockImplementation((task: () => void) => {
      미룬일 = task
    })
    const record = { ...거래수입, earnedOn: '2026-08-10' }
    mockRouteParams = { trade: { kind: 'entry', dateKey: '2026-08-10', entry: { kind: 'income', record, characterName: '루디' } } }

    const view = await 그리기()

    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('아이템 판매')
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 23일 (일)')
    expect(mockRunAfterTransition).toHaveBeenCalledWith(expect.any(Function), 600)

    await act(async () => (미룬일 as unknown as () => void)())

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 10일 (월)')
  })

  it('`거래로 이동` 으로 받은 드롭은 수정 시트 대신 그 드롭의 가격 입력 카드를 연다', async () => {
    const { openDropPriceCardOf } = jest.requireMock('../open-drop-price-card') as { openDropPriceCardOf: jest.Mock }
    const drop = { dropRecordId: 'drop-1', ocid: 'ocid-1' }
    mockRouteParams = { trade: { kind: 'drop', dateKey: '2026-08-20', drop, characterName: '루디' } }

    const view = await 그리기()

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 20일 (목)')
    expect(openDropPriceCardOf).toHaveBeenCalledWith(expect.objectContaining({ drop, characterName: '루디' }))
    expect(view.queryByTestId('income-sheet')).toBeNull()
    expect(mockSetParams).toHaveBeenCalledWith({ trade: undefined })
  })
})

describe('CashbookScreen: 기간 라벨', () => {
  it('가까운 기간은 상대 표현이고, 아랫줄이 그 날짜를 든다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')
  })

  it('먼 기간은 절대 표현으로 바뀐다. `지난 주` 뒤부터는 주차다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '이전 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('지난 주')

    await 이름으로누르기(view, '이전 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('8월 1주차')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 6일 ~ 8월 12일')
  })

  it('아랫줄은 상대 표현일 때도 **정확한 날짜**를 말한다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 달')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 8월')
  })
})

describe('CashbookScreen: 달 이동', () => {
  it('이전 달·다음 달로 옮긴다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    await 이름으로누르기(view, '이전 달')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('지난 달')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 7월')

    // 앞으로는 **이번 달까지만** 간다. 왕복은 과거 안에서 잰다.
    await 이름으로누르기(view, '이전 달')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('2026년 6월')

    await 이름으로누르기(view, '다음 달')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('지난 달')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 7월')
  })

  it('해를 넘긴다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    // **뒤로** 넘는다. 앞은 이번 달에서 막힌다. 해 경계를 지나는 것은 같다.
    for (let count = 0; count < 8; count += 1) await 이름으로누르기(view, '이전 달')

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('2025년 12월')
    // 이름이 곧 날짜라 날짜 칸을 따로 세우지 않는다.
    expect(view.queryByTestId('cashbook-period-range')).toBeNull()
  })

  // 달을 옮기면 **고른 날도 그 달 1일로 간다**. 전에는 격자만 옮겨 격자는 7월인데 상세는
  // 8월 23일이 서 있었다.
  it('달을 옮기면 고른 날이 그 달 1일이 된다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    await 이름으로누르기(view, '이전 달')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('7월 1일 (수)')
  })
})

// 화살표가 한 칸씩만 옮기므로 조회 한도(18개월)의 바닥에서 이번 달로 돌아오려면 열여덟 번,
// 주간이면 일흔여덟 번을 눌러야 했다.
describe('오늘로 이동', () => {
  // 숨기면 줄 폭이 바뀌어 기간 이름이 흔들린다. `›` 와 같이 흐리게 남는다.
  it('이번 주를 보고 있으면 겹화살표가 잠긴다', async () => {
    const view = await 그리기()

    expect(view.getByLabelText('이번 주로 이동')).toBeDisabled()
  })

  // 고른 날을 오늘로 되돌리는 것은 격자의 몫이다(사용자 결정).
  it('이번 주 안에서 다른 날을 골라도 잠긴 채다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '이전 주')
    await 이름으로누르기(view, '다음 주')

    expect(view.getByTestId('cashbook-selected-day')).not.toHaveTextContent('8월 23일 (일)')
    expect(view.getByLabelText('이번 주로 이동')).toBeDisabled()
  })

  it('과거로 가면 열리고, 누르면 이번 주로 돌아온다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '이전 주')
    await 이름으로누르기(view, '이전 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('8월 1주차')

    await 이름으로누르기(view, '이번 주로 이동')

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')
    expect(view.getByLabelText('이번 주로 이동')).toBeDisabled()
  })

  // 보는 기간만 옮기면 격자는 이번 주인데 아래 상세는 8월 6일이 서서, 한 화면의 두 구역이
  // 서로 다른 때를 말한다.
  it('고른 날도 오늘로 함께 온다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '이전 주')

    await 이름으로누르기(view, '이번 주로 이동')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 23일 (일)')
  })

  it('월간에서는 이번 달로 온다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    await 이름으로누르기(view, '이전 달')

    await 이름으로누르기(view, '이번 달로 이동')

    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 8월')
  })

})

/**
 * **앞으로는 못 간다**. 다음 주·다음 달은 **지금 기간에서 죽는다.**
 *
 * 판정은 보스 수익 탭이 쓰는 `isLatestPeriod` **그 함수**다(두 하위 탭이 같은 경계를 갖는다).
 * 죽었는지는 `disabled` 와 `aria-disabled` 둘 다로 본다. 앞은 손가락을, 뒤는 스크린리더를 막는다.
 */
describe('앞으로는 못 간다', () => {
  it('이번 주에서 다음 주가 죽는다', async () => {
    const view = await 그리기()

    const 다음 = view.getByLabelText('다음 주')
    expect(다음.props.accessibilityState?.disabled).toBe(true)

    // 눌러도 안 움직인다.
    await 이름으로누르기(view, '다음 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')
  })

  it('이번 달에서 `다음 달`이 죽는다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    expect(view.getByLabelText('다음 달').props.accessibilityState?.disabled).toBe(true)

    await 이름으로누르기(view, '다음 달')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 8월')
  })

  // 과거로 물러나면 되돌아올 길이 있어야 한다. 안 그러면 뒤로 간 사람이 갇힌다.
  it('지난 기간에서는 살아난다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '이전 주')
    expect(view.getByLabelText('다음 주').props.accessibilityState?.disabled).toBe(false)
    await 이름으로누르기(view, '다음 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')

    await 월간으로(view)
    await 이름으로누르기(view, '이전 달')
    expect(view.getByLabelText('다음 달').props.accessibilityState?.disabled).toBe(false)
  })

  // **뒤로는 안 막는다**. 손입력은 언제로든 적으므로 과거에 경계가 없다(의
  // 살아남은 절반).
  /**
   * **화살표만 막으면 구멍이 남는다**. 월간 격자의 꼬리 칸은 **다음 달 날짜**라
   * (8월 격자는 9/5 까지 그린다) 그것을 누르면 달 동기화가 화면을 다음 달로 옮겼다. 한 번의 탭으로
   * 화살표가 막은 곳에 도착한다.
   */
  it('격자의 다음 달 칸을 눌러도 달이 안 넘어간다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    await 누르기(view, 'calendar-day-2026-09-01')

    // 고른 날은 **바뀐다**. 막는 것은 **보는 기간** 이지 **고른 날** 이 아니다(미래에도 적을 수 있다).
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('9월 1일 (화)')
    // 격자는 8월에 남는다.
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 8월')
  })

  // 지난 달에서 **이번 달** 칸을 누르는 것은 미래가 아니다. 화살표로도 갈 수 있는 곳이다.
  it('지난 달 격자에서 이번 달 칸을 누르면 이번 달로 온다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    await 이름으로누르기(view, '이전 달')

    // 7월 격자는 8/1(토)까지 그린다.
    await 누르기(view, 'calendar-day-2026-08-01')

    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 8월')
  })

  it('`이전` 은 한도에 닿기 전까지 안 죽는다', async () => {
    const view = await 그리기()

    expect(view.getByLabelText('이전 주').props.accessibilityState?.disabled).toBeFalsy()
    await 월간으로(view)
    expect(view.getByLabelText('이전 달').props.accessibilityState?.disabled).toBeFalsy()
  })
})

/**
 * **뒤로도 못 가는 곳이 있다**(사용자 지정 2026-09-10). 조회 한도(1년 6개월)가 바닥이다.
 * 그 아래에 기기 DB 의 기록이 남아 있어도 안 간다 - 새로 받을 길이 없어 반쪽만 채워진 달이
 * 되고, 화면이 그것을 그 달의 전부처럼 말하게 된다.
 *
 * 오늘이 2026-08-23 이라 월간의 바닥은 **2025년 2월**, 주간의 바닥은 그 달 1일(토)이 든
 * 리셋 주의 목요일 **2025-01-30** 이다.
 */
describe('뒤로는 조회 한도까지만', () => {
  /** 월간으로 바닥 달까지 간다. 2026-08 에서 2025-02 까지 열여덟이다. */
  async function 바닥달로(view: Rendered): Promise<Rendered> {
    await 월간으로(view)
    for (let count = 0; count < 18; count += 1) await 이름으로누르기(view, '이전 달')
    return view
  }

  it('월간은 한도인 달에서 `이전 달` 이 죽는다', async () => {
    const view = await 바닥달로(await 그리기())

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('2025년 2월')
    expect(view.getByLabelText('이전 달').props.accessibilityState?.disabled).toBe(true)

    await 이름으로누르기(view, '이전 달')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('2025년 2월')
  }, 20_000)

  /**
   * **주간이 며칠 더 간다.** 월간의 바닥이 2월이어도 주간은 1월 30일에 시작하는 그 한 주까지
   * 간다. 그 주가 2월 1일을 들고 있어서다.
   *
   * 주를 여든세 번 누르는 대신 월간으로 바닥까지 간 뒤 주간을 누른다. 그러면 고른 날(2월 1일)이
   * 든 주가 열리고 그것이 곧 바닥 주다.
   */
  it('주간은 그 달 1일이 든 주까지 간다. 앞 달에서 시작해도', async () => {
    const view = await 바닥달로(await 그리기())

    await 이름으로누르기(view, '주간')

    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('1월 30일 ~ 2월 5일')
    expect(view.getByLabelText('이전 주').props.accessibilityState?.disabled).toBe(true)
  }, 20_000)

  /**
   * **화살표만 막으면 구멍이 남는다.** 격자는 앞뒤 달 날짜로 빈칸을 채우므로 2025년 2월 격자의
   * 앞 칸은 1월 날짜다. 그것을 누르면 한 번의 탭이 화살표가 막은 곳에 도착한다.
   */
  it('격자의 앞 달 칸을 눌러도 한도 아래로 안 간다', async () => {
    const view = await 바닥달로(await 그리기())

    // 2025년 2월 격자는 1/26(일)에 시작한다.
    await 누르기(view, 'calendar-day-2025-01-26')

    // 고른 날은 바뀐다. 막는 것은 **보는 기간** 이다.
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('1월 26일 (일)')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('2025년 2월')
  }, 20_000)
})

/**
 * 기록 시작일이 있으면 시작 주 목요일이 바닥이다. 그 앞의 보스 기록은 숨어서 보일 것이 없다. 시작일이 2026-08-18(화)이라 시작 주 목요일은
 * 2026-08-13 이다.
 */
describe('기록 시작일', () => {
  beforeEach(() => {
    useDataStartDateStore.setState({ startDateKey: '2026-08-18' })
  })

  it('주간은 시작 주까지만 간다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '이전 주')

    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 13일 ~ 8월 19일')
    expect(view.getByLabelText('이전 주').props.accessibilityState?.disabled).toBe(true)
  })

  it('월간은 시작 주 목요일이 든 달까지만 가고, 그 앞의 칸은 흐리게 막는다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    expect(view.getByLabelText('이전 달').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByTestId('calendar-day-2026-08-12').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByTestId('calendar-day-2026-08-13').props.accessibilityState?.disabled).not.toBe(true)
  })

  // 시작 주 목요일 앞의 날은 누를 수 없는 칸이다. 그 칸을 고른 채로 두지 않게 그 달로 옮기면 1일이 아니라 그 목요일을 고른다.
  it('시작 주 목요일이 든 달로 옮기면 1일이 아니라 그 목요일을 고른다', async () => {
    useDataStartDateStore.setState({ startDateKey: '2026-07-21' })
    const view = await 그리기()
    await 월간으로(view)

    await 이름으로누르기(view, '이전 달')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('7월 16일 (목)')
  })

  // 시작 주 목요일과 시작일 사이는 보스 기록만 보이는 날이다. 손으로 적는 기록은 시작일부터라 시트가 시작일로 열린다.
  it('시작 주 목요일과 시작일 사이의 날에서 연 시트는 시작일로 연다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '이전 주')
    await 누르기(view, 'calendar-day-2026-08-14')

    await 이름으로누르기(view, '기록 추가')
    await 이름으로누르기(view, '수입 추가')
    await 누르기(view, 'income-sheet-category-hunting')

    expect(view.getByTestId('income-sheet-date')).toHaveTextContent('8월 18일 (화)')
  })
})

describe('CashbookScreen: 날짜 선택', () => {
  it('오늘로 시작한다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 23일 (일)')
    expect(view.getByLabelText('8월 23일 (일) 오늘')).toBeTruthy()
  })

  // 보는 범위와 무관한 거동이라 **이 주 안의 날**을 고른다. 월간으로 옮길 이유가 없다.
  it('칸을 고르면 상세 머리글이 따라온다', async () => {
    const view = await 그리기()

    await 누르기(view, 'calendar-day-2026-08-25')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 25일 (화)')
  })

  /**
   * **지난 달** 칸을 누르면 보는 달도 함께 옮겨진다. 아니면 고른 날이 격자 밖에 있게 된다.
   *
 * 다음 달 칸도 그쪽만 뒤집었다(한 번의 탭이 화살표가 막은
   * 곳에 도착하고 있었다). 뒤로는 경계가 없으므로 이 절반은 그대로다.
   */
  it('지난 달 칸을 고르면 달도 함께 옮겨진다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    // 8월 격자는 7/26(일)에 시작한다.
    await 누르기(view, 'calendar-day-2026-07-28')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('7월 28일 (화)')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('지난 달')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 7월')
    // 옮긴 달의 격자에 그 칸이 여전히 있다(이번엔 이번 달 칸으로).
    expect(view.getByTestId('calendar-day-2026-07-28')).toBeTruthy()
  })
})

describe('CashbookScreen: 아직 기록이 없다', () => {

  // 적은 것이 없는 날은 **두 줄 다 빈다**(전에는 수익 줄에 **0** 을 적었다).
  it('적은 것이 없으면 칸이 비고 칠해지지도 않는다', async () => {
    const view = await 그리기()

    const 수익줄 = view.queryAllByTestId(/^calendar-income-/)
    expect(수익줄.length).toBeGreaterThan(0)
    for (const line of 수익줄) expect(line.props.children).toBe(' ')

    for (const heat of view.queryAllByTestId(/^calendar-heat-/)) {
      expect(heat.props.style.opacity).toBe(0)
    }
  })

  // 값이 없어도 두 줄이 서 있어야 기록이 붙을 때 격자가 안 흔들린다.
  it('지출 줄도 칸마다 자리를 지킨다', async () => {
    const view = await 그리기()

    expect(view.queryAllByTestId(/^calendar-expense-/)).toHaveLength(
      view.queryAllByTestId(/^calendar-income-/).length,
    )
  })
})

// ══ 주간/월간 전환 ═══════════════════════════════════
//
// **이 앱에는 주가 둘이다.** 월간 격자의 줄은 일요일에 시작하고 주간 보기는 **목요일**에
// 시작한다. 후자가 게임의 주이고 보스 수익 탭이 이미 그 축을 쓴다. 화면이 그 둘을 오간다.

describe('주간/월간 전환', () => {
  //  정정. **들어오면 주간이다.**
  it('두 알약이 서고 주간으로 시작한다', async () => {
    const view = await 그리기()

    expect(view.getByLabelText('주간').props.accessibilityState?.selected).toBe(true)
    expect(view.getByLabelText('월간').props.accessibilityState?.selected).toBe(false)
  })

  it('들어오자마자 오늘이 든 목요일 주를 그린다. 누르지 않아도', async () => {
    const view = await 그리기()

    // 오늘은 2026-08-23(일)이고 그 주의 목요일은 8/20 이다.
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')
    expect(view.getAllByTestId(/^calendar-day-/)).toHaveLength(7)
  })

  it('주간을 누르면 고른 날이 든 **목요일 주**가 뜬다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '주간')

    // 오늘은 2026-08-23(일)이고 그 주의 목요일은 8/20 이다.
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')
  })

  it('주간에서는 이레만 그린다. 딱 7칸', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '주간')

    for (const day of ['20', '21', '22', '23', '24', '25', '26']) {
      expect(view.getByTestId(`calendar-day-2026-08-${day}`)).toBeTruthy()
    }
    // 주의 앞뒤는 없다. 월간처럼 앞뒤로 채우지 않는다.
    expect(view.queryByTestId('calendar-day-2026-08-19')).toBeNull()
    expect(view.queryByTestId('calendar-day-2026-08-27')).toBeNull()
  })

  it('주간의 요일 머리는 목요일부터다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '주간')

    const labels = view.getAllByText(/^[일월화수목금토]$/).map((node) => node.props.children)
    expect(labels).toEqual(['목', '금', '토', '일', '월', '화', '수'])
  })

  it('화살표가 주를 옮긴다. 이레씩이다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '주간')

    await 이름으로누르기(view, '이전 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('지난 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 13일 ~ 8월 19일')

    await 이름으로누르기(view, '이전 주')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('8월 1주차')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 6일 ~ 8월 12일')

    // 앞으로는 **이번 주까지만** 간다.
    await 이름으로누르기(view, '다음 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 13일 ~ 8월 19일')
  })

  // 달을 걸치는 주는 **달을 둘 다 적는다**. `8월 27일 – 2일` 이면 어느 달의 2일인지 모른다.
  it('달을 걸치는 주는 양쪽 달을 다 적는다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '주간')
    // 7/30(목) ~ 8/5(수). **과거의** 걸치는 주다. 앞으로는 못 가므로 뒤로 셋 물러난다.
    for (let count = 0; count < 3; count += 1) await 이름으로누르기(view, '이전 주')

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('7월 5주차')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('7월 30일 ~ 8월 5일')
  })

  it('월간으로 돌아가면 **그 주의 목요일이 든 달**이다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '주간')
    // 7/30 – 8/5 로 옮긴다(뒤로 셋). 목요일(7/30)이 든 달은 **7월**이다.
    for (let count = 0; count < 3; count += 1) await 이름으로누르기(view, '이전 주')

    await 이름으로누르기(view, '월간')

    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('지난 달')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('2026년 7월')
  })

  it('월간에서 고른 날을 바꾸고 주간으로 가면 그 날이 든 주다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    await 누르기(view, 'calendar-day-2026-08-11')

    await 이름으로누르기(view, '주간')

    // 8/11(화)이 든 목요일 주는 8/6 – 8/12 다.
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('8월 1주차')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 6일 ~ 8월 12일')
  })

  it('주간에서 칸을 고르면 상세가 따라오고 주는 그대로다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '주간')

    await 누르기(view, 'calendar-day-2026-08-25')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 25일 (화)')
    expect(view.getByTestId('cashbook-period-label')).toHaveTextContent('이번 주')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')
  })
})

/**
 * **기간을 옮기면 고른 날도 따라간다**. 주간은 그 주의 목요일(리셋 주의 시작일이라 `weekStartKey`
 * 그대로), 월간은 그 달 1일이다. 전에는 격자만 옮겨 두 구역이 서로 다른 때를 말했다.
 */
describe('기간 이동이 고른 날을 옮긴다', () => {
  it('주를 옮기면 그 주의 목요일이 고른 날이 된다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '이전 주')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 13일 (목)')
  })

  /**
   * 덤으로 **월간에서 주간으로 돌아올 때 보던 달을 지킨다**. `showWeekly` 는 고른 날이 든 주를
   * 여는데, 고른 날이 안 따라오던 때는 6월을 보다 주간을 눌러도 이번 주로 튀었다.
   */
  it('달을 옮긴 뒤 주간으로 가면 그 달의 주다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    await 이름으로누르기(view, '이전 달')

    await 이름으로누르기(view, '주간')

    // 7/1(수)이 든 목요일 주는 6/25 – 7/1 이다.
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('6월 25일 ~ 7월 1일')
  })

  // 알약은 기간을 옮기는 장치가 아니라 **같은 때를 다른 단위로 보는** 장치다.
  it('주간·월간 알약은 고른 날을 안 건드린다', async () => {
    const view = await 그리기()

    await 월간으로(view)
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 23일 (일)')

    await 이름으로누르기(view, '주간')
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 23일 (일)')
  })
})


// ══ 기록이 붙었다 ═══════════════════════════════════════

describe('칸에 숫자가 든다', () => {
  /**
   * 읽는 단위가 **달력 월**이다. 격자 범위가 아니다. 격자는 앞뒤 달 날짜로 빈칸을 채우지만
   * 그 칸은 금액을 안 그리므로 읽어 봐야 버린다.
   */
  it('보는 달을 먼저 읽는다. 달 단위다', async () => {
    await 그리기()

    expect(records.loadMonthDays).toHaveBeenNthCalledWith(1, '2026-08-01', '2026-08-31')
  })

  /**
   * **보는 달 앞뒤 둘까지 미리 읽는다.** 옮기자마자 그려지도록.
   *
   * 앞으로는 이번 달까지만이다. 그 뒤로는 화살표가 죽어 있어 갈 수 없고 읽어 봐야 빈 표다.
   * 오늘이 2026-08-23 이라 창은 8월·7월·6월 셋이다.
   */
  it('앞뒤 둘까지 미리 읽는다. 앞으로는 이번 달까지만', async () => {
    await 그리기()

    expect(읽은달()).toEqual(['2026-08', '2026-07', '2026-06'])
  })

  it('달을 옮기면 새로 창에 든 달만 더 읽는다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    records.loadMonthDays.mockClear()

    // 7월로 가면 창이 7·6·8·5 다. 앞의 셋은 이미 들고 있으므로 5월만 새로 읽는다.
    await 이름으로누르기(view, '이전 달')
    await act(async () => {})

    expect(읽은달()).toEqual(['2026-05'])
  })

  /**
   * **층에는 창 전체를 알린다**(사용자 지시). 보이는 격자만 알리면 이웃 달이 기기 DB 에 없는
   * 채로 남아, 옮겼을 때 그릴 것이 없다. 창 안은 언제나 받아 둔 상태여야 한다. 거기에 통계의 월간
   * 추이 몫으로 보는 달까지의 여섯 달을 더한다(통계와 같은 범위라야 기다림이 한 번이다).
   */
  it('층에는 창 전체 범위를 알린다. 격자 범위가 아니라', async () => {
    await 그리기()

    // 오늘이 2026-08-23 이라 창은 6·7·8 월이고 여섯 달이면 3월부터다. 8월 격자(7/26 ~ 9/5)가 아니다.
    expect(mockRequestDateRange).toHaveBeenLastCalledWith({
      from: '2026-03-01',
      to: '2026-08-31',
    })
  })

  it('달을 옮기면 창도 함께 옮겨 알린다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    await 이름으로누르기(view, '이전 달')

    // 7월을 보면 여섯 달은 2월부터이고, 창은 앞으로 이번 달(8월)까지다.
    expect(mockRequestDateRange).toHaveBeenLastCalledWith({
      from: '2026-02-01',
      to: '2026-08-31',
    })
  })

  // 범위가 달 단위라 같은 달 안의 주 이동은 층에 **같은 값**을 알린다. 층이 그것을 걸러 낸다.
  it('같은 달 안의 주 이동은 범위를 안 바꾼다', async () => {
    const view = await 그리기()
    mockRequestDateRange.mockClear()

    // 8/20 → 8/13. 둘 다 8월이다.
    await 이름으로누르기(view, '이전 주')

    expect(mockRequestDateRange.mock.calls).toEqual([])
  })

  it('주간도 같은 달을 본다. 열지도 기준이 그 달이다', async () => {
    const view = await 그리기()
    records.loadMonthDays.mockClear()

    await 이름으로누르기(view, '주간')
    await act(async () => {})

    // 이미 셋을 들고 있어 더 읽을 것이 없다.
    expect(읽은달()).toEqual([])
  })

  it('읽은 금액이 칸에 선다', async () => {
    칸금액을({
      '2026-08-23': { incomeMeso: 1_743_000_000, expenseMeso: 2_542_372_881 },
    })

    const view = await 그리기()

    expect(view.getByTestId('calendar-income-2026-08-23')).toHaveTextContent('+17.43억')
    expect(view.getByTestId('calendar-expense-2026-08-23')).toHaveTextContent('−25.42억')
  })

  // **상세는 그날 읽기에서 나온다**. 칸 금액 표가 아니다. 그래서 그 표를
  // 아무리 채워도 그날 기록이 없으면 빈 상태이고, 반대도 같다.
  it('고른 날에 기록이 있으면 합계가 서고 빈 상태가 사라진다', async () => {
    그날줄을(고른날, [{ kind: 'income', record: 그날수입, characterName: '' }])

    const view = await 그리기()

    expect(view.getByTestId('cashbook-day-total')).toBeTruthy()
    expect(view.queryByTestId('cashbook-empty')).toBeNull()
  })

  it('기록이 없는 날은 빈 상태다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-empty')).toBeTruthy()
    expect(view.queryByTestId('cashbook-day-total')).toBeNull()
  })

  /**
   * **달 읽기 하나가 격자와 상세를 함께 낸다.** 옮긴 달의 1일에 든 줄이 조회 없이 곧장 선다.
   *
   * 전에는 상세가 조회를 따로 가졌고, 그 답이 오기 전까지 이 자리가 비었다.
   */
  it('옮긴 달의 상세가 달 읽기에서 곧장 나온다', async () => {
    그날줄을('2026-07-01', [
      { kind: 'income', record: { ...그날수입, earnedOn: '2026-07-01' }, characterName: '' },
    ])

    const view = await 그리기()
    await 월간으로(view)
    await 이름으로누르기(view, '이전 달')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('7월 1일 (수)')
    expect(view.getByTestId('cashbook-day-total')).toBeTruthy()
    expect(view.getByText('앱솔랩스 케이프')).toBeTruthy()
    // 하루 범위의 읽기는 안 돈다. 창 안의 날이다.
    expect(하루읽은날()).toEqual([])
  })

  /**
   * **아직 안 읽었다** 와 **읽었더니 없더라** 는 다른 사실이다. 답이 오기 전의
   * `loadedDay.dateKey` 는 빈 문자열이라 목록이 빈 배열인데, 그것을 0건으로 읽어 탭에
   * 들어오자마자 빈 상태가 번쩍였다(사용자 지적).
   */
  it('읽는 동안은 빈 상태도 합계도 안 그린다', async () => {
    // 영영 안 끝나는 읽기. 그 사이의 화면을 본다.
    records.loadMonthDays.mockReturnValue(new Promise(() => {}))

    const view = await 그리기()

    expect(view.queryByTestId('cashbook-empty')).toBeNull()
    expect(view.queryByTestId('cashbook-day-total')).toBeNull()
    // 머리글은 고른 날에서 곧장 나오므로 읽기를 안 기다린다.
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 23일 (일)')
  })

  /**
   * **창 밖의 날**은 아직 하루 조회로 간다. 그 답이 오기 전에도 빈 상태를 안 그린다.
   *
   * 창 밖은 이번 달 격자의 다음 달 칸이 그 자리다. 오늘이 2026-08-23 이라 창의 천장이 8월이고
   * 9/1 은 밖이다.
   */
  it('창 밖의 날을 고르면 읽는 동안 빈 상태가 안 뜬다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    expect(view.getByTestId('cashbook-empty')).toBeTruthy()

    records.loadMonthDays.mockReturnValue(new Promise(() => {}))
    await 누르기(view, 'calendar-day-2026-09-01')

    expect(view.queryByTestId('cashbook-empty')).toBeNull()
  })
})

describe('펼침판이 시트를 연다', () => {
  async function 고르기(view: Rendered, label: string): Promise<void> {
    await 이름으로누르기(view, '기록 추가')
    await 이름으로누르기(view, label)
  }

  it('지출을 고르면 지출 시트가 뜬다', async () => {
    const view = await 그리기()

    await 고르기(view, '지출 추가')

    expect(view.getByText('지출 추가')).toBeTruthy()
  })

  it('수입을 고르면 수입 시트가 뜬다', async () => {
    const view = await 그리기()

    await 고르기(view, '수입 추가')

    expect(view.getByText('수입 추가')).toBeTruthy()
  })

  // 시트는 **고른 날**에 적는다. FAB 는 날짜를 안 들고 오므로 화면이 그것을 넘긴다.
  it('시트가 고른 날을 받는다', async () => {
    const view = await 그리기()
    await 누르기(view, 'calendar-day-2026-08-25')

    await 고르기(view, '수입 추가')
    // 날짜는 2차 시트의 머리에 산다. 1차는 분류만 묻는다.
    await 누르기(view, 'income-sheet-category-hunting')

    expect(view.getByTestId('income-sheet-date')).toHaveTextContent('8월 25일 (화)')
  })

  it('기억된 시세가 지출 시트로 간다', async () => {
    records.loadLastPointRate.mockResolvedValue(1_180)
    const view = await 그리기()

    await 고르기(view, '지출 추가')
    // 분류는 1차 시트에서 고른다. 그 다음이 에픽던전 리워드의 두 단계다(대표 → 형태별 단계).
    await 누르기(view, 'spend-sheet-category-content')
    await 이름으로누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-rate')).toHaveTextContent('1,180')
  })

  // 저장 뒤 다시 읽는 것은 화면의 일이 아니다. 쓰기가 표의 판을 올리면 그 표를 읽는 쿼리가 무효화된다.
  it('저장하면 고른 날로 적는다', async () => {
    records.loadTrackedCharacters.mockResolvedValue([루디])
    const view = await 그리기()
    await 고르기(view, '수입 추가')
    await 누르기(view, 'income-sheet-category-etc')

    await 금액치기(view, '1')
    await 루디고르기(view, 'income-sheet-chain')
    await 이름으로누르기(view, '저장')
    await act(async () => {})

    expect(records.recordIncome).toHaveBeenCalledTimes(1)
    expect(records.recordIncome.mock.calls[0][0]).toMatchObject({
      earnedOn: '2026-08-23',
      mesoAmount: 1,
    })
  })

  it('저장하면 시트가 닫힌다', async () => {
    records.loadTrackedCharacters.mockResolvedValue([루디])
    const view = await 그리기()
    await 고르기(view, '수입 추가')
    await 누르기(view, 'income-sheet-category-etc')

    await 금액치기(view, '1')
    await 루디고르기(view, 'income-sheet-chain')
    await 이름으로누르기(view, '저장')
    await act(async () => {})

    expect(view.queryByTestId('income-sheet-amount')).toBeNull()
  })
})

// 저장이 던지면 닫히면 안 된다. 닫고 나면 친 것이 사라지고, 화면에는 적혔다 와 구분되지 않는
// 그림만 남는다. 실패는 말하고 자리를 지킨다.
describe('저장이 실패하면', () => {
  async function 고르기(view: Rendered, label: string): Promise<void> {
    await 이름으로누르기(view, '기록 추가')
    await 이름으로누르기(view, label)
  }

  beforeEach(() => {
    useToastStore.setState({ toasts: [], queue: [] })
  })

  it('수입. 시트가 열려 있고 토스트가 뜬다', async () => {
    records.recordIncome.mockRejectedValue(new Error('no such column'))
    records.loadTrackedCharacters.mockResolvedValue([루디])
    const view = await 그리기()
    await 고르기(view, '수입 추가')
    await 누르기(view, 'income-sheet-category-etc')

    await 금액치기(view, '1')
    await 루디고르기(view, 'income-sheet-chain')
    await 이름으로누르기(view, '저장')
    await act(async () => {})

    expect(view.getByTestId('income-sheet-amount')).toBeTruthy()
    expect(useToastStore.getState().toasts[0]?.message).toBe('수입을 적지 못했습니다')
  })

  it('지출. 시트가 열려 있고 토스트가 뜬다', async () => {
    // 메포 항목은 시세가 있어야 저장이 열린다.
    records.loadLastPointRate.mockResolvedValue(1_180)
    records.recordSpend.mockRejectedValue(new Error('no such column'))
    records.loadTrackedCharacters.mockResolvedValue([루디])
    const view = await 그리기()
    await 고르기(view, '지출 추가')

    await 누르기(view, 'spend-sheet-category-content')
    await 이름으로누르기(view, '몬스터 파크')
    await 루디고르기(view, 'spend-sheet-chain')
    await 이름으로누르기(view, '저장')
    await act(async () => {})

    expect(view.getByTestId('spend-sheet-amount')).toBeTruthy()
    expect(useToastStore.getState().toasts[0]?.message).toBe('지출을 적지 못했습니다')
  })

})


// 무엇을 적었는지 보이고, 고치고, 지운다
const 그날수입 = {
  id: 'inc-1',
  // 아이템 판매는 캐릭터가 있어야 고쳐 저장된다.
  ocid: 'ocid-1',
  earnedOn: '2026-08-23',
  category: 'item_sale',
  item: '앱솔랩스 케이프',
  itemKey: null,
  mesoAmount: 1_200_000_000,
  saleFeePercent: null,
  saleFeeMeso: null,
  saleFeeAuto: false,
  // 수입도 통화 칸 셋을 든다. 안 쓴 통화는 `null` 이다.
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  recordedAt: '2026-08-23T01:00:00.000Z',
}

const 그날지출 = {
  id: 'spd-1',
  ocid: null,
  spentOn: '2026-08-23',
  category: 'content',
  item: '몬스터 파크',
  itemKey: 'monster_park',
  formItemKeys: null,
  quantity: 2,
  mesoAmount: null,
  tariffMeso: null,
  pointAmount: 1_200,
  pointPer100mMeso: 1_180,
  cashAmount: null,
  recordedAt: '2026-08-23T02:00:00.000Z',
}

describe('그날 목록', () => {
  beforeEach(() => {
    칸금액을({
      '2026-08-23': { incomeMeso: 1_200_000_000, expenseMeso: 101_694_915 },
    })
    그날줄을(고른날, [
      { kind: 'income', record: 그날수입, characterName: '' },
      { kind: 'spend', record: 그날지출, characterName: '' },
    ])
  })

  // 수량은 **몇 번** 이라 이름만으로는 금액이 왜 그런지 모른다. `×` 를 붙여야 **2번** 이지
  // **2번째** 가 아니라는 것이 읽힌다.
  /**
   * **캐릭터가 붙은 줄은 이름을 앞에 적는다**.
   * 보스 줄이 이미 쓰던 어법이라 한 목록 안에서 어법이 하나로 유지된다.
   */
  it('캐릭터가 붙어 있으면 이름이 앞에 선다', async () => {
    그날줄을(고른날, [
      { kind: 'spend', record: 그날지출, characterName: '루디' },
    ])
    const view = await 그리기()

    expect(view.getByTestId('cashbook-row-spd-1')).toHaveTextContent('루디 · 몬스터 파크2회−1.02억')
  })

  it('수량이 있으면 함께 적는다', async () => {
    const view = await 그리기()

    // `toHaveTextContent` 는 이 판에서 **완전 일치**다. 줄 전체를 적는다.
    expect(view.getByTestId('cashbook-row-spd-1')).toHaveTextContent('몬스터 파크2회−1.02억')
  })

  // 그림이 붙는 줄은 배지 안이 아이콘이 아니라 그림이다. 무엇을 그리는지는 `row-icon.spec.ts` 가
  // 따로 검사하므로 여기서 물을 것은 **배선** 하나다. 그림이 없는 분류는 아이콘 그대로여야 한다.
  // 폴백 그림을 두면 틀린 것을 그린다.
  it('고른 타일의 그림이 배지 안에 서고 그림 없는 분류는 아이콘 그대로다', async () => {
    const view = await 그리기()

    // 지출은 목록에서 고른 `몬스터 파크` 라 그 타일의 그림이다. 수입은 `아이템 판매` 라 그림이 없다.
    expect(view.getByTestId('cashbook-row-image-spd-1', { includeHiddenElements: true })).toBeTruthy()
    expect(view.queryByTestId('cashbook-row-image-inc-1', { includeHiddenElements: true })).toBeNull()
  })

  // **창 안의 날은 조회 없이** 달 읽기가 든 표에서 꺼낸다.
  it('날을 바꿔도 새 조회가 안 돈다', async () => {
    그날줄을('2026-08-25', [{ kind: 'income', record: 그날수입, characterName: '' }])
    const view = await 그리기()

    await 누르기(view, 'calendar-day-2026-08-25')

    expect(view.getByTestId('cashbook-day-total')).toBeTruthy()
    expect(하루읽은날()).toEqual([])
  })

  // 창 밖의 날만 하루 범위의 쿼리로 간다. 열쇠가 그 날짜라 다른 날의 값이 설 수 없다.
  it('창 밖의 날은 따로 읽는다', async () => {
    const view = await 그리기()
    await 월간으로(view)

    await 누르기(view, 'calendar-day-2026-09-01')

    expect(하루읽은날()).toEqual(['2026-09-01'])
  })
})

describe('줄을 누르면 고칠 수 있다', () => {
  beforeEach(() => {
    칸금액을({
      '2026-08-23': { incomeMeso: 1_200_000_000, expenseMeso: 101_694_915 },
    })
    그날줄을(고른날, [
      { kind: 'income', record: 그날수입, characterName: '' },
      { kind: 'spend', record: 그날지출, characterName: '' },
    ])
  })

  it('지출 줄은 채워진 지출 시트를 연다', async () => {
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')

    // **곧바로 세부로 열린다**. 고른 것이 이미 정해져 있다. 그리고 그것을
    // **못 바꾼다**: 항목이 글자로 서고 되돌아가기가 없다.
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('몬스터 파크')
    // 그 행이 쓴 시세가 채워진다. `마지막으로 쓴 값` 이 아니다.
    expect(view.getByTestId('spend-sheet-rate')).toHaveTextContent('1,180')
    expect(view.getByTestId('spend-sheet-delete')).toBeTruthy()
  })

  it('되돌아갈 곳이 없다. 고른 것을 못 바꾼다', async () => {
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')

    expect(view.queryByLabelText('다시 고르기')).toBeNull()
    expect(view.queryByLabelText('컨텐츠')).toBeNull()
  })

  // 메소마켓 환전 수수료는 수익이면 수입으로 저장되지만 지출 시트에서 적은 기록이라 그 시트로 연다.
  it('수입으로 저장된 메소마켓 환전 수수료는 지출 시트의 그 폼으로 연다', async () => {
    그날줄을(고른날, [
      {
        kind: 'income',
        record: {
          ...그날수입,
          id: 'inc-2',
          ocid: null,
          accountId: 'maple-1',
          category: 'etc',
          item: '메소마켓 환전 수수료',
          mesoAmount: 22_448_015,
          quantity: 1,
          itemKind: null,
          hunt: null,
          exchange: { soldMeso: 500_000_000, sellPointPer100mMeso: 2_116, boughtMeso: 500_000_000, buyPointPer100mMeso: 2_000, mesoMarketFeePercent: 1 },
        },
        characterName: '',
      },
    ])
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-inc-2')

    expect(view.getByTestId('spend-sheet-exchange-sold')).toHaveTextContent('500,000,000')
    expect(view.getByTestId('spend-sheet-exchange-record')).toHaveTextContent('수입')
    expect(view.queryByTestId('income-sheet-title')).toBeNull()
  })

  it('수입 줄은 채워진 수입 시트를 연다', async () => {
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-inc-1')

    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('아이템 판매')
    // 그 칸은 입력 카드로 옮겨가 누르개다. 줄에 적힌 글자로 본다.
    expect(view.getByTestId('income-sheet-gross')).toHaveTextContent('1,200,000,000')
  })

  it('수정하면 적은 시각을 두고 갈아 끼운다', async () => {
    const view = await 그리기()
    await 누르기(view, 'cashbook-row-inc-1')

    await 이름으로누르기(view, '수정')
    await act(async () => {})

    expect(records.editIncome).toHaveBeenCalledTimes(1)
    expect(records.editIncome.mock.calls[0][0]).toMatchObject({
      id: 'inc-1',
      // **적은 시각을 안 덮는다**.
      recordedAt: '2026-08-23T01:00:00.000Z',
    })
    expect(records.recordIncome).not.toHaveBeenCalled()
  })

  it('삭제하면 지우고 시트가 닫힌다', async () => {
    const view = await 그리기()
    await 누르기(view, 'cashbook-row-spd-1')

    await 이름으로누르기(view, '삭제')
    await act(async () => {})

    expect(records.removeRecord).toHaveBeenCalledWith({ kind: 'spend', record: 그날지출, characterName: '' })
    expect(view.queryByText('지출 수정')).toBeNull()
  })

  // 사냥 기록을 고치거나 지우면 그 조각을 가져간 뒤 기록 때문에 막힐 수 있다. 다시 저장해도 같으므로 까닭을 말한다.
  describe('사냥 기록', () => {
    const 그날사냥 = {
      ...그날수입,
      id: 'hunt-1',
      category: 'hunting',
      item: null,
      mesoAmount: 100_000_000,
      quantity: null,
      itemKind: null,
      hunt: { mode: 'manual', typedMeso: 100_000_000, sojae: 1, fragments: 100, fragmentPrice: null },
    }
    const 모자람 = { ocid: 'ocid-1', days: [{ date: 고른날, missing: 10 }] }
    const 막힘 = [
      ['조각', new FragmentShortageError([모자람]), '조각을 사용한 기록이 있어'],
      ['코어', new CoreShortageError([{ ...모자람, itemId: 'core-1' }]), '코어를 판매한 기록이 있어'],
    ] as const

    beforeEach(() => {
      useToastStore.setState({ toasts: [], queue: [] })
      records.loadTrackedCharacters.mockResolvedValue([루디])
      그날줄을(고른날, [{ kind: 'income', record: 그날사냥, characterName: '' }])
    })

    it.each(막힘)('고치기가 %s 때문에 막히면 시트가 남고 그 까닭의 토스트가 뜬다', async (_무엇, 까닭, 문구) => {
      records.editIncome.mockReset().mockRejectedValue(까닭)
      const view = await 그리기()
      await 누르기(view, 'cashbook-row-hunt-1')

      await 이름으로누르기(view, '수정')
      await act(async () => {})

      expect(records.editIncome.mock.calls[0]?.[0]).toMatchObject({ id: 'hunt-1' })
      expect(view.getByTestId('income-sheet-amount')).toBeTruthy()
      expect(useToastStore.getState().toasts[0]?.message).toBe(`${문구} 고칠 수 없습니다`)
    })

    it.each(막힘)('지우기가 %s 때문에 막히면 시트가 남고 그 까닭의 토스트가 뜬다', async (_무엇, 까닭, 문구) => {
      records.removeRecord.mockReset().mockRejectedValue(까닭)
      const view = await 그리기()
      await 누르기(view, 'cashbook-row-hunt-1')

      await 이름으로누르기(view, '삭제')
      await act(async () => {})

      expect(records.removeRecord.mock.calls[0]?.[0]).toMatchObject({ kind: 'income', record: { id: 'hunt-1' } })
      expect(view.getByTestId('income-sheet-amount')).toBeTruthy()
      expect(useToastStore.getState().toasts[0]?.message).toBe(`${문구} 지울 수 없습니다`)
    })

    it('다른 까닭으로 실패하면 지금 문구 그대로다', async () => {
      records.editIncome.mockReset().mockRejectedValue(new Error('디스크'))
      const view = await 그리기()
      await 누르기(view, 'cashbook-row-hunt-1')

      await 이름으로누르기(view, '수정')
      await act(async () => {})

      expect(useToastStore.getState().toasts[0]?.message).toBe('기록을 고치지 못했습니다')
    })
  })

  // 새로 적는 시트에는 지울 것이 없다.
  it('새로 적는 시트에는 삭제가 없다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '기록 추가')
    await 이름으로누르기(view, '지출 추가')

    expect(view.queryByTestId('spend-sheet-delete')).toBeNull()
  })
})

describe('키가 없는 부계정의 기록', () => {
  beforeEach(() => {
    그날줄을(고른날, [
      { kind: 'income', record: 그날수입, characterName: '' },
      { kind: 'spend', record: 그날지출, characterName: '', keyLostMapleId: 'maple-sub' },
    ])
    useAccountManageOpenStore.getState().clear()
    discard.discardKeyLostMapleId.mockReset().mockResolvedValue('discarded')
    keyless.loadKeyRegisterTarget.mockReset().mockResolvedValue('account-sub')
  })

  it('흐리게 서고 그날 합계에 들지 않는다', async () => {
    const view = await 그리기()

    expect(flattenStyle(view.getByTestId('cashbook-row-card-spd-1').props.style).opacity).toBeCloseTo(0.4)
    expect(flattenStyle(view.getByTestId('cashbook-row-card-inc-1').props.style).opacity).toBeUndefined()
    expect(view.getByTestId('cashbook-day-total')).toHaveTextContent(/지출\s*0/)
  })

  it('누르면 시트가 아니라 모달이 뜨고 닫기 X 는 아무것도 바꾸지 않는다', async () => {
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')

    expect(view.queryByTestId('spend-sheet-title')).toBeNull()
    expect(view.getByText('키가 없는 계정의 기록이에요')).toBeTruthy()
    expect(view.queryByText('취소')).toBeNull()
    await 누르기(view, 'key-lost-record-modal-close')
    expect(view.queryByText('키가 없는 계정의 기록이에요')).toBeNull()
    expect(discard.discardKeyLostMapleId).not.toHaveBeenCalled()
  })

  // 지우는 동안 닫히면 그만둔 것처럼 보이지만 지우기는 끝까지 돈다.
  it('지우는 동안에는 닫기 X 가 막힌다', async () => {
    discard.discardKeyLostMapleId.mockReturnValue(new Promise(() => {}))
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')
    await act(async () => {
      fireEvent.press(view.getByText('기록 삭제'))
    })

    expect(view.getByTestId('key-lost-record-modal-close').props.accessibilityState).toMatchObject({ disabled: true })
    await 누르기(view, 'key-lost-record-modal-close')
    expect(view.getByText('키가 없는 계정의 기록이에요')).toBeTruthy()
  })

  it('API 키 등록은 그 계정의 키 시트를 열어 달라고 한다', async () => {
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')
    await 누르기(view, 'key-lost-record-modal-primary')

    expect(keyless.loadKeyRegisterTarget).toHaveBeenCalledWith('maple-sub')
    expect(useAccountManageOpenStore.getState().request).toEqual({ accountKey: 'account-sub', openKeySheet: true })
  })

  it('기록 삭제는 그 메이플 ID 를 지우고, 올리지 못한 기록이 남으면 토스트로 알린다', async () => {
    discard.discardKeyLostMapleId.mockResolvedValue('pending')
    const showError = jest.spyOn(useToastStore.getState(), 'showError')
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')
    await act(async () => {
      fireEvent.press(view.getByText('기록 삭제'))
    })

    expect(discard.discardKeyLostMapleId).toHaveBeenCalledWith('maple-sub')
    expect(showError).toHaveBeenCalledWith(expect.stringContaining('올리지 못한 기록'))
    showError.mockRestore()
  })

  it('지우다 실패하면 대기 줄 탓이 아니라 실패로 알린다', async () => {
    discard.discardKeyLostMapleId.mockRejectedValue(new Error('sqlite'))
    const showError = jest.spyOn(useToastStore.getState(), 'showError')
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-spd-1')
    await act(async () => {
      fireEvent.press(view.getByText('기록 삭제'))
    })

    expect(showError).toHaveBeenCalledWith('기록을 지우지 못했습니다. 잠시 뒤 다시 시도해 주세요.')
    showError.mockRestore()
  })
})

// 손으로 적은 기록은 그날 같은 주인 · 같은 분류의 기록이 둘 이상이면 한 줄로 합친다. 합친 줄은 자동 줄처럼 그 자리에서
// 펼치고, 기록을 고치는 곳은 펼친 칸이다. 어느 기록을 묶는지는 `merged-rows.spec.ts` 가 보고 여기서는 배선을 본다.
describe('손입력 합친 줄', () => {
  const 지출 = (over: Record<string, unknown>) => ({
    kind: 'spend' as const,
    characterName: '루디',
    record: {
      ocid: 'ocid-1',
      spentOn: 고른날,
      category: 'item_purchase',
      item: null,
      itemKey: null,
      formItemKeys: null,
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 0,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: null,
      ...over,
    },
  })
  const 벨트 = 지출({ id: 'buy-belt', itemKey: 'dreamy_belt', itemKind: 'equipment', mesoAmount: 3_200_000_000, recordedAt: '2026-08-23T01:00:00.000Z' })
  const 흔적 = 지출({ id: 'buy-trace', itemKey: 'spell_trace', itemKind: 'etc', quantity: 3_000, mesoAmount: 105_000_000, recordedAt: '2026-08-23T02:00:00.000Z' })
  const 구매줄 = 'cashbook-row-merged:spend:item_purchase:ocid-1'

  beforeEach(() => {
    그날줄을(고른날, [벨트, 흔적])
  })

  it('기록이 둘이면 `n건` 과 합계로 한 줄에 서고, 기록마다의 줄은 없다', async () => {
    const view = await 그리기()

    expect(view.getByTestId(구매줄)).toHaveTextContent('루디 · 아이템 구매2건−33.05억')
    expect(view.queryByTestId('cashbook-row-buy-belt')).toBeNull()
    expect(view.queryByTestId('cashbook-row-buy-trace')).toBeNull()
  })

  // 칸의 글자는 지금 줄의 둘째 줄을 이름과 수량으로 나눈 것이다. 수량은 소비 · 기타 아이템에만 선다.
  it('누르면 시트 대신 기록마다 칸이 적은 순으로 펼쳐진다', async () => {
    const view = await 그리기()

    await 누르기(view, 구매줄)

    expect(view.queryByTestId('spend-sheet-title')).toBeNull()
    const tiles = within(view.getByTestId('cashbook-merged-tiles-merged:spend:item_purchase:ocid-1')).getAllByRole('button')
    expect(tiles.map((tile) => tile.props.testID)).toEqual(['cashbook-merged-tile-buy-belt', 'cashbook-merged-tile-buy-trace'])
    expect(view.getByLabelText('주문의 흔적 3,000개 고치기')).toBe(tiles[1])
    expect(view.getByTestId('cashbook-merged-tile-buy-belt')).toHaveTextContent('몽환의 벨트−32억')
    expect(view.getByTestId('cashbook-merged-tile-buy-trace')).toHaveTextContent('주문의 흔적3,000개−1.05억')
  })

  // 합친 뒤에는 기록을 고치거나 지울 곳이 이 칸뿐이다.
  it('칸을 누르면 그 기록으로 채운 지출 시트가 열린다', async () => {
    const view = await 그리기()
    await 누르기(view, 구매줄)

    await 누르기(view, 'cashbook-merged-tile-buy-trace')
    await 이름으로누르기(view, '삭제')
    await act(async () => {})

    expect(records.removeRecord).toHaveBeenCalledWith(흔적)
  })

  // 헥사 스탯은 둘째 줄이 없다. 헥사 스킬은 코어의 첫 스킬 이름 아래에 레벨이 선다.
  it('헥사 칸은 이름 아래에 레벨이 서고, 헥사 스탯 칸은 이름만 선다', async () => {
    const 조각 = { fragmentCount: 100, untradableFragmentCount: 0, fragmentPrice: 1, useStorage: false, storageAsSpend: false, storageUses: [] }
    그날줄을(고른날, [
      지출({ id: 'hexa-skill', category: 'hexa_matrix', itemKey: '창룡파천검 : 만참', levelFrom: 25, levelTo: 28, mesoAmount: 4_830_000_000, hexa: { ...조각, activation: null }, recordedAt: '2026-08-23T01:00:00.000Z' }),
      지출({ id: 'hexa-stat', category: 'hexa_matrix', itemKey: 'hexa_stat_1', mesoAmount: 0, hexa: { ...조각, activation: false }, recordedAt: '2026-08-23T02:00:00.000Z' }),
    ])
    const view = await 그리기()

    await 누르기(view, 'cashbook-row-merged:spend:hexa_matrix:ocid-1')

    expect(view.getByTestId('cashbook-merged-tile-hexa-skill')).toHaveTextContent('창룡파천검 : 만참25 → 28−48.3억')
    // 0 메소 헥사 기록도 칸이 선다.
    expect(view.getByTestId('cashbook-merged-tile-hexa-stat')).toHaveTextContent('헥사 스탯 Ⅰ0')
  })
  // 수입 분류를 합친 줄을 지출로 그리면 번 돈이 `−` 로 선다. 칸도 그 기록의 종류대로 수입 시트를 연다.
  it('수입을 합친 줄은 `+` 합계로 서고, 칸을 누르면 그 기록으로 채운 수입 시트가 열린다', async () => {
    records.loadTrackedCharacters.mockResolvedValue([루디])
    const 사냥 = (id: string, recordedAt: string) => ({
      kind: 'income' as const,
      characterName: '루디',
      record: {
        ...그날수입,
        id,
        category: 'hunting',
        item: null,
        itemKey: 'tallahart_road_of_night_3',
        mesoAmount: 100_000_000,
        quantity: null,
        itemKind: null,
        hunt: { mode: 'manual', typedMeso: 100_000_000, sojae: 1, fragments: 0, fragmentPrice: null },
        recordedAt,
      },
    })
    그날줄을(고른날, [사냥('hunt-1', '2026-08-23T01:00:00.000Z'), 사냥('hunt-2', '2026-08-23T02:00:00.000Z')])
    const view = await 그리기()

    expect(view.getByTestId('cashbook-row-merged:income:hunting:ocid-1')).toHaveTextContent('루디 · 사냥2건+2억')
    await 누르기(view, 'cashbook-row-merged:income:hunting:ocid-1')
    expect(view.getByTestId('cashbook-merged-tile-hunt-2')).toHaveTextContent('밤의 길 31소재+1억')

    await 누르기(view, 'cashbook-merged-tile-hunt-2')

    expect(view.getByTestId('income-sheet-amount')).toBeTruthy()
    expect(view.queryByTestId('spend-sheet-title')).toBeNull()
  })
})

// 메모 본문은 목록에 적지 않고, 메모가 있는 기록에만 제목 뒤 아이콘이 선다. 아이콘은 읽어 주지 않으므로 같은 것을 이름이 말한다.
describe('메모 아이콘', () => {
  const 구매 = (over: Record<string, unknown>) => ({
    kind: 'spend' as const,
    characterName: '루디',
    record: {
      ocid: 'ocid-1',
      spentOn: 고른날,
      category: 'item_purchase',
      item: null,
      itemKey: 'dreamy_belt',
      formItemKeys: null,
      itemKind: 'equipment',
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 3_200_000_000,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: null,
      recordedAt: '2026-08-23T01:00:00.000Z',
      ...over,
    },
  })

  it('메모가 있는 줄에만 아이콘이 서고, 읽어 주는 이름에 `메모 있음` 이 붙는다', async () => {
    그날줄을(고른날, [
      구매({ id: 'buy-memo', memo: '17성 3추옵' }),
      { kind: 'income', record: { ...그날수입, id: 'sale-plain' }, characterName: '' },
    ])
    const view = await 그리기()

    expect(view.getByTestId('cashbook-row-memo-buy-memo')).toBeTruthy()
    expect(view.queryByTestId('cashbook-row-memo-sale-plain')).toBeNull()
    expect(view.getByLabelText('루디 · 아이템 구매 몽환의 벨트 메모 있음 고치기')).toBe(view.getByTestId('cashbook-row-buy-memo'))
    // 본문은 목록에 안 선다.
    expect(view.queryByText('17성 3추옵')).toBeNull()
  })

  it('합친 줄은 접힌 줄에 아이콘이 없고, 펼치면 메모가 있는 기록의 칸에만 선다', async () => {
    그날줄을(고른날, [
      구매({ id: 'buy-belt', memo: '17성 3추옵' }),
      구매({ id: 'buy-trace', itemKey: 'spell_trace', itemKind: 'etc', quantity: 3_000, mesoAmount: 105_000_000, recordedAt: '2026-08-23T02:00:00.000Z' }),
    ])
    const view = await 그리기()
    const 구매줄 = 'merged:spend:item_purchase:ocid-1'
    expect(view.queryByTestId(`cashbook-row-memo-${구매줄}`)).toBeNull()

    await 누르기(view, `cashbook-row-${구매줄}`)

    expect(view.getByTestId('cashbook-merged-tile-memo-buy-belt')).toBeTruthy()
    expect(view.queryByTestId('cashbook-merged-tile-memo-buy-trace')).toBeNull()
    expect(view.getByLabelText('몽환의 벨트 메모 있음 고치기')).toBe(view.getByTestId('cashbook-merged-tile-buy-belt'))
  })
})

// 보스 수익이 흘러든 줄. **여기서 못 고친다**. 눌러도 시트가 안 열린다.
// 가는 곳은 줄마다 다르다. 결정석은 **그 자리에서
// 펼쳐지고**, 판매는 보스 수익 탭으로 간다.
describe('자동으로 흘러든 줄', () => {
  const 결정석줄 = {
    kind: 'bossCrystal' as const,
    ocid: 'ocid-1',
    characterName: '루디',
    payoutMeso: 3_600_000_000,
    count: 2,
    bosses: [
      { bossKey: 'lotus', bossName: '스우', difficulty: 'hard' as const },
      { bossKey: 'damien', bossName: '데미안', difficulty: 'normal' as const },
    ],
  }
  // 여섯을 넘겨야 **끊기는가** 를 볼 수 있다. 두 마리로는 한 줄에 다 들어가 아무것도 안 드러난다.
  const 보스여덟 = [
    { bossKey: 'black_mage', bossName: '검은 마법사', difficulty: 'hard' as const },
    { bossKey: 'lotus', bossName: '스우', difficulty: 'hard' as const },
    { bossKey: 'damien', bossName: '데미안', difficulty: 'normal' as const },
    { bossKey: 'lucid', bossName: '루시드', difficulty: 'hard' as const },
    { bossKey: 'will', bossName: '윌', difficulty: 'hard' as const },
    { bossKey: 'gloom', bossName: '더스크', difficulty: 'chaos' as const },
    { bossKey: 'verus_hilla', bossName: '진 힐라', difficulty: 'hard' as const },
    { bossKey: 'darknell', bossName: '듄켈', difficulty: 'hard' as const },
  ]
  const 판매줄 = {
    kind: 'dropSale' as const,
    ocid: 'ocid-1',
    characterName: '루디',
    payoutMeso: 4_000_000_000,
    count: 3,
    items: [
      { itemKey: 'loose_control_machine_mark', itemName: '루즈 컨트롤 머신 마크', payoutMeso: 3_000_000_000 },
      { itemKey: 'dreamy_belt', itemName: '몽환의 벨트', payoutMeso: 700_000_000 },
      { itemKey: null, itemName: '없어진 아이템', payoutMeso: 300_000_000 },
    ],
  }

  beforeEach(() => {
    칸금액을({
      '2026-08-23': { incomeMeso: 7_600_000_000, expenseMeso: 0 },
    })
    그날줄을(고른날, [결정석줄, 판매줄])
  })

  // 결정석 줄만 그림을 갖는다. 조회표는 `item-icons.spec.ts` 가 따로 검사하므로 여기서 물을
  // 것은 **배선** 하나다.
  //
  // `includeHiddenElements` 를 켜는 것은 표식이 `aria-hidden` 이기 때문이다. 줄 이름이 이미
  // 무엇인지 말하므로 그림은 스크린리더에서 숨는 것이 맞고, 그러면 기본 쿼리에 안 잡힌다.
  const 숨은것까지 = { includeHiddenElements: true }

  it('결정석 줄은 배지 안이 그림이고 판매 줄은 아이콘 그대로다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-row-image-bossCrystal:ocid-1', 숨은것까지)).toBeTruthy()
    expect(view.queryByTestId('cashbook-row-image-dropSale:ocid-1', 숨은것까지)).toBeNull()
  })

  // 그림 뒤에는 바탕을 안 깐다(사용자 지정). 자리는 그대로 24 다.
  it('그림이 선 배지는 바탕색이 없다', async () => {
    const view = await 그리기()

    const 그림줄 = view.getByTestId('cashbook-row-icon-bossCrystal:ocid-1')
    const 아이콘줄 = view.getByTestId('cashbook-row-icon-dropSale:ocid-1')
    const 바탕 = (node: { props: { style?: unknown } }): unknown =>
      (Object.assign({}, ...[node.props.style].flat(2)) as { backgroundColor?: unknown })
        .backgroundColor

    expect(바탕(그림줄)).toBeUndefined()
    expect(바탕(아이콘줄)).toEqual(expect.any(String))
  })

  it('캐릭터당 두 줄이 선다. 결정석과 판매를 가른다', async () => {
    const view = await 그리기()

    // `toHaveTextContent` 는 이 판에서 **완전 일치**다. 줄 전체를 적는다.
    expect(view.getByTestId('cashbook-row-bossCrystal:ocid-1')).toHaveTextContent(
      '루디 · 보스 결정석2마리+36억',
    )
    expect(view.getByTestId('cashbook-row-dropSale:ocid-1')).toHaveTextContent(
      '루디 · 보스 드롭 판매3건+40억',
    )
  })

  it('누르면 시트가 안 열린다. 여기서 못 고친다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    expect(view.queryByTestId('spend-sheet-date')).toBeNull()
    expect(view.queryByTestId('income-sheet-date')).toBeNull()
  })

  // 판매 줄도 탭을 안 옮기고 그 자리에서 판 아이템을 편다(사용자 결정). 그날 무엇을 팔았는지를 가계부에서 본다.
  it('판매 줄을 누르면 탭을 안 옮기고 판 아이템을 한 줄씩 편다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('cashbook-row-items-dropSale:ocid-1')).toBeNull()

    await 이름으로누르기(view, /^루디 · 보스 드롭 판매 .*펼치기$/)

    expect(mockOpenTab).not.toHaveBeenCalled()
    expect(view.getByTestId('cashbook-sold-item-dropSale:ocid-1-0')).toHaveTextContent('루즈 컨트롤 머신 마크+30억')
    expect(view.getByTestId('cashbook-sold-item-dropSale:ocid-1-1')).toHaveTextContent('몽환의 벨트+7억')
    expect(view.getByTestId('cashbook-sold-item-dropSale:ocid-1-2')).toHaveTextContent('없어진 아이템+3억')
  })

  // 그림은 보스 수익 드롭 시트와 같은 조회다. 못 찾으면 그림 자리 없이 이름부터 적는다(사용자 결정).
  it('판 아이템의 그림은 아이템 key 로 찾고 없으면 그림 자리가 없다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 드롭 판매 .*펼치기$/)

    expect(view.getByTestId('cashbook-sold-item-image-dropSale:ocid-1-0', 숨은것까지)).toBeTruthy()
    expect(view.queryByTestId('cashbook-sold-item-image-dropSale:ocid-1-2', 숨은것까지)).toBeNull()
  })

  it('판매 줄도 다시 누르면 접히고 날을 바꾸면 접힌다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 드롭 판매 .*펼치기$/)
    await 이름으로누르기(view, /^루디 · 보스 드롭 판매 .*접기$/)

    expect(view.queryByTestId('cashbook-row-items-dropSale:ocid-1')).toBeNull()

    await 이름으로누르기(view, /^루디 · 보스 드롭 판매 .*펼치기$/)
    await 누르기(view, 'calendar-day-2026-08-25')

    expect(view.queryByTestId('cashbook-row-items-dropSale:ocid-1')).toBeNull()
  })

  // 결정석 줄은 그 자리에서 펼친다.
  it('결정석 줄을 누르면 탭을 안 옮기고 그날 잡은 보스를 편다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('cashbook-row-bosses-bossCrystal:ocid-1')).toBeNull()

    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    expect(mockOpenTab).not.toHaveBeenCalled()
    expect(view.getByTestId('cashbook-boss-tile-lotus|hard')).toBeTruthy()
    expect(view.getByTestId('cashbook-boss-tile-damien|normal')).toBeTruthy()
  })

  // 한 줄에 여섯 · 이름 없음.
  //
  // 폭으로 재지 않는다. 고정 px 면 기기마다 다섯도 일곱도 되고, 퍼센트(`w-1/6` = `16.67%`)면
  // 여섯이 100.02% 라 하나가 다음 줄로 밀린다. 그래서 여섯이 레이아웃의 결과가 아니라
  // 구조여야 하고, 그 구조를 여기서 본다.
  it('여덟 마리는 여섯 + 둘로 끊긴다', async () => {
    그날줄을(고른날, [{ ...결정석줄, count: 8, bosses: 보스여덟 }])
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    const 줄들 = view.getAllByTestId(/^cashbook-boss-row-/)
    expect(줄들).toHaveLength(2)
    expect(within(줄들[0]).getAllByTestId(/^cashbook-boss-tile-/)).toHaveLength(6)
    expect(within(줄들[1]).getAllByTestId(/^cashbook-boss-tile-/)).toHaveLength(2)
  })

  // 안 채우면 둘이 반반씩 벌어져 앞줄과 격자가 안 맞는다.
  it('덜 찬 마지막 줄은 빈 칸으로 채운다', async () => {
    그날줄을(고른날, [{ ...결정석줄, count: 8, bosses: 보스여덟 }])
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    const 마지막줄 = view.getAllByTestId(/^cashbook-boss-row-/)[1]
    expect(within(마지막줄).getAllByTestId(/^cashbook-boss-slot-/)).toHaveLength(6)
  })

  // 칸 폭이 고정이어야 배지 줄이 초상 아래에서 칸마다 같은 자리에 선다. 여섯 칸이 줄 카드 안에 들어가는 폭이다.
  it('칸은 고정 폭이고 줄 가운데로 모인다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    const 칸 = flattenStyle(view.getByTestId('cashbook-boss-slot-lotus|hard').props.style)
    expect(칸.width).toBe(BOSS_SLOT_PX)

    // 줄이 덜 차면 **가운데로** 모인다. 왼쪽으로 붙으면 오른쪽만 비어 기운다.
    const 줄 = flattenStyle(view.getAllByTestId(/^cashbook-boss-row-/)[0].props.style)
    expect(줄.justifyContent).toBe('center')
    expect(줄.columnGap ?? 줄.gap).toBe(BOSS_SLOT_GAP_PX)
  })

  // 한 글자(`H`)는 줄여 쓴 말을 풀어야 읽힌다. 배지가 초상 위에 겹치면 얼굴을 가린다.
  it('난이도 배지는 초상 아래에 이름 전부로 선다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    const 칸 = view.getByTestId('cashbook-boss-tile-lotus|hard')
    expect(within(칸).getByText('하드')).toBeTruthy()
    expect(within(칸).queryByText('H')).toBeNull()
    expect(flattenStyle(view.getByTestId('cashbook-boss-badge-lotus|hard').props.style).position).toBeUndefined()
  })

  // 눈으로 읽던 것이 사라졌으므로 그 자리를 접근성 이름이 받아야 한다.
  it('읽어 주는 이름은 `난이도 + 보스`다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    expect(view.getByLabelText('하드 스우')).toBeTruthy()
    expect(view.getByLabelText('노멀 데미안')).toBeTruthy()
  })

  // 펼친 판은 줄과 **한 카드**여야 한다. 카드 밖에 따로 붙으면 둘 사이에 다시 경계 선이 필요해진다.
  it('펼친 판은 테두리 없이 그 줄의 카드 안에 선다', async () => {
    const view = await 그리기()
    const 카드 = view.getByTestId('cashbook-row-card-bossCrystal:ocid-1')
    expect(flattenStyle(카드.props.style).borderWidth).toBeUndefined()

    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    expect(within(카드).getByTestId('cashbook-row-bosses-bossCrystal:ocid-1')).toBeTruthy()
  })

  it('다시 누르면 접힌다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*접기$/)

    expect(view.queryByTestId('cashbook-row-bosses-bossCrystal:ocid-1')).toBeNull()
  })

  // 줄의 신원이 `bossCrystal:{ocid}` 라 날짜를 안 든다. 안 접으면 다른 날의 줄이
  // 펼쳐진 채로 남는다.
  it('날을 바꾸면 접힌다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^루디 · 보스 결정석 .*펼치기$/)

    await 누르기(view, 'calendar-day-2026-08-25')

    expect(view.queryByTestId('cashbook-row-bosses-bossCrystal:ocid-1')).toBeNull()
  })

})

/**
 * **당겨서 새로고침**(사용자 지적).
 *
 * 다른 네 화면이 이미 하는 그것이 여기만 빠져 있었다. 당겨도 아무 일이 없었다.
 * 무엇을 다시 부를지는 **부모 층**이 정하고, 화면은 그 회차가 끝난 뒤 **다시 읽는다.**
 */
describe('당겨서 새로고침', () => {
  function 당김(view: Rendered): { refreshing: boolean; onRefresh: () => void } {
    return view.getByTestId('screen-scroll').props.refreshControl.props
  }

  // 당김은 **부모에게 부탁만** 한다. 무엇을 다시 부를지(오늘·과거)는 그쪽이 정하고, 회차가 쓴 기록이
  // 표의 판을 올리면 달 읽기가 다시 읽는다. 전에는 이 화면이 자기만의 조합을 들고 있었다.
  it('당기면 부모의 다시 불러오기를 부른다', async () => {
    const view = await 그리기()

    await act(async () => {
      당김(view).onRefresh()
    })

    expect(mockWindow.reload).toHaveBeenCalledTimes(1)
  })
})

/**
 * 기간 합계 세 칸. 기간 이동과 격자 **사이**에 선다.
 *
 * 값은 **격자가 그린 칸을 그대로 접은 것**이라 여기서 보는 것은 화면이 어느 격자를
 * 넣었나 다: 주간이면 이레, 월간이면 그 달 칸만. 새 조회는 안 튼다. `loadCalendarAmounts` 는
 * 격자용으로 이미 부른 그 한 번이다.
 */
describe('기간 합계 세 칸', () => {
  // 8/20(목)~8/26(수)이 이번 주다. 7/31·9/1 은 **월간 격자의 앞뒤 달 칸**이라 어느 보기에서도
  // 안 들어야 한다(8월 격자는 7/26 에 시작해 9/5 에 끝난다).
  const 금액 = {
    '2026-07-31': { incomeMeso: 900_000_000, expenseMeso: 900_000_000 },
    '2026-08-15': { incomeMeso: 300_000_000, expenseMeso: 100_000_000 },
    '2026-08-21': { incomeMeso: 50_000_000, expenseMeso: 20_000_000 },
    '2026-08-23': { incomeMeso: 10_000_000, expenseMeso: 5_000_000 },
    '2026-09-01': { incomeMeso: 700_000_000, expenseMeso: 700_000_000 },
  }

  // 그린 순서를 그대로 훑는다. 자리를 **몇 번째 자식** 으로 재면 상자가 하나 끼는 순간 깨진다.
  function 그린순서(view: Rendered): string[] {
    const 순서: string[] = []
    const 훑기 = (node: unknown): void => {
      if (node === null || typeof node !== 'object') return
      const element = node as { props?: { testID?: string }; children?: unknown[] }
      if (element.props?.testID !== undefined) 순서.push(element.props.testID)
      for (const child of element.children ?? []) 훑기(child)
    }
    훑기(view.toJSON())
    return 순서
  }

  /**
   * 위에서부터 **범위 이동 → 합계 → 격자**. 어느 기간인가 를
   * 말한 줄 바로 다음이 그 기간이 얼마인가 이고, 그 둘이 격자를 받친다.
   */
  it('범위 이동 · 합계 · 격자 순으로 선다', async () => {
    const view = await 그리기()
    const 순서 = 그린순서(view)

    expect(순서.indexOf('cashbook-period-range')).toBeLessThan(
      순서.indexOf('cashbook-summary-net'),
    )
    expect(순서.indexOf('cashbook-summary-net')).toBeLessThan(
      순서.indexOf('calendar-day-2026-08-20'),
    )
  })

  it('주간은 **이레만** 접는다', async () => {
    칸금액을(금액)
    const view = await 그리기()

    // 8/21 + 8/23 = 6000만 수익· 2500만 지출. 8/15 는 이 주가 아니다.
    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent('+6,000만')
    expect(view.getByTestId('cashbook-summary-expense')).toHaveTextContent('−2,500만')
    expect(view.getByTestId('cashbook-summary-net')).toHaveTextContent('+3,500만 메소')
  })

  it('월간은 그 달 칸만 접는다. 앞뒤 달로 채운 칸은 안 든다', async () => {
    칸금액을(금액)
    const view = await 그리기()
    await 월간으로(view)

    // 8/15 + 8/21 + 8/23 = 3.6억 수익· 1.25억 지출. 7/31·9/1 이 들면 자릿수가 통째로 달라진다.
    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent('+3.6억')
    expect(view.getByTestId('cashbook-summary-expense')).toHaveTextContent('−1.25억')
    expect(view.getByTestId('cashbook-summary-net')).toHaveTextContent('+2.35억 메소')
  })

  it('기간을 옮기면 따라간다', async () => {
    칸금액을(금액)
    const view = await 그리기()
    await 이름으로누르기(view, '이전 주')

    // 8/13(목)~8/19(수). 이 이레에 든 것은 8/15 하나다(3억 수익· 1억 지출).
    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent('+3억')
    expect(view.getByTestId('cashbook-summary-expense')).toHaveTextContent('−1억')
    expect(view.getByTestId('cashbook-summary-net')).toHaveTextContent('+2억 메소')
  })

  /**
   * 적자인 기간. **부호가 색을 정한다**. 색을 값으로 안 박고 **수익·지출 칸과 견준다**:
   * 테마가 바뀌어도 순수익이 지출과 같은 색이다 는 그대로여야 하는 계약이기 때문이다.
   */
  it('순수익이 음수면 지출과 같은 색이고 `−` 절댓값이다', async () => {
    칸금액을({
      '2026-08-21': { incomeMeso: 10_000_000, expenseMeso: 30_000_000 },
    })
    const view = await 그리기()

    const 순수익 = view.getByTestId('cashbook-summary-net')
    // 통째로 못 박는다. `formatMesoCompact(-20000000)` 이 내는 ASCII `-` 가 새어 나오면
    // 문자열이 갈려 이 줄이 깨진다. 부호는 U+2212 다.
    expect(순수익).toHaveTextContent('−2,000만 메소')
    expect(flattenStyle(순수익.props.style).color).toBe(
      flattenStyle(view.getByTestId('cashbook-summary-expense').props.style).color,
    )
  })

  /**
   * **셋은 같은 무게가 아니다**. 수입·지출은 순수익을 **내기 위한
   * 값**이라 약하게 서고, 답인 순수익만 크게 선다. 값을 박지 않고 **셋을 서로 견준다**: 지켜야 할
   * 것은 24px이 아니라 답이 재료보다 크다 는 관계다.
   */
  it('순수익이 수입·지출보다 크고 굵다', async () => {
    const view = await 그리기()

    const 수익 = flattenStyle(view.getByTestId('cashbook-summary-income').props.style)
    const 지출 = flattenStyle(view.getByTestId('cashbook-summary-expense').props.style)
    const 순수익 = flattenStyle(view.getByTestId('cashbook-summary-net').props.style)

    expect(Number(순수익.fontSize)).toBeGreaterThan(Number(수익.fontSize))
    expect(Number(순수익.fontSize)).toBeGreaterThan(Number(지출.fontSize))
    expect(Number(순수익.fontWeight)).toBeGreaterThan(Number(수익.fontWeight))
  })

  /**
   * **답이 왼쪽 헤드라인, 재료 둘이 오른쪽에 쌓인다**(저울, 사용자 채택).
   * 답은 카드에서 가장 큰 것이 되고 재료는 그 옆의 각주가 된다.
   */
  it('순수익이 왼쪽 헤드라인이고 재료 둘은 오른쪽에 쌓인다', async () => {
    const view = await 그리기()

    const 블록 = flattenStyle(view.getByTestId('cashbook-period-summary').props.style)
    expect(블록).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' })
    expect(블록.backgroundColor).toBeTruthy()

    // 재료 둘은 **한 상자에 세로로** 쌓이고 답은 그 밖이다. 셋이 한 무리면 답이 재료로 읽힌다.
    const 재료 = view.getByTestId('cashbook-summary-sources')
    expect(flattenStyle(재료.props.style)).toMatchObject({ alignItems: 'flex-end' })
    expect(within(재료).getByTestId('cashbook-summary-income')).toBeTruthy()
    expect(within(재료).getByTestId('cashbook-summary-expense')).toBeTruthy()
    expect(within(재료).queryByTestId('cashbook-summary-net')).toBeNull()

    // 단위는 큰 숫자에만 붙는다. 셋이 같은 축이라 한 번이면 된다. 이 케이스는 기록이 없어
    // 셋 다 0 이고 0 에는 부호도 안 붙는다.
    expect(view.getByTestId('cashbook-summary-net')).toHaveTextContent('0 메소')
    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent(/^0$/)
  })

  it('순수익이 양수면 수입과 같은 색이다', async () => {
    칸금액을({
      '2026-08-21': { incomeMeso: 30_000_000, expenseMeso: 10_000_000 },
    })
    const view = await 그리기()

    expect(flattenStyle(view.getByTestId('cashbook-summary-net').props.style).color).toBe(
      flattenStyle(view.getByTestId('cashbook-summary-income').props.style).color,
    )
  })
})

/**
 * 가계부를 연 채 KST 자정을 넘기면 오늘이 바뀐다. 오늘을 보고 있던 사람은 새 오늘로 따라가고, 다른 날을 보던 사람은
 * 그 자리에 남는다. 자정은 `useResetBoundaryTick` 이 알린다.
 */
describe('가계부를 연 채 자정을 넘기면', () => {
  /** 시계를 그날 KST 0시로 옮기고, 자정 타이머가 올리는 틱을 올린다. */
  async function 자정을넘긴다(다음날: string): Promise<void> {
    jest.setSystemTime(Date.parse(`${다음날}T00:00:00+09:00`))
    await act(async () => {
      useResetBoundaryTick.setState((state) => ({ tick: state.tick + 1 }))
    })
  }

  // 수요일에서 목요일로. 날과 함께 게임의 주도 넘어가는 경계다.
  it('오늘을 보고 있었으면 고른 날과 주가 새 오늘로 옮겨 간다', async () => {
    jest.setSystemTime(Date.parse('2026-08-26T05:00:00Z'))
    const view = await 그리기()
    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 26일 (수)')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')

    await 자정을넘긴다('2026-08-27')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 27일 (목)')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 27일 ~ 9월 2일')
    expect(view.getByLabelText('8월 27일 (목) 오늘')).toBeTruthy()
  })

  // 지난 기록을 보던 자리를 자정이 빼앗으면 안 된다. 주만 옮기면 고른 날이 격자 밖에 남으므로 주도 그대로다.
  it('다른 날을 골라 두었으면 고른 날도 주도 그대로다', async () => {
    jest.setSystemTime(Date.parse('2026-08-26T05:00:00Z'))
    const view = await 그리기()
    await 누르기(view, 'calendar-day-2026-08-24')

    await 자정을넘긴다('2026-08-27')

    expect(view.getByTestId('cashbook-selected-day')).toHaveTextContent('8월 24일 (월)')
    expect(view.getByTestId('cashbook-period-range')).toHaveTextContent('8월 20일 ~ 8월 26일')
  })
})


// 강화 줄은 앞의 둘과 둘이 갈린다. **나가는 돈**이고, 초상이 없다. 펼치는 것은 결정석과 같다.
describe('강화 줄', () => {
  const 스타포스줄 = {
    kind: 'enhancement' as const,
    category: 'starforce' as const,
    ocid: 'ocid-1',
    characterName: '낟낟',
    payoutMeso: 1_200_000_000,
    count: 47,
    items: [
      { totalId: 'total-claw', itemKey: 'arcane_umbra_knuckle', targetItem: '아케인셰이드 클로', count: 32, costMeso: 980_000_000, apiCostMeso: 980_000_000, corrected: false, fromStar: null, toStar: null },
      { totalId: 'total-earring', itemKey: 'dea_sidus_earring', targetItem: '데아 시두스 이어링', count: 15, costMeso: 220_000_000, apiCostMeso: 220_000_000, corrected: false, fromStar: null, toStar: null },
    ],
  }
  const 에디셔널줄 = {
    kind: 'enhancement' as const,
    category: 'additional_potential' as const,
    ocid: 'ocid-1',
    characterName: '낟낟',
    payoutMeso: 740_000_000,
    count: 10,
    items: [
      { totalId: 'total-claw-additional', itemKey: 'arcane_umbra_knuckle', targetItem: '아케인셰이드 클로', count: 10, costMeso: 740_000_000, apiCostMeso: 740_000_000, corrected: false, fromStar: null, toStar: null },
    ],
  }

  beforeEach(() => {
    칸금액을({
      '2026-08-23': { incomeMeso: 0, expenseMeso: 1_940_000_000 },
    })
    그날줄을(고른날, [스타포스줄, 에디셔널줄])
  })

  it('나가는 돈으로 적힌다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-row-enhancement:starforce:ocid-1')).toHaveTextContent(
      '낟낟 · 강화스타포스 47회−12억',
    )
  })

  // 넷을 안 묶는다. 비용이 서는 방식이 아예 달라 묶으면 무엇에 썼는지가 한 숫자에 가려진다.
  it('분류마다 줄이 따로 선다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-row-enhancement:additional_potential:ocid-1')).toHaveTextContent(
      '낟낟 · 강화에디셔널 잠재능력 10회−7.4억',
    )
  })

  // 원천이 넥슨 API 라 갈 곳이 없다. 펼치는 것이 여기서 할 수 있는 전부다.
  it('누르면 그 자리에서 펼쳐진다. 탭을 안 옮긴다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)

    expect(view.getByTestId('cashbook-row-items-enhancement:starforce:ocid-1')).toBeTruthy()
    expect(mockOpenTab).not.toHaveBeenCalled()
    expect(view.queryByTestId('cashbook-spend-sheet')).toBeNull()
  })

  it('무엇을 강화했는지 큰 금액부터 적는다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)

    expect(view.getByTestId('cashbook-item-row-arcane_umbra_knuckle')).toHaveTextContent(
      '아케인셰이드 클로32회−9.8억',
    )
    expect(view.getByTestId('cashbook-item-row-dea_sidus_earring')).toHaveTextContent(
      '데아 시두스 이어링15회−2.2억',
    )
  })

  // 이름 · 성 · 횟수를 한 줄에 같은 크기로 두면 셋이 구분되지 않는다. 성이 빈 줄은 다시 매기기 요청이 아직 안 채운 날이다.
  it('스타포스 장비 줄은 이름 아래 줄에 첫 성과 끝 성, 횟수를 따로 세우고, 성이 빈 줄은 횟수만 세운다', async () => {
    const [클로, 이어링] = 스타포스줄.items
    그날줄을(고른날, [{ ...스타포스줄, items: [{ ...클로, fromStar: 17, toStar: 21 }, 이어링] }])
    const view = await 그리기()
    await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)

    expect(view.getByTestId('cashbook-item-detail-arcane_umbra_knuckle')).toHaveTextContent(/^17성 → 21성32회$/)
    expect(view.getByTestId('cashbook-item-row-arcane_umbra_knuckle')).toHaveTextContent('아케인셰이드 클로17성 → 21성32회−9.8억')
    expect(view.getByTestId('cashbook-item-detail-dea_sidus_earring')).toHaveTextContent(/^15회$/)
  })

  // 장비마다 누르는 칸이라 분류와 상관없이 칸의 모양이 같다. 성이 없는 분류는 아래 줄에 횟수만 선다.
  it('스타포스가 아닌 장비 칸은 이름 아래 줄에 횟수만 세운다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, /^낟낟 · 강화 에디셔널 잠재능력 .*펼치기$/)

    expect(view.getByTestId('cashbook-item-row-arcane_umbra_knuckle')).toHaveTextContent('아케인셰이드 클로10회−7.4억')
    expect(view.getByTestId('cashbook-item-detail-arcane_umbra_knuckle')).toHaveTextContent(/^10회$/)
  })

  // 판매 줄의 판과 같은 모양이다. 못 찾은 장비에 비슷한 그림을 붙이면 다른 장비를 그리게 된다.
  it.each([
    ['스타포스', 스타포스줄],
    ['에디셔널 잠재능력', 에디셔널줄],
  ])('%s 장비 줄은 이름 앞에 아이템 표의 그림이 서고, 그림을 못 찾은 장비는 이름부터 선다', async (분류, 줄) => {
    const 숨은것까지 = { includeHiddenElements: true }
    그날줄을(고른날, [
      {
        ...줄,
        items: [
          { totalId: 'total-terror', itemKey: 'giant_terror', targetItem: '거대한 공포', count: 3, costMeso: 500_000_000, apiCostMeso: 500_000_000, corrected: false, fromStar: null, toStar: null },
          { totalId: 'total-belt', itemKey: null, targetItem: '타일런트 카롤 벨트', count: 2, costMeso: 240_000_000, apiCostMeso: 240_000_000, corrected: false, fromStar: null, toStar: null },
        ],
      },
    ])
    const view = await 그리기()
    await 이름으로누르기(view, new RegExp(`^낟낟 · 강화 ${분류} .*펼치기$`))

    expect(view.getByTestId('cashbook-item-image-giant_terror', 숨은것까지)).toBeTruthy()
    const 첫칸 = view.getByTestId('cashbook-item-row-giant_terror', 숨은것까지).children[0] as { props: { testID?: string } }
    expect(첫칸.props.testID).toBe('cashbook-item-image-giant_terror')
    expect(view.queryByTestId('cashbook-item-image-타일런트 카롤 벨트', 숨은것까지)).toBeNull()
    expect(view.getByTestId('cashbook-item-row-타일런트 카롤 벨트')).toHaveTextContent('타일런트 카롤 벨트2회−2.4억')
  })

  // 한 번에 하나만 펼친다. 둘이 같은 장비를 만졌으면 판이 둘 서서 신원이 겹친다.
  it('다른 분류의 줄을 펼치면 앞의 것이 접힌다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)
    await 이름으로누르기(view, /^낟낟 · 강화 에디셔널 잠재능력 .*펼치기$/)

    expect(view.queryByTestId('cashbook-row-items-enhancement:starforce:ocid-1')).toBeNull()
    expect(view.getByTestId('cashbook-row-items-enhancement:additional_potential:ocid-1')).toBeTruthy()
  })

  it('다시 누르면 접힌다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)
    await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*접기$/)

    expect(view.queryByTestId('cashbook-row-items-enhancement:starforce:ocid-1')).toBeNull()
  })

  // 대리강화로 낸 금액을 장비마다 적는다. 칸을 눌러도 바로 바뀌지 않고 시트에서 친 뒤에 저장한다.
  describe('보정', () => {
    const 보정저장 = (): jest.Mock =>
      (jest.requireMock('@maple-routine/core/features/cashbook/enhancement-correction') as Record<string, jest.Mock>)
        .saveEnhancedItemCorrection

    async function 클로시트열기(view: Rendered): Promise<void> {
      await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)
      await 이름으로누르기(view, /^아케인셰이드 클로 32회 고치기$/)
    }

    async function 기댓값치기(view: Rendered, text: string): Promise<void> {
      await 누르기(view, 'enhancement-correction-expected')
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), text)
      })
      await 누르기(view, 'input-card-confirm')
    }

    beforeEach(() => {
      보정저장().mockReset().mockResolvedValue(undefined)
    })

    it('장비 칸을 누르면 장비 · API 금액 · 빈 기댓값의 시트가 열리고, 치기 전에는 저장이 잠긴다', async () => {
      const view = await 그리기()
      await 클로시트열기(view)

      expect(view.getByTestId('enhancement-correction-sheet')).toBeTruthy()
      expect(view.getByText('강화 비용 보정')).toBeTruthy()
      expect(view.getByTestId('enhancement-correction-item')).toHaveTextContent('아케인셰이드 클로32회')
      expect(view.getByTestId('enhancement-correction-api')).toHaveTextContent('API 금액980,000,000메소')
      expect(view.getByLabelText('저장')).toBeDisabled()
      expect(view.queryByLabelText('삭제')).toBeNull()
    })

    it('기댓값을 치고 저장하면 그 장비의 보정을 적고 시트를 닫는다', async () => {
      const view = await 그리기()
      await 클로시트열기(view)

      await 기댓값치기(view, '510000000')
      expect(view.getByTestId('enhancement-correction-amount')).toHaveTextContent(/5억 1천만/)
      await 이름으로누르기(view, '저장')

      expect(보정저장()).toHaveBeenCalledWith(expect.objectContaining({ totalId: 'total-claw' }), 510_000_000)
      expect(view.queryByTestId('enhancement-correction-sheet')).toBeNull()
    })

    // 0 은 그 장비를 가계부에서 뺀 것이다. 빈 칸으로 접으면 뺄 길이 없다.
    it('0 도 저장된다', async () => {
      const view = await 그리기()
      await 클로시트열기(view)

      await 기댓값치기(view, '0')
      await 이름으로누르기(view, '저장')

      expect(보정저장()).toHaveBeenCalledWith(expect.objectContaining({ totalId: 'total-claw' }), 0)
    })

    it('보정한 칸은 금액 아래에 앱이 매긴 금액을 두고, 다시 열면 그 금액과 수정 · 삭제가 서며 삭제는 보정을 지운다', async () => {
      const [클로, 이어링] = 스타포스줄.items
      그날줄을(고른날, [
        { ...스타포스줄, payoutMeso: 730_000_000, items: [{ ...클로, costMeso: 510_000_000, corrected: true }, 이어링] },
      ])
      const view = await 그리기()
      await 이름으로누르기(view, /^낟낟 · 강화 스타포스 .*펼치기$/)

      expect(view.getByTestId('cashbook-item-row-arcane_umbra_knuckle')).toHaveTextContent('아케인셰이드 클로32회−5.1억−9.8억')
      expect(view.getByTestId('cashbook-item-api-arcane_umbra_knuckle')).toHaveStyle({ textDecorationLine: 'line-through' })
      expect(view.queryByTestId('cashbook-item-api-dea_sidus_earring')).toBeNull()

      await 이름으로누르기(view, /^아케인셰이드 클로 32회 고치기$/)
      expect(view.getByTestId('enhancement-correction-expected')).toHaveTextContent('510,000,000')
      await 이름으로누르기(view, '삭제')

      expect(보정저장()).toHaveBeenCalledWith(expect.objectContaining({ totalId: 'total-claw' }), null)
    })

    it('저장이 실패하면 시트가 열린 채 남는다', async () => {
      보정저장().mockRejectedValue(new Error('db'))
      const view = await 그리기()
      await 클로시트열기(view)

      await 기댓값치기(view, '510000000')
      await 이름으로누르기(view, '저장')

      expect(view.getByTestId('enhancement-correction-sheet')).toBeTruthy()
    })
  })
})

// 회차가 도는 동안 읽으면 그 시점의 DB 가 아직 자라는 중이라, 한 셀의 값이 종류가 도착할
// 때마다 커진다(큐브 → 스타포스 → 잠재). 다 합산될 때까지 안 그린다(사용자 지정).
describe('확정 전에는 안 그린다', () => {
  beforeEach(() => {
    칸금액을({
      '2026-08-23': { incomeMeso: 7_600_000_000, expenseMeso: 1_200_000_000 },
    })
  })

  it('받는 중에는 다시 읽지도 않는다', async () => {
    mockWindow.collecting = true
    records.loadMonthDays.mockClear()
    await 그리기()

    expect(records.loadMonthDays).not.toHaveBeenCalled()
  })

  // 자리는 남는다(칸 높이가 흔들리면 격자가 출렁인다). 비는 것은 숫자다.
  it('받는 중이면 달력 칸의 숫자가 빈다', async () => {
    const view = await 그리기()
    expect(view.getByTestId('calendar-income-2026-08-23')).toHaveTextContent('+76억')

    mockWindow.collecting = true
    const 받는중 = await 그리기()

    expect(받는중.getByTestId('calendar-income-2026-08-23')).not.toHaveTextContent('억')
    expect(받는중.getByTestId('calendar-expense-2026-08-23')).not.toHaveTextContent('억')
  })

  // 오른쪽 정렬만으로는 금액의 오른쪽 끝만 한 x 에 서고, 자릿수가 달라지면 줄의 왼쪽 끝이
  // 밀린다. 값이 들어올 때마다 두 줄이 흔들렸다(사용자 보고).
  it('금액 칸이 고정 폭이라 자릿수가 달라도 안 밀린다', async () => {
    const view = await 그리기()
    const 짧다 = flattenStyle(view.getByTestId('cashbook-summary-income').props.style).width

    칸금액을({
      '2026-08-23': { incomeMeso: 1_234_500_000_000, expenseMeso: 900_000 },
    })
    const 길다 = await 그리기()

    expect(짧다).toBe(64)
    expect(flattenStyle(길다.getByTestId('cashbook-summary-income').props.style).width).toBe(64)
    expect(flattenStyle(길다.getByTestId('cashbook-summary-expense').props.style).width).toBe(64)
  })

  // 회차가 끝난 순간부터 새 읽기가 도착하기까지 몇 밀리초가 있다. 그 사이에 이전 달의 값이
  // 그려졌다. 격자가 앞뒤 달의 날을 함께 그리므로 겹치는 날만 값이 있고 나머지는 비어, 있던
  // 것만 먼저 뜬 것처럼 보였다(사용자 보고).
  it('읽은 범위가 지금 범위와 다르면 안 그린다', async () => {
    const view = await 그리기()
    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent('+76억')

    let resolve: ((value: Record<string, unknown>) => void) | null = null
    records.loadMonthDays.mockImplementation(
      () => new Promise((done) => (resolve = done as never)),
    )
    await 이름으로누르기(view, '이전 주')

    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent(/^0$/)

    await act(async () => {
      resolve?.({})
    })
  })

  it('다 받으면 숫자가 선다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('cashbook-summary-net')).toHaveTextContent('+64억 메소')
    expect(view.getByTestId('cashbook-summary-income')).toHaveTextContent('+76억')
    expect(view.getByTestId('cashbook-summary-expense')).toHaveTextContent('−12억')
  })
})

// 화면은 그대로여도 **보는 기간이 바뀐다**. 손끝이 답하는 것은 화면 전환이 아니라 누름이 먹혔다이다.
describe('기간 이동의 촉각', () => {
  const tap = jest.fn(async () => undefined)

  beforeEach(() => {
    tap.mockClear()
    setHapticsPort({ tap, select: async () => {} })
  })

  afterEach(installNoopNativePorts)

  it('주 화살표 둘에 한 번씩 난다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '이전 주')
    expect(tap).toHaveBeenCalledTimes(1)

    await 이름으로누르기(view, '다음 주')
    expect(tap).toHaveBeenCalledTimes(2)
  })

  it('달 화살표에도 난다', async () => {
    const view = await 그리기()
    await 월간으로(view)
    tap.mockClear()

    await 이름으로누르기(view, '이전 달')

    expect(tap).toHaveBeenCalledTimes(1)
  })

  it('겹화살표에도 난다', async () => {
    const view = await 그리기()
    await 이름으로누르기(view, '이전 주')
    tap.mockClear()

    await 이름으로누르기(view, '이번 주로 이동')

    expect(tap).toHaveBeenCalledTimes(1)
  })

  // 이번 주에서는 `다음 주` 가 꺼져 있다. 꺼진 버튼은 누름 자체가 안 들어간다.
  it('끝 기간의 꺼진 화살표에는 안 난다', async () => {
    const view = await 그리기()

    await 이름으로누르기(view, '다음 주')

    expect(tap).not.toHaveBeenCalled()
  })
})

// 처치 날짜가 있는 기록만 읽는 화면이라 결산 중에는 오늘 잡은 보스가 빠진다. 그 말을 머리글 바로 아래 줄이 한다.
describe('결산 안내 줄', () => {
  // 모듈 목이라 돌려준 값이 케이스 사이로 샌다.
  beforeEach(() => {
    jest.mocked(useSettlementBanner).mockReturnValue({ visible: false, dismiss: jest.fn() })
  })

  it('결산 중이 아니면 안 선다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('cashbook-settlement-banner')).toBeNull()
  })

  it('결산 중이면 머리글 아래에 서고 둘째 줄이 보스 수입이 늦는다고 말한다', async () => {
    jest.mocked(useSettlementBanner).mockReturnValue({ visible: true, dismiss: jest.fn() })

    const view = await 그리기()

    expect(view.getByTestId('cashbook-settlement-banner')).toBeTruthy()
    expect(view.getByText('오늘 잡은 보스 수입은 결산이 끝난 뒤 반영됩니다.')).toBeTruthy()
  })
})
