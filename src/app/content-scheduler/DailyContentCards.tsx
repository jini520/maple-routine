/**
 * **일일** 컨텐츠 카드(화면에서 분리). 일일 퀘스트와 몬스터파크.
 *
 * 일일 퀘스트는 지역 배경 일러스트를 깔고, 몬스터파크는 진행 카운트를 진행률 바로 보여준다.
 * 어느 카드를 그릴지는 `DailyContentCard` 가 종류로 가른다. 틀은 `ContentCardFrame` 하나다.
 */
import { isContentBlocked } from '../../lib/scheduler/required-level'
import { contentDisplayNameOf } from '../../lib/scheduler/contents'
import type { DailyContent, WeeklyContent } from '../../types'

import { Badge } from '../../components/atoms'
import { contentArtOf, type ContentArt } from './content-art'
import { ContentCardFrame } from './ContentCardFrame'
import { QUEST_STATE_LABELS, QUEST_STATE_VARIANT } from './quest-state'

// "몬스터파크"만 배경+아이콘 카드로 확장한다. 다른 kind: 'contents' 항목이 생기면 그때
// 매핑 테이블로 일반화할지 재검토한다(현재는 인스턴스가 하나뿐이라 과설계 방지).
export const MONSTER_PARK_KEY = 'monster_park'

/** 진행 불가면 상태 배지를 **대체**한다(늘리지 않는다). */
const BLOCKED_BADGE = (
  <Badge variant="muted" className="shrink-0">
    진행 불가
  </Badge>
)

export function DailyQuestCard(props: {
  content: DailyContent
  /** 요구 레벨 미달. 상태 배지를 진행 불가 로 대체한다. */
  isBlocked?: boolean
}): React.JSX.Element {
  const { content } = props

  return (
    <ContentCardFrame
      name={contentDisplayNameOf(content.contentKey, content.apiName)}
      art={contentArtOf(content.contentKey)}
      trailing={
        props.isBlocked === true
          ? BLOCKED_BADGE
          : content.questState !== null && (
              <Badge variant={QUEST_STATE_VARIANT[content.questState]}>{QUEST_STATE_LABELS[content.questState]}</Badge>
            )
      }
    />
  )
}

/**
 * 진행률 바와 `now/max` 배지를 다는 카드. 몬스터파크 · 길드 미션 포인트와 기본 카드(일일 · 주간)가 쓴다.
 *
 * 진행 불가면 바도 안 그린다. 그릴 진행이 없다.
 */
export function CountContentCard(props: {
  content: DailyContent | WeeklyContent
  /** 그림. 기본 카드는 그림을 고를 카드 종류가 없어 `null` 이다. */
  art: ContentArt | null
  /** 요구 레벨 미달. 상태 배지를 진행 불가 로 대체한다. */
  isBlocked?: boolean
}): React.JSX.Element {
  const { content } = props
  const isBlocked = props.isBlocked === true

  return (
    <ContentCardFrame
      name={contentDisplayNameOf(content.contentKey, content.apiName)}
      art={props.art}
      progress={isBlocked ? null : { now: content.nowCount, max: content.maxCount }}
      trailing={
        isBlocked ? (
          BLOCKED_BADGE
        ) : (
          <Badge variant="third">
            {content.nowCount}/{content.maxCount}
          </Badge>
        )
      }
    />
  )
}

export function MonsterParkCard(props: {
  content: DailyContent
  /** 요구 레벨 미달. 상태 배지를 진행 불가 로 대체한다. */
  isBlocked?: boolean
}): React.JSX.Element {
  return <CountContentCard content={props.content} art={contentArtOf(props.content.contentKey)} isBlocked={props.isBlocked} />
}

// 카드 종류 분기를 한 곳으로 모은다.
export function DailyContentCard(props: {
  content: DailyContent
  /** 이 카드를 보는 캐릭터의 레벨. 판정은 `lib/scheduler/required-level` 한 곳이 한다. */
  characterLevel: number | null
}): React.JSX.Element {
  const { content, characterLevel } = props
  const isBlocked = isContentBlocked(characterLevel, content.contentKey)

  if (content.kind === 'quest') {
    return <DailyQuestCard content={content} isBlocked={isBlocked} />
  }

  if (content.contentKey === MONSTER_PARK_KEY) {
    return <MonsterParkCard content={content} isBlocked={isBlocked} />
  }

  return <CountContentCard content={content} art={null} isBlocked={isBlocked} />
}
