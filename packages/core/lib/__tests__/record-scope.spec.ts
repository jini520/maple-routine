/**
 * 받은 범위의 계산. 받지 않은 주를 받은 것으로 세면 그 달이 기록이 없는 달로 보이고, 받은 주를 받지 않은 것으로 세면 페이지를 열 때마다
 * 서버를 부른다.
 */
import { isDateReceived, missingOfPeriod, missingRecords, weeksOfMonth, weeksOfPeriod, withReceived, type RecordScope } from '../record-scope'

// 2026-12-24 는 목요일이다.
const SCOPE: RecordScope = { from: '2026-12-24', weeks: ['2026-11-26'], whole: [] }

it('달이 바뀌는 주는 두 달에 모두 든다', () => {
  // 12월 1일은 11월 26일에 시작한 주의 화요일이다.
  expect(weeksOfMonth('2026-12')).toEqual(['2026-11-26', '2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31'])
  expect(weeksOfMonth('2026-11').at(-1)).toBe('2026-11-26')
  expect(weeksOfPeriod('2026-12')).toEqual(weeksOfMonth('2026-12'))
  expect(weeksOfPeriod('2026-12-17')).toEqual(['2026-12-17'])
})

it('받은 주는 `from` 부터 앞으로 오는 주와 따로 받은 주다', () => {
  expect(['2026-12-23', '2026-12-24', '2027-02-01', '2026-12-02', '2026-12-03'].map((day) => isDateReceived(SCOPE, day))).toEqual([
    false,
    true,
    true,
    true,
    false,
  ])
})

it('받지 않은 주와 묶음만 고르고, 전부 받은 기기와 다 받은 페이지는 `null` 이다', () => {
  const december = { weeks: weeksOfMonth('2026-12'), whole: ['cashbook'] as const }

  expect(missingRecords(SCOPE, december)).toEqual({ weeks: ['2026-12-03', '2026-12-10', '2026-12-17'], whole: ['cashbook'] })
  expect(missingRecords(null, december)).toBeNull()
  expect(missingRecords({ ...SCOPE, whole: ['cashbook'] }, { weeks: ['2026-12-24'], whole: ['cashbook'] })).toBeNull()
})

// `from` 부터의 가계부 기록은 묶음을 받지 않아도 기기에 있다. 보스 수익만 연 주까지 앞당기면 그 주의 가계부 기록이 있는 줄로 안다.
it('받은 주를 더하고, 가계부 묶음까지 받았을 때만 이어진 주까지 `from` 을 앞당긴다', () => {
  const next = withReceived({ ...SCOPE, weeks: ['2026-10-01', '2026-11-26'] }, { weeks: ['2026-12-10', '2026-12-17'], whole: ['drops'] })
  expect(next).toEqual({ from: '2026-12-24', weeks: ['2026-10-01', '2026-11-26', '2026-12-10', '2026-12-17'], whole: ['drops'] })

  expect(withReceived(next, { weeks: ['2026-12-03'], whole: ['cashbook'] })).toEqual({
    from: '2026-11-26',
    weeks: ['2026-10-01'],
    whole: ['cashbook', 'drops'],
  })
})

// 이번 주를 보는 today 가 서버를 기다리면 안 된다. 받지 않은 주를 하나 열면 그 달을 함께 받아, 주를 옮길 때마다 기다리지 않는다.
it('보스 기간은 그 기간의 주를 다 받았으면 받을 것이 없고, 아니면 그 달과 겹치는 받지 않은 주다', () => {
  expect(missingOfPeriod(SCOPE, '2026-12-24')).toBeNull()
  expect(missingOfPeriod(null, '2026-11')).toBeNull()
  expect(missingOfPeriod(SCOPE, '2026-12-10')).toEqual({ weeks: ['2026-12-03', '2026-12-10', '2026-12-17'], whole: [] })
  expect(missingOfPeriod(SCOPE, '2026-12')).toEqual({ weeks: ['2026-12-03', '2026-12-10', '2026-12-17'], whole: [] })
})
