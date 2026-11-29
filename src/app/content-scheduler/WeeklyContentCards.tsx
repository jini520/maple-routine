/**
 * 주간 컨텐츠 카드. 에픽 던전 · 지역 주간 퀘스트 · 메이플 유니온 · 길드 3종.
 *
 * 카드마다 배지 구성이 다르고, 어느 것을 그릴지는 `WeeklyContentCard` 가 컨텐츠 key 와 표의 `category` 로 가른다.
 * 틀과 그림은 일일 카드와 같은 `ContentCardFrame` · `contentArtOf` 다. 카테고리는 묶음 제목이 말해 카드에 카테고리 배지를 달지 않는다.
 */
import { weeklyContentCompletion } from '../../features/content-scheduler/content-completion'
import { isContentBlocked } from '../../lib/scheduler/required-level'
import { contentDisplayNameOf, findContent } from '../../lib/scheduler/contents'
import type { WeeklyContent } from '../../types'

import { Badge } from '../../components/atoms'
import { WeeklyQuestStatus } from './content-badges'
import { contentArtOf } from './content-art'
import { ContentCardFrame } from './ContentCardFrame'
import { CountContentCard } from './DailyContentCards'
import { QUEST_STATE_LABELS, QUEST_STATE_VARIANT } from './quest-state'

import {
  GUILD_FLAG_RACE_KEY,
  GUILD_MISSION_POINTS_KEY,
  GUILD_UNDERGROUND_WATERWAY_KEY,
  MONSTER_PARK_EXTREME_KEY,
  isWeeklyQuestContent,
  isWeeklyRegionalContent,
} from '../../lib/scheduler/content-kinds'

export { GUILD_FLAG_RACE_KEY, GUILD_MISSION_POINTS_KEY, GUILD_UNDERGROUND_WATERWAY_KEY, MONSTER_PARK_EXTREME_KEY }

/** 진행 불가면 상태 배지를 **대체**한다(늘리지 않는다). */
const BLOCKED_BADGE = (
  <Badge variant="muted" className="shrink-0">
    진행 불가
  </Badge>
)

/** `quest_state` 배지. 상태가 없으면 아무것도 안 그린다. */
function questStateBadge(questState: 0 | 1 | 2 | null): React.JSX.Element | null {
  return questState === null ? null : (
    <Badge variant={QUEST_STATE_VARIANT[questState]}>{QUEST_STATE_LABELS[questState]}</Badge>
  )
}

/** 결정 함수가 완료로 세면 완료, 아니면 시작 안함. 카드의 완료 배지와 링의 완료 수가 같은 판정을 쓴다. */
function completionState(content: WeeklyContent): 0 | 2 {
  return weeklyContentCompletion(content) === 'complete' ? 2 : 0
}

/** 이름과 그림을 표에서 찾아 틀에 얹는다. 주간 카드가 모두 이것을 거친다. */
function WeeklyFrame(props: { content: WeeklyContent; trailing: React.ReactNode }): React.JSX.Element {
  const { content } = props
  return (
    <ContentCardFrame
      name={contentDisplayNameOf(content.contentKey, content.apiName)}
      art={contentArtOf(content.contentKey)}
      trailing={props.trailing}
    />
  )
}

export function EpicDungeonCard(props: {
  content: WeeklyContent
  /** 요구 레벨 미달. 상태 배지를 진행 불가 로 대체한다. */
  isBlocked?: boolean
  /** 계열 주간 한도가 찬 미완료 던전. 상태 배지를 마감 으로 대체한다. */
  isWeeklyLimitClosed?: boolean
}): React.JSX.Element {
  // 진행 불가 · 마감이면 상태 배지를 대체한다. 순서는 보스 카드와 같다. 마감은 완료와 같은 상자라 카드 끝이 안 흔들린다.
  return (
    <WeeklyFrame
      content={props.content}
      trailing={
        props.isBlocked === true ? (
          BLOCKED_BADGE
        ) : props.isWeeklyLimitClosed === true ? (
          <Badge variant="muted" weight="bold">
            마감
          </Badge>
        ) : (
          questStateBadge(completionState(props.content))
        )
      }
    />
  )
}

export function WeeklyRegionalContentCard(props: {
  content: WeeklyContent
  /** 요구 레벨 미달. 상태 배지를 진행 불가 로 대체한다. */
  isBlocked?: boolean
}): React.JSX.Element {
  const { content } = props
  // 익스트림 몬스터파커는 다른 지역 컨텐츠와 달리 now_count/max_count 가 아니라 실제
  // quest_state(0/1/2)로 진행 상태를 준다.
  const questState = content.contentKey === MONSTER_PARK_EXTREME_KEY ? content.questState : completionState(content)

  return <WeeklyFrame content={content} trailing={props.isBlocked === true ? BLOCKED_BADGE : questStateBadge(questState)} />
}

export function WeeklyQuestCard(props: {
  content: WeeklyContent
  /** 요구 레벨 미달. 상태 배지를 진행 불가 로 대체한다. */
  isBlocked?: boolean
}): React.JSX.Element {
  return (
    <WeeklyFrame
      content={props.content}
      trailing={props.isBlocked === true ? BLOCKED_BADGE : <WeeklyQuestStatus content={props.content} />}
    />
  )
}

/** 실제로 등장하는 드래곤은 매주 바뀌지만 API 가 어떤 드래곤인지 알려주지 않아, 컨텐츠 표가 대표 그림 하나를 든다. */
export function MapleUnionDragonCard(props: { content: WeeklyContent }): React.JSX.Element {
  return <WeeklyFrame content={props.content} trailing={questStateBadge(props.content.questState)} />
}

/** 지하 수로는 점수에 상한이 없어 바 없이 `n점` 이다. */
export function GuildUndergroundWaterwayCard(props: { content: WeeklyContent }): React.JSX.Element {
  return <WeeklyFrame content={props.content} trailing={<Badge variant="third">{props.content.nowCount}점</Badge>} />
}

/** 미션 포인트는 상한이 있는 횟수라 진행률 바와 `now/max` 다. */
export function GuildMissionPointsCard(props: { content: WeeklyContent }): React.JSX.Element {
  return <CountContentCard content={props.content} art={contentArtOf(props.content.contentKey)} />
}

/** 플래그 레이스는 참여했는지만 알 수 있다. */
export function GuildFlagRaceCard(props: { content: WeeklyContent }): React.JSX.Element {
  return <WeeklyFrame content={props.content} trailing={questStateBadge(completionState(props.content))} />
}

export function WeeklyContentCard(props: {
  content: WeeklyContent
  /** 이 카드를 보는 캐릭터의 레벨. 판정은 `lib/scheduler/required-level` 한 곳이 한다. */
  characterLevel: number | null
  /** 계열 주간 한도가 찬 미완료 항목인가. 판정은 `weeklyLimitClosedKeys` 가 한다. */
  isWeeklyLimitClosed: boolean
}): React.JSX.Element {
  const { content, characterLevel, isWeeklyLimitClosed } = props
  // 길드 셋과 유니온 둘은 참조표에 요구 레벨이 **없다**. 어떤 레벨에서도 진행 가능이라
  // 그 카드들에는 이 프롭을 넘기지 않는다.
  const isBlocked = isContentBlocked(characterLevel, content.contentKey)
  const entry = findContent(content.contentKey)

  if (content.contentKey === GUILD_UNDERGROUND_WATERWAY_KEY) {
    return <GuildUndergroundWaterwayCard content={content} />
  }

  if (content.contentKey === GUILD_MISSION_POINTS_KEY) {
    return <GuildMissionPointsCard content={content} />
  }

  if (content.contentKey === GUILD_FLAG_RACE_KEY) {
    return <GuildFlagRaceCard content={content} />
  }

  if (entry?.category === 'epic_dungeon') {
    return <EpicDungeonCard content={content} isBlocked={isBlocked} isWeeklyLimitClosed={isWeeklyLimitClosed} />
  }

  if (isWeeklyRegionalContent(entry)) {
    return <WeeklyRegionalContentCard content={content} isBlocked={isBlocked} />
  }

  if (entry?.category === 'maple_union') {
    return <MapleUnionDragonCard content={content} />
  }

  if (isWeeklyQuestContent(entry)) {
    return <WeeklyQuestCard content={content} isBlocked={isBlocked} />
  }

  return <CountContentCard content={content} art={null} isBlocked={isBlocked} />
}
