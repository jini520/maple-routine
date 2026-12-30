jest.mock('../../../storage/boss-profit', () => ({
  getAllBossProfitRecordKeys: jest.fn(),
  findAdjacentPeriodKeyWithRecords: jest.fn(),
  getMonthlyDefeatDates: jest.fn(),
}))
jest.mock('../../../storage/data-start-date', () => ({ getStartWeekKey: jest.fn() }))
jest.mock('../../../storage/server-sync-scope', () => ({ getServerSyncScope: jest.fn() }))
jest.mock('../../server-sync/record-summary', () => ({ askRecordSummary: jest.fn(), cachedRecordSummary: jest.fn() }))
jest.mock('../../maple-id/inactive', () => ({ loadHiddenMapleIds: jest.fn() }))
import { nexonIdHashHex } from '../../../lib/crypto/nexon-id-hash'
const {
  findAdjacentPeriodKeyWithRecords: findAdjacentMock,
  getMonthlyDefeatDates: getMonthlyDefeatDatesMock,
} = jest.requireMock('../../../storage/boss-profit') as Record<string, jest.Mock>
const { getServerSyncScope: scopeMock } = jest.requireMock('../../../storage/server-sync-scope') as Record<string, jest.Mock>
const { askRecordSummary: askMock, cachedRecordSummary: cachedMock } = jest.requireMock('../../server-sync/record-summary') as Record<string, jest.Mock>
const { loadHiddenMapleIds: hiddenMock } = jest.requireMock('../../maple-id/inactive') as Record<string, jest.Mock>
const { getStartWeekKey: startWeekMock } = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>

beforeEach(() => {
  findAdjacentMock.mockReset().mockResolvedValue(null)
  getMonthlyDefeatDatesMock.mockReset().mockResolvedValue([])
  startWeekMock.mockReset().mockResolvedValue(null)
  scopeMock.mockReset().mockResolvedValue(null)
  askMock.mockReset().mockResolvedValue(null)
  cachedMock.mockReset().mockReturnValue(null)
  hiddenMock.mockReset().mockResolvedValue({ mapleIds: new Set(), ocids: new Map() })
})

// 숨긴 기록만 있는 기간을 그리면 빈 기간을 그리는 새 상태가 필요하다. 조회가 시작 주 목요일 앞을 안 보게 해 그 기간을 건너뛴다.
describe('기록 시작일 앞의 기간', () => {
  it('이전 기간과 월간 처치일을 시작 주 목요일 뒤에서만 찾는다', async () => {
    startWeekMock.mockResolvedValue('2026-11-19')
    const { canReachPreviousPeriod } = require('../period-navigation') as typeof import('../period-navigation')

    await expect(canReachPreviousPeriod('weekly', '2026-11-19', ['o1'])).resolves.toBe(false)
    expect(findAdjacentMock).toHaveBeenCalledWith(['o1'], 'weekly', '2026-11-19', 'prev', '2026-11-19')
    expect(getMonthlyDefeatDatesMock).toHaveBeenCalledWith(['o1'], '2026-11-19')
  })
})

// 월간 보스는 잡은 주에 선다. 그 기록의 `period_key` 는 달이라 주간 화살표의 조회에 안 걸리는데,
// 그러면 **화살표가 못 여는 주에 금액이 갇힌다.** 달 경계 주(9/1~9/2 를 품은 8/27 주)가 특히
// 그렇다 - 그 주에 주간 처치가 없으면 9월 보스 수익에 닿을 길이 사라진다.
describe('월간 처치가 선 주도 화살표가 연다', () => {
  it('이전: 주간 기록이 없어도 월간 처치일이 든 주로 간다', async () => {
    getMonthlyDefeatDatesMock.mockResolvedValue(['2026-09-02'])
    const { resolvePreviousPeriodKey } =
      require('../period-navigation') as typeof import('../period-navigation')

    // 8/27 주(8/27~9/2)에 선다.
    await expect(resolvePreviousPeriodKey('weekly', '2026-09-03', ['o1'])).resolves.toBe('2026-08-27')
  })

  it('이전: 주간 기록이 더 가까우면 그쪽으로 간다', async () => {
    findAdjacentMock.mockResolvedValue('2026-09-03')
    getMonthlyDefeatDatesMock.mockResolvedValue(['2026-08-05'])
    const { resolvePreviousPeriodKey } =
      require('../period-navigation') as typeof import('../period-navigation')

    await expect(resolvePreviousPeriodKey('weekly', '2026-09-10', ['o1'])).resolves.toBe('2026-09-03')
  })

  it('다음: 앞쪽 월간 처치가 선 주로 간다', async () => {
    getMonthlyDefeatDatesMock.mockResolvedValue(['2026-09-02'])
    const { resolveNextPeriodKey } =
      require('../period-navigation') as typeof import('../period-navigation')

    await expect(
      resolveNextPeriodKey('weekly', '2026-08-20', ['o1'], new Date('2026-09-25T12:00:00+09:00')),
    ).resolves.toBe('2026-08-27')
  })

  // 월간 탭은 달 키로 이미 걸린다. 여기서 또 보면 같은 기록을 두 축으로 세는 셈이다.
  it('월간 탭에서는 안 본다', async () => {
    const { resolvePreviousPeriodKey } =
      require('../period-navigation') as typeof import('../period-navigation')

    await resolvePreviousPeriodKey('monthly', '2026-09', ['o1'])

    expect(getMonthlyDefeatDatesMock).not.toHaveBeenCalled()
  })
})

// 스케줄러 API 가 최근 14일만 주므로 오래 쉬었다 돌아오면 그 사이가 전부 조회 불가다. 한 칸씩
// 걸으면 2월 기록에 닿는 데 서른 번이 든다(사용자 지정).
describe('건너뛰는 기간 이동', () => {
  const NOW = new Date('2026-09-07T12:00:00+09:00')

  describe('이전', () => {
    it('기록이 있는 가장 가까운 기간으로 간다', async () => {
      findAdjacentMock.mockResolvedValue('2026-07-09')
      const { resolvePreviousPeriodKey } =
        require('../period-navigation') as typeof import('../period-navigation')

      await expect(resolvePreviousPeriodKey('weekly', '2026-09-03', ['o1'])).resolves.toBe(
        '2026-07-09',
      )
      expect(findAdjacentMock).toHaveBeenCalledWith(['o1'], 'weekly', '2026-09-03', 'prev', null)
    })

    // 갈 곳이 없으면 안 움직인다. 화살표도 같은 판정으로 죽어 있다.
    it('더 과거에 기록이 없으면 null 이다', async () => {
      const { resolvePreviousPeriodKey } =
        require('../period-navigation') as typeof import('../period-navigation')

      await expect(
        resolvePreviousPeriodKey('weekly', '2026-09-03', ['o1']),
      ).resolves.toBeNull()
    })
  })

  describe('다음', () => {
    it('기록이 있는 가장 가까운 기간으로 간다', async () => {
      findAdjacentMock.mockResolvedValue('2026-05-14')
      const { resolveNextPeriodKey } =
        require('../period-navigation') as typeof import('../period-navigation')

      await expect(resolveNextPeriodKey('weekly', '2026-07-09', ['o1'], NOW)).resolves.toBe(
        '2026-05-14',
      )
      expect(findAdjacentMock).toHaveBeenCalledWith(['o1'], 'weekly', '2026-07-09', 'next', null)
    })

    // 이번 주에 아직 안 잡았어도 돌아올 길이 막히면 안 된다.
    it('앞에 기록이 없으면 지금 기간으로 온다', async () => {
      const { resolveNextPeriodKey } =
        require('../period-navigation') as typeof import('../period-navigation')

      await expect(resolveNextPeriodKey('weekly', '2026-07-09', ['o1'], NOW)).resolves.toBe(
        '2026-09-03',
      )
      await expect(resolveNextPeriodKey('monthly', '2026-07', ['o1'], NOW)).resolves.toBe('2026-09')
    })

    // 지금 기간이 하한이다. 그보다 뒤는 미래라 갈 자리가 아니다.
    it('지금 기간에서는 안 움직인다', async () => {
      const { resolveNextPeriodKey } =
        require('../period-navigation') as typeof import('../period-navigation')

      await expect(resolveNextPeriodKey('weekly', '2026-09-03', ['o1'], NOW)).resolves.toBeNull()
    })
  })
})

// 새로 로그인한 기기는 이번 주의 기록만 있다. 기기의 기록만 보면 화살표가 막혀 지난 기록을 여는 방법이 없다.
describe('서버의 기록을 일부만 받은 기기', () => {
  const NOW = new Date('2026-12-24T12:00:00+09:00')
  // W202650 은 2026-12-10 주, W202645 는 2026-11-05 주다.
  const SUMMARY = {
    periods: {
      [nexonIdHashHex('maple-1')]: { codes: ['W202650', 'W202645', 'M202611'], monthlyClearedDates: ['2026-11-20'] },
      [nexonIdHashHex('maple-hidden')]: { codes: ['W202651'], monthlyClearedDates: [] },
    },
  }
  const { canReachPreviousPeriod, resolveNextPeriodKey, resolvePreviousPeriodKey } =
    require('../period-navigation') as typeof import('../period-navigation')

  beforeEach(() => {
    scopeMock.mockResolvedValue({ from: '2026-12-24', weeks: [], whole: [] })
    askMock.mockResolvedValue(SUMMARY)
    hiddenMock.mockResolvedValue({ mapleIds: new Set(['maple-hidden']), ocids: new Map() })
  })

  it('서버의 요약에서 기록이 있는 기간과 월간 처치가 선 주를 함께 찾고, 숨은 메이플 ID 의 기간은 뺀다', async () => {
    expect(await resolvePreviousPeriodKey('weekly', '2026-12-24', ['o1'])).toBe('2026-12-10')
    expect(await resolvePreviousPeriodKey('weekly', '2026-12-10', ['o1'])).toBe('2026-11-19')
    expect(await resolvePreviousPeriodKey('weekly', '2026-11-19', ['o1'])).toBe('2026-11-05')
    expect(await resolvePreviousPeriodKey('weekly', '2026-11-05', ['o1'])).toBeNull()
    expect(await resolvePreviousPeriodKey('monthly', '2026-12', ['o1'])).toBe('2026-11')
    expect(await resolveNextPeriodKey('weekly', '2026-11-19', ['o1'], NOW)).toBe('2026-12-10')
  })

  // 기기가 지웠는데 아직 올리지 않은 기록이 요약에는 남아 있다.
  it('받은 주의 기간은 기기의 기록으로만 고르고, 기록 시작일 앞의 기간은 건너뛴다', async () => {
    scopeMock.mockResolvedValue({ from: '2026-12-10', weeks: [], whole: [] })
    startWeekMock.mockResolvedValue('2026-11-12')

    expect(await resolvePreviousPeriodKey('weekly', '2026-12-24', ['o1'])).toBe('2026-11-19')
    expect(await resolvePreviousPeriodKey('weekly', '2026-11-19', ['o1'])).toBeNull()
  })

  it('요약을 받지 못하면 바로 옆 기간으로 간다. 기록 시작일 앞으로는 가지 않는다', async () => {
    askMock.mockResolvedValue(null)
    startWeekMock.mockResolvedValue('2026-12-17')

    expect(await resolvePreviousPeriodKey('weekly', '2026-12-24', ['o1'])).toBe('2026-12-17')
    expect(await resolvePreviousPeriodKey('weekly', '2026-12-17', ['o1'])).toBeNull()
    expect(await resolvePreviousPeriodKey('monthly', '2026-12', ['o1'])).toBeNull()
    expect(await resolveNextPeriodKey('weekly', '2026-12-17', ['o1'], NOW)).toBe('2026-12-24')
  })

  // today 도 이 판정이 든 스냅샷을 쓴다. 서버를 기다리면 연결이 없을 때 today 가 멈춘다.
  it('화살표가 사는지는 서버를 기다리지 않고 받아 둔 요약으로 정하고, 아직 없으면 살려 둔다', async () => {
    expect(await canReachPreviousPeriod('weekly', '2026-12-24', ['o1'])).toBe(true)

    cachedMock.mockReturnValue({ periods: {} })
    expect(await canReachPreviousPeriod('weekly', '2026-12-24', ['o1'])).toBe(false)
    expect(askMock).not.toHaveBeenCalled()
  })
})
