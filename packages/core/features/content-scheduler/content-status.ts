/**
 * 컨텐츠 카드에 그릴 상태. 앱과 웹의 컨텐츠 카드가 같은 분기로 배지 · 진행률 바 · 그림을 고르게 하는 계산.
 *
 * 카드 종류는 이름이 아니라 컨텐츠 key 와 표의 `category` · `type` 으로 가른다. 완료인지는 `content-completion.ts` 에
 * 묻고, 그보다 많은 상태(진행 중 · `n층` · `n점` · `n회 완료`)를 여기서 정한다. 분기가 앱과 웹에 따로 있으면 같은
 * 항목이 두 곳에서 다른 배지로 나온다.
 */
import { contentDisplayNameOf, findContent } from '../../lib/scheduler/contents'
import {
  FAITHFUL_INVESTIGATION_KEY,
  GUILD_FLAG_RACE_KEY,
  GUILD_MISSION_POINTS_KEY,
  GUILD_UNDERGROUND_WATERWAY_KEY,
  MONSTER_PARK_EXTREME_KEY,
  MU_LUNG_DOJO_KEY,
  isWeeklyQuestContent,
  isWeeklyRegionalContent,
} from '../../lib/scheduler/content-kinds'
import { isContentBlocked } from '../../lib/scheduler/required-level'
import type { DailyContent, WeeklyContent } from '../../types'
import { weeklyContentCompletion } from './content-completion'

/** 배지 색의 뜻. 앱과 웹이 각자 색으로 옮긴다 */
export type ContentBadgeTone = 'idle' | 'active' | 'done' | 'count'

export interface ContentBadge {
  readonly label: string
  readonly tone: ContentBadgeTone
  /** `마감` 만 굵다. 보스 카드의 마감과 같은 배지 */
  readonly bold?: boolean
}

export interface ContentStatus {
  /** 컨텐츠 표의 이름. 표에 없으면 API 이름 */
  readonly name: string
  /** 오른쪽 끝 배지. 일일 퀘스트가 상태를 주지 않으면 `null` */
  readonly badge: ContentBadge | null
  /** 이름과 배지 사이 진행률 바. 횟수 카드만 있고, 진행 불가면 없다 */
  readonly progress: { readonly now: number; readonly max: number } | null
  /** 그림 카드인가. 기본 카드(표에 없는 횟수 컨텐츠)는 그림을 고를 종류가 없어 `false` */
  readonly illustrated: boolean
}

/** 그림을 까는 유일한 일일 횟수 컨텐츠. 다른 일일 횟수 컨텐츠는 그림 없는 카드 */
const MONSTER_PARK_KEY = 'monster_park'

/** 퀘스트 상태의 배지. 웹 타일은 이 셋을 글자 대신 모서리나 무표시로 그린다 */
export const QUEST_STATE_BADGES: Readonly<Record<0 | 1 | 2, ContentBadge>> = {
  0: { label: '시작 안함', tone: 'idle' },
  1: { label: '진행 중', tone: 'active' },
  2: { label: '완료', tone: 'done' },
}

/** 진행 불가는 상태 배지를 바꾸기만 한다. 배지를 하나 더하면 좁은 카드에서 줄이 바뀐다 */
const BLOCKED_BADGE: ContentBadge = { label: '진행 불가', tone: 'idle' }
const CLOSED_BADGE: ContentBadge = { label: '마감', tone: 'idle', bold: true }

/**
 * 지하 수로 점수 글자. 스케줄러 카드 배지와 today 남은 스케줄이 같은 꼴을 쓴다. 꼴이 다르면 같은 값으로 읽히지 않는다.
 *
 * @example scoreLabelOf(quest.score) // '52480점'
 */
export function scoreLabelOf(score: number): string {
  return `${score}점`
}

function questStateBadge(questState: 0 | 1 | 2 | null): ContentBadge | null {
  return questState === null ? null : QUEST_STATE_BADGES[questState]
}

/** 결정 함수가 완료로 세면 완료, 아니면 시작 안함. 카드의 완료 배지와 링의 완료 수가 같은 판정 */
function completionBadge(content: WeeklyContent): ContentBadge {
  return QUEST_STATE_BADGES[weeklyContentCompletion(content) === 'complete' ? 2 : 0]
}

function countStatus(name: string, content: DailyContent | WeeklyContent, illustrated: boolean, isBlocked: boolean): ContentStatus {
  if (isBlocked) return { name, badge: BLOCKED_BADGE, progress: null, illustrated }
  return {
    name,
    badge: { label: `${content.nowCount}/${content.maxCount}`, tone: 'count' },
    progress: { now: content.nowCount, max: content.maxCount },
    illustrated,
  }
}

/** 무릉도장 · 성실한 조사는 `quest_state` 를 그대로 읽지 않는다 */
function weeklyQuestBadge(content: WeeklyContent): ContentBadge | null {
  if (content.contentKey === MU_LUNG_DOJO_KEY) {
    return content.nowCount > 0 ? { label: `${content.nowCount}층`, tone: 'active' } : QUEST_STATE_BADGES[0]
  }
  // 조사 2회(2/2)도 퀘스트는 진행 중이라 `2회 완료` 다. 완료는 다른 주간 퀘스트처럼 상태 2 다.
  if (content.contentKey === FAITHFUL_INVESTIGATION_KEY && content.questState === 1) {
    return { label: `${content.nowCount}회 완료`, tone: 'active' }
  }
  return questStateBadge(content.questState)
}

/**
 * 일일 컨텐츠 카드의 상태. 일일 퀘스트 · 몬스터파크 · 그 밖의 횟수 컨텐츠 세 가지.
 *
 * @param characterLevel 카드를 보는 캐릭터의 레벨. 모르면 `null` 이고 진행 가능으로 본다
 * @example dailyContentStatus(content, character.level)
 */
export function dailyContentStatus(content: DailyContent, characterLevel: number | null): ContentStatus {
  const name = contentDisplayNameOf(content.contentKey, content.apiName)
  const isBlocked = isContentBlocked(characterLevel, content.contentKey)
  if (content.kind === 'quest') {
    return { name, badge: isBlocked ? BLOCKED_BADGE : questStateBadge(content.questState), progress: null, illustrated: true }
  }
  return countStatus(name, content, content.contentKey === MONSTER_PARK_KEY, isBlocked)
}

/**
 * 주간 컨텐츠 카드의 상태. 길드 셋 · 에픽 던전 · 지역 컨텐츠 · 메이플 유니온 · 주간 퀘스트 · 기본 카드 순서로 가른다.
 *
 * 순서가 바뀌면 같은 항목이 다른 카드로 나오므로 완료 판정도 같은 순서를 따른다. 길드 셋과 유니온은 표에 요구 레벨이
 * 없어 진행 불가가 되지 않는다.
 *
 * @param characterLevel 카드를 보는 캐릭터의 레벨. 모르면 `null` 이고 진행 가능으로 본다
 * @param isWeeklyLimitClosed 계열 주간 한도가 찬 미완료 항목인가. 판정은 `weeklyLimitClosedKeys`
 * @example weeklyContentStatus(content, character.level, closedKeys.has(content.contentKey))
 */
export function weeklyContentStatus(content: WeeklyContent, characterLevel: number | null, isWeeklyLimitClosed: boolean): ContentStatus {
  const name = contentDisplayNameOf(content.contentKey, content.apiName)
  const isBlocked = isContentBlocked(characterLevel, content.contentKey)
  const entry = findContent(content.contentKey)
  const art = (badge: ContentBadge | null): ContentStatus => ({ name, badge, progress: null, illustrated: true })

  // 지하 수로는 점수에 상한이 없어 바 없이 `n점` 이다.
  if (content.contentKey === GUILD_UNDERGROUND_WATERWAY_KEY) return art({ label: scoreLabelOf(content.nowCount), tone: 'count' })
  if (content.contentKey === GUILD_MISSION_POINTS_KEY) return countStatus(name, content, true, false)
  // 플래그 레이스는 참여했는지만 알 수 있다.
  if (content.contentKey === GUILD_FLAG_RACE_KEY) return art(completionBadge(content))
  if (entry?.category === 'epic_dungeon') {
    // 진행 불가가 마감보다 앞이다. 마감은 완료와 같은 상자라 카드 끝이 안 흔들린다.
    return art(isBlocked ? BLOCKED_BADGE : isWeeklyLimitClosed ? CLOSED_BADGE : completionBadge(content))
  }
  if (isWeeklyRegionalContent(entry)) {
    // 익스트림 몬스터파커만 횟수가 아니라 실제 quest_state 로 진행 상태를 준다.
    const badge = content.contentKey === MONSTER_PARK_EXTREME_KEY ? questStateBadge(content.questState) : completionBadge(content)
    return art(isBlocked ? BLOCKED_BADGE : badge)
  }
  if (entry?.category === 'maple_union') return art(questStateBadge(content.questState))
  if (isWeeklyQuestContent(entry)) return art(isBlocked ? BLOCKED_BADGE : weeklyQuestBadge(content))
  return countStatus(name, content, false, isBlocked)
}
