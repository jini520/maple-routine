/**
 * 일일 · 주간 컨텐츠 카드. 어떤 배지 · 진행률 바 · 그림을 그릴지는 core 의 `dailyContentStatus` · `weeklyContentStatus` 가
 * 고르고, 여기서는 그 상태를 `ContentCardFrame` 하나에 얹는다. 웹 카드도 같은 상태를 읽어 두 곳의 배지가 갈리지 않는다.
 */
import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import {
  dailyContentStatus,
  weeklyContentStatus,
  type ContentBadgeTone,
  type ContentStatus,
} from '@maple-routine/core/features/content-scheduler/content-status'
import type { DailyContent, WeeklyContent } from '@maple-routine/core/types'

import { Badge, type BadgeVariant } from '../../components/atoms'
import { ContentCardFrame } from './ContentCardFrame'

/** 상태의 뜻을 배지 색으로. 시작 안함 · 진행 불가 · 마감은 흐린 색, 완료는 보스 카드의 완료와 같은 색 */
const BADGE_VARIANT: Record<ContentBadgeTone, BadgeVariant> = {
  idle: 'muted',
  active: 'neutral',
  done: 'secondary',
  count: 'third',
}

function StatusCard(props: { contentKey: string | null; status: ContentStatus }): React.JSX.Element {
  const { badge, progress, illustrated, name } = props.status
  return (
    <ContentCardFrame
      name={name}
      art={illustrated ? contentArtOf(props.contentKey) : null}
      progress={progress}
      trailing={
        badge === null ? null : (
          <Badge variant={BADGE_VARIANT[badge.tone]} weight={badge.bold === true ? 'bold' : undefined}>
            {badge.label}
          </Badge>
        )
      }
    />
  )
}

export function DailyContentCard(props: {
  content: DailyContent
  /** 이 카드를 보는 캐릭터의 레벨. 판정은 `lib/scheduler/required-level` 한 곳이 한다. */
  characterLevel: number | null
}): React.JSX.Element {
  return <StatusCard contentKey={props.content.contentKey} status={dailyContentStatus(props.content, props.characterLevel)} />
}

export function WeeklyContentCard(props: {
  content: WeeklyContent
  /** 이 카드를 보는 캐릭터의 레벨. 판정은 `lib/scheduler/required-level` 한 곳이 한다. */
  characterLevel: number | null
  /** 계열 주간 한도가 찬 미완료 항목인가. 판정은 `weeklyLimitClosedKeys` 가 한다. */
  isWeeklyLimitClosed: boolean
}): React.JSX.Element {
  return (
    <StatusCard
      contentKey={props.content.contentKey}
      status={weeklyContentStatus(props.content, props.characterLevel, props.isWeeklyLimitClosed)}
    />
  )
}
