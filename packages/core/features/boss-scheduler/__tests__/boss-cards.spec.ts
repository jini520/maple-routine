// 보스 스케줄러 카드 목록. 앱 `BossScreen` 과 웹 보스 스케줄러가 같은 함수로 묶음 · 필터 · 배지를 정하는지 본다. 화면 안에 있던 판정이라
// 화면을 그려야만 보이던 규칙(배지 차례 · 빈 묶음 걷기 · 필터가 가린 수)을 입출력으로 못 박는다.
import { bossCardList, bossCardStatus, filterBossesByParty } from '../boss-cards'
import type { DisplayedBoss } from '../displayed-bosses'
import { partySizeKey } from '../store'
import type { BossCharacterView } from '../views'
import { matchBossContent, type MatchedBoss } from '../../../lib/boss/boss-matching'
import { bossKeyOfApiName } from '../../../lib/boss/bosses'
import { INITIAL_BOSS_CATALOG, setBossCatalog } from '../../../lib/boss/catalog'
import type { BossContent, BossCycle, BossDifficulty } from '../../../types'

function boss(overrides: Partial<BossContent> & { name: string; difficulty: BossDifficulty; cycle: BossCycle }): MatchedBoss {
  const { name, ...rest } = overrides
  return matchBossContent({ bossKey: bossKeyOfApiName(name), apiName: name, isRegistered: true, isComplete: false, ownComplete: false, ...rest })
}

function character(overrides: Partial<BossCharacterView> = {}): BossCharacterView {
  return {
    ocid: 'ocid-1',
    characterName: '아델',
    level: 298,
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

const SWOO = boss({ name: '스우', difficulty: 'hard', cycle: 'weekly' })
const LUCID = boss({ name: '루시드', difficulty: 'hard', cycle: 'weekly' })
const BLACK_MAGE = boss({ name: '검은 마법사', difficulty: 'hard', cycle: 'monthly' })

describe('보스 카드 배지', () => {
  const shown = (matched: MatchedBoss, isWeeklyLimitClosed = false): DisplayedBoss => ({ ...matched, isWeeklyLimitClosed })

  it('요구 레벨 미달이면 잡았어도 `진행 불가` 다. 완료는 게임이 준 스냅샷이지 이 캐릭터가 잡을 수 있다는 뜻이 아니다', () => {
    expect(bossCardStatus(shown({ ...SWOO, isComplete: true }), 1)).toBe('blocked')
  })

  it('주간 한도를 채운 뒤 남은 보스는 완료가 아니라 `마감` 이다', () => {
    expect(bossCardStatus(shown(SWOO, true), 298)).toBe('closed')
    expect(bossCardStatus(shown({ ...SWOO, isComplete: true }), 298)).toBe('complete')
    expect(bossCardStatus(shown(SWOO), 298)).toBeNull()
  })

  it('레벨을 모르면 막지 않는다', () => {
    expect(bossCardStatus(shown({ ...SWOO, isComplete: true }), null)).toBe('complete')
  })
})

describe('솔로 · 파티 필터', () => {
  const partySizes = { [partySizeKey('ocid-1', 'lotus', 'hard')]: 2 }

  it('설정이 없는 조합은 솔로이고, 2인 이상이 파티다', () => {
    expect(filterBossesByParty([SWOO, LUCID], 'ocid-1', partySizes, 'party').map((entry) => entry.bossKey)).toEqual(['lotus'])
    expect(filterBossesByParty([SWOO, LUCID], 'ocid-1', partySizes, 'solo').map((entry) => entry.bossKey)).toEqual(['lucid'])
  })

  it('파티 인원은 캐릭터마다다. 다른 캐릭터의 설정은 이 캐릭터를 파티로 만들지 않는다', () => {
    expect(filterBossesByParty([SWOO], 'ocid-2', partySizes, 'party')).toEqual([])
  })
})

describe('카드 목록', () => {
  const options = { mode: 'auto', manualTrackedByOcid: null, partySizes: {}, filter: 'all' } as const

  it('월간이 위, 주간이 아래이고 주간 제목에만 처치 수가 붙는다', () => {
    const cleared = [SWOO, LUCID].map((entry) => ({ ...entry, isComplete: true, ownComplete: true }))
    const list = bossCardList(character({ weeklyBosses: cleared, monthlyBosses: [BLACK_MAGE], weeklyBossClearCount: 2 }), options)
    expect(list.sections.map((section) => [section.label, section.count])).toEqual([
      ['월간', null],
      ['주간', '2/12'],
    ])
  })

  // 넥슨이 완료를 주지 않아 사용자가 적은 처치도 한도를 차지한다. 카드는 `완료` 인데 제목이 그것을 안 세면 두 자리가 다른 말을 한다.
  it('주간 제목의 처치 수에 직접 적은 완료가 든다', () => {
    const list = bossCardList(character({ weeklyBosses: [SWOO, LUCID], weeklyBossClearCount: 0 }), {
      ...options,
      manualCompletedByOcid: { 'ocid-1': ['lotus|hard'] },
    })
    expect(list.sections[0].count).toBe('1/12')
  })

  it('처치 수를 모르는 캐릭터는 주간 제목에 수를 달지 않는다. `0/12` 는 안 잡았다는 단정이다', () => {
    const list = bossCardList(character({ weeklyBosses: [SWOO], weeklyBossClearCount: null, weeklyBossClearLimitCount: null }), options)
    expect(list.sections[0].count).toBeNull()
  })

  it('필터가 모두 가린 묶음은 제목째 걷고, 필터 전 수와 뒤 수를 함께 낸다', () => {
    const list = bossCardList(character({ weeklyBosses: [SWOO], monthlyBosses: [BLACK_MAGE] }), { ...options, filter: 'party' })
    expect(list.sections).toEqual([])
    expect(list.displayedCount).toBe(2)
    expect(list.filteredCount).toBe(0)
  })

  it('보스가 없으면 묶음도 수도 없다', () => {
    const list = bossCardList(character(), options)
    expect(list).toEqual({ sections: [], displayedCount: 0, filteredCount: 0 })
  })

  it('챌린저스 월드가 아닌 캐릭터는 시즌 배지가 없다', () => {
    const list = bossCardList(character({ weeklyBosses: [SWOO] }), options)
    expect(list.sections[0].season).toBeNull()
  })
})

describe('시즌 배지', () => {
  // 번들의 메이린은 시즌이 끝나 지금 기간에 서지 않는다. 시즌 중인 표로 바꿔 본다.
  beforeEach(() => {
    setBossCatalog({
      ...INITIAL_BOSS_CATALOG,
      bosses: INITIAL_BOSS_CATALOG.bosses.map((entry) => (entry.key === 'meirin' ? { ...entry, validFrom: undefined, validUntil: undefined } : entry)),
    })
  })
  afterAll(() => setBossCatalog(INITIAL_BOSS_CATALOG))

  const options = { mode: 'auto', manualTrackedByOcid: null, partySizes: {}, filter: 'all' } as const
  const meirin = (isComplete: boolean): MatchedBoss => boss({ name: '시즌 보스 메이린', difficulty: 'hard', cycle: 'weekly', isRegistered: false, isComplete })

  it('챌린저스 월드 캐릭터는 등록하지 않았어도 시즌 보스를 잡았는지가 주간 제목에 선다', () => {
    const season = (isComplete: boolean) =>
      bossCardList(character({ worldKey: 'challengers_2', weeklyBosses: [SWOO, meirin(isComplete)] }), options).sections.find(
        (section) => section.cycle === 'weekly',
      )?.season
    expect(season(true)).toBe('complete')
    expect(season(false)).toBe('incomplete')
  })
})
