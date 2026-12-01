/**
 * 보스 관리의 목록. 앱의 `BossManageScreen` 과 웹의 보스 관리 창이 같은 함수로 어느 보스를 어느 묶음에 세울지와 추적을 누른 결과를 정한다.
 */
import { WEEKLY_BOSS_CLEAR_LIMIT } from '../../lib/boss/boss-matching'
import { activeBossesInSection, bossCycleOf, isSeasonBoss, type BossEntry } from '../../lib/boss/bosses'
import { isChallengersWorld } from '../../lib/world/worlds'
import type { TrackingMode } from '../../storage/tracking-mode'
import type { BossCycle, BossDifficulty } from '../../types'
import { BOSS_SECTION_ORDER } from './displayed-bosses'
import type { BossCharacterView } from './views'

/**
 * 게임 스케줄러에 등록한 난이도(보스 key → 난이도). 난이도를 처음 고를 때 등록 난이도가 먼저고, 자동 모드의 등록한 보스만 보기가 이것으로
 * 거른다. 보스 표에 없는 보스는 관리 목록에 줄이 없어 넣지 않는다.
 *
 * @example registeredBossDifficulties(character).get('swoo')
 */
export function registeredBossDifficulties(character: BossCharacterView): Map<string, BossDifficulty> {
  const registered = new Map<string, BossDifficulty>()
  for (const boss of [...character.weeklyBosses, ...character.monthlyBosses]) {
    if (boss.isRegistered && boss.bossKey !== null) registered.set(boss.bossKey, boss.difficulty)
  }
  return registered
}

/** 관리 목록의 묶음 하나 */
export interface BossManageSection {
  readonly cycle: BossCycle
  readonly entries: readonly BossEntry[]
}

/**
 * 관리 목록. 보스 표에서 지금 기간에 유효한 보스이고, 스케줄러와 같은 차례(월간 위 주간)다. 시즌 보스는 챌린저스 월드 캐릭터에만 선다.
 *
 * 자동 모드는 `모든 보스 보기` 를 끄면 등록한 보스만 보인다. 등록이 하나도 없으면(새 캐릭터) 미등록 보스의 파티 인원을 미리 정할 수 있게
 * 모두 보인다. 이 판정은 묶음마다가 아니라 목록 전체로 한다. 검은 마법사만 등록한 캐릭터의 주간 묶음이 등록 0 이라고 모두 보이면 안 된다.
 * 빈 묶음은 제목도 서지 않는다.
 *
 * @example bossManageSections(character, { mode, showAllBosses })
 */
export function bossManageSections(
  character: BossCharacterView,
  options: { readonly mode: TrackingMode; readonly showAllBosses: boolean; readonly now?: Date },
): BossManageSection[] {
  const now = options.now ?? new Date()
  const showsSeasonBosses = isChallengersWorld(character.worldKey)
  const registered = registeredBossDifficulties(character)
  const registeredOnly = options.mode === 'auto' && !options.showAllBosses && registered.size > 0
  return BOSS_SECTION_ORDER.map((cycle) => {
    const entries =
      cycle === 'monthly'
        ? activeBossesInSection('monthly', now)
        : showsSeasonBosses
          ? [...activeBossesInSection('weekly', now), ...activeBossesInSection('eventWeekly', now)]
          : activeBossesInSection('weekly', now)
    return { cycle, entries: registeredOnly ? entries.filter((entry) => registered.has(entry.key)) : entries }
  }).filter((section) => section.entries.length > 0)
}

/** 주간 12마리 한도에 드는 보스. 시즌 보스와 월간 보스는 한도 밖이다 */
export function countsTowardWeeklyLimit(bossKey: string): boolean {
  return bossCycleOf(bossKey) === 'weekly' && !isSeasonBoss(bossKey)
}

/**
 * 수동 모드에서 보스 줄을 누른 결과.
 *
 * - `set`: 초안의 추적 난이도를 이 값으로 둔다. `null` 은 끈다
 * - `limit`: 주간 12개를 모두 골라 켤 수 없다. 줄을 막지 않고 누르면 안내한다. 막으면 이유를 알릴 수 없다
 * - `none`: 고를 난이도가 없다
 *
 * 끈 보스를 다시 켜면 저장된 난이도로 돌아간다. 그래야 `저장` 도 다시 꺼진다. 저장된 난이도가 없으면 등록 난이도, 그다음 표의 첫 난이도다.
 *
 * @example toggledBossTracking({ bossKey, tracked, stored, registered, difficulties, trackedCount })
 */
export function toggledBossTracking(input: {
  readonly bossKey: string
  /** 초안을 얹은 지금 추적 난이도 */
  readonly tracked: BossDifficulty | null
  /** 저장된 추적 난이도 */
  readonly stored: BossDifficulty | null
  /** 게임에 등록한 난이도 */
  readonly registered: BossDifficulty | null
  /** 지금 기간에 고를 수 있는 난이도 */
  readonly difficulties: readonly BossDifficulty[]
  /** 초안을 얹은 목록의 한도에 드는 보스 수 */
  readonly trackedCount: number
}): { readonly kind: 'set'; readonly difficulty: BossDifficulty | null } | { readonly kind: 'limit' } | { readonly kind: 'none' } {
  if (input.tracked !== null) return { kind: 'set', difficulty: null }
  const difficulty = input.stored ?? input.registered ?? input.difficulties[0] ?? null
  if (difficulty === null) return { kind: 'none' }
  if (countsTowardWeeklyLimit(input.bossKey) && input.trackedCount >= WEEKLY_BOSS_CLEAR_LIMIT) return { kind: 'limit' }
  return { kind: 'set', difficulty }
}
