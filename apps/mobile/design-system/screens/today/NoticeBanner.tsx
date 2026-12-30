/**
 * today 의 공지 배너 브라우저 판. 헤더와 위젯 격자 사이에 전폭으로 서고, 머리를 누르면 펼친다. 버튼은 누르면 아무 일도 없는 멈춘 장면
 */
import { useState } from 'react'

import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import type { Notice } from '@maple-routine/core/types/notice'

import { fullWidthStripStyle } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Button } from '../../parts/atoms/Button'
import { ChevronDownIcon, ChevronUpIcon, MegaphoneIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'
import { Text } from '../../parts/atoms/Text'

export function NoticeBanner(props: {
  /** 배너에 세울 공지. 기본은 세울 공지가 없는 장면(`null`)이라 아무것도 그리지 않는다 */
  notice?: Notice | null
}): React.JSX.Element | null {
  const [expanded, setExpanded] = useState(false)
  const layout = useDesignLayout()
  const notice = props.notice ?? null

  if (notice === null) return null

  const Chevron = expanded ? ChevronUpIcon : ChevronDownIcon

  return (
    <View testID="today-notice-banner" className="bg-surface p-4" style={fullWidthStripStyle(layout)}>
      <Pressable
        role="button"
        aria-label={notice.title}
        aria-expanded={expanded}
        onPress={() => setExpanded(!expanded)}
        className="flex-row items-center gap-2.5"
      >
        <IconBadge icon={MegaphoneIcon} size={32} className="shrink-0" />

        <View className="shrink grow">
          <View className="flex-row items-center gap-1.5">
            <Badge variant="primary">새 공지</Badge>
            <Text className="shrink text-11 text-text-disabled" numberOfLines={1}>
              {formatNoticeDate(notice.publishedAt)}
            </Text>
          </View>
          <Text className="text-sm font-semibold text-text" numberOfLines={1}>
            {notice.title}
          </Text>
        </View>

        <Chevron className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={2} aria-hidden />
      </Pressable>

      {expanded && (
        <>
          <Text className="mt-2.5 text-xs text-text-muted" numberOfLines={2}>
            {notice.body}
          </Text>
          <View className="mt-1.5 flex-row items-center justify-end gap-1">
            <Button variant="text" size="sm" onPress={() => {}}>
              다시 보지 않기
            </Button>
            <Button variant="soft" size="sm" onPress={() => {}}>
              자세히 보기
            </Button>
          </View>
        </>
      )}
    </View>
  )
}
