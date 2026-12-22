// 가계부가 읽는 날짜 범위. 화면과 층이 **같은 범위**를 봐야 한다.
import {
  apiWindowRange,
  dataStartChoiceRange,
  dataStartFloorDateKey,
  defaultCashbookRange,
  floorMonthKey,
  floorWeekStartKey,
  historyFloorDateKey,
  monthWindow,
  monthWindowRange,
  startWeekFloorDateKey,
  startWeekFloorMonthKey,
  startWeekFloorWeekKey,
} from '../range'

describe('monthWindow: 채워 둘 달', () => {
  // **보는 달이 먼저**다. 그 달이 늦게 오면 옮긴 화면이 빈 채로 남는다.
  it('보는 달을 앞에 두고 가까운 순으로 넓힌다', () => {
    expect(monthWindow('2026-06', '2026-12')).toEqual([
      '2026-06',
      '2026-05',
      '2026-07',
      '2026-04',
      '2026-08',
      // 창 밖이어도 이번 달은 늘 든다. `오늘` 이 기다릴 자리를 없앤다.
      '2026-12',
    ])
  })

  // 창 안에 이미 들어 있으면 두 번 넣지 않는다.
  it('이번 달이 창 안이면 그대로 다섯이다', () => {
    expect(monthWindow('2026-10', '2026-12')).toEqual([
      '2026-10',
      '2026-09',
      '2026-11',
      '2026-08',
      '2026-12',
    ])
  })

  /**
   * **이번 달보다 뒤는 안 채운다.** 그 뒤로는 화살표가 죽어 있어 갈 수 없고 채워 봐야 빈 표다.
   */
  it('이번 달이 천장이다', () => {
    expect(monthWindow('2026-08', '2026-08')).toEqual(['2026-08', '2026-07', '2026-06'])
  })

  it('해를 넘긴다', () => {
    expect(monthWindow('2026-01', '2026-12')).toEqual([
      '2026-01',
      '2025-12',
      '2026-02',
      '2025-11',
      '2026-03',
      '2026-12',
    ])
  })
})

/**
 * 층에 알리는 것은 **창 전체 하나의 범위**다. 보이는 격자만 알리면 이웃 달이 기기 DB 에 없는
 * 채로 남아, 옮겼을 때 그릴 것이 없다.
 */
describe('monthWindowRange: 층에 알리는 범위', () => {
  it('창의 첫 달 1일에서 마지막 달 말일까지다', () => {
    expect(monthWindowRange('2026-06', '2026-12')).toEqual({
      from: '2026-04-01',
      to: '2026-08-31',
    })
  })

  it('천장에 걸리면 그만큼 좁다', () => {
    expect(monthWindowRange('2026-08', '2026-08')).toEqual({
      from: '2026-06-01',
      to: '2026-08-31',
    })
  })
})

/**
 * 층이 마운트에서 쓰는 값이다. 화면이 첫 렌더에 알릴 범위와 **같아야** 층이 두 번째 회차를
 * 안 연다.
 */
describe('defaultCashbookRange', () => {
  it('이번 달까지의 여섯 달이다', () => {
    // KST 2026-08-23. UTC 로는 05:00 이라 날짜가 안 넘어간다.
    expect(defaultCashbookRange(new Date('2026-08-23T05:00:00Z'))).toEqual({
      from: '2026-03-01',
      to: '2026-08-31',
    })
  })

  it('화면이 이번 달에서 알리는 범위와 같다', () => {
    const now = new Date('2026-08-23T05:00:00Z')
    expect(defaultCashbookRange(now)).toEqual(apiWindowRange('2026-08', '2026-08-23'))
  })
})

/**
 * **Open API 로 거슬러 올라가는 한도.** 넥슨은 2년까지 주지만 앱은 1년 6개월로 끊는다.
 * 이미 받아 둔 날은 이 한도와 무관하다 - 기기 DB 에서 읽는다.
 */
describe('historyFloorDateKey', () => {
  /**
   * 오늘이 2026-09-10 이면 1년 6개월 전은 2025년 3월이다. 날짜(3/9)가 아니라 **그 달 1일이 든
   * 리셋 주의 목요일**이 한도다. 2025-03-01 은 토요일이라 그 주는 **2025-02-27(목)** 에 시작한다.
   */
  it('그 달 1일이 든 리셋 주의 목요일이다. 앞 달로 넘어갈 수 있다', () => {
    expect(historyFloorDateKey('2026-09-10')).toBe('2025-02-27')
  })

  // 1일이 목요일이면 그 날이 곧 주의 시작이라 그대로다.
  it('1일이 목요일이면 그 날이다', () => {
    // 2026-01-01 은 목요일이다. 그 18개월 뒤가 2027-07 이다.
    expect(historyFloorDateKey('2027-07-15')).toBe('2026-01-01')
  })
})

describe('apiWindowRange: 층에 알리는 범위', () => {
  // 통계의 월간 추이가 여섯 달이다. 가계부와 통계가 같은 범위를 써야 기다림이 한 번이다.
  it('창에 보는 달까지의 여섯 달을 더한다', () => {
    expect(apiWindowRange('2026-08', '2026-09-10')).toEqual({
      from: '2026-03-01',
      to: monthWindowRange('2026-08', '2026-09').to,
    })
  })

  it('지난 달을 보면 그 달 기준 여섯 달과 그 달의 창을 함께 덮는다', () => {
    expect(apiWindowRange('2026-05', '2026-09-29')).toEqual({ from: '2025-12-01', to: '2026-07-31' })
  })

  it('창이 한도 아래로 내려가면 한도에서 끊는다', () => {
    // 2025-03 을 보면 여섯 달은 2024-10-01 부터인데 한도가 2025-02-27 이다.
    expect(apiWindowRange('2025-03', '2026-09-10')).toEqual({
      from: '2025-02-27',
      to: '2025-05-31',
    })
  })

  /**
   * 한도 밖의 달은 화살표가 막아 앱에서는 안 나지만, 함수는 답을 내야 한다. 뒤집힌 범위를 주면
   * `datesBetween` 이 빈 목록을 낸다.
   */
  // 여섯 달을 앞에 붙이면 뒤집힌 범위가 풀려 한도부터 이번 달까지 통째로 받게 된다. 그러면 안 된다.
  it('한도 밖의 달은 받을 날이 없다', () => {
    const range = apiWindowRange('2024-05', '2026-09-10')
    expect(range.from > range.to).toBe(true)
  })
})

/**
 * **한도 아래로는 못 간다**(사용자 지정). 그 아래에 기기 DB 의 기록이 남아 있어도 안 간다.
 * 새로 받을 길이 없어 반쪽만 채워진 달이 되고, 화면이 그것을 그 달의 전부처럼 말하게 된다.
 */
describe('갈 수 있는 바닥', () => {
  // 오늘이 2026-09 면 1년 6개월 전은 2025-03 이다. 월간은 거기서 멈춘다.
  it('월간의 바닥은 1년 6개월 전 그 달이다', () => {
    expect(floorMonthKey('2026-09')).toBe('2025-03')
  })

  /**
   * **주간이 며칠 더 간다.** 월간의 바닥이 3월이어도 주간은 2월 27일에 시작하는 그 한 주까지
   * 간다. 그 주가 3월 1일을 들고 있어서다.
   */
  it('주간의 바닥은 그 달 1일이 든 주라 앞 달에서 시작할 수 있다', () => {
    expect(floorWeekStartKey('2026-09')).toBe('2025-02-27')
  })

  it('조회 한도와 주간의 바닥이 같은 날이다', () => {
    expect(historyFloorDateKey('2026-09-10')).toBe(floorWeekStartKey('2026-09'))
  })
})

/**
 * 기록 시작일로 고를 수 있는 날. 2026-12-22(화)의 18개월 하한은 2025-05-29, 이번 주 목요일은 2026-12-17 이다.
 * 끝을 이번 주 목요일로 막는 것은 이번 주가 시작일로 나뉘지 않게 하려는 것이고, 가장 이른 손입력으로 막는 것은
 * 손으로 적은 기록이 숨는 자리에 놓이지 않게 하려는 것이다.
 */
describe('dataStartChoiceRange: 기록 시작일로 고를 수 있는 날', () => {
  const TODAY = '2026-12-22'

  it('손입력이 없으면 18개월 하한부터 이번 주 목요일까지다', () => {
    expect(dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: null })).toEqual({
      min: '2025-05-29',
      max: '2026-12-17',
    })
  })

  it('가계부 기록이 이번 주 목요일보다 이르면 그 기록의 날이 끝이다', () => {
    expect(dataStartChoiceRange(TODAY, { cashbookDateKey: '2026-11-24', bossDateKey: null }).max).toBe('2026-11-24')
  })

  // 보스 기록은 시작 주 목요일로 갈린다. 12-11(금)의 리셋 주는 12-10 목요일부터 12-16 수요일까지라, 12-16 까지는 그 기록이 보인다.
  it('드롭 · 직접 완료가 이르면 그 기록이 든 리셋 주의 수요일이 끝이다', () => {
    expect(dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: '2026-12-11' }).max).toBe('2026-12-16')
  })

  it('가계부 기록과 보스 기록이 함께 있으면 더 이른 끝을 쓴다', () => {
    expect(dataStartChoiceRange(TODAY, { cashbookDateKey: '2026-12-14', bossDateKey: '2026-12-11' }).max).toBe('2026-12-14')
  })

  // 하한보다 앞으로는 고를 수 없어 고를 수 있는 날이 하한 하나만 남는다.
  it('손입력이 18개월 하한보다 이르면 하한 하나만 고른다', () => {
    expect(dataStartChoiceRange(TODAY, { cashbookDateKey: '2025-03-02', bossDateKey: null })).toEqual({
      min: '2025-05-29',
      max: '2025-05-29',
    })
  })
})

describe('기록 시작일이 정하는 하한', () => {
  const TODAY = '2026-12-22'

  // 강화 기록은 고른 날을 주에 맞추지 않는다(사용자 선택).
  it('강화 기록과 손입력의 하한은 시작일이고, 시작일이 18개월 하한보다 이르면 하한이다', () => {
    expect(dataStartFloorDateKey(TODAY, '2026-12-15')).toBe('2026-12-15')
    expect(dataStartFloorDateKey(TODAY, '2025-01-02')).toBe('2025-05-29')
    expect(dataStartFloorDateKey(TODAY, null)).toBe('2025-05-29')
  })

  // 보스 기록이 시작 주 목요일 앞의 기간이면 숨으므로, 보는 자리는 그 목요일에서 멈춘다.
  it('보는 자리의 가장 이른 날은 시작 주 목요일이다', () => {
    expect(startWeekFloorDateKey(TODAY, '2026-12-15')).toBe('2026-12-10')
    expect(startWeekFloorDateKey(TODAY, '2025-01-02')).toBe('2025-05-29')
  })

  // 2026-11-02(월)의 시작 주 목요일은 앞 달의 10-29 다. 그 목요일이 든 달까지 간다.
  it('가장 이른 달과 주는 시작 주 목요일이 든 달과 주다', () => {
    expect(startWeekFloorMonthKey('2026-12', '2026-11-02')).toBe('2026-10')
    expect(startWeekFloorWeekKey('2026-12', '2026-11-02')).toBe('2026-10-29')
  })

  it('시작일이 없으면 지금의 바닥 그대로다', () => {
    expect(startWeekFloorMonthKey('2026-12', null)).toBe(floorMonthKey('2026-12'))
    expect(startWeekFloorWeekKey('2026-12', null)).toBe(floorWeekStartKey('2026-12'))
  })
})
