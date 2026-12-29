// MASPI 목록 화면. 값은 서버가 계산해 준 것이고, 화면은 장비 · 소비를 바꿔 기준가 차례로 적는다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { useMarketItem, useMarketItems, useMaspi } from '@maple-routine/core/features/market/query'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import type { MarketEntry, MarketItemResponse, MarketItemsResponse } from '@maple-routine/core/server/market'
import { MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'
import { MaspiScreen } from '../MaspiScreen'

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
jest.mock('@maple-routine/core/features/market/query', () => ({
  useMaspi: jest.fn(),
  useMarketItems: jest.fn(),
  useMarketItem: jest.fn(),
}))

const navigate = jest.fn()

function 시세(부분: Partial<MarketEntry>): MarketEntry {
  return {
    itemKey: 'restraint_ring_lv4',
    price: 3_300_000_000,
    changePct: 0.3,
    low: 3_200_000_000,
    high: 3_400_000_000,
    grade: 'many',
    spark: [3_250_000_000, 3_300_000_000],
    ...부분,
  }
}

function 목록(consumable: MarketEntry[]): MarketItemsResponse {
  return {
    date: '2026-11-15',
    // 서버는 판 사람 수 차례로 준다. 화면은 기준가가 높은 차례로 다시 세운다.
    equipment: [시세({ itemKey: 'brand_new_item', price: 100_000_000, changePct: null, low: null, high: null }), 시세({})],
    consumable,
  }
}

beforeEach(() => {
  jest.mocked(useScreenNavigation).mockReturnValue({ navigate, goBack: jest.fn() } as unknown as ReturnType<typeof useScreenNavigation>)
  jest.mocked(useMaspi).mockReturnValue({ date: '2026-11-15', close: 9119, change: -24.82, series: [] })
  jest.mocked(useMarketItems).mockReturnValue(목록([시세({ itemKey: 'life_whetstone', price: 433_333_333 })]))
})

afterEach(() => {
  jest.clearAllMocks()
})

async function press(element: Parameters<typeof fireEvent.press>[0]): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

describe('MaspiScreen', () => {
  it('머리의 제목 `MASPI` 옆에 `beta` 배지가 선다', async () => {
    const view = await renderOverlay(<MaspiScreen />)

    expect(within(view.getByTestId('page-header')).getByText('beta')).toBeTruthy()
  })

  it('MASPI 카드에 종가와 부호 붙은 전일 대비를 적고, 머리 아래 줄에 값의 날짜를 적는다', async () => {
    const view = await renderOverlay(<MaspiScreen />)

    expect(view.getByTestId('maspi-card-close')).toHaveTextContent('9,119.00')
    expect(view.getByTestId('maspi-card-change')).toHaveTextContent('-24.82')
    expect(view.getByText('11/15 기준')).toBeTruthy()
  })

  it('장비는 기준가가 높은 차례로 이름 · 기준가 · 전일 대비 · 범위를 적고, 앱이 모르는 아이템은 key 를 이름 자리에 적는다. 범위가 없는 줄은 `범위 -` 다', async () => {
    const view = await renderOverlay(<MaspiScreen />)

    const rows = view.getAllByTestId(/^market-row-/).map((row) => row.props.testID as string)
    expect(rows).toEqual(['market-row-restraint_ring_lv4', 'market-row-brand_new_item'])
    expect(view.getByText('리스트레인트 링 4레벨')).toBeTruthy()
    expect(view.getByText('33억')).toBeTruthy()
    expect(view.getByText('+0.3%')).toBeTruthy()
    expect(view.getByText('범위 32억 ~ 34억')).toBeTruthy()
    expect(view.getByText('brand_new_item')).toBeTruthy()
    expect(view.getByText('0.0%')).toBeTruthy()
    expect(view.getByText('범위 -')).toBeTruthy()
  })

  it('소비에 신뢰 시세가 없으면 빈 상태 카드다', async () => {
    jest.mocked(useMarketItems).mockReturnValue(목록([]))
    const view = await renderOverlay(<MaspiScreen />)

    await press(view.getByLabelText('소비'))

    expect(view.getByText(MARKET_EMPTY_TITLE)).toBeTruthy()
  })

  it('줄을 누르면 상세를 민다. 반지는 레벨 줄의 key 로 연다', async () => {
    const view = await renderOverlay(<MaspiScreen />)

    await press(view.getByTestId('market-row-restraint_ring_lv4'))
    expect(navigate).toHaveBeenLastCalledWith('UtilityMaspiItem', { itemKey: 'restraint_ring_lv4' })

    await press(view.getByLabelText('소비'))
    await press(view.getByTestId('market-row-life_whetstone'))
    expect(navigate).toHaveBeenLastCalledWith('UtilityMaspiItem', { itemKey: 'life_whetstone' })
  })
})

describe('MaspiScreen 태블릿', () => {
  function 상세(itemKey: string, price: number): MarketItemResponse {
    return {
      date: '2026-11-15',
      itemKey,
      price,
      changePct: 0.3,
      low: price - 100_000_000,
      high: price + 100_000_000,
      grade: 'normal',
      series: [
        { date: '2026-11-14', price, low: null, high: null },
        { date: '2026-11-15', price, low: null, high: null },
      ],
    }
  }

  beforeEach(() => {
    jest.mocked(useMarketItem).mockImplementation((itemKey) =>
      itemKey === null ? undefined : 상세(itemKey, itemKey === 'brand_new_item' ? 100_000_000 : 3_300_000_000),
    )
    창(820, 1180)
  })

  const 폰 = Dimensions.get('window')

  // `Dimensions.set` 은 다음 테스트까지 남아 폰 크기로 되돌린다.
  afterEach(async () => {
    jest.restoreAllMocks()
    await act(async () => {
      Dimensions.set({ window: 폰 })
    })
  })

  function 창(width: number, height: number): void {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
  }

  /** 그려진 채로 창을 바꾼다. 훅은 알림을 받은 뒤 `Dimensions.get` 도 다시 읽는다 */
  async function 창_바꾸기(width: number, height: number): Promise<void> {
    창(width, height)
    await act(async () => {
      Dimensions.set({ window: { ...폰, width, height } })
    })
  }

  it('목록 옆에 상세가 서고, 처음에는 목록의 첫 줄이다', async () => {
    const view = await renderOverlay(<MaspiScreen />)
    const detail = within(view.getByTestId('maspi-detail'))

    expect(detail.getByText('리스트레인트 링 4레벨')).toBeTruthy()
    expect(detail.getByTestId('maspi-item-price')).toHaveTextContent('33억')
    expect(view.getByTestId('market-row-restraint_ring_lv4').props.accessibilityState?.selected).toBe(true)
    expect(view.getByTestId('market-row-brand_new_item').props.accessibilityState?.selected).toBe(false)
  })

  it('줄을 누르면 화면을 밀지 않고 상세가 그 아이템으로 바뀐다. 고른 기간은 남는다', async () => {
    const view = await renderOverlay(<MaspiScreen />)

    await press(view.getByLabelText('1년'))
    await press(view.getByTestId('market-row-brand_new_item'))

    expect(navigate).not.toHaveBeenCalled()
    expect(within(view.getByTestId('maspi-detail')).getByTestId('maspi-item-price')).toHaveTextContent('1억')
    expect(view.getByLabelText('1년').props.accessibilityState?.selected).toBe(true)
    expect(view.getByTestId('market-row-brand_new_item').props.accessibilityState?.selected).toBe(true)
  })

  it('소비로 바꾸면 소비 목록의 첫 줄이고, 소비가 비었으면 상세를 비운다', async () => {
    const view = await renderOverlay(<MaspiScreen />)

    await press(view.getByLabelText('소비'))
    expect(jest.mocked(useMarketItem)).toHaveBeenLastCalledWith('life_whetstone')

    jest.mocked(useMarketItems).mockReturnValue(목록([]))
    await press(view.getByLabelText('장비'))
    await press(view.getByLabelText('소비'))
    expect(view.getByTestId('maspi-detail').children).toHaveLength(0)
  })

  it('목록 열은 세로가 320, 가로가 400 이다', async () => {
    const 세로 = await renderOverlay(<MaspiScreen />)
    expect(flattenStyle(세로.getByTestId('maspi-list').props.style).width).toBe(320)

    창(1180, 820)
    const 가로 = await renderOverlay(<MaspiScreen />)
    expect(flattenStyle(가로.getByTestId('maspi-list').props.style).width).toBe(400)
  })

  // 폭 600 의 태블릿은 상세에 남는 폭이 216 이라 기간 글자가 세로로 접힌다.
  it('상세에 315 가 남지 않는 폭이면 폰처럼 목록만 서고 줄이 상세 화면을 민다', async () => {
    창(698, 1100)
    const 좁은_세로 = await renderOverlay(<MaspiScreen />)
    expect(좁은_세로.queryByTestId('maspi-detail')).toBeNull()
    await press(좁은_세로.getByTestId('market-row-brand_new_item'))
    expect(navigate).toHaveBeenLastCalledWith('UtilityMaspiItem', { itemKey: 'brand_new_item' })

    창(699, 1100)
    const 세로 = await renderOverlay(<MaspiScreen />)
    expect(세로.getByTestId('maspi-detail')).toBeTruthy()
  })

  // 접는 폰을 접으면 목록만 남는다. 펴면 고른 줄의 상세가 다시 선다.
  it('폰 폭이 되면 상세가 사라지고 줄이 상세 화면을 민다. 다시 펴면 고른 줄이 남아 있다', async () => {
    const view = await renderOverlay(<MaspiScreen />)
    await press(view.getByTestId('market-row-brand_new_item'))

    await 창_바꾸기(폰.width, 폰.height)
    expect(view.queryByTestId('maspi-detail')).toBeNull()
    await press(view.getByTestId('market-row-restraint_ring_lv4'))
    expect(navigate).toHaveBeenLastCalledWith('UtilityMaspiItem', { itemKey: 'restraint_ring_lv4' })

    await 창_바꾸기(820, 1180)
    expect(within(view.getByTestId('maspi-detail')).getByTestId('maspi-item-price')).toHaveTextContent('1억')
  })
})
