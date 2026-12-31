/** 기록 시작일을 묻는 세 자리. 온보딩 마지막 단계 · 업데이트 뒤 today 위 창 · 설정 창이 같은 날짜 줄로 고른다. */
import { act, fireEvent, within } from '@testing-library/react-native'

jest.mock('../../../hooks/useScreenNavigation', () => ({
  useScreenNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}))
jest.mock('@maple-routine/core/lib/scheduler/reset-clock', () => ({
  ...jest.requireActual('@maple-routine/core/lib/scheduler/reset-clock'),
  getCurrentKstDateKey: () => '2026-09-22',
}))
jest.mock('@maple-routine/core/storage/data-start-date', () => ({
  ...jest.requireActual('@maple-routine/core/storage/data-start-date'),
  getEarliestHandEntries: jest.fn(),
}))

jest.mock('@maple-routine/core/storage/server-sync-scope', () => ({
  ...jest.requireActual('@maple-routine/core/storage/server-sync-scope'),
  getServerSyncScope: jest.fn(async () => null),
}))
jest.mock('@maple-routine/core/features/server-sync/record-summary', () => ({ fetchRecordSummary: jest.fn() }))

import { fetchRecordSummary } from '@maple-routine/core/features/server-sync/record-summary'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { getServerSyncScope } from '@maple-routine/core/storage/server-sync-scope'
import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useServerPullStore } from '@maple-routine/core/features/server-sync/pulled'
import { getEarliestHandEntries } from '@maple-routine/core/storage/data-start-date'
import { DataStartDateHost } from '../DataStartDateHost'
import { DataStartDateModal } from '../DataStartDateModal'
import { DataStartDateScreen } from '../DataStartDateScreen'

/** 오늘(2026-09-22)의 18개월 하한. 2025년 3월 1일이 든 리셋 주의 목요일(2025-02-27)이고, 달력이 그 달로 열린다 */
const FLOOR = historyFloorDateKey('2026-09-22')

let apply: jest.Mock
let evaluateAsk: jest.Mock

beforeEach(() => {
  jest.mocked(getEarliestHandEntries).mockResolvedValue({ cashbookDateKey: null, bossDateKey: null })
  apply = jest.fn(async () => {})
  evaluateAsk = jest.fn(async () => {})
  useDataStartDateStore.setState({ startDateKey: null, asking: false, apply, evaluateAsk })
  useMvpAskStore.setState({ ask: null, accounts: [] })
  useServerPullStore.setState({ pulledToEnd: false })
})

/** 날짜 줄을 눌러 달력에서 고른 날을 확인한다. 업데이트 뒤 창의 버튼도 `확인` 이라 달력 안에서 찾는다. */
async function 고르기(view: Awaited<ReturnType<typeof renderOverlay>>, dateKey: string): Promise<void> {
  await fireEvent.press(view.getByLabelText('기록 시작일 고르기'))
  const calendar = within(view.getByTestId('calendar-popover'))
  await fireEvent.press(calendar.getByLabelText(dateKey))
  await fireEvent.press(calendar.getByRole('button', { name: '확인' }))
}

describe('DataStartDateScreen', () => {
  it('기본값은 18개월 하한이고, 시작하기는 고른 날로 온보딩을 끝낸다', async () => {
    const finishDataStartOnboarding = jest.fn(async () => {})
    useAppEntryStore.setState({ stage: 'dataStartDate', finishDataStartOnboarding })
    const view = await renderOverlay(<DataStartDateScreen />)

    expect(view.getByText('기록을 시작할 날짜를 골라 주세요')).toBeTruthy()
    expect(view.getByTestId('data-start-date-value')).toHaveTextContent(`${FLOOR.slice(0, 4)}년`, { exact: false })
    await 고르기(view, '2025-02-28')
    await fireEvent.press(view.getByRole('button', { name: '시작하기' }))

    expect(finishDataStartOnboarding).toHaveBeenCalledWith('2025-02-28')
  })

  // 이번 주 목요일(9월 17일)과 가장 이른 손입력 가운데 이른 날 뒤는 고르지 못한다. 손입력이 하한의 날이면 하한 하나만 고른다.
  it('가장 이른 손입력의 날 뒤는 흐리게 막는다', async () => {
    jest.mocked(getEarliestHandEntries).mockResolvedValue({ cashbookDateKey: FLOOR, bossDateKey: null })
    useAppEntryStore.setState({ stage: 'dataStartDate' })
    const view = await renderOverlay(<DataStartDateScreen />)

    await fireEvent.press(view.getByLabelText('기록 시작일 고르기'))

    expect(view.getByLabelText('2025-02-27').props.accessibilityState?.disabled).toBe(false)
    expect(view.getByLabelText('2025-02-28').props.accessibilityState?.disabled).toBe(true)
  })
})

// 새로 로그인한 기기는 가장 이른 손입력을 서버에 묻는다. 여기서 막히면 앱을 시작할 수 없어 기본값으로는 넘어간다.
describe('서버에 묻지 못했을 때', () => {
  beforeEach(() => {
    jest.mocked(getServerSyncScope).mockResolvedValue({ from: '2026-09-17', weeks: [], whole: [] })
    jest.mocked(fetchRecordSummary).mockResolvedValue(null)
  })
  afterEach(() => {
    jest.mocked(getServerSyncScope).mockResolvedValue(null)
  })

  it('시작하기는 기본값으로 온보딩을 끝내고, 날짜 줄은 달력 대신 토스트이며 다시 물어 받으면 달력을 연다', async () => {
    const showError = jest.spyOn(useToastStore.getState(), 'showError').mockImplementation(() => undefined)
    const finishDataStartOnboarding = jest.fn(async () => {})
    useAppEntryStore.setState({ stage: 'dataStartDate', finishDataStartOnboarding })
    const view = await renderOverlay(<DataStartDateScreen />)

    await fireEvent.press(view.getByLabelText('기록 시작일 고르기'))
    expect(view.queryByTestId('calendar-popover')).toBeNull()
    expect(showError).toHaveBeenCalledWith('기록을 불러오지 못했습니다')

    await fireEvent.press(view.getByRole('button', { name: '시작하기' }))
    expect(finishDataStartOnboarding).toHaveBeenCalledWith(FLOOR)

    jest.mocked(fetchRecordSummary).mockResolvedValue({
      periods: {},
      counts: { bossClears: 0, bossDrops: 0, cashbookEntries: 0, enhancementDays: 0 },
      earliestHandEntries: { cashbookDate: null, bossDate: null },
    })
    await fireEvent.press(view.getByLabelText('기록 시작일 고르기'))
    expect(view.getByTestId('calendar-popover')).toBeTruthy()
    showError.mockRestore()
  })
})

describe('DataStartDateHost', () => {
  it('서버를 끝까지 받은 뒤에만 물을지 잰다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    await renderOverlay(<DataStartDateHost />)
    expect(evaluateAsk).not.toHaveBeenCalled()

    await act(async () => {
      useServerPullStore.setState({ pulledToEnd: true })
    })

    expect(evaluateAsk).toHaveBeenCalled()
  })

  it('물을 때 창이 서고, 확인은 고른 날을 적는다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    useDataStartDateStore.setState({ asking: true })
    const view = await renderOverlay(<DataStartDateHost />)

    expect(view.getByText('기록을 시작할 날짜를 골라 주세요')).toBeTruthy()
    await 고르기(view, '2025-02-28')
    await fireEvent.press(view.getByRole('button', { name: '확인' }))

    expect(apply).toHaveBeenCalledWith('2025-02-28', expect.any(Date))
  })

  it('MVP 등급을 묻는 창이 서 있으면 그 뒤에 선다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    useDataStartDateStore.setState({ asking: true })
    useMvpAskStore.setState({ ask: { kind: 'select', accountIds: ['A'], bulk: false } })
    const view = await renderOverlay(<DataStartDateHost />)

    expect(view.queryByText('기록을 시작할 날짜를 골라 주세요')).toBeNull()
  })

  it('업데이트 완료 안내가 서 있으면 그 안내를 닫은 뒤에 뜬다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    useDataStartDateStore.setState({ asking: true })
    useLiveUpdateStore.setState({ justUpdated: true })
    const view = await renderOverlay(<DataStartDateHost />)
    expect(view.queryByText('기록을 시작할 날짜를 골라 주세요')).toBeNull()

    await act(async () => useLiveUpdateStore.getState().dismissUpdated())
    expect(view.getByText('기록을 시작할 날짜를 골라 주세요')).toBeTruthy()
  })
})

describe('DataStartDateModal', () => {
  it('지금 시작일과 같으면 적용이 꺼지고, 바꾸면 적고 닫는다', async () => {
    useDataStartDateStore.setState({ startDateKey: '2026-09-03' })
    const onClose = jest.fn()
    const view = await renderOverlay(<DataStartDateModal onClose={onClose} />)

    expect(view.getByText('날짜를 늦추면 그 앞에 불러온 기록을 숨겨요. 지우지 않아서 다시 앞당기면 보여요.')).toBeTruthy()
    expect(view.getByRole('button', { name: '적용' }).props.accessibilityState?.disabled).toBe(true)
    await 고르기(view, '2026-09-10')
    await fireEvent.press(view.getByRole('button', { name: '적용' }))

    expect(apply).toHaveBeenCalledWith('2026-09-10', expect.any(Date))
    expect(onClose).toHaveBeenCalled()
  })
})
