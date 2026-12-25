import type { CharacterGroup } from '../../boss-profit/character-groups'
import type { BossProfitRow } from '../../boss-profit/rows'
import { tutorialBossRow } from '../boss-row'

function row(bossKey: string, overrides: Partial<BossProfitRow> = {}): BossProfitRow {
  return { ocid: 'ocid-1', bossKey, difficulty: 'hard', cycle: 'weekly', periodKey: '2026-12-24', isComplete: false, ...overrides } as BossProfitRow
}

function group(...bossRows: BossProfitRow[]): CharacterGroup {
  return { bossRows } as CharacterGroup
}

describe('tutorialBossRow', () => {
  it('월간 줄과 인원을 고칠 수 없는 줄을 건너뛰고 첫 주간 줄을 고른다', () => {
    const groups = [
      group(row('monthly', { cycle: 'monthly' }), row('priceless', { isComplete: true, priceMeso: null })),
      group(row('second'), row('third')),
    ]
    expect(tutorialBossRow(groups, {})?.bossKey).toBe('second')
  })

  it('화면에 `변경` 이 없는 줄도 건너뛰고, 남는 줄이 없으면 null 이다', () => {
    const groups = [group(row('hidden'))]
    expect(tutorialBossRow(groups, {}, ({ bossKey }) => bossKey === 'hidden')).toBeNull()
  })
})
