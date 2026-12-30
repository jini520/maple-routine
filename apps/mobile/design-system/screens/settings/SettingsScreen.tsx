/**
 * 더보기 탭의 브라우저 판. 머리에 `더보기` 와 설정 톱니, 본문에 소식 다섯 분류와 `가이드 및 문의` 카드다.
 *
 * 앱은 다섯 분류의 목록을 쿼리 캐시에서 읽는다. 브라우저 판은 분류마다의 목록을 장면 값으로 받고, 분류마다 아직 모름(`null`) · 없음(빈 배열) ·
 * 있음을 스켈레톤 · 빈 문구 · 배너나 글 줄로 가른다. `문의 · 버그 제보` 가 여는 `ContactModal` 은 이 화면이 그리지 않고 페이지 정의가 탭
 * 화면의 `overlay` 로 그린다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { NOTICE_KIND_LABELS } from '@maple-routine/core/features/notice/notice-display'
import { useEmptyNoticeText } from '@maple-routine/core/features/notice/use-empty-notice-text'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'

import { NOTICE_BANNER_GAP_PX, noticeBannerColumnWidths } from '../../../src/app/settings/notice-banner-columns'
import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { storeReviewUrl } from '../../../src/app/settings/store-review-link'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { DESIGN_PLATFORM, useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { HeaderButton } from '../../parts/atoms/HeaderButton'
import { Text } from '../../parts/atoms/Text'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { NoticeBannerRail } from './NoticeBannerRail'
import { NoticeLines } from './NoticeLines'
import { NoticeBannerSkeleton, NoticeLinesSkeleton } from './NoticeSkeleton'
import { SectionTitle } from './SectionTitle'
import { SettingsLinkRow } from './SettingsLinkRow'
import { SettingsRow } from './SettingsRow'

/** 더보기 장면 하나의 값. 앱이 쿼리 캐시에서 읽는 분류마다의 목록이다 */
export interface SettingsScene {
  /** 분류마다의 목록. `null` 은 아직 모르는 분류이고 빈 배열은 받아 봤는데 없는 분류다 */
  readonly notices: Readonly<Record<NoticeKind, readonly Notice[] | null>>
}

/** 소식 분류 하나. `lines` 가 없으면 배너로 보이는 분류다 */
interface NoticeSection {
  label: string
  kind: NoticeKind
  /** 글로 보이는 분류가 보여 주는 최근 글 수 */
  lines?: number
}

/** 소식 분류 다섯. 앱과 같은 차례 */
const NOTICE_SECTIONS: readonly NoticeSection[] = [
  { label: NOTICE_KIND_LABELS.app, kind: 'app', lines: 3 },
  { label: NOTICE_KIND_LABELS.event, kind: 'event' },
  { label: NOTICE_KIND_LABELS.cashshop, kind: 'cashshop' },
  { label: NOTICE_KIND_LABELS.game, kind: 'game', lines: 3 },
  { label: NOTICE_KIND_LABELS.update, kind: 'update', lines: 2 },
]

/** 태블릿은 글로 보이는 분류를 앞에, 배너로 보이는 분류를 뒤에 모은다 */
const LINE_SECTIONS = NOTICE_SECTIONS.filter((section) => section.lines !== undefined)
const BANNER_SECTIONS = NOTICE_SECTIONS.filter((section) => section.lines === undefined)

/** 가로에서 나란히 선 글 소식 열의 사이(px) */
const LINE_COLUMN_GAP_PX = 16

function noop(): void {}

/**
 * 분류 제목 줄. 이름과 그 분류의 목록 화면을 여는 `전체`
 * @example <NoticeSectionHeader label="NOTICE" onOpenAll={noop} />
 */
export function NoticeSectionHeader(props: { label: string; onOpenAll: () => void }): React.JSX.Element {
  return (
    <View testID="notice-section" className="flex-row items-center justify-between px-1">
      <Text className="text-sm font-bold text-text">{props.label}</Text>
      <Pressable role="button" aria-label={`${props.label} 전체`} onPress={props.onOpenAll} hitSlop={8}>
        <Text className="text-xs font-semibold text-primary-ink">전체</Text>
      </Pressable>
    </View>
  )
}

/**
 * 분류 하나의 본문. 아직 모름 · 없음 · 있음을 가르는 자리
 * @param props.items `null` 이면 아직 모르는 분류
 * @param props.framed 태블릿처럼 배너를 본문 안의 둥근 칸에 담는가. 아니면 화면 양끝까지 닿는다
 */
function NoticeSectionBody(props: { section: NoticeSection; items: readonly Notice[] | null; framed: boolean }): React.JSX.Element {
  const { section, items } = props
  const { lines } = section
  const emptyText = useEmptyNoticeText([section.kind], section.label)
  const bannerBoxClass = props.framed ? 'overflow-hidden rounded-[14px]' : '-mx-4'

  if (items === null) {
    return lines === undefined ? (
      <View className={bannerBoxClass}>
        <NoticeBannerSkeleton kind={section.kind} />
      </View>
    ) : (
      <NoticeLinesSkeleton lines={lines} />
    )
  }

  if (items.length === 0) {
    return (
      <Card className="px-5 py-4">
        <Text className="text-center text-sm text-text-disabled">{emptyText}</Text>
      </Card>
    )
  }

  return lines === undefined ? (
    <View className={bannerBoxClass}>
      <NoticeBannerRail notices={items} onOpen={noop} />
    </View>
  ) : (
    <NoticeLines notices={items.slice(0, lines)} titleLines={1} onPress={noop} />
  )
}

/**
 * 더보기 화면. 탭 화면이라 페이지 정의가 `TabScreen` 으로 감싼다
 * @example <SettingsScreen scene={{ notices }} />
 */
export function SettingsScreen(props: { readonly scene: SettingsScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('settings')
  const layout = useDesignLayout()
  const isTablet = isTabletLayout(layout)
  const bannerWidths: Partial<Record<NoticeKind, number>> = isTablet ? noticeBannerColumnWidths(layout.bodyWidthPx) : {}
  const lineColumnWidth = layout.kind === 'wide' ? (layout.bodyWidthPx - LINE_COLUMN_GAP_PX * 2) / 3 : layout.bodyWidthPx

  const renderSection = (section: NoticeSection, widthPx?: number): React.JSX.Element => (
    <View key={section.kind} className="gap-2" style={widthPx === undefined ? undefined : { width: widthPx }}>
      <NoticeSectionHeader label={section.label} onOpenAll={noop} />
      <NoticeSectionBody section={section} items={scene.notices[section.kind]} framed={isTablet} />
    </View>
  )

  return (
    <ScreenScroll
      header={
        <PageHeader>
          <PageHeaderTitleRow>
            <Text className="text-lg font-bold text-text">더보기</Text>
            <FaqButton sheet={faq} />
            <View className="ml-auto">
              <HeaderButton symbol="settings" label="설정" onPress={noop} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <NexonMaintenanceBanner testID="settings-maintenance-banner" />
      <View className="gap-7 px-4 pb-4" testID="screen-Settings">
        {isTablet ? (
          <>
            <View
              testID="settings-notice-lines"
              className={layout.kind === 'wide' ? 'flex-row items-start' : 'gap-7'}
              style={layout.kind === 'wide' ? { gap: LINE_COLUMN_GAP_PX } : undefined}
            >
              {LINE_SECTIONS.map((section) => renderSection(section, lineColumnWidth))}
            </View>
            <View testID="settings-notice-banners" className="flex-row items-start" style={{ gap: NOTICE_BANNER_GAP_PX }}>
              {BANNER_SECTIONS.map((section) => renderSection(section, bannerWidths[section.kind]))}
            </View>
          </>
        ) : (
          NOTICE_SECTIONS.map((section) => renderSection(section))
        )}

        <View className="gap-2">
          <SectionTitle>가이드 및 문의</SectionTitle>
          <Card className={SETTINGS_CARD_CLASS} testID="settings-card">
            <ColumnGrid columns={isTablet ? 2 : 1} gapPx={4} testID="settings-guide">
              <SettingsRow label="튜토리얼 다시 보기" onPress={noop} />
              <SettingsRow label="개발 노트" onPress={noop} />
              <SettingsLinkRow label="문의 · 버그 제보" onPress={noop} />
              <SettingsLinkRow label="개발자 응원하기(앱 리뷰)" href={storeReviewUrl(DESIGN_PLATFORM)} />
            </ColumnGrid>
          </Card>
        </View>
      </View>
    </ScreenScroll>
  )
}
