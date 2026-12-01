// 이번 주 수입 위젯의 순위와 순수익 글자. 앱과 웹이 같은 함수로 순위를 세워 같은 캐릭터가 같은 자리에 서는지 본다.
import type { WeeklyIncomeCharacterView } from '../view-model'
import { netMesoText, weeklyIncomeRanks } from '../weekly-income'

function character(key: string, incomeMeso: number, expenseMeso: number): WeeklyIncomeCharacterView {
  return { key, name: key, imageUrl: null, income: [], expense: [], incomeMeso, expenseMeso, netMeso: incomeMeso - expenseMeso }
}

const CHARACTERS = [character('a', 100, 90), character('b', 50, 0), character('c', 0, 0), character('d', 300, 400), character('e', 70, 10)]

describe('weeklyIncomeRanks', () => {
  it('고른 값이 큰 순으로 셋까지 세우고, 그 값이 0 인 캐릭터는 뺀다', () => {
    expect(weeklyIncomeRanks(CHARACTERS, '순수익').map((one) => one.key)).toEqual(['e', 'b', 'a'])
    expect(weeklyIncomeRanks(CHARACTERS, '수입').map((one) => one.key)).toEqual(['d', 'a', 'e'])
    expect(weeklyIncomeRanks(CHARACTERS, '지출').map((one) => one.key)).toEqual(['d', 'a', 'e'])
  })
})

describe('netMesoText', () => {
  // 0 에 부호를 붙이면 번 것도 잃은 것도 아닌 값이 한쪽으로 읽힌다.
  it('0 은 부호 없이, 나머지는 부호를 붙인다', () => {
    expect(netMesoText(0)).toBe('0')
    expect(netMesoText(1_500_000_000)).toMatch(/^\+/)
    expect(netMesoText(-1_500_000_000)).toMatch(/^−/)
  })
})
