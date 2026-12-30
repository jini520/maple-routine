/**
 * 새로 로그인한 기기의 가계부 · 통계. 받지 않은 달을 기기의 기록으로 그리면 기록이 없는 달로 보인다.
 */
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'

jest.mock('../../schedule-window/sync', () => ({ syncScheduleWindow: jest.fn(async () => undefined) }))
jest.mock('../../schedule-window/window', () => ({ planScheduleWindow: jest.fn(async () => ({ apiKey: 'key-1', jobs: [] })) }))
jest.mock('../../schedule-sync/schedule-query', () => ({
  refreshSchedules: jest.fn(async () => undefined),
  prefetchSchedules: jest.fn(async () => undefined),
  readTrackedOcids: jest.fn(async () => ['o1']),
}))
jest.mock('../../refresh/pull', () => ({ collectTodayEnhancement: jest.fn(async () => undefined) }))
jest.mock('../../enhancement-history/collect', () => ({
  collectEnhancementHistory: jest.fn(),
  collectEnhancementRefetches: jest.fn(async () => undefined),
  measureEnhancementHistory: jest.fn(),
}))
jest.mock('../../server-sync/fill', () => ({ fillRecords: jest.fn() }))

import type { RecordNeed, RecordScope } from '../../../lib/record-scope'
import { QuerySubscribedContext } from '../../query/subscription'
import { useRefreshProgress } from '../../refresh/progress'
import { useRecordScopeStore } from '../../server-sync/scope'
import { LedgerDataProvider } from '../LedgerDataProvider'
import { useLedgerData } from '../useLedgerData'
import { useLedgerRecords } from '../useLedgerRecords'

const { fillRecords: fillMock } = jest.requireMock('../../server-sync/fill') as Record<string, jest.Mock>
const { collectEnhancementHistory: collectMock, measureEnhancementHistory: sizeMock } = jest.requireMock(
  '../../enhancement-history/collect',
) as Record<string, jest.Mock>

const NEED: RecordNeed = { weeks: ['2026-12-03', '2026-12-10'], whole: ['cashbook'] }
const PARTIAL: RecordScope = { from: '2026-12-10', weeks: [], whole: [] }
const RECEIVED: RecordScope = { from: '2026-12-03', weeks: [], whole: ['cashbook'] }

function Probe(): React.JSX.Element {
  const ledger = useLedgerData()
  const records = useLedgerRecords(NEED)
  return (
    <>
      <Text testID="probe">{`${records.state}:${ledger.status}:${ledger.collecting ? '막음' : '안막음'}`}</Text>
      <Text testID="retry" onPress={records.retry}>
        다시 시도
      </Text>
      <Text testID="pull" onPress={() => void ledger.reload(['live', 'window', 'enhancement'])}>
        당김
      </Text>
    </>
  )
}

const 그리기 = async (visible = true) =>
  render(
    <LedgerDataProvider>
      <QuerySubscribedContext.Provider value={visible}>
        <Probe />
      </QuerySubscribedContext.Provider>
    </LedgerDataProvider>,
  )

/** 받기가 끝나는 때와 결과를 테스트가 정한다. */
function 받기를_붙잡는다(): { 끝낸다: () => Promise<void>; 실패한다: () => Promise<void> } {
  let resolve!: () => void
  let reject!: (error: Error) => void
  fillMock.mockImplementationOnce(
    () =>
      new Promise<void>((done, fail) => {
        resolve = done
        reject = fail
      }),
  )
  return {
    끝낸다: () =>
      act(async () => {
        useRecordScopeStore.setState({ scope: RECEIVED })
        resolve()
      }),
    실패한다: () => act(async () => reject(new Error('offline'))),
  }
}

beforeEach(() => {
  useRefreshProgress.getState().resetForTests()
  useRecordScopeStore.setState({ scope: PARTIAL })
  fillMock.mockReset().mockResolvedValue(undefined)
  collectMock.mockReset().mockResolvedValue(undefined)
  sizeMock.mockReset().mockResolvedValue({ total: 0, hasPast: false })
})

it('받지 않은 것만 받는다. 받는 동안 불러오는 창이 서고, 받은 뒤 그 주의 강화 기록까지 모으면 그린다', async () => {
  const fill = 받기를_붙잡는다()
  const view = await 그리기()

  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('loading:filling:막음'))
  expect(fillMock).toHaveBeenCalledTimes(1)
  expect(fillMock).toHaveBeenCalledWith({ weeks: ['2026-12-03'], whole: ['cashbook'] }, expect.any(Function))
  await waitFor(() => expect(collectMock).toHaveBeenCalledTimes(1))

  await fill.끝낸다()

  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('ready:ready:안막음'))
  expect(collectMock).toHaveBeenCalledTimes(2)
  expect(fillMock).toHaveBeenCalledTimes(1)
})

it('받지 못하면 실패를 보이고 스스로 되풀이하지 않는다. 다시 시도와 당김이 다시 받는다', async () => {
  const first = 받기를_붙잡는다()
  const view = await 그리기()
  await waitFor(() => expect(fillMock).toHaveBeenCalledTimes(1))
  await first.실패한다()
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('failed:ready:안막음'))
  expect(fillMock).toHaveBeenCalledTimes(1)

  const second = 받기를_붙잡는다()
  await act(async () => {
    fireEvent.press(view.getByTestId('retry'))
  })
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('loading:filling:막음'))
  await second.실패한다()
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('failed:ready:안막음'))

  const third = 받기를_붙잡는다()
  await act(async () => {
    fireEvent.press(view.getByTestId('pull'))
  })
  await waitFor(() => expect(fillMock).toHaveBeenCalledTimes(3))
  await third.끝낸다()
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('ready:ready:안막음'))
})

it('받을 줄 수를 알기 전에는 함께 도는 강화 수집의 몫만으로 막대를 채우지 않는다', async () => {
  const fill = 받기를_붙잡는다()
  sizeMock.mockResolvedValue({ total: 8, hasPast: true })
  collectMock.mockImplementation(async (_dates, _now, onProgress: (done: number, total: number) => void) => onProgress(8, 8))
  const view = await 그리기()
  await waitFor(() => expect(collectMock).toHaveBeenCalledTimes(1))
  expect(useRefreshProgress.getState()).toMatchObject({ done: 0, total: 0 })

  await act(async () => fillMock.mock.calls[0][1](500, 1187))
  expect(useRefreshProgress.getState().total).toBeGreaterThanOrEqual(1187)

  await fill.끝낸다()
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('ready:ready:안막음'))
})

it('받은 뒤 강화 내역을 더 모아도 막대가 뒤로 가지 않는다', async () => {
  const fill = 받기를_붙잡는다()
  sizeMock.mockResolvedValue({ total: 8, hasPast: true })
  collectMock.mockImplementation(async (_dates, _now, onProgress: (done: number, total: number) => void) => onProgress(8, 8))
  const 비율: number[] = []
  function Bar(): null {
    const { done, total } = useRefreshProgress()
    if (total > 0) 비율.push(done / total)
    return null
  }
  const view = await render(
    <LedgerDataProvider>
      <QuerySubscribedContext.Provider value>
        <Probe />
        <Bar />
      </QuerySubscribedContext.Provider>
    </LedgerDataProvider>,
  )
  await waitFor(() => expect(collectMock).toHaveBeenCalledTimes(1))
  await act(async () => fillMock.mock.calls[0][1](500, 1187))
  await act(async () => fillMock.mock.calls[0][1](1187, 1187))
  await fill.끝낸다()
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('ready:ready:안막음'))

  expect(비율.at(-1)).toBe(1)
  expect(비율).toEqual([...비율].sort((a, b) => a - b))
})

// 하단바 탭 화면은 안 보여도 마운트된 채다. 안 보이는 화면이 받으면 열지 않은 달을 받는다.
it('화면이 보이지 않는 동안에는 받지 않는다', async () => {
  const view = await 그리기(false)

  await waitFor(() => expect(collectMock).toHaveBeenCalledTimes(1))
  expect(fillMock).not.toHaveBeenCalled()
  expect(view.getByTestId('probe')).toHaveTextContent('loading:ready:안막음')
})

// 보스 수익이 달을 받으면 강화 기록을 모을 수 있는 날이 늘어난다.
it('다른 화면이 기록을 받아 범위가 넓어지면 강화 기록을 한 번 더 모은다', async () => {
  useRecordScopeStore.setState({ scope: RECEIVED })
  const view = await 그리기()
  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('ready:ready:안막음'))
  expect(collectMock).toHaveBeenCalledTimes(1)

  await act(async () => {
    useRecordScopeStore.setState({ scope: { ...RECEIVED, weeks: ['2026-11-05'] } })
  })

  await waitFor(() => expect(collectMock).toHaveBeenCalledTimes(2))
  expect(fillMock).not.toHaveBeenCalled()
})

it('전부 받은 기기는 아무것도 받지 않고 바로 그린다', async () => {
  useRecordScopeStore.setState({ scope: null })
  const view = await 그리기()

  await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('ready:ready:안막음'))
  expect(fillMock).not.toHaveBeenCalled()
  expect(collectMock).toHaveBeenCalledTimes(1)
})
