// 처치 날짜 캐기. 이 파일이 지키는 것 넷.
//
// ① **뒤집힌 날**이 처치일이다. 완료로 보이는 첫 날이고, 리셋 당일이면 그날이다.
// ② **구멍이 있으면 확정하지 않는다**. 시작일부터 끊김 없이 봐야 **그 앞엔 없었다** 를 말한다.
// ③ **오늘은 소거법**이다. `date=오늘` 은 400 이라 조회로는 영영 못 본다.
// ④ **캘 수 없는 날만 건너뛴다**. 창에 하루라도 걸치는 기간은 부르고, 창 하한보다
//    앞선 날과 리프 경계 앞의 `outOfRange` 만 안 본다. 건너뛴 뒤 첫 관측이 이미 완료면 그 날로 적는다.

jest.mock('../../../storage/api-key', () => ({ getAuthConfig: jest.fn() }))
jest.mock('../../../storage/boss-profit', () => ({
  getUndatedBossProfitRecords: jest.fn(),
  setBossProfitDefeatedOn: jest.fn(),
  clearAutoBossProfitDefeatDatesOn: jest.fn(),
  getBossProfitRecordsRevision: jest.fn(() => 0),
}))
jest.mock('../../../storage/data-start-date', () => ({ getDataStartDate: jest.fn() }))
jest.mock('../../../storage/schedule-probe-ledger', () => ({
  getScheduleProbeLedger: jest.fn(),
  markScheduleProbeUnavailable: jest.fn(),
  recordScheduleProbe: jest.fn(),
}))
jest.mock('../../../nexon/schedule', () => ({ fetchSchedulerCharacterState: jest.fn() }))
jest.mock('../../../storage/character-accounts', () => ({ getNexonAccountIdsOfOcids: jest.fn() }))
// 판 알림을 모으는 반복. 쓰기가 그 안에서 도는지 깊이로 본다.
jest.mock('../../../storage/record-revision-batch', () => ({
  batchRecordWrites: async (write: () => Promise<unknown>) => {
    mockBatchDepth += 1
    try {
      return await write()
    } finally {
      mockBatchDepth -= 1
    }
  },
}))
var mockBatchDepth = 0

import { NexonBadRequestError } from '../../../nexon/errors'
import { redigDefeatDatesAfterEarlierStart, resolveDefeatDates, resolveDefeatedOn } from '../defeat-dates'

const { getAuthConfig: getAuthConfigMock } = jest.requireMock('../../../storage/api-key') as Record<string, jest.Mock>
const {
  getUndatedBossProfitRecords: getUndatedMock,
  setBossProfitDefeatedOn: setDefeatedOnMock,
  getBossProfitRecordsRevision: recordsRevisionMock,
  clearAutoBossProfitDefeatDatesOn: clearDatesMock,
} = jest.requireMock('../../../storage/boss-profit') as Record<string, jest.Mock>
const { getDataStartDate: dataStartMock } = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>
const {
  getScheduleProbeLedger: getLedgerMock,
  recordScheduleProbe: recordProbeMock,
} = jest.requireMock('../../../storage/schedule-probe-ledger') as Record<string, jest.Mock>
const { fetchSchedulerCharacterState: fetchStateMock } = jest.requireMock('../../../nexon/schedule') as Record<string, jest.Mock>
const { getNexonAccountIdsOfOcids } = jest.requireMock('../../../storage/character-accounts') as Record<string, jest.Mock>

jest.mock('../../settlement/store', () => ({ refreshSettlement: jest.fn(), settlingYesterdayOf: jest.fn() }))
const { refreshSettlement: refreshSettlementMock, settlingYesterdayOf: settlingYesterdayMock } = jest.requireMock(
  '../../settlement/store',
) as Record<string, jest.Mock>


beforeEach(() => {
  getAuthConfigMock.mockReset().mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key', loginId: null }] })
  getUndatedMock.mockReset().mockResolvedValue([])
  setDefeatedOnMock.mockReset().mockResolvedValue(undefined)
  getLedgerMock.mockReset().mockResolvedValue({ unavailable: false, dates: {} })
  recordProbeMock.mockReset().mockResolvedValue(undefined)
  fetchStateMock.mockReset()
  getNexonAccountIdsOfOcids.mockReset().mockResolvedValue(new Map())
  refreshSettlementMock.mockReset().mockResolvedValue(undefined)
  settlingYesterdayMock.mockReset().mockResolvedValue(null)
  recordsRevisionMock.mockReset().mockReturnValue(0)
  clearDatesMock.mockReset().mockResolvedValue(undefined)
  dataStartMock.mockReset().mockResolvedValue(null)
})

function observed(entries: Record<string, string[]>): Map<string, ReadonlySet<string>> {
  return new Map(Object.entries(entries).map(([day, keys]) => [day, new Set(keys)]))
}

const WEEK = [
  '2026-08-20',
  '2026-08-21',
  '2026-08-22',
  '2026-08-23',
  '2026-08-24',
  '2026-08-25',
  '2026-08-26',
]

describe('resolveDefeatedOn: 뒤집힌 날', () => {
  it('미완료 → 완료로 바뀐 날이 처치일이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({
          '2026-08-20': [],
          '2026-08-21': [],
          '2026-08-22': ['lotus|hard'],
          '2026-08-23': ['lotus|hard'],
        }),
        todayDateKey: '2026-08-24',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-22')
  })

  it('리셋 당일에 이미 완료면 그날이다. 그 앞이 없다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': ['lotus|hard'] }),
        todayDateKey: '2026-08-24',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-20')
  })

  it('다른 보스의 완료는 안 센다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': ['damien|hard'], '2026-08-21': ['damien|hard'] }),
        todayDateKey: '2026-08-21',
        bossKey: 'lotus|hard',
      }),
    ).toBeNull()
  })

  it('난이도가 다르면 다른 보스다. 키에 난이도가 들어 있다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': ['lotus|easy'], '2026-08-21': ['lotus|easy'] }),
        todayDateKey: '2026-08-21',
        bossKey: 'lotus|hard',
      }),
    ).toBeNull()
  })
})

describe('resolveDefeatedOn: 구멍', () => {
  it('시작일을 못 봤으면 확정하지 않는다. 그 앞을 모른다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-21': ['lotus|hard'], '2026-08-22': ['lotus|hard'] }),
        todayDateKey: '2026-08-24',
        bossKey: 'lotus|hard',
      }),
    ).toBeNull()
  })

  it('중간에 못 본 날이 있으면 그 뒤의 완료를 못 믿는다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': [], '2026-08-22': ['lotus|hard'] }),
        todayDateKey: '2026-08-24',
        bossKey: 'lotus|hard',
      }),
    ).toBeNull()
  })

  it('구멍이 처치일 뒤에 있으면 답이 안 바뀐다. 이미 확정한 뒤다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': ['lotus|hard'] }),
        todayDateKey: '2026-08-26',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-20')
  })

  // 완료는 그 기간 안에서 한 방향이다. 8/22 가 미완료면 그 앞에서는 안 잡은 것이라, 8/21 이
  // 구멍이어도 답을 안 바꾼다. 전에는 8/21 에서 함수가 먼저 끝나 NULL 이었다.
  it('구멍 뒤에 미완료를 보면 그 뒤 첫 완료가 확정이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': [], '2026-08-22': [], '2026-08-23': ['lotus|hard'] }),
        todayDateKey: '2026-08-26',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-23')
  })

  it('시작일이 구멍이어도 미완료를 본 뒤라면 확정한다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-21': [], '2026-08-22': ['lotus|hard'] }),
        todayDateKey: '2026-08-26',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-22')
  })

  // 구멍이 뒤집힘 바로 앞이면 그 날에 잡았을 수 있다. 상한만 알고 확정은 못 한다.
  it('구멍 뒤에 미완료가 없으면 여전히 확정하지 않는다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': [], '2026-08-22': ['lotus|hard'] }),
        todayDateKey: '2026-08-26',
        bossKey: 'lotus|hard',
      }),
    ).toBeNull()
  })
})

describe('resolveDefeatedOn: 창 하한 앞은 건너뛴다', () => {
  // 8/20 주인데 창이 8/22 부터인 상황. 실제 데이터가 그랬다(9/4 백필, 창 하한 8/22).
  it('창 안에서 뒤집혔으면 앞에 못 본 날이 있어도 확정한다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-22': [], '2026-08-23': ['lotus|hard'] }),
        todayDateKey: '2026-09-04',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-22',
      }),
    ).toBe('2026-08-23')
  })

  it('건너뛴 뒤 첫 관측에 이미 완료면 확정하지 않는다. 그 앞이 답일 수 있다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-22': ['lotus|hard'], '2026-08-23': ['lotus|hard'] }),
        todayDateKey: '2026-09-04',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-22',
      }),
    ).toBeNull()
  })

  it('창 안의 구멍은 그대로 구멍이다. 건너뛰는 것은 하한 앞뿐', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-22': [], '2026-08-24': ['lotus|hard'] }),
        todayDateKey: '2026-09-04',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-22',
      }),
    ).toBeNull()
  })

  // 하한 앞을 못 본 채로 오늘을 만나면 소거법이 안 선다. 그 못 본 날에 잡았을 수 있다.
  it('하한 앞을 건너뛴 채 오늘에 닿으면 소거법을 쓰지 않는다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: new Map(),
        todayDateKey: '2026-08-22',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-22',
      }),
    ).toBeNull()
  })

  it('미완료를 본 뒤라면 소거법이 다시 선다. 앞의 구멍이 무효가 됐다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-22': [], '2026-08-23': [] }),
        todayDateKey: '2026-08-24',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-22',
      }),
    ).toBe('2026-08-24')
  })
})

// 창 밖이라 뒤집힘을 못 본 기록에 **조회 가능한 가장 빠른 날**을 준다(사용자 지정).
//
// `그 날이거나 그 앞` 을 `그 날` 로 단정하는 것이다. 그 대가를 지는 이유는 창을 매일 채우면 이
// 경우가 앱이 알기 전에 지나간 기록에만 남고, 그 금액이 화면에서 통째로 사라지는 것보다 낫기
// 때문이다.
describe('resolveDefeatedOn: 못 캐면 가장 빠른 조회 가능일', () => {
  it('건너뛴 뒤 첫 관측에 이미 완료면 그 날을 처치일로 쓴다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-23': ['lotus|hard'] }),
        todayDateKey: '2026-09-05',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-23',
        fallbackToEarliestQueryable: true,
      }),
    ).toBe('2026-08-23')
  })

  it('뒤집힘을 봤으면 그쪽이 이긴다. 폴백은 못 봤을 때만이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-23': [], '2026-08-24': [], '2026-08-25': ['lotus|hard'] }),
        todayDateKey: '2026-09-05',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-23',
        fallbackToEarliestQueryable: true,
      }),
    ).toBe('2026-08-25')
  })

  // 그 기간에 조회 가능한 날이 하나도 없으면 줄 날짜가 없다.
  it('기간 전체가 창 밖이면 그대로 null 이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: new Map(),
        todayDateKey: '2026-09-20',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-09-07',
        fallbackToEarliestQueryable: true,
      }),
    ).toBeNull()
  })

  // 창 안인데 조회가 실패한 구멍은 폴백이 안 메운다. 그 날짜는 다음에 다시 부른다.
  it('창 안의 구멍은 폴백이 메우지 않는다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-24': ['lotus|hard'] }),
        todayDateKey: '2026-09-05',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-23',
        fallbackToEarliestQueryable: true,
      }),
    ).toBeNull()
  })

  // 구멍이 미완료 관측으로 무효가 된 뒤라면 폴백이 설 자리가 아니다. 그 뒤 첫 완료가 확정이다.
  it('구멍이 무효가 된 뒤의 완료는 폴백이 아니라 확정이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-24': [], '2026-08-25': ['lotus|hard'] }),
        todayDateKey: '2026-09-05',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-23',
        fallbackToEarliestQueryable: true,
      }),
    ).toBe('2026-08-25')
  })

  it('끄면 전과 같이 null 이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-23': ['lotus|hard'] }),
        todayDateKey: '2026-09-05',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-23',
      }),
    ).toBeNull()
  })
})

describe('resolveDefeatedOn: 오늘은 소거법', () => {
  it('어제까지 전부 미완료인데 기록이 있으면 오늘이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': [], '2026-08-21': [], '2026-08-22': [] }),
        todayDateKey: '2026-08-23',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-23')
  })

  it('오늘이 리셋 당일이면 조회 없이 오늘이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: new Map(),
        todayDateKey: '2026-08-20',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-20')
  })

  it('기간이 이미 닫혔으면 소거법이 안 선다. 오늘이 그 안에 없다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({
          '2026-08-20': [],
          '2026-08-21': [],
          '2026-08-22': [],
          '2026-08-23': [],
          '2026-08-24': [],
          '2026-08-25': [],
          '2026-08-26': [],
        }),
        todayDateKey: '2026-09-02',
        bossKey: 'lotus|hard',
      }),
    ).toBeNull()
  })

  it('오늘 뒤의 날짜는 안 본다. 아직 오지 않은 날에 잡을 수 없다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: WEEK,
        observed: observed({ '2026-08-20': [], '2026-08-26': ['lotus|hard'] }),
        todayDateKey: '2026-08-21',
        bossKey: 'lotus|hard',
      }),
    ).toBe('2026-08-21')
  })
})

// 캐내기 전체
// 시각은 KST 2026-08-24(월) 낮으로 고정한다. 그 주의 리셋은 8/20(목)이고 조회 창은
// 8/11(오늘−13) ~ 8/23(오늘−1)이다.
const NOW = new Date('2026-08-24T05:00:00.000Z')

function schedulerState(bosses: { bossKey: string; apiName: string; difficulty: string }[]): unknown {
  return {
    asOf: '2026-08-21',
    characterName: '루디',
    world: '스카니아',
    worldKey: 'scania',
    level: 290,
    jobClass: '아크메이지',
    dailyContents: [],
    weeklyContents: [],
    bossContents: bosses.map((boss) => ({
      bossKey: boss.bossKey,
      apiName: boss.apiName,
      difficulty: boss.difficulty,
      cycle: 'weekly',
      isRegistered: true,
      isComplete: true,
      ownComplete: true,
    })),
    isDailyStale: false,
    isWeeklyStale: false,
    isWeeklyBossStale: false,
    isMonthlyBossStale: false,
  }
}

const 미확정_스우 = {
  ocid: 'ocid-1',
  bossKey: 'lotus',
  boss: '스우',
  difficulty: 'hard',
  cycle: 'weekly' as const,
  periodKey: '2026-08-20',
}

describe('resolveDefeatDates: 안 부르는 길', () => {
  it('캐릭터가 없으면 아무것도 안 한다', async () => {
    await expect(resolveDefeatDates([], NOW)).resolves.toBe(0)
    expect(getUndatedMock).not.toHaveBeenCalled()
    expect(fetchStateMock).not.toHaveBeenCalled()
  })

  it('미확정 기록이 없으면 API 를 안 부른다. 정상 상태의 재진입이 공짜다', async () => {
    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(0)
    expect(fetchStateMock).not.toHaveBeenCalled()
    expect(getAuthConfigMock).not.toHaveBeenCalled()
  })

  it('키가 없으면 조회하지 않는다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    getAuthConfigMock.mockResolvedValue(null)

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(0)
    expect(fetchStateMock).not.toHaveBeenCalled()
  })

  it('창에 하루라도 걸치는 기간은 묻는다', async () => {
    await resolveDefeatDates(['ocid-1'], NOW)

    const [, periodKeys] = getUndatedMock.mock.calls[0]
    // 창은 8/11~8/23. 8/6 주는 시작일이 밖이지만 8/11~8/12 가 창 안이라 답이 나올 수 있다.
    expect(periodKeys).toContain('2026-08-20')
    expect(periodKeys).toContain('2026-08-13')
    expect(periodKeys).toContain('2026-08-06')
    // 이번 달도 8/11 부터는 볼 수 있다. 달의 앞쪽에 잡은 건은 그대로 NULL 로 남는다.
    expect(periodKeys).toContain('2026-08')
    // 7/30 주는 마지막 날이 8/5 라 창에 한 뼘도 안 걸린다.
    expect(periodKeys).not.toContain('2026-07-30')
  })
})

describe('resolveDefeatDates: 원장이 겹침을 막는다', () => {
  it('이미 bosses 를 들고 있는 날짜는 다시 안 부른다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-08-20': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
        '2026-08-21': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
      },
    })

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(1)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey)
    expect(asked).not.toContain('2026-08-20')
    expect(asked).not.toContain('2026-08-21')
    expect(setDefeatedOnMock).toHaveBeenCalledWith(미확정_스우, '2026-08-21')
  })

  it('bosses 가 없는 옛 관측은 미조회로 친다. 빈 배열과 섞으면 관측을 잃는다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-08-20': { kind: 'observed', hasCompletion: false, sections: {} } },
    })
    fetchStateMock.mockResolvedValue(schedulerState([]))

    await resolveDefeatDates(['ocid-1'], NOW)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey)
    expect(asked).toContain('2026-08-20')
  })

  it('outOfRange 로 굳은 날짜는 다시 안 부른다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-08-20': { kind: 'outOfRange' } },
    })
    fetchStateMock.mockResolvedValue(schedulerState([]))

    await resolveDefeatDates(['ocid-1'], NOW)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey)
    expect(asked).not.toContain('2026-08-20')
    // 원장의 첫 관측(8/21)보다 앞선 `outOfRange` 라 영영 못 보는 날이다. 뒤가 전부 미완료라 오늘이다.
    expect(setDefeatedOnMock).toHaveBeenCalledWith(미확정_스우, '2026-08-24')
  })
})

describe('resolveDefeatDates: 캐낸 값을 박는다', () => {
  it('창 안의 날짜만 묻고, 뒤집힌 날을 저장한다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockImplementation(async (_key: string, _ocid: string, _resolveBossKey: unknown, dateKey: string) =>
      dateKey >= '2026-08-22' ? schedulerState([{ bossKey: 'lotus', apiName: '스우', difficulty: 'hard' }]) : schedulerState([]),
    )

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(1)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey).sort()
    // 이번 주(8/20~8/26) 중 창 안은 8/20~8/23 뿐이다. 8/24 는 오늘이라 400 이다.
    expect(asked).toEqual(['2026-08-20', '2026-08-21', '2026-08-22', '2026-08-23'])
    expect(setDefeatedOnMock).toHaveBeenCalledWith(미확정_스우, '2026-08-22')
    expect(recordProbeMock).toHaveBeenCalledTimes(4)
  })

  // 스케줄러는 그 캐릭터가 속한 넥슨 계정의 자격으로만 받을 수 있다.
  it('캐릭터마다 그 캐릭터가 속한 넥슨 계정의 자격으로 묻고, 자격이 없는 계정의 캐릭터는 묻지 않는다', async () => {
    getAuthConfigMock.mockResolvedValue({
      login: { type: 'login', id: 'account-login', session: '세션' },
      mainKeyId: null,
      apiKeys: [{ type: 'key', id: 'account-부', label: '', value: '부-키', loginId: 'account-login' }],
    })
    getNexonAccountIdsOfOcids.mockResolvedValue(new Map([['ocid-부', 'account-부'], ['ocid-지운', 'account-지운-키']]))
    getUndatedMock.mockResolvedValue([
      미확정_스우,
      { ...미확정_스우, ocid: 'ocid-부' },
      { ...미확정_스우, ocid: 'ocid-지운' },
    ])
    fetchStateMock.mockResolvedValue(schedulerState([]))

    await resolveDefeatDates(['ocid-1', 'ocid-부', 'ocid-지운'], NOW)

    const accountsByOcid = new Map<string, Set<string>>()
    for (const [credential, ocid] of fetchStateMock.mock.calls as [{ accountId: string }, string][]) {
      accountsByOcid.set(ocid, (accountsByOcid.get(ocid) ?? new Set()).add(credential.accountId))
    }
    expect(accountsByOcid).toEqual(
      new Map([
        ['ocid-1', new Set(['account-login'])],
        ['ocid-부', new Set(['account-부'])],
      ]),
    )
  })

  // 창에 걸친 경계 주. 창 하한 앞(8/6~8/10)은 안 묻고 8/11~8/12 만 물어 답을 낸다.
  it('시작일이 창 밖인 주도 걸친 날들만 물어 날짜를 낸다', async () => {
    const 경계주_스우 = { ...미확정_스우, periodKey: '2026-08-06' }
    getUndatedMock.mockResolvedValue([경계주_스우])
    fetchStateMock.mockImplementation(async (_key: string, _ocid: string, _resolveBossKey: unknown, dateKey: string) =>
      dateKey >= '2026-08-12' ? schedulerState([{ bossKey: 'lotus', apiName: '스우', difficulty: 'hard' }]) : schedulerState([]),
    )

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(1)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey).sort()
    expect(asked).toEqual(['2026-08-11', '2026-08-12'])
    expect(setDefeatedOnMock).toHaveBeenCalledWith(경계주_스우, '2026-08-12')
  })

  it('창 안이 전부 미완료면 오늘로 박는다. 소거법', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockResolvedValue(schedulerState([]))

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(1)

    expect(setDefeatedOnMock).toHaveBeenCalledWith(미확정_스우, '2026-08-24')
  })

  // 첫 수집은 날짜를 백 건 넘게 적는다. 쓰기마다 알리면 판을 구독하는 화면이 그만큼 다시 그려진다.
  // 조회까지 감싸면 조회가 도는 동안 다른 곳의 알림까지 묶인다.
  it('날짜를 적는 반복은 판 알림을 모으는 반복 안에서 돈다. 조회는 그 밖이다', async () => {
    const depths = { fetch: [] as number[], write: [] as number[] }
    getUndatedMock.mockResolvedValue([미확정_스우, { ...미확정_스우, bossKey: 'lucid' }])
    fetchStateMock.mockImplementation(async () => {
      depths.fetch.push(mockBatchDepth)
      return schedulerState([])
    })
    setDefeatedOnMock.mockImplementation(async () => {
      depths.write.push(mockBatchDepth)
    })

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(2)

    expect(depths.write).toEqual([1, 1])
    expect(depths.fetch.length).toBeGreaterThan(0)
    expect(depths.fetch.every((depth) => depth === 0)).toBe(true)
  })

  it('조회가 실패한 날은 구멍이라 확정하지 않는다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockRejectedValue(new Error('network'))

    await expect(resolveDefeatDates(['ocid-1'], NOW)).resolves.toBe(0)
    expect(setDefeatedOnMock).not.toHaveBeenCalled()
    // 모르는 실패는 원장에 안 남는다. 다음에 다시 시도한다.
    expect(recordProbeMock).not.toHaveBeenCalled()
  })
})

describe('resolveDefeatDates: 두 화면이 같이 불러도 한 번만 돈다', () => {
  it('겹친 호출은 같은 약속을 나눠 쓴다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockResolvedValue(schedulerState([]))

    const [first, second] = await Promise.all([
      resolveDefeatDates(['ocid-1'], NOW),
      resolveDefeatDates(['ocid-1'], NOW),
    ])

    expect(first).toBe(second)
    expect(getUndatedMock).toHaveBeenCalledTimes(1)
  })

  // 창 회차가 후보를 읽은 뒤에 스케줄 회차의 자동 기록이 오늘 기록을 쓰면, 그 기록은 앞 회차의 후보에 없다.
  // 합류한 쪽이 그대로 돌아가면 오늘 결정석에 날짜가 안 붙는다.
  it('합류한 회차가 후보를 읽은 뒤 기록 판이 올랐으면 끝나고 한 번 더 돈다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockResolvedValue(schedulerState([]))
    recordsRevisionMock.mockReturnValue(1)

    const first = resolveDefeatDates(['ocid-1'], NOW)
    // 자동 기록이 그 사이에 썼다.
    recordsRevisionMock.mockReturnValue(2)
    const second = resolveDefeatDates(['ocid-1'], NOW)
    await Promise.all([first, second])

    expect(getUndatedMock).toHaveBeenCalledTimes(2)
  })

  it('합류한 뒤 기록 판이 그대로면 다시 안 돈다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockResolvedValue(schedulerState([]))
    recordsRevisionMock.mockReturnValue(1)

    await Promise.all([resolveDefeatDates(['ocid-1'], NOW), resolveDefeatDates(['ocid-1'], NOW)])

    expect(getUndatedMock).toHaveBeenCalledTimes(1)
  })
})

/**
 * **키가 없어도 오늘 건은 채운다**.
 *
 * 소거법과 리셋 당일은 **조회가 필요 없다**. 관측이 하나도 없어도 답이 나온다. 그런데 키 검사가
 * 함수 맨 앞에 있어 조회할 것이 없는 경우까지 0 으로 나가고 있었다: 키를 지운 기기에서는 오늘 잡은
 * 보스가 영영 캘린더에 안 찍힌다.
 */
describe('키가 없을 때', () => {
  it('조회가 필요 없는 건은 그대로 채운다. 리셋 당일', async () => {
    getAuthConfigMock.mockResolvedValue(null)
    getUndatedMock.mockResolvedValue([
      { ocid: 'o1', bossKey: 'lotus', boss: '스우', difficulty: 'hard', cycle: 'weekly', periodKey: '2026-08-27' },
    ])

    const dated = await resolveDefeatDates(['o1'], new Date('2026-08-27T01:00:00.000Z'))

    expect(dated).toBe(1)
    expect(setDefeatedOnMock).toHaveBeenCalledWith(expect.objectContaining({ bossKey: 'lotus', boss: '스우' }), '2026-08-27')
    expect(fetchStateMock).not.toHaveBeenCalled()
  })

  // 조회가 있어야 풀리는 건은 **그대로 NULL** 이다. 키가 없으면 부를 수가 없다.
  it('조회가 있어야 풀리는 건은 안 건드린다', async () => {
    getAuthConfigMock.mockResolvedValue(null)
    getUndatedMock.mockResolvedValue([
      { ocid: 'o1', bossKey: 'lotus', boss: '스우', difficulty: 'hard', cycle: 'weekly', periodKey: '2026-08-20' },
    ])

    const dated = await resolveDefeatDates(['o1'], new Date('2026-08-27T01:00:00.000Z'))

    expect(dated).toBe(0)
    expect(fetchStateMock).not.toHaveBeenCalled()
  })
})

// 월드 리프로 새로 생긴 ocid 는 리프 전 날짜를 영영 못 부른다. 그 날이 주 첫날이면 구멍으로 읽혀
// 리프한 주의 기록이 영구 NULL 로 굳었다(이슈 #406). 원장에서 가장 이른 `observed` 보다 앞선
// `outOfRange` 만 창 하한 앞의 날처럼 건너뛴다.
describe('resolveDefeatedOn: 리프 경계 앞의 날', () => {
  const LEAP_WEEK = [
    '2026-09-10',
    '2026-09-11',
    '2026-09-12',
    '2026-09-13',
    '2026-09-14',
    '2026-09-15',
    '2026-09-16',
  ]

  it('건너뛴 뒤 미완료를 보면 다음 완료가 처치일이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: LEAP_WEEK,
        observed: observed({ '2026-09-11': [], '2026-09-12': ['lotus|hard'] }),
        unobservableDays: new Set(['2026-09-10']),
        todayDateKey: '2026-09-14',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-09-01',
        fallbackToEarliestQueryable: true,
      }),
    ).toBe('2026-09-12')
  })

  it('기록한 당일에도 소거법으로 선다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: LEAP_WEEK,
        observed: observed({ '2026-09-11': [] }),
        unobservableDays: new Set(['2026-09-10']),
        todayDateKey: '2026-09-12',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-08-30',
        fallbackToEarliestQueryable: true,
      }),
    ).toBe('2026-09-12')
  })

  it('첫 관측이 이미 완료면 폴백으로 그 날이다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: LEAP_WEEK,
        observed: observed({ '2026-09-11': ['lotus|hard'] }),
        unobservableDays: new Set(['2026-09-10']),
        todayDateKey: '2026-09-14',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-09-01',
        fallbackToEarliestQueryable: true,
      }),
    ).toBe('2026-09-11')
  })

  // 바로 위 테스트와 짝이다. `unobservableDays` 를 안 주면 9/10 은 **영영 못 보는 날**이 아니라
  // 다시 물을 수 있는 구멍이라, 첫 관측이 이미 완료여도 폴백이 안 걸린다. 다음 회차가 그 날을
  // 채우면 확정할 수 있어, 상한으로 덮으면 확정 가능한 것을 추측으로 바꾸기 때문이다.
  it('영영 못 보는 날로 안 준 창 안의 빈 날은 폴백을 안 받는다', () => {
    expect(
      resolveDefeatedOn({
        periodDays: LEAP_WEEK,
        observed: observed({ '2026-09-11': ['lotus|hard'] }),
        todayDateKey: '2026-09-14',
        bossKey: 'lotus|hard',
        queryFloorDateKey: '2026-09-01',
        fallbackToEarliestQueryable: true,
      }),
    ).toBeNull()
  })
})

describe('resolveDefeatDates: 리프 경계는 원장에서 읽는다', () => {
  const 리프주_스우 = { ...미확정_스우, periodKey: '2026-09-10' }

  function outOfRangeDays(from: string, to: string): Record<string, { kind: 'outOfRange' }> {
    const days: Record<string, { kind: 'outOfRange' }> = {}
    for (let day = new Date(`${from}T00:00:00Z`); day <= new Date(`${to}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1)) {
      days[day.toISOString().slice(0, 10)] = { kind: 'outOfRange' }
    }
    return days
  }

  // 실기기 백업(2026-09-12)의 새 ocid 원장. 09-10 까지 `outOfRange`, 09-11 완료 0건.
  it('실기기 원장 모양에서 기록한 당일 소거법으로 날짜가 선다', async () => {
    getUndatedMock.mockResolvedValue([리프주_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        ...outOfRangeDays('2026-08-30', '2026-09-10'),
        '2026-09-11': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
      },
    })

    await expect(resolveDefeatDates(['ocid-1'], new Date('2026-09-12T05:00:00.000Z'))).resolves.toBe(1)

    expect(setDefeatedOnMock).toHaveBeenCalledWith(리프주_스우, '2026-09-12')
    expect(fetchStateMock).not.toHaveBeenCalled()
  })

  it('다음 날 관측이 들어오면 뒤집힌 날이 선다', async () => {
    getUndatedMock.mockResolvedValue([리프주_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        ...outOfRangeDays('2026-09-01', '2026-09-10'),
        '2026-09-11': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
        '2026-09-12': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
        '2026-09-13': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
      },
    })

    await resolveDefeatDates(['ocid-1'], new Date('2026-09-14T05:00:00.000Z'))

    expect(setDefeatedOnMock).toHaveBeenCalledWith(리프주_스우, '2026-09-12')
  })

  // `OPENAPI00004` 는 오늘 날짜에도 온다. 기기 시계가 빠르면 자정 직후 주 첫날이 영구 `outOfRange` 로
  // 적힌다. 그 앞에 전 주의 관측이 있으면 리프 경계가 아니다.
  it('앞에 관측이 있는 outOfRange 는 구멍 그대로다', async () => {
    const 목요일_스우 = { ...미확정_스우, periodKey: '2026-09-03' }
    getUndatedMock.mockResolvedValue([목요일_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-09-01': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
        '2026-09-02': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
        '2026-09-03': { kind: 'outOfRange' },
        '2026-09-04': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
      },
    })

    await resolveDefeatDates(['ocid-1'], new Date('2026-09-05T05:00:00.000Z'))

    expect(setDefeatedOnMock).not.toHaveBeenCalled()
  })

  // 경계를 가르는 첫 관측은 `bosses` 유무와 무관하다. 그 날에 조회가 됐다는 사실이 같다.
  it('bosses 가 없는 옛 관측도 첫 관측으로 센다', async () => {
    const 목요일_스우 = { ...미확정_스우, periodKey: '2026-09-03' }
    getUndatedMock.mockResolvedValue([목요일_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-09-02': { kind: 'observed', hasCompletion: false, sections: {} },
        '2026-09-03': { kind: 'outOfRange' },
        '2026-09-04': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
      },
    })
    // 다시 불러도 못 받아 9/2 는 `bosses` 없는 관측으로 남는다.
    fetchStateMock.mockRejectedValue(new Error('network'))

    await resolveDefeatDates(['ocid-1'], new Date('2026-09-05T05:00:00.000Z'))

    expect(setDefeatedOnMock).not.toHaveBeenCalled()
  })

  // 이번 회차의 조회가 받은 `outOfRange` 도 원장에 적히는 사실이라 같은 회차에서 센다.
  it('이번 회차에 받은 outOfRange 도 경계로 센다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockImplementation(async (_key: string, _ocid: string, _resolveBossKey: unknown, dateKey: string) => {
      if (dateKey === '2026-08-20') throw new NexonBadRequestError('out of range', 'OPENAPI00004')
      return schedulerState([])
    })

    await resolveDefeatDates(['ocid-1'], NOW)

    expect(setDefeatedOnMock).toHaveBeenCalledWith(미확정_스우, '2026-08-24')
  })

  it('일시적인 구멍 뒤 곧바로 완료는 여전히 확정하지 않는다', async () => {
    getUndatedMock.mockResolvedValue([리프주_스우])
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-09-10': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
        '2026-09-12': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
        '2026-09-13': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
      },
    })
    fetchStateMock.mockRejectedValue(new Error('network'))

    await resolveDefeatDates(['ocid-1'], new Date('2026-09-14T05:00:00.000Z'))

    expect(setDefeatedOnMock).not.toHaveBeenCalled()
  })
})

// 스케줄러 데이터를 갱신하는 자리는 결산 여부도 함께 갱신한다.
// 넥슨 AI 에이전트 가이드는 00009 를 되풀이해 부르지 말라고 한다. 건너뛴 어제는 원장에 안 남아 다음 회차가 캔다.
describe('결산 중이면 어제를 묻지 않는다', () => {
  it('서버가 결산 중이라고 하면 어제만 빼고 묻는다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    fetchStateMock.mockResolvedValue(schedulerState([]))
    settlingYesterdayMock.mockResolvedValue('2026-08-23')

    await resolveDefeatDates(['ocid-1'], NOW)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey).sort()
    expect(asked).toEqual(['2026-08-20', '2026-08-21', '2026-08-22'])
  })
})

describe('결산 여부도 갱신한다', () => {
  it('날짜를 캐러 조회에 들어가면 결산도 다시 묻는다', async () => {
    getUndatedMock.mockResolvedValue([미확정_스우])
    // 원장이 그 주를 다 보고 있어 이 회차는 넥슨을 한 번도 안 부르고 답을 낸다. 결산을 묻는
    // 자리가 **조회 하나하나가 아니라 캐러 들어간 회차**라는 것을 이 픽스처가 말한다.
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-08-20': { kind: 'observed', hasCompletion: false, sections: {}, bosses: [] },
        '2026-08-21': { kind: 'observed', hasCompletion: true, sections: {}, bosses: ['lotus|hard'] },
      },
    })

    await resolveDefeatDates(['ocid-1'], NOW)

    expect(refreshSettlementMock).toHaveBeenCalled()
  })

  // 미확정 기록이 없는 정상 상태의 재진입은 조회가 0회다. 그 길을 이 요청으로 유료로 만들지 않는다.
  it('캘 것이 없으면 결산도 안 묻는다', async () => {
    await resolveDefeatDates(['ocid-1'], NOW)

    expect(refreshSettlementMock).not.toHaveBeenCalled()
  })
})

/**
 * 지금은 2026-08-24(월)이고 창은 08-11 ~ 08-23 이다. 시작일 2026-08-21(금)의 시작 주 목요일은 08-20 이라 스케줄러 하한이 08-20 으로
 * 올라간다. 그 앞에 잡은 그 달의 월간 보스는 그 목요일의 첫 응답에 이미 완료로 나와, 조회할 수 있는 가장 빠른 날인 08-20 으로 적는다.
 */
describe('기록 시작일', () => {
  const 미확정_검마 = { ...미확정_스우, bossKey: 'black_mage', boss: '검은 마법사', cycle: 'monthly' as const, periodKey: '2026-08' }

  it('시작 주 목요일부터 묻고, 그 앞에 잡은 그 달의 월간 보스는 그 목요일에 잡은 것으로 적는다', async () => {
    dataStartMock.mockResolvedValue('2026-08-21')
    getUndatedMock.mockResolvedValue([미확정_검마])
    fetchStateMock.mockResolvedValue(schedulerState([{ bossKey: 'black_mage', apiName: '검은 마법사', difficulty: 'hard' }]))

    await resolveDefeatDates(['ocid-1'], NOW)

    const asked = fetchStateMock.mock.calls.map(([, , , dateKey]) => dateKey).sort()
    expect(asked).toEqual(['2026-08-20', '2026-08-21', '2026-08-22', '2026-08-23'])
    expect(setDefeatedOnMock).toHaveBeenCalledWith(미확정_검마, '2026-08-20')
  })

  // 옛 목요일로 적힌 월간 보스는 실제로는 그보다 앞에 잡았을 수 있다. 처치 날짜 찾기는 틀린 날짜를 만들지 않아, 그날 잡은 기록은 같은 날로 다시 적힌다.
  it('시작일을 앞당겨 하한이 옛 시작 주 목요일보다 이르면 그 날로 적힌 자동 기록의 날짜를 비운다', async () => {
    await redigDefeatDatesAfterEarlierStart('2026-08-21', '2026-08-12', NOW)

    expect(clearDatesMock).toHaveBeenCalledWith('2026-08-20', undefined)
  })

  it('늦추거나 하한이 그대로면 아무 날짜도 비우지 않는다', async () => {
    await redigDefeatDatesAfterEarlierStart('2026-08-12', '2026-08-21', NOW)
    // 옛 시작 주 목요일 07-30 은 창 밖이라 앞당겨도 하한이 08-11 그대로다.
    await redigDefeatDatesAfterEarlierStart('2026-08-01', '2025-12-01', NOW)

    expect(clearDatesMock).not.toHaveBeenCalled()
  })
})
