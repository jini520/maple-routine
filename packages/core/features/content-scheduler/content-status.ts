/**
 * 컨텐츠 하나의 상태 글자와 그림을 까는지. 앱과 웹의 타일(`content-tile.ts`)이 읽는다.
 *
 * 종류는 이름이 아니라 컨텐츠 key 와 표의 `category` · `type` 으로 가른다. 완료인지는 `content-completion.ts` 에
 * 묻고, 그보다 많은 상태(진행 중 · `n층` · `n점` · `n회 완료`)를 여기서 정한다.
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

export interface ContentStatus {
  /** 컨텐츠 표의 이름. 표에 없으면 API 이름 */
  readonly name: string
  /** 상태 글자. 일일 퀘스트가 상태를 주지 않으면 `null` */
  readonly label: string | null
  /** 그림을 까는가. 표에 없는 횟수 컨텐츠는 그림을 고를 종류가 없어 `false` */
  readonly illustrated: boolean
}

/** 그림을 까는 유일한 일일 횟수 컨텐츠. 다른 일일 횟수 컨텐츠는 그림이 없다 */
const MONSTER_PARK_KEY = 'monster_park'

/** 퀘스트 상태의 글자. 타일은 이 셋을 글자로 쓰지 않고 완료만 흐림으로 보인다 */
export const QUEST_STATE_LABELS: Readonly<Record<0 | 1 | 2, string>> = { 0: '시작 안함', 1: '진행 중', 2: '완료' }

const BLOCKED_LABEL = '진행 불가'
const CLOSED_LABEL = '마감'

/**
 * 지하 수로 점수 글자. 스케줄러 타일과 today 남은 스케줄이 같은 꼴을 쓴다. 꼴이 다르면 같은 값으로 읽히지 않는다.
 *
 * @example scoreLabelOf(quest.score) // '52480점'
 */
export function scoreLabelOf(score: number): string {
  return `${score}점`
}

function questStateLabel(questState: 0 | 1 | 2 | null): string | null {
  return questState === null ? null : QUEST_STATE_LABELS[questState]
}

/** 결정 함수가 완료로 세면 완료, 아니면 시작 안함. 타일의 완료와 링의 완료 수가 같은 판정 */
function completionLabel(content: WeeklyContent): string {
  return QUEST_STATE_LABELS[weeklyContentCompletion(content) === 'complete' ? 2 : 0]
}

function countStatus(name: string, content: DailyContent | WeeklyContent, illustrated: boolean, isBlocked: boolean): ContentStatus {
  return { name, label: isBlocked ? BLOCKED_LABEL : `${content.nowCount}/${content.maxCount}`, illustrated }
}

/** 무릉도장 · 성실한 조사는 `quest_state` 를 그대로 읽지 않는다 */
function weeklyQuestLabel(content: WeeklyContent): string | null {
  if (content.contentKey === MU_LUNG_DOJO_KEY) {
    return content.nowCount > 0 ? `${content.nowCount}층` : QUEST_STATE_LABELS[0]
  }
  // 조사 2회(2/2)도 퀘스트는 진행 중이라 `2회 완료` 다. 완료는 다른 주간 퀘스트처럼 상태 2 다.
  if (content.contentKey === FAITHFUL_INVESTIGATION_KEY && content.questState === 1) {
    return `${content.nowCount}회 완료`
  }
  return questStateLabel(content.questState)
}

/**
 * 일일 컨텐츠의 상태. 일일 퀘스트 · 몬스터파크 · 그 밖의 횟수 컨텐츠 세 가지.
 *
 * @param characterLevel 항목을 보는 캐릭터의 레벨. 모르면 `null` 이고 진행 가능으로 본다
 * @example dailyContentStatus(content, character.level)
 */
export function dailyContentStatus(content: DailyContent, characterLevel: number | null): ContentStatus {
  const name = contentDisplayNameOf(content.contentKey, content.apiName)
  const isBlocked = isContentBlocked(characterLevel, content.contentKey)
  if (content.kind === 'quest') {
    return { name, label: isBlocked ? BLOCKED_LABEL : questStateLabel(content.questState), illustrated: true }
  }
  return countStatus(name, content, content.contentKey === MONSTER_PARK_KEY, isBlocked)
}

/**
 * 주간 컨텐츠의 상태. 길드 셋 · 에픽 던전 · 지역 컨텐츠 · 메이플 유니온 · 주간 퀘스트 · 표에 없는 컨텐츠 순서로 가른다.
 *
 * 순서가 바뀌면 같은 항목이 다른 상태로 나오므로 완료 판정도 같은 순서를 따른다. 길드 셋과 유니온은 표에 요구 레벨이
 * 없어 진행 불가가 되지 않는다.
 *
 * @param characterLevel 항목을 보는 캐릭터의 레벨. 모르면 `null` 이고 진행 가능으로 본다
 * @param isWeeklyLimitClosed 계열 주간 한도가 찬 미완료 항목인가. 판정은 `weeklyLimitClosedKeys`
 * @example weeklyContentStatus(content, character.level, closedKeys.has(content.contentKey))
 */
export function weeklyContentStatus(content: WeeklyContent, characterLevel: number | null, isWeeklyLimitClosed: boolean): ContentStatus {
  const name = contentDisplayNameOf(content.contentKey, content.apiName)
  const isBlocked = isContentBlocked(characterLevel, content.contentKey)
  const entry = findContent(content.contentKey)
  const art = (label: string | null): ContentStatus => ({ name, label, illustrated: true })

  // 지하 수로는 점수에 상한이 없어 `n점` 이다.
  if (content.contentKey === GUILD_UNDERGROUND_WATERWAY_KEY) return art(scoreLabelOf(content.nowCount))
  if (content.contentKey === GUILD_MISSION_POINTS_KEY) return countStatus(name, content, true, false)
  // 플래그 레이스는 참여했는지만 알 수 있다.
  if (content.contentKey === GUILD_FLAG_RACE_KEY) return art(completionLabel(content))
  if (entry?.category === 'epic_dungeon') {
    // 진행 불가가 마감보다 앞이다.
    return art(isBlocked ? BLOCKED_LABEL : isWeeklyLimitClosed ? CLOSED_LABEL : completionLabel(content))
  }
  if (isWeeklyRegionalContent(entry)) {
    // 익스트림 몬스터파커만 횟수가 아니라 실제 quest_state 로 진행 상태를 준다.
    const label = content.contentKey === MONSTER_PARK_EXTREME_KEY ? questStateLabel(content.questState) : completionLabel(content)
    return art(isBlocked ? BLOCKED_LABEL : label)
  }
  if (entry?.category === 'maple_union') return art(questStateLabel(content.questState))
  if (isWeeklyQuestContent(entry)) return art(isBlocked ? BLOCKED_LABEL : weeklyQuestLabel(content))
  return countStatus(name, content, false, isBlocked)
}
