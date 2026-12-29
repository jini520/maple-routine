/**
 * 설정 하위 페이지 `공지 상세` 의 브라우저 판. 머리에 제목, 본문 위에 날짜(이벤트 · 캐시샵은 기간)와 `자세히 보기`, 그 아래 본문이다.
 *
 * 앱은 목록 사본의 공지를 먼저 그리고 서버 · 넥슨 상세를 받아 바꾼다. 브라우저 판은 그린 공지와 조회가 끝났는지를 장면 값으로 받는다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { noticeDisplayTitle, noticePeriodLabel } from '@maple-routine/core/features/notice/notice-display'
import type { Notice } from '@maple-routine/core/types/notice'

import { HEADER_BUTTON_SIZE } from '../../../src/components/atoms/HeaderButton/header-button-size'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { CalendarCheckIcon, ExternalLinkIcon, ScrollTextIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { NoticeBlocks } from './NoticeBlocks'

/** 공지 상세 장면 하나의 값. 앱이 목록 사본과 상세 조회로 정하는 것이다 */
export interface SettingsNoticeDetailScene {
  /** 그리는 공지. `undefined` 는 아직 찾는 중이고 `null` 은 없다는 답이다 */
  readonly notice: Notice | null | undefined
  /** 상세 조회가 끝났나. 본문이 빈 공지의 문구를 가른다. 기본은 끝난 장면이다 */
  readonly settled?: boolean
}

/** 제목 글자 `text-lg` 의 줄 높이(px). 브라우저 판은 글자 크기 배수를 곱하지 않는다. `typography.cjs` 와 다르면 제목 첫 줄이 원의 가운데에서 벗어난다 */
const TITLE_LINE_HEIGHT = 25

function noop(): void {}

function isArtKind(notice: Notice): boolean {
  return notice.kind === 'event' || notice.kind === 'cashshop'
}

/** 본문 위 한 줄. 왼쪽에 날짜, 오른쪽에 `자세히 보기` */
function NoticeMetaRow(props: {
  notice: Notice
  /** 부르는 쪽이 화면 좌우 여백을 주지 않아 이 줄이 스스로 주는가 */
  bleed?: boolean
}): React.JSX.Element {
  const { notice } = props
  const art = isArtKind(notice)
  const date = (art ? noticePeriodLabel(notice) : null) ?? formatNoticeDate(notice.publishedAt)

  return (
    <View className={`flex-row items-center justify-between ${props.bleed === true ? 'pl-5 pr-4' : 'pl-1'}`}>
      <View className="flex-row items-center gap-1">
        {art && <CalendarCheckIcon className="h-3 w-3 text-text-muted" strokeWidth={2} aria-hidden />}
        <Text testID="notice-date" className="text-xs text-text-muted">
          {date}
        </Text>
      </View>
      {notice.link !== undefined && (
        <Button
          variant="soft"
          size="sm"
          role="link"
          aria-label="자세히 보기"
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={noop}
          className="flex-row items-center gap-1.5"
        >
          자세히 보기
          <ExternalLinkIcon className="h-3.5 w-3.5 text-primary-ink" strokeWidth={2} aria-hidden />
        </Button>
      )}
    </View>
  )
}

/** 본문. 블록 · 사본의 요약 · 받는 중 문구 중 하나 */
function NoticeBody(props: { notice: Notice; settled: boolean }): React.JSX.Element {
  const { notice, settled } = props
  if (notice.blocks !== undefined) return <NoticeBlocks blocks={notice.blocks} />
  if (notice.body !== '') {
    return (
      <Text testID="notice-body" className="text-sm leading-5 text-text">
        {notice.body}
      </Text>
    )
  }
  return (
    <Text testID="notice-body-pending" className="text-sm text-text-disabled">
      {settled ? '본문을 받지 못했습니다' : '본문을 받는 중이에요'}
    </Text>
  )
}

/**
 * 공지 상세 화면
 * @example <SettingsNoticeDetailScreen scene={{ notice }} />
 */
export function SettingsNoticeDetailScreen(props: { readonly scene: SettingsNoticeDetailScene }): React.JSX.Element {
  const { notice } = props.scene
  const settled = props.scene.settled ?? true
  const faq = useFaqSheet('settings-notice-detail')
  const found = notice === undefined || notice === null ? null : notice
  const bleed = !isTabletLayout(useDesignLayout())

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <View className="self-start">
              <BackButton onPress={noop} />
            </View>
            <View className="min-w-0 flex-1 flex-row items-start self-start" style={{ marginTop: (HEADER_BUTTON_SIZE - TITLE_LINE_HEIGHT) / 2 }}>
              <Text testID="notice-title" className="min-w-0 shrink text-lg font-bold text-text">
                {found === null ? '공지사항' : noticeDisplayTitle(found)}
              </Text>
              <View className="justify-center" style={{ height: TITLE_LINE_HEIGHT }}>
                <FaqButton sheet={faq} />
              </View>
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      {notice === undefined ? null : found === null ? (
        <View className="px-4 pb-4" testID="screen-SettingsNoticeDetail">
          <EmptyState icon={ScrollTextIcon} title="공지를 찾을 수 없습니다" />
        </View>
      ) : isArtKind(found) ? (
        <View className={bleed ? 'gap-3 pb-4' : 'gap-3 px-4 pb-4'} testID="screen-SettingsNoticeDetail">
          <NoticeMetaRow notice={found} bleed={bleed} />
          {found.blocks !== undefined ? (
            <NoticeBlocks blocks={found.blocks} bleed={bleed} />
          ) : (
            <View className={bleed ? 'px-4' : undefined}>
              <NoticeBody notice={found} settled={settled} />
            </View>
          )}
        </View>
      ) : (
        <View className="gap-2.5 px-4 pb-4" testID="screen-SettingsNoticeDetail">
          <NoticeMetaRow notice={found} />
          <Card className="gap-3 p-4">
            <NoticeBody notice={found} settled={settled} />
          </Card>
        </View>
      )}
    </ScreenScroll>
  )
}
