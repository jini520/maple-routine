// 보스 관리 목록과 줄을 누른 결과. 앱 `BossManageScreen` 과 웹 보스 관리 창이 같은 함수로 어느 보스를 세우고, 켜고 끌 때 어느 난이도로
// 켜는지, 주간 한도에서 막는지 본다.
import { bossManageSections, toggledBossTracking } from '../manage-list'
import { withBossPartyDraft, withBossTrackingDraft, EMPTY_BOSS_MANAGE_DRAFT } from '../manage-draft'
import type { BossCharacterView } from '../views'
import { matchBossContent, WEEKLY_BOSS_CLEAR_LIMIT } from '../../../lib/boss/boss-matching'
import { bossKeyOfApiName } from '../../../lib/boss/bosses'
import type { BossCycle, BossDifficulty } from '../../../types'
import type { ManualTrackedItem } from '../../../types/scheduler'

function registered(name: string, difficulty: BossDifficulty, cycle: BossCycle) {
  return matchBossContent({ bossKey: bossKeyOfApiName(name), apiName: name, difficulty, cycle, isRegistered: true, isComplete: false, ownComplete: false })
}

function character(overrides: Partial<BossCharacterView> = {}): BossCharacterView {
  return {
    ocid: 'ocid-1',
    characterName: '아델',
    worldKey: 'elysium',
    weeklyBosses: [],
    monthlyBosses: [],
    weeklyBossClearCount: 0,
    weeklyBossClearLimitCount: 12,
    isStale: false,
    syncedAt: null,
    error: null,
    ...overrides,
  }
}

const keysOf = (sections: ReturnType<typeof bossManageSections>) => sections.map((section) => [section.cycle, section.entries.map((entry) => entry.key)])

describe('보스 관리 목록', () => {
  it('월간 위 주간이고, 수동 모드는 등록과 상관없이 지금 유효한 보스를 모두 세운다', () => {
    const sections = bossManageSections(character({ monthlyBosses: [registered('검은 마법사', 'hard', 'monthly')] }), { mode: 'manual', showAllBosses: false })
    expect(sections.map((section) => section.cycle)).toEqual(['monthly', 'weekly'])
    expect(sections[1].entries.map((entry) => entry.key)).toContain('lucid')
  })

  it('자동 모드에서 `모든 보스 보기` 를 끄면 등록한 보스만이고, 검은 마법사만 등록해도 주간 묶음이 모두 보이지 않는다', () => {
    const view = character({ monthlyBosses: [registered('검은 마법사', 'hard', 'monthly')] })
    expect(keysOf(bossManageSections(view, { mode: 'auto', showAllBosses: false }))).toEqual([['monthly', ['black_mage']]])
    expect(bossManageSections(view, { mode: 'auto', showAllBosses: true })).toHaveLength(2)
  })

  it('자동 모드에서 등록이 하나도 없으면 미등록 보스의 파티를 미리 정할 수 있게 모두 세운다', () => {
    expect(bossManageSections(character(), { mode: 'auto', showAllBosses: false })).toHaveLength(2)
  })

  it('챌린저스 월드가 아니면 시즌 보스 줄이 없다', () => {
    const weekly = bossManageSections(character(), { mode: 'manual', showAllBosses: false }).find((section) => section.cycle === 'weekly')
    expect(weekly?.entries.some((entry) => entry.isSeasonBoss)).toBe(false)
  })
})

describe('보스 줄을 누른 결과', () => {
  const base = { bossKey: 'lucid', tracked: null, stored: null, registered: null, difficulties: ['easy', 'normal', 'hard'] as BossDifficulty[], trackedCount: 0 }

  it('켜진 줄은 끈다', () => {
    expect(toggledBossTracking({ ...base, tracked: 'hard' })).toEqual({ kind: 'set', difficulty: null })
  })

  it('끈 줄을 다시 켜면 저장된 난이도, 없으면 게임에 등록한 난이도, 그것도 없으면 표의 첫 난이도로 켠다', () => {
    expect(toggledBossTracking({ ...base, stored: 'normal', registered: 'hard' })).toEqual({ kind: 'set', difficulty: 'normal' })
    expect(toggledBossTracking({ ...base, registered: 'hard' })).toEqual({ kind: 'set', difficulty: 'hard' })
    expect(toggledBossTracking(base)).toEqual({ kind: 'set', difficulty: 'easy' })
  })

  it('주간 12개를 다 고른 뒤에는 주간 보스를 켜지 않고 안내한다. 월간 보스는 한도 밖이다', () => {
    expect(toggledBossTracking({ ...base, trackedCount: WEEKLY_BOSS_CLEAR_LIMIT })).toEqual({ kind: 'limit' })
    expect(toggledBossTracking({ ...base, bossKey: 'black_mage', difficulties: ['hard'], trackedCount: WEEKLY_BOSS_CLEAR_LIMIT })).toEqual({
      kind: 'set',
      difficulty: 'hard',
    })
  })
})

describe('관리 초안', () => {
  const stored: ManualTrackedItem[] = [{ kind: 'boss', bossKey: 'lucid', difficulty: 'hard' }]

  it('저장된 난이도로 되돌린 보스는 초안에서 빠져 `저장` 이 다시 꺼진다', () => {
    const changed = withBossTrackingDraft(EMPTY_BOSS_MANAGE_DRAFT, stored, 'lucid', 'normal')
    expect(changed.tracking).toEqual({ lucid: 'normal' })
    expect(withBossTrackingDraft(changed, stored, 'lucid', 'hard').tracking).toEqual({})
  })

  it('저장된 파티 설정과 같은 약속을 `적용` 하면 초안에 남지 않는다', () => {
    const shares = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }
    const setting = { bossKey: 'lucid', difficulty: 'hard' as const, partySize: 2, shares }
    const storedSettings = { items: stored, partySizes: { key: 2 }, partyShares: {} }
    expect(withBossPartyDraft(EMPTY_BOSS_MANAGE_DRAFT, storedSettings, 'key', setting).party).toEqual({})
    expect(withBossPartyDraft(EMPTY_BOSS_MANAGE_DRAFT, storedSettings, 'key', { ...setting, partySize: 3 }).party).toEqual({ key: { ...setting, partySize: 3 } })
  })

  it('주인을 든 초안은 주인을 그대로 둔다', () => {
    expect(withBossTrackingDraft({ ...EMPTY_BOSS_MANAGE_DRAFT, ocid: 'ocid-1' }, stored, 'lucid', null).ocid).toBe('ocid-1')
  })
})
