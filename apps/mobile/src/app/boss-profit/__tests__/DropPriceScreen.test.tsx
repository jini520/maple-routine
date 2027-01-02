// 아이템 가격 입력 화면. 이 화면이 지키는 것을 적는다.
//
// 갈린 것 셋
// ① **라우터가 없다**. 뒤로는 `goBack` 이 불렸는가로 본다.
// ② 입력 카드 **내부** 계약은 `organisms/InputCard` 의 테스트가 갖는다.
//    여기서는 *"행을 누르면 그 기록을 들고 열리는가· 저장이 스토어까지 가는가"* 만 본다.
// ③ **표시 계약을 케이스로 못박았다.** 미입력 자리에 `0` 이
//    없는지, `priceMeso` 는 있고 `priceState` 가 없는 기록(가장 강한 반례)이 여전히 미입력으로
//    읽히는지, 그 기록이 합계를 한 푼도 안 움직이는지.
import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

// 시트 껍데기는 `BossDropSheet.test.tsx` 와 같은 이유로 세워 둔다.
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
    // 넘긴 것을 그대로 돌려준다. 시트가 무엇을 넘겼는지는 프롭에서 본다.
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

import { bossesInSection } from '@maple-routine/core/lib/boss/bosses'
import { useDropPriceStore, type DropPriceEntry } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { useBossProfitStore } from '@maple-routine/core/features/boss-profit/store'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import { columnsOf, flattenStyle, renderOverlay, 테스트_안전영역 } from '../../../components/__tests__/render-atom'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { setHapticsPort } from '@maple-routine/core/native/ports'
import { DropPriceScreen } from '../DropPriceScreen'

const mockShowError = jest.fn()
const goBack = jest.fn()

jest.mock('@maple-routine/core/features/toast/store', () => ({
  useToastStore: { getState: () => ({ showError: mockShowError, showSuccess: jest.fn(), showInfo: jest.fn() }) },
}))
jest.mock('@maple-routine/core/features/boss-profit/store', () => ({ useBossProfitStore: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-profit/drop-price-store', () => ({ useDropPriceStore: jest.fn() }))
// 가격 카드의 자동 수수료가 읽는 등급 기록. ocid-1 은 다이아 ID 다.
jest.mock('@maple-routine/core/features/mvp-grade/fee-context', () => ({
  loadFeeContext: jest.fn(async () => ({
    histories: new Map([['A', [{ startDate: '2026-06-11', grade: 'diamond' }]]]),
    sightings: [{ ocid: 'ocid-1', name: '루디', accountId: 'A', firstSeenOn: '2026-06-01', lastSeenOn: '2026-09-22' }],
    fallbackOcid: 'ocid-1',
  })),
}))
jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))

// 기간은 라우트 파라미터가 준다. 떠 있는 버튼은 넘기고 today 타일은 안 넘긴다.
let mockRoute: { name: 'DropPrice'; params?: { cycle: 'weekly' | 'monthly'; periodKey: string } } = {
  name: 'DropPrice',
}
jest.mock('@react-navigation/native', () => ({
  // 통째로 갈아 끼우면 이 패키지가 내보내는 컨텍스트까지 사라진다. 실물을 깔고 필요한 것만 덮는다.
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => mockRoute,
}))

const mockedProfitStore = jest.mocked(useBossProfitStore)
const mockedPriceStore = jest.mocked(useDropPriceStore)
const mockedNavigation = jest.mocked(useScreenNavigation)

// 스토어가 상태 타입을 내보내지 않아 훅에서 판다(`DropHistoryScreen.test` 쪽과 같은 방식).
type PriceStore = ReturnType<typeof useDropPriceStore>

// 보스 이름·난이도는 게임 레퍼런스 데이터에서 뽑는다.
const 주간보스 = bossesInSection('weekly')[0].key
const 주간보스이름 = bossesInSection('weekly')[0].name
const PERIOD = '2026-08-06'

const load = jest.fn()
const savePrice = jest.fn()
const excludePrice = jest.fn()

function 드롭(overrides: Partial<RecordedDrop> = {}): RecordedDrop {
  return {
    dropRecordId: null,
    category: 'equipment',
    itemKey: 'loose_control_machine_mark',
    itemName: '루즈 컨트롤 머신 마크',
    quantity: 1,
    ...overrides,
  }
}

function 항목(overrides: Partial<DropPriceEntry> = {}): DropPriceEntry {
  return {
    id: `ocid-1|${주간보스}|hard|${PERIOD}|0`,
    ocid: 'ocid-1',
    bossKey: 주간보스,
    bossName: 주간보스이름,
    difficulty: 'hard',
    periodKey: PERIOD,
    dropIndex: 0,
    defaultShare: { mode: 'even', partySize: 3, myShare: 2, sharesTotal: 3 },
    drop: 드롭(),
    ...overrides,
  }
}

function 그룹(entries: DropPriceEntry[]) {
  return [{ ocid: 'ocid-1', characterName: '지내우시', imageUrl: null, entries }]
}

function mockStores(options: { price?: Partial<PriceStore>; cycle?: 'weekly' | 'monthly'; periodKey?: string } = {}): void {
  mockRoute = {
    name: 'DropPrice',
    params: { cycle: options.cycle ?? 'weekly', periodKey: options.periodKey ?? PERIOD },
  }

  mockedPriceStore.mockReturnValue({
    status: 'ready',
    // 화면이 `읽은 기간` 과 `보는 기간` 을 대조하므로 기본값은 열린 기간과 같아야 한다.
    periodKey: options.periodKey ?? PERIOD,
    groups: 그룹([항목()]),
    load,
    savePrice,
    excludePrice,
    ...options.price,
  } as unknown as PriceStore)
}

beforeEach(() => {
  load.mockReset().mockResolvedValue(undefined)
  savePrice.mockReset().mockResolvedValue(undefined)
  excludePrice.mockReset().mockResolvedValue(undefined)
  mockShowError.mockReset()
  goBack.mockReset()
  mockedNavigation.mockReturnValue({ goBack } as unknown as ReturnType<typeof useScreenNavigation>)
  mockStores()
})

// ★ 회귀 가드. 헤더가 상단 안전영역만큼만 먹어야 드롭 기록 · 가격 두 하위 페이지의 제목 높이가
// 같다. 두 화면은 같은 진입점 줄에서 나란히 열린다.
describe('DropPriceScreen: 셸', () => {
  it('헤더가 상단 안전영역만큼만 먹는다. 여백을 더하지 않는다', async () => {
    const { getByTestId } = await renderOverlay(<DropPriceScreen />)

    expect(flattenStyle(getByTestId('page-header').props.style).paddingTop).toBe(
      테스트_안전영역.insets.top,
    )
  })
})

describe('DropPriceScreen: 기간을 이어받는다', () => {
  it('넘겨받은 주를 그대로 연다', async () => {
    await renderOverlay(<DropPriceScreen />)

    expect(load).toHaveBeenCalledWith(PERIOD)
  })

  // today 타일이 기간을 안 넘긴다. 보스 수익 스토어의 보는 기간은 계산해 둔 날짜 글자라, 보스 수익
  // 화면이 없을 때는 낡아 있을 수 있다(수요일 밤에 백그라운드로 두고 목요일에 돌아온 경우).
  it('넘겨받은 기간이 없으면 스토어에 남은 기간이 아니라 열리는 순간의 주간 · 이번 주로 연다', async () => {
    const currentWeekKey = getCurrentBossProfitPeriod('weekly', new Date()).periodKey
    mockStores({ periodKey: currentWeekKey })
    mockRoute = { name: 'DropPrice' }
    mockedProfitStore.mockReturnValue({
      tab: 'monthly',
      periodKey: '2026-08',
    } as unknown as ReturnType<typeof useBossProfitStore>)

    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    expect(load).toHaveBeenCalledTimes(1)
    expect(load).toHaveBeenCalledWith(currentWeekKey)
    // 주 단위로 열렸다. 달 단위면 이전 기간이 `YYYY-MM` 이다.
    await act(async () => {
      fireEvent.press(getByLabelText('이전 기간'))
    })
    expect(load).toHaveBeenLastCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })

  // 주 단위로만 열면 월간 보스 드롭에 닿을 길이 없다. 그 기록의 `period_key` 는 `YYYY-MM` 이라
  // 어느 주차 조회에도 안 걸린다.
  it('월간을 넘겨받으면 그 달을 연다', async () => {
    mockStores({ cycle: 'monthly', periodKey: '2026-08' })
    await renderOverlay(<DropPriceScreen />)

    expect(load).toHaveBeenCalledWith('2026-08')
  })

  it('월간으로 열면 기간 이동도 달 단위다', async () => {
    mockStores({ cycle: 'monthly', periodKey: '2026-08' })
    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('이전 기간'))
    })

    expect(load).toHaveBeenCalledWith('2026-07')
  })

  it('월간으로 열면 문구도 달로 말한다', async () => {
    mockStores({ cycle: 'monthly', periodKey: '2026-08', price: { groups: [] } })
    const { getByText } = await renderOverlay(<DropPriceScreen />)

    expect(getByText('이 달에 기록된 아이템이 없습니다')).toBeTruthy()
  })

  // 이 스토어는 화면을 떠나도 살아 있어 지난번 기간의 `ready` 를 그대로 든다. 읽기를 거는
  // 효과는 첫 렌더 뒤에 도므로, 안 가르면 기록이 있는데도 빈 상태가 한 프레임 번쩍인다.
  it('아직 이 기간을 안 읽었으면 빈 상태가 아니라 불러오는 중이다', async () => {
    mockStores({ periodKey: '2026-08-06', price: { periodKey: '2026-07-30', groups: [] } })
    const { getByTestId, queryByText } = await renderOverlay(<DropPriceScreen />)

    expect(getByTestId('loading-state')).toBeTruthy()
    expect(queryByText('이 주에 기록된 아이템이 없습니다')).toBeNull()
  })

  it('그 기간을 읽고 나서야 빈 상태가 선다', async () => {
    mockStores({ periodKey: '2026-08-06', price: { periodKey: '2026-08-06', groups: [] } })
    const { getByText } = await renderOverlay(<DropPriceScreen />)

    expect(getByText('이 주에 기록된 아이템이 없습니다')).toBeTruthy()
  })

  it('더 갈 수 없는 과거에서는 이전 기간 버튼이 잠긴다', async () => {
    mockStores({ periodKey: '2025-01-02' })
    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    expect(getByLabelText('이전 기간').props.accessibilityState.disabled).toBe(true)
  })
})

describe('DropPriceScreen: 값 매기기', () => {
  it('행을 탭하면 그 기록을 들고 키패드가 열리고, 저장하면 스토어로 간다', async () => {
    const { getByLabelText, getByTestId, getByText } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })
    // 행을 누르면 카드가 곧장 뜬다. 가운데 있던 가격 입력 시트는 걷혔다.
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100000000')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(savePrice).toHaveBeenCalledWith(
      expect.objectContaining({ bossKey: 주간보스 }),
      100_000_000,
      // 합이 그 행의 파티원 수인 균등. 내 비율 1 이라 값이 지금과 같다.
      { mode: 'even', partySize: 3, myShare: 2, sharesTotal: 3 },
      // 새로 매긴 가격은 판매 · 분배 수수료가 자동이고 그 기간의 등급 요율이다.
      { saleFeePercent: 3, saleFeeAuto: true, splitFeePercent: 3, splitFeeAuto: true },
    )
    expect(getByText).toBeTruthy()
  })

  // 카드는 `기본` 으로 열린다. 내 몫이 `1 ÷ 인원` 이라 인원 하나만 받으면 된다.
  it('분배는 기본으로 열리고 인원이 그 행의 파티원 수다', async () => {
    const { getByLabelText, getByText, getByTestId, queryByTestId } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })
    expect(getByText('파티 인원')).toBeTruthy()
    expect(queryByTestId('input-card-share-percent')).toBeNull()

    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(savePrice).toHaveBeenCalledWith(
      expect.anything(),
      100,
      { mode: 'even', partySize: 3, myShare: 2, sharesTotal: 3 },
      expect.anything(),
    )
  })

  // DB 를 열 때마다 도는 백필이 가격 없는 드롭의 방식 칸도 `even` 으로 채운다. 그 값을 믿으면
  // 결정석 비율을 정해 둔 보스도 기본으로 열린다.
  it('값을 안 매긴 드롭은 분배 처음 값으로 연다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({
            defaultShare: { mode: 'ratio', partySize: 2, myShare: 3, sharesTotal: 4 },
          }),
        ]),
      },
    })
    const { getByLabelText, getByTestId } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })
    expect(getByTestId('input-card-share-percent')).toBeTruthy()
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(savePrice).toHaveBeenCalledWith(
      expect.anything(),
      100,
      { mode: 'ratio', partySize: 2, myShare: 3, sharesTotal: 4 },
      expect.anything(),
    )
  })

  // 0메소는 매긴 것이 아니다. 저장하면 앱은 매긴 것, 서버는 미입력으로 봐서 상태가 갈렸다.
  it('0 을 넣고 넘기면 저장하지 않는다', async () => {
    const { getByLabelText, getByTestId } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '0')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(savePrice).not.toHaveBeenCalled()
  })

  it('저장이 실패하면 토스트로 알린다. 조용히 삼키면 저장된 줄 알고 떠난다', async () => {
    savePrice.mockRejectedValue(new Error('쓰기 실패'))
    const { getByLabelText, getByTestId, getByText } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100000000')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(mockShowError).toHaveBeenCalledWith('가격을 저장하지 못했습니다')
    expect(getByText).toBeTruthy()
  })

  it('조회 실패는 빈 목록으로 위장하지 않는다', async () => {
    mockStores({ price: { status: 'failed', groups: [] } })
    const { getByText } = await renderOverlay(<DropPriceScreen />)

    expect(getByText('가격 기록을 불러오지 못했습니다')).toBeTruthy()
  })
})

// **미입력은 0원이 아니다**. 이 화면이 그 구분을 가장 직접적으로 보여주는 자리다.
describe('DropPriceScreen: 미입력 ≠ 0원', () => {
  it('미입력 행의 금액 자리에는 0 이 아니라 "입력" 이 선다', async () => {
    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    // **행 안으로 좁혀 묻는다**. 합계 두 자리(캐릭터 머리·요약 헤드라인)는 `0 메소` 가 맞다.
    // 아무것도 안 매겼으니 더한 값이 0인 것이고, 그것과 *"이 기록의 값을 모른다"* 는 다른 사실이다.
    const row = within(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    expect(row.getByText('입력')).toBeTruthy()
    expect(row.queryByText(/메소/)).toBeNull()
    expect(row.queryByText('0')).toBeNull()
  })

  // 가장 강한 반례. `priceMeso ?? 0` 계열로 그리면 여기서 금액이 샌다.
  it('priceMeso 는 있고 priceState 가 없는 기록은 여전히 미입력이고 합계를 안 움직인다', async () => {
    mockStores({
      price: { groups: 그룹([항목({ drop: 드롭({ priceMeso: 9_000_000_000 }) })]) },
    })
    const { getByLabelText, getAllByText, queryByText } = await renderOverlay(<DropPriceScreen />)

    expect(within(getByLabelText('루즈 컨트롤 머신 마크 가격 입력')).getByText('입력')).toBeTruthy()
    expect(queryByText('90억')).toBeNull()
    expect(queryByText(/9,000,000,000/)).toBeNull()
    // 캐릭터 합계와 요약 헤드라인 둘 다 0 이다. 값을 매기지 않았으므로 더할 것이 없다.
    expect(getAllByText('0 메소')).toHaveLength(2)
  })

  it('기록 안함은 미입력과 다른 얼굴이고 미입력 카운트에서 빠진다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({ drop: 드롭({ priceState: 'excluded' }) }),
          항목({ id: 'second', dropIndex: 1, drop: 드롭({ itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링' }) }),
        ]),
      },
    })
    const { getByText, getByTestId, getByLabelText } = await renderOverlay(<DropPriceScreen />)

    expect(within(getByLabelText('루즈 컨트롤 머신 마크 가격 입력')).getByText('기록 안함')).toBeTruthy()
    // 기록 안함은 **가격을 입력한 것이 아니다**. 요약의 `입력` 칸에서 빠진다.
    expect(within(getByTestId('drop-price-count-entered')).getByText('0건')).toBeTruthy()
    // 미입력 칸에서도 빠진다.
    expect(within(getByTestId('drop-price-count-unpriced')).getByText('1건')).toBeTruthy()
    expect(getByText('미입력 1건 이어서 입력')).toBeTruthy()
  })

  /**
   * **알약이 적는 것은 내 몫이다**(사용자 지정 2026-09-23). 판매 총액을 적으면 행을 더해도 위의
   * `이 주 아이템 수익` 이 안 나온다. 그 합계는 `dropPayoutMeso` 로 센다.
   */
  it('행 알약은 판매 총액이 아니라 내 몫을 적는다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({ drop: 드롭({ priceState: 'entered', priceMeso: 10_000_000_000, priceShare: 4, priceMyShare: 1 }) }),
        ]),
      },
    })
    const { getByText, queryByText } = await renderOverlay(<DropPriceScreen />)

    expect(getByText('25.0억')).toBeTruthy()
    expect(queryByText('100.0억')).toBeNull()
  })

  it('값을 매긴 행만 인원을 말한다. 미입력에 "1인" 이 서면 정해진 값처럼 읽힌다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({
            drop: 드롭({ priceState: 'entered', priceMeso: 1_200_000_000, priceShare: 3, priceSplitMode: 'even' }),
          }),
        ]),
      },
    })
    const { getByText, queryByText } = await renderOverlay(<DropPriceScreen />)

    expect(getByText(new RegExp(`${주간보스이름} · 3인`))).toBeTruthy()
    expect(queryByText(/1인$/)).toBeNull()
  })

  // 세 칸이 한 상태씩만 센다. 기록 안함이 입력으로, 0메소 직전값이 입력으로 새면 칸끼리 합이 어긋난다.
  it('요약 칸 셋은 입력 · 미입력 · 기록 안함을 서로 섞지 않고 센다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({ drop: 드롭({ priceState: 'entered', priceMeso: 100, priceShare: 1 }) }),
          항목({ id: 'second', dropIndex: 1, drop: 드롭({ itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링' }) }),
          항목({ id: 'third', dropIndex: 2, drop: 드롭({ itemKey: 'exceptional_hammer', itemName: '익셉셔널 해머', priceMeso: 9_000 }) }),
          항목({ id: 'fourth', dropIndex: 3, drop: 드롭({ itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링', priceState: 'excluded' }) }),
        ]),
      },
    })
    const { getByTestId } = await renderOverlay(<DropPriceScreen />)

    expect(within(getByTestId('drop-price-count-entered')).getByText('1건')).toBeTruthy()
    expect(within(getByTestId('drop-price-count-unpriced')).getByText('2건')).toBeTruthy()
    expect(within(getByTestId('drop-price-count-excluded')).getByText('1건')).toBeTruthy()
  })
})

describe('DropPriceScreen: 표시 규칙 정정 (2026-08-10)', () => {
  it('상자명은 쓰지 않는다. 이름이 길어 아이템명과 보스를 밀어냈다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({
            drop: 드롭({
              dropRecordId: null,
              category: 'consumable',
              itemKey: 'restraint_ring',
              itemName: '리스트레인트 링',
              boxOriginKey: 'red_boss_ring_box',
              boxOrigin: '홍옥의 보스 반지 상자',
              ringLevel: 3,
              priceState: 'entered',
              priceMeso: 1_200_000_000,
              priceShare: 3,
            }),
          }),
        ]),
      },
    })
    const { queryByText, getByText } = await renderOverlay(<DropPriceScreen />)

    expect(queryByText(/홍옥의 보스 반지 상자/)).toBeNull()
    expect(getByText('리스트레인트 링 3레벨')).toBeTruthy()
  })

  // 줄 이름은 key 로 찾은 지금 이름이다. key 가 없는 옛 기록만 적어 둔 이름으로 선다.
  it('key 로 찾은 이름을 쓰고, key 가 없는 옛 기록은 적어 둔 이름을 쓴다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목({ drop: 드롭({ itemName: '옛 이름' }) }),
          항목({ id: 'legacy', dropIndex: 1, drop: 드롭({ itemKey: null, itemName: '익셉셔널 해머' }) }),
        ]),
      },
    })
    const { getByLabelText, queryByLabelText } = await renderOverlay(<DropPriceScreen />)

    expect(getByLabelText('루즈 컨트롤 머신 마크 가격 입력')).toBeTruthy()
    expect(queryByLabelText('옛 이름 가격 입력')).toBeNull()
    expect(getByLabelText('익셉셔널 해머 가격 입력')).toBeTruthy()
  })
})

// **스킵과 기록 안함은 다른 일이다**.
//   기록 안함 = "값을 매길 만하지 않다"는 결정 → 저장한다(미입력에서 빠진다)
//   스킵 = "아직 안 팔렸다, 팔리면 넣겠다" → **아무것도 저장하지 않고** 미입력에 머문다
describe('DropPriceScreen: 순차 입력', () => {
  it('"기록 안함" 은 결정을 저장한다', async () => {
    const { getByLabelText, getByTestId } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-exclude'))
    })

    expect(excludePrice).toHaveBeenCalledWith(expect.objectContaining({ bossKey: 주간보스 }))
  })

  it('단건 편집에는 이전이 없고 버튼이 닫기다', async () => {
    const { getByLabelText, getByText, queryByTestId } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크 가격 입력'))
    })

    expect(queryByTestId('input-card-prev')).toBeNull()
    expect(getByText('닫기')).toBeTruthy()
  })

  it('빈 칸으로 넘기면 아무것도 저장하지 않고 다음 건으로만 간다', async () => {
    mockStores({
      price: {
        groups: 그룹([
          항목(),
          항목({ id: 'second', dropIndex: 1, drop: 드롭({ itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링' }) }),
        ]),
      },
    })
    const { getByText, getByTestId } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByText('미입력 2건 이어서 입력'))
    })
    expect(getByText('다음(2/2)')).toBeTruthy()

    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(excludePrice).not.toHaveBeenCalled()
    expect(savePrice).not.toHaveBeenCalled()
    // 다음 건으로 넘어갔다. 목록에도 같은 이름이 있으므로 카드의 머리로 좁힌다.
    expect(getByTestId('input-card-label').props.children[0]).toBe('가디언 엔젤 링')
    // 마지막 자리라 세는 말을 하고, 이전이 첫 자리를 가리킨다.
    expect(getByText('0개 입력 완료')).toBeTruthy()
    expect(getByText('이전(1/2)')).toBeTruthy()
  })

  // 저장은 서버 답을 기다린다. 카드가 먼저 닫히면 그동안 카드와 키보드가 사라졌다 다시 뜨고, 실패했을 때 친 값이 사라진다.
  describe('서버 답을 기다리는 저장', () => {
    const 두건 = () =>
      mockStores({
        price: {
          groups: 그룹([
            항목(),
            항목({ id: 'second', dropIndex: 1, drop: 드롭({ itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링' }) }),
          ]),
        },
      })

    async function 첫건에값을친카드() {
      두건()
      const view = await renderOverlay(<DropPriceScreen />)
      await act(async () => {
        fireEvent.press(view.getByText('미입력 2건 이어서 입력'))
      })
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '100000000')
      })
      return view
    }

    it('답이 올 때까지 그 건의 카드를 연 채 누른 버튼에 스피너를 그리고, 받은 뒤에 다음 건으로 간다', async () => {
      let release: () => void = () => undefined
      savePrice.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
      const view = await 첫건에값을친카드()

      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })

      expect(view.getByTestId('input-card-confirm-busy')).toBeTruthy()
      expect(view.getByTestId('input-card-label').props.children[0]).toBe('루즈 컨트롤 머신 마크')

      await act(async () => release())

      expect(view.getByTestId('input-card-label').props.children[0]).toBe('가디언 엔젤 링')
      expect(view.queryByTestId('input-card-confirm-busy')).toBeNull()
    })

    it('서버가 받지 않으면 그 건의 카드가 친 값을 든 채 남는다', async () => {
      savePrice.mockRejectedValue(new ManualSaveError('failed'))
      const view = await 첫건에값을친카드()

      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })

      expect(view.getByTestId('input-card-label').props.children[0]).toBe('루즈 컨트롤 머신 마크')
      expect(view.getByTestId('input-card-value').props.value).toBe('100,000,000')
      expect(mockShowError).toHaveBeenCalledWith('가격을 저장하지 못했습니다')
    })

    // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
    it('다른 기기 때문에 거절되면 문구 없이 카드를 닫는다', async () => {
      savePrice.mockRejectedValue(new ManualSaveError('rejected', 'record_deleted'))
      const view = await 첫건에값을친카드()

      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })

      expect(view.queryByTestId('input-card')).toBeNull()
      expect(mockShowError).not.toHaveBeenCalled()
    })

    it('`기록 안함` 도 답이 올 때까지 그 버튼에 스피너를 그리고, 받은 뒤에 다음 건으로 간다', async () => {
      let release: () => void = () => undefined
      excludePrice.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
      const view = await 첫건에값을친카드()

      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-exclude'))
      })

      expect(view.getByTestId('input-card-exclude-busy')).toBeTruthy()

      await act(async () => release())

      expect(view.getByTestId('input-card-label').props.children[0]).toBe('가디언 엔젤 링')
    })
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

  it('‹ › 에 한 번씩 난다', async () => {
    mockStores({ periodKey: '2026-07-30' })
    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('이전 기간'))
    })
    expect(tap).toHaveBeenCalledTimes(1)

    await act(async () => {
      fireEvent.press(getByLabelText('다음 기간'))
    })
    expect(tap).toHaveBeenCalledTimes(2)
  })

  // 조회 한도 바닥에서는 `이전 기간` 이 꺼져 있다. 꺼진 버튼은 누름 자체가 안 들어간다.
  it('끝 기간의 꺼진 화살표에는 안 난다', async () => {
    mockStores({ periodKey: '2025-01-02' })
    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('이전 기간'))
    })

    expect(tap).not.toHaveBeenCalled()
  })

  // 페이지 뒤로는 `BackButton` 이 든다. 이 화면이 그것을 실제로 쓰고 있는지를 함께 본다.
  it('뒤로에도 난다', async () => {
    const { getByLabelText } = await renderOverlay(<DropPriceScreen />)

    await act(async () => {
      fireEvent.press(getByLabelText('뒤로'))
    })

    expect(tap).toHaveBeenCalledTimes(1)
  })
})

describe('태블릿', () => {
  it.each([
    ['세로', 820, 1180],
    ['가로', 1180, 820],
  ])('%s: 기록 줄이 두 열이고 차례는 왼쪽에서 오른쪽이다', async (_name, width, height) => {
    const size = jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
    mockStores({
      price: {
        groups: 그룹([0, 1, 2].map((index) => 항목({ id: `entry-${index}`, dropIndex: index, drop: 드롭({ ringLevel: index + 1 }) }))),
      },
    })
    const { getAllByTestId } = await renderOverlay(<DropPriceScreen />)
    size.mockRestore()

    const cells = getAllByTestId('drop-price-entries-cell')
    expect(cells.map(columnsOf)).toEqual([2, 2, 2])
    expect(cells.map((cell) => within(cell).getByText(/레벨$/).props.children.at(-1))).toEqual([' 1레벨', ' 2레벨', ' 3레벨'])
  })
})
