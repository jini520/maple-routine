// 다음 파티 스케줄 위젯이 그릴 회차와 D-day 줄의 글자.
import { dDayLabelOf, shownOccurrences, whenLabelOf, type NextPartyTiming } from '../next-party'

const MINUTE_MS = 60_000
// 2026-11-27(금) 12:00 KST
const NOW = Date.parse('2026-11-27T12:00:00+09:00')

/** KST 날짜와 시각으로 만든 한 시간짜리 회차 */
function 회차(dateKey: string, timeKst: string, minutes = 60): NextPartyTiming & { id: string } {
  const startsAtMs = Date.parse(`${dateKey}T${timeKst}:00+09:00`)
  return { id: `${dateKey} ${timeKst}`, dateKey, startsAtMs, endsAtMs: startsAtMs + minutes * MINUTE_MS }
}

describe('shownOccurrences', () => {
  // 오늘 파티가 여럿이면 한 번에 보여야 한다(사용자 지정).
  it('진행 중이거나 오늘 시작할 회차를 모두 시작 순으로 그린다', () => {
    const list = [회차('2026-11-27', '11:30'), 회차('2026-11-27', '14:00'), 회차('2026-11-27', '23:00'), 회차('2026-11-28', '10:00')]

    expect(shownOccurrences(list, NOW).map((one) => one.id)).toEqual([
      '2026-11-27 11:30',
      '2026-11-27 14:00',
      '2026-11-27 23:00',
    ])
  })

  it('오늘 이미 끝난 회차는 그리지 않는다', () => {
    const list = [회차('2026-11-27', '09:00'), 회차('2026-11-27', '14:00')]

    expect(shownOccurrences(list, NOW).map((one) => one.id)).toEqual(['2026-11-27 14:00'])
  })

  // 자정을 넘겨 어제 시작한 회차도 지금 하고 있다.
  it('어제 시작해 아직 안 끝난 회차도 그린다', () => {
    const list = [회차('2026-11-26', '23:00', 14 * 60), 회차('2026-11-28', '10:00')]

    expect(shownOccurrences(list, NOW).map((one) => one.id)).toEqual(['2026-11-26 23:00'])
  })

  it('오늘 남은 회차가 없으면 시작 전인 가장 가까운 회차 하나만 그린다', () => {
    const list = [회차('2026-11-27', '09:00'), 회차('2026-11-29', '21:00'), 회차('2026-11-30', '21:00')]

    expect(shownOccurrences(list, NOW).map((one) => one.id)).toEqual(['2026-11-29 21:00'])
  })

  it('남은 회차가 없으면 비어 있다', () => {
    expect(shownOccurrences([회차('2026-11-27', '09:00')], NOW)).toEqual([])
  })
})

describe('D-day 줄', () => {
  it('오늘 시작 전이면 `D-0` 과 남은 시간이다', () => {
    const today = 회차('2026-11-27', '13:30')

    expect(dDayLabelOf(today, NOW)).toBe('D-0')
    expect(whenLabelOf(today, NOW)).toBe('1시간 30분 뒤')
  })

  it('오늘이 아니면 KST 오늘부터의 날 수와 요일 · 날짜다', () => {
    const later = 회차('2026-11-30', '00:30')

    expect(dDayLabelOf(later, NOW)).toBe('D-3')
    expect(whenLabelOf(later, NOW)).toBe('월 11/30')
  })

  // 내일도 `내일` 이 아니라 요일과 날짜다. D-1 이 이미 내일을 말한다.
  it('내일은 `D-1` 과 요일 · 날짜다', () => {
    const tomorrow = 회차('2026-11-28', '21:00')

    expect(dDayLabelOf(tomorrow, NOW)).toBe('D-1')
    expect(whenLabelOf(tomorrow, NOW)).toBe('토 11/28')
  })

  it('진행 중이면 어제 시작했어도 `D-0` 과 `진행 중` 이다', () => {
    const overnight = 회차('2026-11-26', '23:00', 14 * 60)

    expect(dDayLabelOf(overnight, NOW)).toBe('D-0')
    expect(whenLabelOf(overnight, NOW)).toBe('진행 중')
  })

  // 기기 표준시가 KST 가 아니어도 날 수는 KST 날짜로 센다. 23:30 KST 에 다음 날 회차는 D-1 이다.
  it('KST 자정 앞뒤로 날 수가 바뀐다', () => {
    const tomorrow = 회차('2026-11-28', '00:10')
    const lateNight = Date.parse('2026-11-27T23:30:00+09:00')

    expect(dDayLabelOf(tomorrow, lateNight)).toBe('D-1')
    expect(dDayLabelOf(tomorrow, Date.parse('2026-11-28T00:05:00+09:00'))).toBe('D-0')
  })
})
