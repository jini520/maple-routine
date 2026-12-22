// 창의 관측으로 기록을 굳힌다. 이 파일이 지키는 것 셋.
//
// ① **그 기간의 확정 상태는 조회 가능한 마지막 날의 응답**이다. 한 기간에 관측이 여러 개라
//    어느 것이 처치 난이도를 확정하는지가 규칙이어야 한다.
// ② **이미 있는 행은 안 건드린다.** 파티원 수·가격을 사용자가 고쳐 둘 수 있다.
// ③ **주기가 다른 보스는 다른 기간에 든다.** 검은마법사는 달 키로, 나머지는 주 키로.

jest.mock('../../../storage/schedule-probe-ledger', () => {
  const actual = jest.requireActual<typeof import('../../../storage/schedule-probe-ledger')>(
    '../../../storage/schedule-probe-ledger',
  )
  return { ...actual, getScheduleProbeLedger: jest.fn() }
})
jest.mock('../../../storage/boss-profit', () => ({
  getBossProfitRecords: jest.fn(),
  upsertBossProfitRecord: jest.fn(),
  markBossProfitRecordAuto: jest.fn(),
}))
jest.mock('../../../storage/boss-drops', () => ({ getBossDropRecords: jest.fn(), settleClearedBossDrops: jest.fn() }))
jest.mock('../../../storage/boss-party-settings', () => ({ getBossPartySetting: jest.fn() }))
jest.mock('../../../storage/data-start-date', () => ({ getDataStartDate: jest.fn() }))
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

import type { CachedCharacterBasicEntry } from '../../../storage/character-basic-cache'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { loadUnqueryablePeriodKeys, recordBossProfitFromWindow } from '../records'

const { getScheduleProbeLedger: getLedgerMock } = jest.requireMock('../../../storage/schedule-probe-ledger') as Record<string, jest.Mock>
const {
  getBossProfitRecords: getRecordsMock,
  upsertBossProfitRecord: upsertMock,
  markBossProfitRecordAuto: markAutoMock,
} = jest.requireMock('../../../storage/boss-profit') as Record<string, jest.Mock>
const { getBossDropRecords: getDropsMock, settleClearedBossDrops: settleDropsMock } = jest.requireMock('../../../storage/boss-drops') as Record<string, jest.Mock>
const { getBossPartySetting: getPartySettingMock } = jest.requireMock('../../../storage/boss-party-settings') as Record<string, jest.Mock>
const { getDataStartDate: dataStartMock } = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>

/** 캐릭터의 월드를 쿼리 캐시 `characterBasic(ocid)` 에 심는다. 시즌 보스를 기록할지가 이 월드로 갈린다. */
function seedWorld(ocid: string, world: string, worldKey: string): void {
  queryClient.setQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(ocid), {
    profile: { name: ocid, level: 0, imageUrl: '', accessFlag: true, world, worldKey },
    cachedAt: '2026-09-05T00:00:00.000Z',
  })
}

// KST 2026-09-05(토). 창은 8/23 ~ 9/4. 이번 주는 09-03, 지난 주는 08-27, 그 앞은 08-20.
const NOW = new Date('2026-09-05T03:00:00.000Z')

function observed(bosses: string[]) {
  return { kind: 'observed' as const, hasCompletion: bosses.length > 0, sections: {}, bosses }
}

beforeEach(() => {
  getLedgerMock.mockReset().mockResolvedValue({ unavailable: false, dates: {} })
  getRecordsMock.mockReset().mockResolvedValue([])
  upsertMock.mockReset().mockResolvedValue(undefined)
  markAutoMock.mockReset().mockResolvedValue(undefined)
  getDropsMock.mockReset().mockResolvedValue([])
  settleDropsMock.mockReset().mockResolvedValue(true)
  getPartySettingMock.mockReset().mockResolvedValue(null)
  dataStartMock.mockReset().mockResolvedValue(null)
  queryClient.clear()
  for (const ocid of ['o1', 'o2', 'ocid-1']) seedWorld(ocid, '스카니아', 'scania')
})

const upserted = () =>
  upsertMock.mock.calls.map(([r]) => `${r.bossKey}|${r.difficulty}|${r.cycle}|${r.periodKey}`)



describe('그 기간의 확정 상태는 조회 가능한 마지막 날의 응답이다', () => {
  it('같은 주의 마지막 관측이 이긴다. 앞의 관측은 그 기간을 안 정한다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        // 08-27 주(8/27~9/2). 앞날엔 하드, 마지막 날엔 익스트림으로 잡혀 있다.
        '2026-08-28': observed(['lotus|hard']),
        '2026-09-02': observed(['lotus|extreme']),
      },
    })

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).toContain('lotus|extreme|weekly|2026-08-27')
    expect(upserted()).not.toContain('lotus|hard|weekly|2026-08-27')
  })

  it('주기가 다르면 다른 기간 키로 든다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['lotus|hard', 'black_mage|hard']) },
    })

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).toContain('lotus|hard|weekly|2026-09-03')
    expect(upserted()).toContain('black_mage|hard|monthly|2026-09')
  })
})

/**
 * 시작일 2026-09-01(화)의 시작 주 목요일은 08-27 이다. 그 앞의 날로는 기록을 새로 만들지 않는다. 다른 조회가 받아 둔 응답이 기기에
 * 있어도 그렇다. 숨기기만 하면 시작일 앞 기록이 서버에 계속 쌓이기 때문이다. 그 달의 월간 보스는 시작 주 목요일 뒤의 응답으로 적는다.
 */
it('받아 둔 응답이 있어도 시작 주 목요일 앞의 날짜로 보스 기록을 만들지 않는다', async () => {
  dataStartMock.mockResolvedValue('2026-09-01')
  getLedgerMock.mockResolvedValue({
    unavailable: false,
    dates: {
      '2026-08-24': observed(['lotus|hard', 'black_mage|hard']),
      '2026-09-04': observed(['lotus|extreme']),
    },
  })

  await recordBossProfitFromWindow(['o1'], NOW)

  expect(upserted()).toEqual(['lotus|extreme|weekly|2026-09-03'])
})

// 지난 기간을 통째로 적는다. 쓰기마다 알리면 판을 구독하는 화면이 그만큼 다시 그려진다.
it('기간마다 적는 반복은 판 알림을 모으는 반복 안에서 돈다', async () => {
  const depths: number[] = []
  upsertMock.mockImplementation(async () => {
    depths.push(mockBatchDepth)
  })
  getLedgerMock.mockResolvedValue({
    unavailable: false,
    dates: { '2026-09-04': observed(['lotus|hard', 'black_mage|hard']) },
  })

  await recordBossProfitFromWindow(['o1'], NOW)

  expect(depths).toEqual([1, 1])
})

// 월드별 결정석 집계는 월드 key 로 가른다. 이름만 적으면 그 기록이 월드 모름으로 빠진다.
it('기록에 캐시의 월드 이름과 월드 key 를 함께 적는다', async () => {
  getLedgerMock.mockResolvedValue({
    unavailable: false,
    dates: { '2026-09-04': observed(['lotus|hard']) },
  })

  await recordBossProfitFromWindow(['o1'], NOW)

  expect(upsertMock).toHaveBeenCalledWith(expect.objectContaining({ world: '스카니아', worldKey: 'scania' }))
})

// 시즌 보스는 챌린저스 월드 캐릭터에만 기록한다(2026-09-17 사용자 지정). 넥슨 API 는 일반 월드 캐릭터에도
// 메이린을 목록에 넣어 준다.
describe('시즌 보스는 챌린저스 월드 캐릭터만 기록한다', () => {
  beforeEach(() => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['meirin|hard', 'lotus|hard']) },
    })
  })

  it('일반 월드 캐릭터는 시즌 보스를 건너뛰고 나머지는 기록한다', async () => {
    seedWorld('o1', '엘리시움', 'elysium')

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).toEqual(['lotus|hard|weekly|2026-09-03'])
  })

  it('월드를 모르면 시즌 보스를 이번에 건너뛴다', async () => {
    queryClient.removeQueries({ queryKey: queryKeys.characterBasic('o1') })

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).toEqual(['lotus|hard|weekly|2026-09-03'])
  })

  it('챌린저스 월드 캐릭터는 시즌 보스도 기록한다', async () => {
    seedWorld('o1', '챌린저스2', 'challengers_2')

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).toContain('meirin|hard|weekly|2026-09-03')
  })
})

describe('이미 있는 행은 안 건드린다', () => {
  it('같은 키의 기록이 있으면 다시 안 쓴다. 파티원 수를 덮으면 안 된다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['lotus|hard']) },
    })
    getRecordsMock.mockResolvedValue([
      { ocid: 'o1', bossKey: 'lotus', boss: '스우', difficulty: 'hard', cycle: 'weekly', periodKey: '2026-09-03', partySize: 3 },
    ])

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).not.toContain('lotus|hard|weekly|2026-09-03')
  })
})

describe('안 쓰는 길', () => {
  it('관측이 없으면 아무것도 안 쓴다', async () => {
    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upsertMock).not.toHaveBeenCalled()
  })

  it('조회할 수 없는 캐릭터는 건너뛴다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: true,
      dates: { '2026-09-04': observed(['lotus|hard']) },
    })

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upsertMock).not.toHaveBeenCalled()
  })

  it('그날 완료가 0건이면 그 기간엔 쓸 것이 없다', async () => {
    getLedgerMock.mockResolvedValue({ unavailable: false, dates: { '2026-09-04': observed([]) } })

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upsertMock).not.toHaveBeenCalled()
  })
})

// store.spec 에서 옮겨 온 커버리지 둘. 백필이 하던 일이 이 모듈로 왔다.
describe('처치 난이도 확정', () => {
  it('그룹당 실제 처치 난이도 하나만 기록한다. 이중 기록을 막는다', async () => {
    // 원장의 `bosses` 는 `selectBossProfitBosses` 를 이미 탄 값이라 그룹당 하나뿐이다.
    // 등록 난이도(하드)가 아니라 실제 처치 난이도(익스트림)가 온다.
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['lotus|extreme']) },
    })

    await recordBossProfitFromWindow(['o1'], NOW)

    const 스우행 = upserted().filter((key) => key.startsWith('lotus|'))
    expect(스우행).toEqual(['lotus|extreme|weekly|2026-09-03'])
  })

  // 처치한 수익 건이 있어야 이관의 쓰기를 대기 표에 넣지 않는다. 서버가 그 수익 건을 받아 같은 규칙으로 옮긴다.
  it('처치 기록을 적은 뒤에 다른 난이도 수익 건의 드롭을 처치한 수익 건으로 옮긴다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['lotus|extreme']) },
    })
    getDropsMock.mockResolvedValue([
      {
        ocid: 'o1',
        bossKey: 'lotus',
        boss: '스우',
        difficulty: 'hard',
        periodKey: '2026-09-03',
        dropIndex: 0,
        itemId: 'item-1',
        dropRecordId: null,
        category: 'equipment',
        itemKey: 'loose_control_machine_mark',
        itemName: '루즈 컨트롤 머신 마크',
        boxOriginKey: null,
        boxOrigin: null,
        ringLevel: null,
        quantity: 1,
        recordedAt: '2026-09-04T00:00:00.000Z',
        priceState: null,
        priceMeso: null,
        priceShare: null,
      },
    ])

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(settleDropsMock.mock.calls.map(([key, scope]) => [key.difficulty, scope])).toEqual([['extreme', 'group']])
    expect(upsertMock.mock.invocationCallOrder[0]).toBeLessThan(settleDropsMock.mock.invocationCallOrder[0])
  })
})

// 2026-09-17 패치. 가격은 동기화한 날이 아니라 처치의 기간이 고른다.
describe('가격은 처치의 기간으로 고른다', () => {
  const priceOf = (key: string): number | undefined =>
    upsertMock.mock.calls
      .map(([r]) => r)
      .find((r) => `${r.bossKey}|${r.difficulty}|${r.cycle}|${r.periodKey}` === key)?.priceMeso

  it('09-10 주 처치는 옛 가격, 09-17 주 처치는 새 가격이다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-09-16': observed(['zakum|chaos']),
        '2026-09-18': observed(['zakum|chaos']),
      },
    })

    // KST 2026-09-19(토). 창은 9/6 ~ 9/18.
    await recordBossProfitFromWindow(['o1'], new Date('2026-09-19T03:00:00.000Z'))

    expect(priceOf('zakum|chaos|weekly|2026-09-10')).toBe(8_080_000)
    expect(priceOf('zakum|chaos|weekly|2026-09-17')).toBe(4_040_000)
  })

  it('검은마법사는 9월 기간이 옛 가격, 10월 기간이 새 가격이다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-09-29': observed(['black_mage|hard']),
        '2026-10-02': observed(['black_mage|hard']),
      },
    })

    // KST 2026-10-03(토). 창은 9/20 ~ 10/2.
    await recordBossProfitFromWindow(['o1'], new Date('2026-10-03T03:00:00.000Z'))

    expect(priceOf('black_mage|hard|monthly|2026-09')).toBe(665_000_000)
    expect(priceOf('black_mage|hard|monthly|2026-10')).toBe(465_000_000)
  })
})

// ⚠️ 한 기간의 쓰기 실패가 나머지를 죽이면 안 된다. 쓰기는 타임아웃을 성공으로 위장하지 않아
// 실제로 던진다(`withSqliteTimeout`). 옛 백필은 (캐릭터, 기간)마다 자기 try 를 가졌다.
describe('한 기간이 죽어도 나머지는 산다', () => {
  it('앞 기간의 쓰기가 던져도 뒤 기간을 쓴다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        '2026-09-04': observed(['lotus|hard']),
        '2026-09-02': observed(['bellona|normal']),
      },
    })
    // 이번 주(2026-09-03)를 먼저 돈다. 그 쓰기만 던지게 한다.
    upsertMock.mockImplementation(async (record: { periodKey: string }) => {
      if (record.periodKey === '2026-09-03') throw new Error('sqlite timeout')
    })

    await recordBossProfitFromWindow(['o1'], NOW)

    expect(upserted()).toContain('bellona|normal|weekly|2026-08-27')
  })

  it('한 캐릭터가 죽어도 다음 캐릭터를 쓴다', async () => {
    getLedgerMock.mockImplementation(async (ocid: string) =>
      ocid === 'o1'
        ? Promise.reject(new Error('preferences'))
        : { unavailable: false, dates: { '2026-09-04': observed(['lotus|hard']) } },
    )

    await recordBossProfitFromWindow(['o1', 'o2'], NOW)

    expect(upserted()).toContain('lotus|hard|weekly|2026-09-03')
  })
})

// ⚠️ 실기기에서 본 상태 그대로. 데이터 삭제의 `boss` 그룹은 기록만 지우고 원장을 안 건드리므로, 원장에는
// 13일이 그대로 남아 있고 기록은 라이브 동기화가 만든 이번 주 것뿐이다. 그때 **지난 주 기록이
// 원장만으로 되살아나야** 한다. 되살아나지 않으면 화면이 그 주를 실패로 그린다.
it('기록만 지운 뒤 원장만으로 지난 주가 되살아난다', async () => {
  getLedgerMock.mockResolvedValue({
    unavailable: false,
    dates: {
      '2026-08-26': observed(['lotus|hard']),
      '2026-09-02': observed(['bellona|normal']),
      '2026-09-04': observed(['kaling|normal']),
    },
  })
  // 이번 주만 이미 기록돼 있다(라이브 자동 기록).
  getRecordsMock.mockImplementation(async (_ocids: string[], keys: string[]) =>
    keys.includes('2026-09-03')
      ? [{ ocid: 'o1', bossKey: 'kaling', boss: '카링', difficulty: 'normal', cycle: 'weekly', periodKey: '2026-09-03' }]
      : [],
  )

  await recordBossProfitFromWindow(['o1'], NOW)

  expect(upserted()).toContain('bellona|normal|weekly|2026-08-27')
  expect(upserted()).toContain('lotus|hard|weekly|2026-08-20')
  // 이번 주는 이미 있으니 다시 안 쓴다.
  expect(upserted()).not.toContain('kaling|normal|weekly|2026-09-03')
})

// 400 `OPENAPI00004` 는 그 (캐릭터, 날짜)의 영구한 답이라 원장에 굳는다. 집계 전(00009)은
// 시간이 지나면 풀리므로 아예 안 적는다. 둘의 구분이 저장소에 이미 있으니 판정도 그것을 읽어야
// 한다 - 안 읽으면 눌러도 같은 400 이 돌아오는 자리에 `다시 시도` 가 선다.
describe('loadUnqueryablePeriodKeys', () => {
  const outOfRange = { kind: 'outOfRange' as const }

  // 창(08-23 ~ 09-04)에서 08-20 주가 겹치는 날은 8/23~8/26 넷뿐이다. 그 앞 사흘은 애초에 못 부른다.
  const 겹치는날 = ['2026-08-23', '2026-08-24', '2026-08-25', '2026-08-26']

  it('원장이 이 ocid 를 조회 불가로 알면 창 안의 기간이 전부 든다', async () => {
    getLedgerMock.mockResolvedValue({ unavailable: true, dates: {} })

    const keys = await loadUnqueryablePeriodKeys(['o1'], NOW)

    expect(keys.has('o1|weekly|2026-08-27')).toBe(true)
    expect(keys.has('o1|weekly|2026-09-03')).toBe(true)
    expect(keys.has('o1|monthly|2026-09')).toBe(true)
  })

  it('부를 수 있던 날짜가 전부 400 이면 그 기간이 든다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: Object.fromEntries(겹치는날.map((day) => [day, outOfRange])),
    })

    const keys = await loadUnqueryablePeriodKeys(['o1'], NOW)

    expect(keys.has('o1|weekly|2026-08-20')).toBe(true)
  })

  // 안 물어본 날이 남아 있으면 그 날이 답을 줄 수 있다. 아직 `다시 시도` 가 맞는 말이다.
  it('하루라도 안 물어봤으면 안 든다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: Object.fromEntries(겹치는날.slice(1).map((day) => [day, outOfRange])),
    })

    const keys = await loadUnqueryablePeriodKeys(['o1'], NOW)

    expect(keys.has('o1|weekly|2026-08-20')).toBe(false)
  })

  it('하루라도 관측했으면 안 든다. 그 주는 읽힌 주다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: {
        ...Object.fromEntries(겹치는날.map((day) => [day, outOfRange])),
        '2026-08-26': observed([]),
      },
    })

    const keys = await loadUnqueryablePeriodKeys(['o1'], NOW)

    expect(keys.has('o1|weekly|2026-08-20')).toBe(false)
  })
})

// 사용자가 직접 적은 완료 위에 넥슨 기록이 얹히는 경로다. 난이도가 다르면 한 줄이 더 써지고 같은
// 처치가 두 번 세어진다.
describe('사용자가 적은 완료가 있으면', () => {
  const 사용자기록 = {
    ocid: 'ocid-1',
    bossKey: 'black_mage',
    boss: '검은 마법사',
    difficulty: 'hard',
    cycle: 'monthly' as const,
    periodKey: '2026-09',
    partySize: 2,
    priceMeso: 665_000_000,
    payoutMeso: 332_500_000,
    recordedAt: '2026-09-02T00:00:00.000Z',
    world: '스카니아',
    worldKey: 'scania',
    source: 'manual' as const,
  }

  it('넥슨이 다른 난이도 완료를 줘도 새로 안 쓴다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['black_mage|extreme']) },
    })
    getRecordsMock.mockResolvedValue([사용자기록])

    await recordBossProfitFromWindow(['ocid-1'], NOW)

    expect(upserted()).toEqual([])
  })

  it('넥슨이 같은 난이도 완료를 주면 표식을 걷는다', async () => {
    getLedgerMock.mockResolvedValue({
      unavailable: false,
      dates: { '2026-09-04': observed(['black_mage|hard']) },
    })
    getRecordsMock.mockResolvedValue([사용자기록])

    await recordBossProfitFromWindow(['ocid-1'], NOW)

    expect(markAutoMock).toHaveBeenCalledWith({
      ocid: 'ocid-1',
      bossKey: 'black_mage',
      difficulty: 'hard',
      periodKey: '2026-09',
    })
    expect(upserted()).toEqual([])
  })
})
