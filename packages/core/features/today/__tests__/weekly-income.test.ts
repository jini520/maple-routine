// 이번 주 수입 위젯의 순위. 앱과 웹이 같은 함수로 순위를 세워 같은 캐릭터가 같은 자리에 서는지 본다.
import type { WeeklyIncomeCharacterView } from '../view-model'
import { weeklyIncomeRanks } from '../weekly-income'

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

