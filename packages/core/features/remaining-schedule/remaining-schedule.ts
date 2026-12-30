/**
 * 캐릭터 하나의 체크리스트와 남은 스케줄을 세는 함수. today 의 남은 스케줄(앱 · 웹)과 미완료 스케줄 알림이 같이 부른다.
 *
 * 판정은 새로 쓰지 않고 스케줄러 화면의 함수를 부른다. 표시 대상 · 완료 · 요구 레벨 · 주간 보스 한도가 화면과 한 글자라도
 * 다르면 알림이 말하는 것과 화면이 말하는 것이 갈린다.
 */
import { bossNameOf } from '../../lib/boss/bosses'
import { applyManualCompletions } from '../../lib/boss/manual-completion'
import { GUILD_UNDERGROUND_WATERWAY_KEY } from '../../lib/scheduler/content-kinds'
import { contentShortNameOf } from '../../lib/scheduler/contents'
import { isBossBlocked, isContentBlocked } from '../../lib/scheduler/required-level'
import type { TrackingMode } from '../../storage/tracking-mode'
import type { BossCycle, BossDifficulty } from '../../types'
import type { ManualTrackedItem } from '../../types/scheduler'
import {
  displayedBosses,
  weeklyBossTally,
  weeklyClearedCount,
  type DisplayedBoss,
  type WeeklyBossTally,
} from '../boss-scheduler/displayed-bosses'
import type { BossCharacterView } from '../boss-scheduler/store'
import { dailyContentCompletion, weeklyContentCompletion } from '../content-scheduler/content-completion'
import { displayedDailyContents, displayedWeeklyContents } from '../content-scheduler/displayed-contents'
import type { ContentCharacterView } from '../content-scheduler/store'

/** 남은 보스 한 줄 */
export interface RemainingBossView {
  /** 보스 key. 보스 표에 없는 보스는 `null` 이고 그때 `name` 이 API 원문이다. */
  bossKey: string | null
  /** 보이는 이름. 보스 표의 이름, 표에 없으면 API 원문. */
  name: string
  difficulty: BossDifficulty
}

export interface RemainingScheduleInput {
  /** 컨텐츠 스케줄러의 캐릭터 뷰. 없으면 컨텐츠는 비어 있다 */
  content: ContentCharacterView | undefined
  /** 보스 스케줄러의 캐릭터 뷰. 없으면 보스는 비어 있다 */
  boss: BossCharacterView | undefined
  trackingMode: TrackingMode
  /** 이 캐릭터의 수동 추적 컨텐츠 */
  manualContentItems: ManualTrackedItem[]
  manualBossByOcid: Record<string, ManualTrackedItem[]> | null
  /** 사용자가 직접 적은 완료(`bossKey|difficulty`) */
  manualCompletedByOcid: Record<string, readonly string[]>
  /** 지금 주간 기간 키 */
  weeklyPeriodKey: string
  now: Date
}

/** 이름 목록이다. 주간 보스만 주간 한도로 자른 수를 따로 든다. 이름은 후보를 모두 두어 남은 수보다 많을 수 있다 */
export interface RemainingSchedule {
  dailyNames: string[]
  weeklyNames: string[]
  weeklyBosses: RemainingBossView[]
  /** 이번 주에 더 잡을 수 있는 주간 보스 수(`WeeklyBossTally.remaining`) */
  weeklyBossRemainingCount: number
  monthlyBosses: RemainingBossView[]
}

/** 체크리스트의 퀘스트 한 줄 */
export interface ChecklistQuest {
  /** 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이다. 화면이 지역 아이콘을 찾는다 */
  contentKey: string | null
  /** 표의 짧은 이름. 표에 없으면 API 원문 */
  name: string
  done: boolean
  /** 지하 수로의 점수. 점수에 상한이 없어 남은 스케줄이 완료 대신 점수를 보인다. 다른 컨텐츠는 `null` */
  score: number | null
}

/**
 * 체크리스트의 보스 한 줄. 끝낸 보스의 `difficulty` 는 등록한 난이도가 아니라 잡은 난이도다. 주간 한도로 막힌 마감 보스는 남은 것도 끝낸 것도
 * 아니라 줄이 없다
 */
export interface ChecklistBoss extends RemainingBossView {
  done: boolean
}

/** 캐릭터 하나에게 보이는 일일 · 주간 퀘스트와 주간 · 월간 보스. 끝낸 것까지 든다 */
export interface ScheduleChecklist {
  daily: ChecklistQuest[]
  weekly: ChecklistQuest[]
  weeklyBosses: ChecklistBoss[]
  /** 주간 보스 묶음의 남은 수와 전체. 등록 밖 처치로 목록이 열둘을 넘어도 12 안에서 센다 */
  weeklyBossTally: WeeklyBossTally
  monthlyBosses: ChecklistBoss[]
}

/**
 * 캐릭터 하나의 체크리스트. 남은 것을 세는 `remainingScheduleOf` 도 이것에서 고른다.
 *
 * 표시 대상으로 먼저 거른다. `dailyContents` 는 등록 여부와 무관하게 게임에 있는 항목 전부라 그냥 담으면 모든 캐릭터가 카탈로그 길이로
 * 같아진다. 공유 항목은 표시 대상 판정이 이미 뺀다. 요구 레벨 미달은 이 캐릭터로는 못 하므로 담지 않는다.
 */
export function scheduleChecklistOf(input: RemainingScheduleInput): ScheduleChecklist {
  const { content, boss } = input
  const contentsInput = {
    dailyContents: content?.dailyContents ?? [],
    weeklyContents: content?.weeklyContents ?? [],
    manualItems: input.manualContentItems,
  }
  const characterLevel = content?.level ?? boss?.level ?? null
  const daily = displayedDailyContents(contentsInput, input.trackingMode, input.weeklyPeriodKey)
    .filter((item) => !isContentBlocked(characterLevel, item.contentKey))
    .map((item) => questOf(item, dailyContentCompletion(item) === 'complete'))
  const weekly = displayedWeeklyContents(contentsInput, input.trackingMode, input.weeklyPeriodKey)
    .filter((item) => !isContentBlocked(characterLevel, item.contentKey))
    .map((item) => questOf(item, weeklyContentCompletion(item) === 'complete'))

  const weeklyShown = shownBosses(input, 'weekly', characterLevel)

  return {
    daily,
    weekly,
    weeklyBosses: checklistBosses(weeklyShown, killedDifficulties(input, 'weekly')),
    weeklyBossTally:
      input.boss === undefined
        ? { remaining: 0, total: 0 }
        : weeklyBossTally(weeklyShown, weeklyClearedCount(input.boss, input.manualCompletedByOcid)),
    monthlyBosses: checklistBosses(shownBosses(input, 'monthly', characterLevel), killedDifficulties(input, 'monthly')),
  }
}

/** 캐릭터 하나의 남은 스케줄. 체크리스트에서 끝내지 않은 것만 고른다 */
export function remainingScheduleOf(input: RemainingScheduleInput): RemainingSchedule {
  return remainingOfChecklist(scheduleChecklistOf(input))
}

/** 체크리스트에서 끝내지 않은 것. 뷰모델이 체크리스트를 한 번 만들고 남은 것도 함께 낼 때 쓴다 */
export function remainingOfChecklist(checklist: ScheduleChecklist): RemainingSchedule {
  const left = <T extends { done: boolean }>(items: readonly T[]): T[] => items.filter((item) => !item.done)
  const boss = ({ bossKey, name, difficulty }: ChecklistBoss): RemainingBossView => ({ bossKey, name, difficulty })
  return {
    dailyNames: left(checklist.daily).map((item) => item.name),
    weeklyNames: left(checklist.weekly).map((item) => item.name),
    weeklyBosses: left(checklist.weeklyBosses).map(boss),
    weeklyBossRemainingCount: checklist.weeklyBossTally.remaining,
    monthlyBosses: left(checklist.monthlyBosses).map(boss),
  }
}

function questOf(item: { contentKey: string | null; apiName: string; nowCount: number }, done: boolean): ChecklistQuest {
  const score = item.contentKey === GUILD_UNDERGROUND_WATERWAY_KEY ? item.nowCount : null
  return { contentKey: item.contentKey, name: contentShortNameOf(item.contentKey, item.apiName), done, score }
}

/** 이 캐릭터가 할 수 있는 표시 목록. 요구 레벨 미달은 이 캐릭터의 일이 아니라 뺀다 */
function shownBosses(input: RemainingScheduleInput, cycle: BossCycle, characterLevel: number | null): DisplayedBoss[] {
  if (input.boss === undefined) return []
  return displayedBosses(input.boss, cycle, input.trackingMode, input.manualBossByOcid, input.manualCompletedByOcid, input.now).filter(
    (matched) => !isBossBlocked(characterLevel, matched.bossKey, matched.difficulty),
  )
}

/** 보스를 난이도와 상관없이 가리키는 값. 표에 없는 보스는 key 가 없어 API 원문이다 */
function bossIdentityOf(boss: { bossKey: string | null; apiName: string }): string {
  return boss.bossKey ?? boss.apiName
}

/**
 * 보스마다 실제로 잡은 난이도. 표시 목록은 다른 난이도로 잡은 것도 등록한 난이도의 완료(`isComplete`)로 싣기 때문에, 옮기지 않은
 * `ownComplete` 에서 찾는다.
 */
function killedDifficulties(input: RemainingScheduleInput, cycle: BossCycle): ReadonlyMap<string, BossDifficulty> {
  if (input.boss === undefined) return new Map()
  const synced = cycle === 'weekly' ? input.boss.weeklyBosses : input.boss.monthlyBosses
  const manualKeys = new Set(input.manualCompletedByOcid[input.boss.ocid] ?? [])
  return new Map(
    applyManualCompletions(synced, manualKeys)
      .filter((boss) => boss.ownComplete)
      .map((boss) => [bossIdentityOf(boss), boss.difficulty]),
  )
}

function checklistBosses(shown: readonly DisplayedBoss[], killed: ReadonlyMap<string, BossDifficulty>): ChecklistBoss[] {
  return (
    shown
      // 마감은 잡을 수 없어 남은 것이 아니고, 잡지 않아 끝낸 것도 아니다. 끝낸 것에 넣으면 끝낸 보스가 열넷처럼 한도보다 많아진다.
      .filter((matched) => !matched.isWeeklyLimitClosed)
      .map((matched) => ({
        bossKey: matched.bossKey,
        name: bossNameOf(matched.bossKey, matched.apiName),
        difficulty: matched.isComplete && !matched.ownComplete ? (killed.get(bossIdentityOf(matched)) ?? matched.difficulty) : matched.difficulty,
        done: matched.isComplete,
      }))
  )
}
