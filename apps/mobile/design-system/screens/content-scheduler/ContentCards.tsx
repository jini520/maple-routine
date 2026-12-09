/**
 * 일일 · 주간 컨텐츠 카드의 브라우저 판. 배지 · 진행률 바 · 그림은 앱과 같은 core 의 `dailyContentStatus` · `weeklyContentStatus` 가 고른다
 */
import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import {
  dailyContentStatus,
  weeklyContentStatus,
  type ContentBadgeTone,
  type ContentStatus,
} from '@maple-routine/core/features/content-scheduler/content-status'
import type { DailyContent, WeeklyContent } from '@maple-routine/core/types'

import type { BadgeVariant } from '../../../src/components/atoms'
import { Badge } from '../../parts/atoms/Badge'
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

export function DailyContentCard(props: { content: DailyContent; characterLevel: number | null }): React.JSX.Element {
  return <StatusCard contentKey={props.content.contentKey} status={dailyContentStatus(props.content, props.characterLevel)} />
}

export function WeeklyContentCard(props: { content: WeeklyContent; characterLevel: number | null; isWeeklyLimitClosed: boolean }): React.JSX.Element {
  return (
    <StatusCard
      contentKey={props.content.contentKey}
      status={weeklyContentStatus(props.content, props.characterLevel, props.isWeeklyLimitClosed)}
    />
  )
}
