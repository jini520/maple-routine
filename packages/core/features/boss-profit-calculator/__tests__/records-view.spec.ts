// 계산 기록 줄의 글자와 합계. 앱 계산 기록 화면과 웹 계산 기록 창이 같은 줄을 세운다.
import { bossPayoutMeso, type CalculatorBoss } from '../../../lib/boss/boss-profit-calculator'
import type { BossProfitCalculatorRecord } from '../../../storage/boss-profit-calculator-records'
import { recordCharactersLabel, recordTitle, recordTotalMeso } from '../records-view'

const NOW = new Date('2026-10-20T12:00:00+09:00')

function record(ocids: readonly string[], bosses: CalculatorBoss[] = []): BossProfitCalculatorRecord {
  return { id: 'r1', savedAt: '2026-10-19T14:10:00.000Z', characters: ocids.map((ocid) => ({ ocid, bosses })) }
}

describe('recordTitle', () => {
  it('저장 시각을 한국 시간의 날짜와 시간으로 적어, UTC 로는 전날인 기록도 한국 날짜로 선다', () => {
    expect(recordTitle('2026-10-19T14:10:00.000Z')).toEqual({ date: '10월 19일 (월)', time: '23:10' })
    expect(recordTitle('2026-10-19T15:05:00.000Z')).toEqual({ date: '10월 20일 (화)', time: '00:05' })
  })
})

describe('recordCharactersLabel', () => {
  const tracked = [
    { ocid: 'b', characterName: '아무개' },
    { ocid: 'c', characterName: '누구' },
  ]

  it('추적하지 않는 캐릭터는 건너뛰고 첫 아는 이름을 쓰며, 나머지 캐릭터 수를 외 n 으로 단다', () => {
    expect(recordCharactersLabel(record(['gone', 'b', 'c']), tracked)).toBe('아무개 외 2')
  })

  it('캐릭터가 하나면 이름만이고, 아는 이름이 없으면 빈 글자다', () => {
    expect([recordCharactersLabel(record(['c']), tracked), recordCharactersLabel(record(['gone']), tracked)]).toEqual(['누구', ''])
  })
})

describe('recordTotalMeso', () => {
  it('요율이 빈 비율 보스는 캐릭터마다 그 캐릭터의 요율로 센다', () => {
    const ratio: CalculatorBoss = {
      bossKey: 'lotus',
      difficulty: 'hard',
      partySize: 2,
      shares: { myShare: 1, sharesTotal: 3, splitFeePercent: null },
    }
    const percents: Record<string, number> = { a: 3, b: 5 }
    const total = recordTotalMeso(record(['a', 'b'], [ratio]), NOW, (ocid) => percents[ocid] ?? null)

    expect(bossPayoutMeso(ratio, NOW, 3)).not.toBe(bossPayoutMeso(ratio, NOW, 5))
    expect(total).toBe(bossPayoutMeso(ratio, NOW, 3) + bossPayoutMeso(ratio, NOW, 5))
  })
})
