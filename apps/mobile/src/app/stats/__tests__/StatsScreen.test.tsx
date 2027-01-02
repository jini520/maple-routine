import { Profiler, useState } from 'react'
import { Dimensions, Pressable } from 'react-native'
import { act, fireEvent, waitFor, within } from '@testing-library/react-native'

jest.mock('@maple-routine/core/features/stats/load', () => ({
  loadStatsImages: jest.fn().mockResolvedValue(new Map()),
  loadCumulativeStart: jest.fn().mockResolvedValue(null),
  saveCumulativeStart: jest.fn().mockResolvedValue(undefined),
}))
// 날짜별 줄은 쿼리가 든다. 화면은 그 결과만 받으므로 쿼리 쪽을 통째로 갈아 끼운다.
jest.mock('@maple-routine/core/features/cashbook/ledger-query', () => ({ useLedgerDays: jest.fn() }))
// 사냥 수입 카드의 보유 조각은 조각 장부 쿼리가 든다. 날짜별 줄과 같은 까닭으로 갈아 끼운다.
jest.mock('@maple-routine/core/features/stats/fragment-query', () => ({ useFragmentMoves: jest.fn() }))
// 머리 아래 `hh:mm:ss 기준` 은 회차 쿼리를 읽는다. 이 화면의 일이 아니라 비워 둔다.
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))
// 결산 안내 줄은 서버 쿼리를 본다. 줄 자체의 동작은 `SettlementBanner.test.tsx` 가 보고, 여기서는 선 자리와 둘째 줄만 본다.
jest.mock('@maple-routine/core/features/settlement/query', () => ({
  useSettlementBanner: jest.fn(() => ({ visible: false, dismiss: jest.fn() })),
}))

// 커밋마다 스켈레톤이 화면에 붙어 있었는지 적는다. 그리는 것은 진짜 스켈레톤이다.
let mockSkeletonMounted = false
jest.mock('../StatsSkeleton', () => {
  const { createElement, useLayoutEffect } = jest.requireActual<typeof import('react')>('react')
  const actual = jest.requireActual<typeof import('../StatsSkeleton')>('../StatsSkeleton')
  return {
    StatsSkeleton: () => {
      useLayoutEffect(() => {
        mockSkeletonMounted = true
        return () => {
          mockSkeletonMounted = false
        }
      }, [])
      return createElement(actual.StatsSkeleton)
    },
  }
})

const mockReload = jest.fn()
const mockRequestDateRange = jest.fn()
const mockRequestRecords = jest.fn()
let mockFailedRecords: string | null = null
let mockCollecting = false
let mockStatus: 'idle' | 'filling' | 'ready' = 'ready'
jest.mock('@maple-routine/core/features/ledger/useLedgerData', () => ({
  useLedgerData: () => ({
    status: mockStatus,
    collecting: mockCollecting,
    reload: mockReload,
    requestDateRange: mockRequestDateRange,
    requestRecords: mockRequestRecords,
    failedRecords: mockFailedRecords,
  }),
}))

import { leavePage } from '../../../components/__tests__/leave-page'
import { TestPage } from '../../../components/__tests__/TestPage'
import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { loadCumulativeStart } from '@maple-routine/core/features/stats/load'
import { useSettlementBanner } from '@maple-routine/core/features/settlement/query'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { apiWindowRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useRecordScopeStore } from '@maple-routine/core/features/server-sync/scope'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { StatsScreen } from '../StatsScreen'

const { useLedgerDays } = jest.requireMock('@maple-routine/core/features/cashbook/ledger-query') as { useLedgerDays: jest.Mock }
const { useFragmentMoves } = jest.requireMock('@maple-routine/core/features/stats/fragment-query') as { useFragmentMoves: jest.Mock }

const 지금 = Date.parse('2026-09-29T05:00:00Z')

function 수입(dateKey: string, meso: number): unknown {
  return {
    kind: 'income',
    characterName: '',
    record: {
      id: `i-${dateKey}-${meso}`, ocid: null, earnedOn: dateKey, category: 'etc', item: null, itemKey: null,
      mesoAmount: meso, pointAmount: null, pointPer100mMeso: null, cashAmount: null, quantity: null,
      itemKind: null, saleFeePercent: null, saleFeeMeso: null, saleFeeAuto: false, hunt: null,
      recordedAt: dateKey,
    },
  }
}

function 지출(dateKey: string, meso: number): unknown {
  return {
    kind: 'spend',
    characterName: '',
    record: {
      id: `s-${dateKey}-${meso}`, ocid: null, spentOn: dateKey, category: 'etc', item: null, itemKey: null,
      formItemKeys: null, itemKind: null, levelFrom: null, levelTo: null, quantity: null, mesoAmount: meso,
      tariffMeso: null, pointAmount: null, pointPer100mMeso: null, cashAmount: null,
      recordedAt: dateKey,
    },
  }
}

const 기록 = {
  '2026-09-18': [수입('2026-09-18', 100_000_000)],
  '2026-09-25': [수입('2026-09-25', 500_000_000), 지출('2026-09-25', 200_000_000)],
}

beforeEach(() => {
  useDataStartDateStore.setState({ startDateKey: null })
  installNoopNativePorts()
  jest.useFakeTimers({ now: 지금 })
  mockReload.mockReset().mockResolvedValue(undefined)
  mockRequestDateRange.mockReset()
  mockRequestRecords.mockReset()
  mockFailedRecords = null
  useRecordScopeStore.setState({ scope: null })
  mockCollecting = false
  mockStatus = 'ready'
  useLedgerDays.mockReset().mockReturnValue({ days: 기록, isFetching: false })
  useFragmentMoves.mockReset().mockReturnValue([])
})

afterEach(() => {
  jest.useRealTimers()
})

async function 그리기(): Promise<Awaited<ReturnType<typeof renderOverlay>>> {
  const view = await renderOverlay(<StatsScreen />)
  await act(async () => {
    await Promise.resolve()
  })
  return view
}

// 새로 로그인한 기기는 보는 기간의 기록을 서버에서 받은 뒤에 그린다.
describe('받지 않은 기간', () => {
  beforeEach(() => {
    useRecordScopeStore.setState({ scope: { from: '2026-09-24', weeks: [], whole: [] } })
  })

  it('받는 동안에는 값을 그리지 않는다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('stats-net')).toBeNull()
    expect(mockRequestRecords).toHaveBeenCalledWith(expect.objectContaining({ whole: ['cashbook'] }))
  })

  it('받지 못하면 실패를 말하고, 다시 시도하면 다시 받는다', async () => {
    await 그리기()
    mockFailedRecords = JSON.stringify(mockRequestRecords.mock.lastCall?.[0])
    mockRequestRecords.mockClear()

    const view = await 그리기()
    await act(async () => {
      fireEvent.press(view.getByText('다시 시도'))
    })

    expect(view.getByText('이 기간을 불러오지 못했습니다')).toBeTruthy()
    expect(mockRequestRecords).toHaveBeenCalledTimes(1)
  })
})

describe('StatsScreen', () => {
  it('순수익 카드는 그 기간의 수입 − 지출이다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('stats-summary-net').props.children.join('')).toContain('+3억')
  })

  // 두 도넛은 붙여 두고, 그 뒤에 수입을 사냥과 보스로 나눠 보는 카드를 잇는다
  it('사냥 수입 카드는 지출 내역과 보스별 수입 사이에 선다', async () => {
    const view = await 그리기()

    const cards = view.getAllByTestId(/^stats-(category-income|category-expense|hunt|bosses)$/)
    expect(cards.map((card) => card.props.testID)).toEqual([
      'stats-category-income',
      'stats-category-expense',
      'stats-hunt',
      'stats-bosses',
    ])
  })

  it('이전 기간으로 옮기면 지난 주의 합계가 선다', async () => {
    const view = await 그리기()

    await act(async () => {
      fireEvent.press(view.getByLabelText('이전 주'))
    })

    expect(view.getByTestId('stats-period-label').props.children).toBe('지난 주')
    expect(view.getByTestId('stats-summary-net').props.children.join('')).toContain('+1억')
  })

  it('월간으로 바꾸면 이번 달이다', async () => {
    const view = await 그리기()

    await act(async () => {
      fireEvent.press(view.getByLabelText('월간'))
    })

    expect(view.getByTestId('stats-period-label').props.children).toBe('이번 달')
  })

  it('페이지를 떠나면 이번 주로 돌아가고 누적 시작 날짜를 다시 읽는다', async () => {
    const view = await renderOverlay(<TestPage><StatsScreen /></TestPage>)
    await act(async () => {
      fireEvent.press(view.getByLabelText('월간'))
    })
    expect(view.getByTestId('stats-period-label').props.children).toBe('이번 달')
    jest.mocked(loadCumulativeStart).mockClear()

    await leavePage()

    expect(view.getByTestId('stats-period-label').props.children).toBe('이번 주')
    expect(loadCumulativeStart).toHaveBeenCalledTimes(1)
  })

  // 가계부와 같은 함수다. 범위가 같아야 두 화면을 오가도 `LedgerDataProvider` 가 회차를 다시 열지 않는다.
  it('LedgerDataProvider 에 가계부와 같은 범위를 요청한다', async () => {
    const view = await 그리기()
    expect(mockRequestDateRange).toHaveBeenLastCalledWith(apiWindowRange('2026-09', '2026-09-29'))

    // 같은 달 안의 주로 옮기면 창이 그대로다.
    await act(async () => {
      fireEvent.press(view.getByLabelText('이전 주'))
    })
    expect(mockRequestDateRange).toHaveBeenLastCalledWith(apiWindowRange('2026-09', '2026-09-29'))

    // 월간에서 석 달 전으로 가면 창이 그 달을 가운데 둔다.
    await act(async () => {
      fireEvent.press(view.getByLabelText('월간'))
    })
    for (let step = 0; step < 3; step += 1) {
      await act(async () => {
        fireEvent.press(view.getByLabelText('이전 달'))
      })
    }
    expect(mockRequestDateRange).toHaveBeenLastCalledWith(apiWindowRange('2026-06', '2026-09-29'))
  })

  // 누적 카드가 처음부터 더하므로 그 범위가 나머지 카드의 범위를 다 덮는다. 기간을 옮겨도 범위가 같아 쿼리가 하나다.
  it('날짜별 줄은 가장 이른 조회일부터 오늘까지 한 범위로 묻고, 기간을 옮겨도 그 범위다', async () => {
    const view = await 그리기()
    const 전기간 = { from: historyFloorDateKey('2026-09-29'), to: '2026-09-29' }
    expect(useLedgerDays).toHaveBeenLastCalledWith(전기간)

    await act(async () => {
      fireEvent.press(view.getByLabelText('이전 주'))
    })
    await act(async () => {
      fireEvent.press(view.getByLabelText('월간'))
    })

    const 물은범위 = new Set(useLedgerDays.mock.calls.map(([range]: [{ from: string; to: string }]) => `${range.from}~${range.to}`))
    expect([...물은범위]).toEqual([`${전기간.from}~${전기간.to}`])
  })

  // 기록 시작일이 2026-09-22(화)라 시작 주 목요일은 2026-09-17 이다. 그 앞의 보스 기록은 숨어서 보일 것이 없다.
  describe('기록 시작일', () => {
    beforeEach(() => {
      useDataStartDateStore.setState({ startDateKey: '2026-09-22' })
    })

    it('주간은 시작 주까지만 간다', async () => {
      const view = await 그리기()

      await act(async () => {
        fireEvent.press(view.getByLabelText('이전 주'))
      })

      expect(view.getByTestId('stats-period-label').props.children).toBe('지난 주')
      expect(view.getByLabelText('이전 주').props.accessibilityState?.disabled).toBe(true)
    })

    // 먼저 바꾸면 서버가 받지 않았을 때 카드는 새 날짜부터 더하는데 다음에 열면 옛 날짜로 돌아간다.
    it('누적 시작 날짜는 서버가 받은 뒤에 바뀌고, 받지 않으면 그대로다', async () => {
      const { saveCumulativeStart } = jest.requireMock('@maple-routine/core/features/stats/load') as { saveCumulativeStart: jest.Mock }
      const view = await 그리기()
      const 고르기 = async (dateKey: string): Promise<void> => {
        await fireEvent.press(view.getByTestId('stats-cumulative-start'))
        const calendar = within(view.getByTestId('calendar-popover'))
        await fireEvent.press(calendar.getByLabelText(dateKey))
        await fireEvent.press(calendar.getByRole('button', { name: '확인' }))
      }
      const 처음 = view.getByTestId('stats-cumulative-start').props.children as string

      saveCumulativeStart.mockRejectedValueOnce(new Error('서버가 받지 않음'))
      await 고르기('2026-09-22')

      await waitFor(() => expect(saveCumulativeStart).toHaveBeenCalledWith('2026-09-22'))
      expect(view.getByTestId('stats-cumulative-start').props.children).toBe(처음)

      await fireEvent.press(within(view.getByTestId('calendar-popover')).getByRole('button', { name: '확인' }))

      await waitFor(() => expect(view.getByTestId('stats-cumulative-start')).toHaveTextContent('9월 22일 (화)'))
    })

    it('기억한 누적 시작 날짜가 시작 주 목요일보다 이르면 그 목요일부터 보인다', async () => {
      jest.mocked(loadCumulativeStart).mockResolvedValueOnce('2026-09-01')
      const view = await 그리기()

      expect(view.getByTestId('stats-cumulative-start')).toHaveTextContent('9월 17일 (목)')
    })
  })

  // 읽기 전에 `0 메소` 를 그리면 기록이 없다는 말로 읽힌다. 기간 줄과 카드 제목은 그대로 선다.
  describe('불러오는 중', () => {
    const 제목들 = ['순수익', '추이', '캐릭터별', '수입 내역', '지출 내역', '사냥 수입', '보스별 수입', '누적 순수익']

    it('첫 읽기가 끝나기 전에는 카드 본문 자리에 스켈레톤이 선다', async () => {
      useLedgerDays.mockReturnValue({ days: null, isFetching: true })
      const view = await 그리기()

      expect(view.getByTestId('stats-skeleton')).toBeTruthy()
      expect(view.queryByTestId('stats-summary-net')).toBeNull()
      expect(view.getByTestId('stats-period-label').props.children).toBe('이번 주')
      for (const 제목 of 제목들) expect(view.getByText(제목)).toBeTruthy()
    })

    // 장부를 읽기 전에 보유 조각을 0 으로 그리면 조각이 없다는 말로 읽힌다
    it('조각 장부를 읽기 전에는 스켈레톤이다', async () => {
      useFragmentMoves.mockReturnValue(null)
      const view = await 그리기()

      expect(view.getByTestId('stats-skeleton')).toBeTruthy()
      expect(view.queryByTestId('stats-hunt')).toBeNull()
    })

    it('읽기가 끝나면 스켈레톤이 걷히고 값이 선다', async () => {
      const view = await 그리기()

      expect(view.queryByTestId('stats-skeleton')).toBeNull()
      expect(view.getByTestId('stats-summary-net')).toBeTruthy()
    })

    it('아직 안 받은 지난 날을 받는 동안(filling)에는 스켈레톤이다', async () => {
      mockStatus = 'filling'
      mockCollecting = true
      const view = await 그리기()

      expect(view.getByTestId('stats-skeleton')).toBeTruthy()
      expect(view.queryByTestId('stats-summary-net')).toBeNull()
    })

    // 이미 받아 둔 달로 옮겨도 `LedgerDataProvider` 는 회차를 돌려 `collecting` 을 켠다. 값은 18개월치를 이미 들고 있어
    // 그대로 맞다. 여기서 스켈레톤을 세우면 값이 먼저 섰다가 스켈레톤이 뒤늦게 덮는다.
    it('받아 둔 범위를 다시 도는 회차(collecting 만 참)에는 값을 그대로 둔다', async () => {
      mockCollecting = true
      const view = await 그리기()

      expect(view.queryByTestId('stats-skeleton')).toBeNull()
      expect(view.getByTestId('stats-summary-net')).toBeTruthy()
    })

    // 내용 카드를 그리는 렌더는 무거워서, 값이 들어온 렌더에서 함께 그리면 그 렌더가 끝날 때까지 하단바 탭이 기다린다.
    // 스켈레톤인 채로 먼저 커밋해 두면 내용 카드는 뒤의 렌더로 밀리고, React 는 그 렌더를 끊고 탭을 먼저 처리한다.
    describe('내용 카드로 바꾸는 렌더', () => {
      let 커밋: boolean[] = []

      function StatsWithCommits(): React.JSX.Element {
        const [, setTick] = useState(0)
        return (
          <>
            <Pressable testID="다시-그리기" onPress={() => setTick((tick) => tick + 1)} />
            <Profiler id="stats" onRender={() => 커밋.push(mockSkeletonMounted)}>
              <StatsScreen />
            </Profiler>
          </>
        )
      }

      async function 재며그리기(): Promise<Awaited<ReturnType<typeof renderOverlay>>> {
        const view = await renderOverlay(<StatsWithCommits />)
        await act(async () => {
          await Promise.resolve()
        })
        커밋 = []
        return view
      }

      it('값이 들어오면 스켈레톤인 채로 한 번 커밋하고 내용 카드는 그 뒤의 렌더에서 그린다', async () => {
        useLedgerDays.mockReturnValue({ days: null, isFetching: true })
        const view = await 재며그리기()
        expect(view.getByTestId('stats-skeleton')).toBeTruthy()

        useLedgerDays.mockReturnValue({ days: 기록, isFetching: false })
        await act(async () => {
          fireEvent.press(view.getByTestId('다시-그리기'))
        })

        expect(커밋[0]).toBe(true)
        expect(커밋.at(-1)).toBe(false)
        expect(view.queryByTestId('stats-skeleton')).toBeNull()
        expect(view.getByTestId('stats-summary-net')).toBeTruthy()
      })

      // 이쪽까지 미루면 모자란 값이 `0 메소` 로 한동안 보인다
      it('다시 읽기 시작하면(filling) 첫 커밋부터 스켈레톤이다', async () => {
        const view = await 재며그리기()
        expect(view.getByTestId('stats-summary-net')).toBeTruthy()

        mockStatus = 'filling'
        await act(async () => {
          fireEvent.press(view.getByTestId('다시-그리기'))
        })

        expect(커밋[0]).toBe(true)
        expect(view.getByTestId('stats-skeleton')).toBeTruthy()
      })
    })
  })
})

// 처치 날짜가 있는 기록만 읽는 화면이라 결산 중에는 오늘 잡은 보스가 빠진다. 그 말을 머리글 바로 아래 줄이 한다.
describe('결산 안내 줄', () => {
  // 모듈 목이라 돌려준 값이 케이스 사이로 샌다.
  beforeEach(() => {
    jest.mocked(useSettlementBanner).mockReturnValue({ visible: false, dismiss: jest.fn() })
  })

  it('결산 중이면 머리글 아래에 서고 둘째 줄이 보스 수입이 늦는다고 말한다', async () => {
    jest.mocked(useSettlementBanner).mockReturnValue({ visible: true, dismiss: jest.fn() })

    const view = await 그리기()

    expect(view.getByTestId('stats-settlement-banner')).toBeTruthy()
    expect(view.getByText('오늘 잡은 보스 수입은 결산이 끝난 뒤 반영됩니다.')).toBeTruthy()
  })
})

describe('StatsScreen 태블릿', () => {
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

  /** 그려진 채로 화면을 돌린다. 훅은 알림을 받은 뒤 `Dimensions.get` 도 다시 읽는다 */
  async function 돌리기(width: number, height: number): Promise<void> {
    창(width, height)
    await act(async () => {
      Dimensions.set({ window: { ...폰, width, height } })
    })
  }

  const 카드들 = /^stats-(summary|trend|characters|category-income|category-expense|hunt|bosses|cumulative)$/

  it.each([
    ['세로', 820, 1180, ['summary', 'trend', 'characters', 'category-income', 'category-expense', 'bosses', 'hunt', 'cumulative']],
    ['가로', 1180, 820, ['summary', 'trend', 'characters', 'category-income', 'bosses', 'category-expense', 'hunt', 'cumulative']],
  ])('%s의 카드 차례', async (_, width, height, order) => {
    창(width, height)
    const view = await 그리기()

    expect(view.getAllByTestId(카드들).map((card) => card.props.testID)).toEqual(order.map((id) => `stats-${id}`))
    expect(flattenStyle(view.getByTestId('stats-content').props.style).flexWrap).toBe('wrap')
  })

  // 값이 들어올 때 카드가 다른 자리로 옮겨 가면 안 된다.
  it.each([
    ['세로', 820, 1180],
    ['가로', 1180, 820],
  ])('%s의 스켈레톤은 내용 카드와 같은 차례와 폭으로 선다', async (_, width, height) => {
    창(width, height)
    const content = await 그리기()
    const 자리 = (view: typeof content, testID: RegExp) =>
      view.getAllByTestId(testID).map((card) => [card.props.testID.replace(/^stats-(card|skeleton)-/, ''), flattenStyle(card.props.style).width])
    const loaded = 자리(content, /^stats-card-/)

    useLedgerDays.mockReturnValue({ days: null, isFetching: true })
    const loading = await 그리기()
    expect(자리(loading, /^stats-skeleton-/)).toEqual(loaded)
  })

  it('화면을 돌려도 고른 막대와 보스별 보기가 남는다', async () => {
    창(820, 1180)
    const view = await 그리기()
    await act(async () => {
      fireEvent.press(within(view.getByTestId('stats-trend')).getAllByLabelText(/ 보기$/)[7])
    })
    await act(async () => {
      fireEvent.press(within(view.getByTestId('stats-bosses-head')).getByLabelText('보스별'))
    })
    const title = view.getByTestId('stats-trend-bubble-title').props.children

    await 돌리기(1180, 820)

    expect(view.getByTestId('stats-trend-bubble-title').props.children).toBe(title)
    expect(within(view.getByTestId('stats-bosses-head')).getByLabelText('보스별').props.accessibilityState?.selected).toBe(true)
  })

  it('기간을 받지 못하면 기간 줄 아래에 한 줄을 다 쓰는 실패 안내가 선다', async () => {
    창(820, 1180)
    useRecordScopeStore.setState({ scope: { from: '2026-09-24', weeks: [], whole: [] } })
    await 그리기()
    mockFailedRecords = JSON.stringify(mockRequestRecords.mock.lastCall?.[0])
    const view = await 그리기()

    expect(view.getByText('이 기간을 불러오지 못했습니다')).toBeTruthy()
    expect(flattenStyle(view.getByTestId('stats-failed').props.style).width).toBe(772)
  })
})
