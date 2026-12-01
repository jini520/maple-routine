// MASPI 상세 화면. 서버가 준 시세 하나를 머리 · 그래프 카드 · 범위와 거래 칸으로 나눠 적는다.
import { within } from '@testing-library/react-native'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useMarketItem } from '@maple-routine/core/features/market/query'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { MaspiItemScreen } from '../MaspiItemScreen'
import { MARKET_EMPTY_TITLE } from '@maple-routine/core/features/market/format'

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
jest.mock('@maple-routine/core/features/market/query', () => ({ useMarketItem: jest.fn() }))

const 열기 = { params: { itemKey: 'magic_eyepatch', world: 'general' } }

beforeEach(() => {
  jest.mocked(useScreenNavigation).mockReturnValue({ goBack: jest.fn() } as unknown as ReturnType<typeof useScreenNavigation>)
})

describe('MaspiItemScreen', () => {
  it('기준가 · 전일 대비 칩 · 범위 · 거래 등급을 적고, 처음 기간은 30일이다. 머리의 제목 옆에는 `beta` 배지가 선다', async () => {
    jest.mocked(useMarketItem).mockReturnValue({
      date: '2026-11-15',
      itemKey: 'magic_eyepatch',
      price: 2_600_000_000,
      changePct: -7.8,
      low: 2_500_000_000,
      high: 2_800_000_000,
      grade: 'normal',
      series: [
        { date: '2026-11-14', price: 2_820_000_000, low: 2_700_000_000, high: 2_840_000_000 },
        { date: '2026-11-15', price: 2_600_000_000, low: 2_500_000_000, high: 2_800_000_000 },
      ],
    })

    const view = await renderOverlay(<MaspiItemScreen route={열기} />)

    expect(jest.mocked(useMarketItem)).toHaveBeenCalledWith({ itemKey: 'magic_eyepatch', world: 'general' })
    expect(view.getByText('마력이 깃든 안대')).toBeTruthy()
    expect(view.getByTestId('maspi-item-price')).toHaveTextContent('26억')
    expect(view.getByText('전일 대비 -7.8%')).toBeTruthy()
    expect(view.getByText('25억 ~ 28억')).toBeTruthy()
    expect(view.getByText('보통')).toBeTruthy()
    expect(view.getByText('11/15 기준')).toBeTruthy()
    expect(view.getByLabelText('30일').props.accessibilityState?.selected).toBe(true)
    expect(within(view.getByTestId('page-header')).getByText('beta')).toBeTruthy()
  })

  it('7일 표가 모자라 마지막 날의 범위가 없으면 범위 칸이 `-` 다', async () => {
    jest.mocked(useMarketItem).mockReturnValue({
      date: '2026-11-15',
      itemKey: 'magic_eyepatch',
      price: 2_600_000_000,
      changePct: -7.8,
      low: null,
      high: null,
      grade: 'few',
      series: [
        { date: '2026-11-14', price: 2_820_000_000, low: 2_700_000_000, high: 2_840_000_000 },
        { date: '2026-11-15', price: 2_600_000_000, low: null, high: null },
      ],
    })

    const view = await renderOverlay(<MaspiItemScreen route={열기} />)

    expect(view.getByText('범위')).toBeTruthy()
    expect(view.getByText('-')).toBeTruthy()
  })

  it('반지는 레벨 줄의 key 로 열고, 머리의 이름은 원래 반지 이름 뒤에 레벨을 붙인다', async () => {
    jest.mocked(useMarketItem).mockReturnValue(null)

    const view = await renderOverlay(<MaspiItemScreen route={{ params: { itemKey: 'restraint_ring_lv4', world: 'general' } }} />)

    expect(jest.mocked(useMarketItem)).toHaveBeenCalledWith({ itemKey: 'restraint_ring_lv4', world: 'general' })
    expect(view.getByText('리스트레인트 링 4레벨')).toBeTruthy()
  })

  it('신뢰 시세가 아니게 됐으면 빈 상태 카드다', async () => {
    jest.mocked(useMarketItem).mockReturnValue(null)

    const view = await renderOverlay(<MaspiItemScreen route={열기} />)

    expect(view.getByText(MARKET_EMPTY_TITLE)).toBeTruthy()
  })
})
