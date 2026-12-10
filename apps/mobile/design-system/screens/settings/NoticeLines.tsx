/**
 * 글 공지(앱 공지 · 게임 공지 · 업데이트)의 줄 목록 카드의 브라우저 판. 한 줄이 제목과 날짜
 */
import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import type { Notice } from '@maple-routine/core/types/notice'

import { NOTICE_LINE_CLASS, SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { Pressable } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'

/**
 * @param props.titleLines 제목 줄 수. 주지 않으면 자르지 않는다
 */
export function NoticeLines(props: {
  notices: readonly Notice[]
  titleLines?: number
  onPress: (notice: Notice) => void
}): React.JSX.Element {
  return (
    <Card className={SETTINGS_CARD_CLASS}>
      {props.notices.map((notice) => (
        <Pressable
          key={notice.id}
          role="button"
          aria-label={notice.title}
          testID="notice-row"
          onPress={() => props.onPress(notice)}
          className={NOTICE_LINE_CLASS}
        >
          <Text numberOfLines={props.titleLines} className="text-sm font-semibold text-text">
            {notice.title}
          </Text>
          <Text className="text-xs text-text-disabled">{formatNoticeDate(notice.publishedAt)}</Text>
        </Pressable>
      ))}
    </Card>
  )
}
