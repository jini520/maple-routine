/**
 * 기록 시작일 스토어. 업데이트한 기기에 한 번 묻는 창을 띄울지 정하고, 고른 날을 적는다. 서버 값을 받기 전에 물으면 다른 기기에서 이미
 * 고른 사람에게도 창이 뜨고, 그 답이 서버 값을 덮는다.
 */
// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))
jest.mock('../../../storage/data-start-date', () => ({
  getDataStartDate: jest.fn(),
  setDataStartDate: jest.fn(),
}))
jest.mock('../../boss-profit/defeat-dates', () => ({ redigDefeatDatesAfterEarlierStart: jest.fn() }))
jest.mock('../../../storage/boss-profit', () => ({ bumpBossProfitRecordsRevision: jest.fn() }))
jest.mock('../../../storage/boss-drops', () => ({ bumpBossDropRecordsRevision: jest.fn() }))
jest.mock('../../../storage/enhancement-totals', () => ({ bumpEnhancementTotalsRevision: jest.fn() }))

import { useServerPullStore } from '../../server-sync/pulled'
import { useDataStartDateStore } from '../store'

const { getDataStartDate: getMock, setDataStartDate: setMock } = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>
const { redigDefeatDatesAfterEarlierStart: redigMock } = jest.requireMock('../../boss-profit/defeat-dates') as Record<string, jest.Mock>
const { bumpBossProfitRecordsRevision: bumpBossMock } = jest.requireMock('../../../storage/boss-profit') as Record<string, jest.Mock>
const { bumpBossDropRecordsRevision: bumpDropMock } = jest.requireMock('../../../storage/boss-drops') as Record<string, jest.Mock>
const { bumpEnhancementTotalsRevision: bumpEnhancementMock } = jest.requireMock('../../../storage/enhancement-totals') as Record<string, jest.Mock>

const NOW = new Date('2026-12-22T03:00:00.000Z')

beforeEach(() => {
  getMock.mockReset().mockResolvedValue(null)
  setMock.mockReset().mockResolvedValue(undefined)
  redigMock.mockReset().mockResolvedValue(undefined)
  for (const bump of [bumpBossMock, bumpDropMock, bumpEnhancementMock]) bump.mockReset()
  useServerPullStore.setState({ pulledToEnd: false })
  useDataStartDateStore.setState({ startDateKey: null, asking: false })
})

describe('업데이트 뒤 창', () => {
  it('받기를 끝까지 마치기 전에는 묻지 않는다', async () => {
    await useDataStartDateStore.getState().evaluateAsk()

    expect(useDataStartDateStore.getState().asking).toBe(false)
  })

  it('받기를 마친 뒤 값이 없을 때만 묻는다', async () => {
    useServerPullStore.setState({ pulledToEnd: true })
    await useDataStartDateStore.getState().evaluateAsk()
    expect(useDataStartDateStore.getState().asking).toBe(true)

    getMock.mockResolvedValue('2026-11-24')
    await useDataStartDateStore.getState().evaluateAsk()
    expect(useDataStartDateStore.getState()).toMatchObject({ asking: false, startDateKey: '2026-11-24' })
  })
})

describe('적용', () => {
  it('고른 날을 적고 창을 닫는다', async () => {
    useDataStartDateStore.setState({ asking: true })

    await useDataStartDateStore.getState().apply('2026-11-24', NOW)

    expect(setMock).toHaveBeenCalledWith('2026-11-24', mockSession)
    expect(useDataStartDateStore.getState()).toMatchObject({ asking: false, startDateKey: '2026-11-24' })
  })

  // 앞당기면 옛 시작 주 목요일로 적힌 월간 보스의 처치일을 다시 캔다. 늦추면 숨기기만 한다.
  it('앞당길 때만 처치일을 다시 캐게 한다', async () => {
    getMock.mockResolvedValue('2026-12-15')
    await useDataStartDateStore.getState().apply('2026-12-17', NOW)
    expect(redigMock).not.toHaveBeenCalled()

    getMock.mockResolvedValue('2026-12-17')
    await useDataStartDateStore.getState().apply('2026-12-10', NOW)
    expect(redigMock).toHaveBeenCalledWith('2026-12-17', '2026-12-10', NOW, mockSession)
  })
})

// 숨기기는 화면이 읽을 때만 걸어서, 이미 열린 화면은 기록 판이 올라야 다시 읽는다. 다른 기기에서 바꾼 값을 받았을 때도 같다.
describe('기록 판', () => {
  it('시작일이 바뀌면 보스 · 드롭 · 강화 기록 판을 올리고, 그대로면 올리지 않는다', async () => {
    getMock.mockResolvedValue('2026-11-24')
    await useDataStartDateStore.getState().restoreFromStorage()
    expect(bumpBossMock).toHaveBeenCalledTimes(1)
    expect(bumpDropMock).toHaveBeenCalledTimes(1)
    expect(bumpEnhancementMock).toHaveBeenCalledTimes(1)

    await useDataStartDateStore.getState().restoreFromStorage()
    await useDataStartDateStore.getState().apply('2026-11-24', NOW)
    expect(bumpBossMock).toHaveBeenCalledTimes(1)

    await useDataStartDateStore.getState().apply('2026-12-01', NOW)
    expect(bumpBossMock).toHaveBeenCalledTimes(2)
  })
})
