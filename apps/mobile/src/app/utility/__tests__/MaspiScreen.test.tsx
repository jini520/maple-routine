// MASPI 목록 화면. 값은 서버가 계산해 준 것이고, 화면은 장비 · 소비를 바꿔 기준가 차례로 적는다.
import { act, fireEvent, within } from '@testing-library/react-native'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useMarketItems, useMaspi } from '@maple-routine/core/features/market/query'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import type { MarketEntry, MarketItemsResponse } from '@maple-routine/core/server/market'
import { MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'
import { MaspiScreen } from '../MaspiScreen'

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
jest.mock('@maple-routine/core/features/market/query', () => ({ useMaspi: jest.fn(), useMarketItems: jest.fn() }))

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
