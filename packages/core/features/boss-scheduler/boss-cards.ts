/**
 * 보스 스케줄러의 카드 목록. 앱의 `BossScreen` 과 웹의 보스 스케줄러가 같은 함수로 묶음 · 필터 · 배지를 정한다.
 *
 * 화면마다 따로 두면 같은 캐릭터의 같은 보스가 앱과 웹에서 다른 배지로 서거나, 솔로 · 파티 필터가 다른 보스를 가린다.
 */
import { getCurrentBossProfitPeriod } from '../../lib/boss/boss-profit-period'
import type { MatchedBoss } from '../../lib/boss/boss-matching'
import { isBossActiveIn } from '../../lib/boss/bosses'
import { isBossBlocked } from '../../lib/scheduler/required-level'
import { isChallengersWorld } from '../../lib/world/worlds'
import type { TrackingMode } from '../../storage/tracking-mode'
import type { BossCycle } from '../../types'
import type { ManualTrackedItem } from '../../types/scheduler'
import { displayedBossSections, weeklyClearedCount, type DisplayedBoss } from './displayed-bosses'
import { partySizeKey, type PartyFilter } from './store'
import type { BossCharacterView } from './views'

/**
 * 카드 오른쪽 끝 배지. 차례는 `진행 불가` → `마감` → `완료` 다.
 *
 * - `blocked`: 요구 레벨 미달. 완료 여부는 게임이 준 스냅샷이지 이 캐릭터가 잡을 수 있다는 뜻이 아니다
 * - `closed`: 주간 12마리를 채운 뒤 남은 미처치 보스. 완료로 칠하면 안 잡은 보스가 보스 수익의 결정석 금액이 된다
 * - `complete`: 이번 기간에 잡았다
 */
export type BossCardStatus = 'blocked' | 'closed' | 'complete'

export const BOSS_CARD_STATUS_LABEL: Record<BossCardStatus, string> = { blocked: '진행 불가', closed: '마감', complete: '완료' }

/**
 * 보스 카드의 배지. 없으면 `null` 이다.
 *
 * @example bossCardStatus(boss, character.level ?? null)
 */
export function bossCardStatus(boss: DisplayedBoss, characterLevel: number | null): BossCardStatus | null {
  if (isBossBlocked(characterLevel, boss.bossKey, boss.difficulty)) return 'blocked'
  if (boss.isWeeklyLimitClosed) return 'closed'
  return boss.isComplete ? 'complete' : null
}

/**
 * 그 보스의 파티 인원. 보스 표에 없는 보스는 저장할 key 가 없어 `undefined` 이고, 설정이 없는 조합도 `undefined` 다.
 *
 * @example bossPartySize(partySizes, ocid, boss)
 */
export function bossPartySize(partySizes: Readonly<Record<string, number>>, ocid: string, boss: MatchedBoss): number | undefined {
  return boss.bossKey === null ? undefined : partySizes[partySizeKey(ocid, boss.bossKey, boss.difficulty)]
}

/**
 * 솔로 · 파티 필터를 건 목록. 설정이 없는 조합은 솔로(1인)다. 원소 타입을 좁히지 않아 `DisplayedBoss` 가 들어오면 그대로 나간다.
 *
 * @example filterBossesByParty(bosses, ocid, partySizes, 'party')
 */
export function filterBossesByParty<T extends MatchedBoss>(
  bosses: readonly T[],
  ocid: string,
  partySizes: Readonly<Record<string, number>>,
  filter: PartyFilter,
): T[] {
  if (filter === 'all') return [...bosses]
  return bosses.filter((boss) => {
    const size = bossPartySize(partySizes, ocid, boss) ?? 1
    return filter === 'party' ? size >= 2 : size <= 1
  })
}

/**
 * `주간` 묶음 제목 끝의 시즌 배지. 챌린저스 월드 캐릭터에 지금 기간의 시즌 보스가 있을 때만 서고, 등록 여부와 상관없이 그 보스를
 * 잡았는지다. 다른 월드 캐릭터는 `null` 이다.
 */
export type WeeklySeasonState = 'complete' | 'incomplete'

export function weeklySeasonState(character: BossCharacterView, now: Date = new Date()): WeeklySeasonState | null {
  if (!isChallengersWorld(character.worldKey)) return null
  const periodKey = getCurrentBossProfitPeriod('weekly', now).periodKey
  const seasonBosses = character.weeklyBosses.filter((boss) => boss.isSeasonBoss && isBossActiveIn(boss.bossKey, periodKey, now, boss.difficulty))
  if (seasonBosses.length === 0) return null
  return seasonBosses.some((boss) => boss.isComplete) ? 'complete' : 'incomplete'
}

/** 카드 안 묶음 하나. 필터가 모두 가린 묶음은 목록에 없다 */
export interface BossCardSection {
  readonly cycle: BossCycle
  readonly label: string
  /** `주간` 의 처치 수(`3/12`). 앱이 세고 직접 적은 완료도 든다. 한도는 주간에만 있어 `월간` 은 `null` 이다 */
  readonly count: string | null
  /** `주간` 의 시즌 배지 */
  readonly season: WeeklySeasonState | null
  readonly bosses: readonly DisplayedBoss[]
}

/**
 * 캐릭터 카드의 목록.
 *
 * - `displayedCount`: 필터 전 보스 수. 0 이면 추적 · 등록이 없다는 빈 안내다
 * - `filteredCount`: 필터 뒤 보스 수. 보스는 있는데 0 이면 필터에 맞는 보스가 없다는 안내다
 */
export interface BossCardList {
  readonly sections: readonly BossCardSection[]
  readonly displayedCount: number
  readonly filteredCount: number
}

/**
 * 한 캐릭터의 카드 목록. 표시 판정은 `displayedBossSections` 가 하고 여기서는 필터를 걸고 빈 묶음을 걷는다. 빈 묶음의 제목이 남으면
 * 여기 뭔가 있었다로 읽힌다.
 *
 * @example bossCardList(character, { mode, manualTrackedByOcid, manualCompletedByOcid, partySizes, filter })
 */
export function bossCardList(
  character: BossCharacterView,
  options: {
    readonly mode: TrackingMode
    readonly manualTrackedByOcid: Record<string, ManualTrackedItem[]> | null
    readonly manualCompletedByOcid?: Record<string, readonly string[]> | null
    readonly partySizes: Readonly<Record<string, number>>
    readonly filter: PartyFilter
    readonly now?: Date
  },
): BossCardList {
  const now = options.now ?? new Date()
  const sections = displayedBossSections(character, options.mode, options.manualTrackedByOcid, options.manualCompletedByOcid)
  const season = weeklySeasonState(character, now)
  // 뷰의 처치 수는 동기화 결과만 센 값이다. 직접 적은 완료를 얹어 다시 세야 카드의 `완료` 와 제목의 수가 같은 말을 한다.
  // 뷰의 수가 `null` 이면 조회할 수 없는 캐릭터라 `0/12` 로 적지 않는다.
  const weeklyCount =
    character.weeklyBossClearCount !== null && character.weeklyBossClearLimitCount !== null
      ? `${weeklyClearedCount(character, options.manualCompletedByOcid)}/${character.weeklyBossClearLimitCount}`
      : null
  const filtered = sections.map((section) => ({
    cycle: section.cycle,
    label: section.cycle === 'weekly' ? '주간' : '월간',
    count: section.cycle === 'weekly' ? weeklyCount : null,
    season: section.cycle === 'weekly' ? season : null,
    bosses: filterBossesByParty(section.bosses, character.ocid, options.partySizes, options.filter),
  }))
  return {
    sections: filtered.filter((section) => section.bosses.length > 0),
    displayedCount: sections.reduce((sum, section) => sum + section.bosses.length, 0),
    filteredCount: filtered.reduce((sum, section) => sum + section.bosses.length, 0),
  }
}
