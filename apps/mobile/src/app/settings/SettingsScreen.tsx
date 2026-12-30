/**
 * 더보기 탭. **읽는 것만 남은 화면이다.**
 *
 * 이름이 `설정` 이 아닌 이유. 이 탭이 드는 것이 성질로 셋이었다 - 매일 바뀌는 소식 · 평생 한 번
 * 누르는 응원 · 가끔 바꾸는 설정. 셋을 덮는 말은 `여러 가지` 뿐이라 이름이 아무 말도 못 한다.
 * 그래서 **설정을 머리의 톱니바퀴 뒤로 보내고**(`AppSettingsScreen`) 여기에는 읽을 것만 남겼다.
 *
 * 순서는 **얼마나 자주 바뀌는가**로 정한다. 소식이 맨 위이고 응원이 맨 아래다. 자주 바뀌는 것을
 * 아래 두면 사용자가 스크롤을 배워야 한다.
 *
 * 소식은 행을 눌러 여는 목록이 아니라 첫 화면에 분류별로 펼친다. 이벤트 · 캐시샵은 본문이 그림 한 장이라 제목만으로는 무엇인지
 * 알 수 없어 배너로 세운다. 버전 · 출처 표기는 설정 화면 맨 아래에 있다. 소식 분류로 길어진 이 화면 끝에 두면 멀리 밀린다.
 *
 * 태블릿은 글 소식 셋을 앞에 모으고(가로는 나란히), 그 아래에 배너 둘과 읽는 행 셋을 각각 한 줄로 놓는다.
 *
 * **이 화면에는 고정 헤더(`PageHeader`)를 두지 않는다**. 고정 헤더를 다시 판단할 조건은 *"행이 늘어
 * 세로가 길어지면"* 인데, 설정을 내보내 **순감**이라 조건에 걸리지 않는다.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Platform, Pressable, View } from 'react-native'
import { useRoute, type RouteProp } from '@react-navigation/native'


import { useRunningAppVersion } from '@maple-routine/core/features/live-update/use-running-app-version'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { playTutorial, stopTutorial } from '@maple-routine/core/features/tutorial/store'
import { Card, HeaderButton, Text } from '../../components/atoms'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import type { TabParamList } from '../../navigation/routes'
import { useScreenFocused } from '../../hooks/useScreenFocused'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { useSettingsNavigation } from '../../hooks/useSettingsNavigation'
import { NOTICE_KIND_LABELS } from '@maple-routine/core/features/notice/notice-display'
import { refreshNoticeKinds, useNotices } from '@maple-routine/core/features/notice/notice-query'
import { useEmptyNoticeText } from '@maple-routine/core/features/notice/use-empty-notice-text'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useRefetchStaleOnFocus } from '../../hooks/useRefetchStaleOnFocus'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { NOTICE_KINDS, type Notice, type NoticeKind } from '@maple-routine/core/types/notice'
import { contactDeviceLine, contactDeviceOf, contactMailUrl } from '@maple-routine/core/lib/contact-mail'
import { NoticeBannerRail } from './NoticeBannerRail'
import { NoticeBannerSkeleton, NoticeLinesSkeleton } from './NoticeSkeleton'
import { NoticeLines } from './NoticeLines'
import { SectionTitle } from './SectionTitle'
import { SettingsLinkRow } from './SettingsLinkRow'
import { SettingsRow } from './SettingsRow'
import { SETTINGS_CARD_CLASS } from './row-class'
import { ContactModal } from './ContactModal'
import { TutorialListModal } from './TutorialListModal'
import { storeReviewUrl } from './store-review-link'
import { NOTICE_BANNER_GAP_PX, noticeBannerColumnWidths } from './notice-banner-columns'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { useTutorialLayout } from '../tutorial/use-tutorial-layout'

/**
 * 소식 분류 다섯. 순서는 사용자가 정했다.
 *
 * 앱 공지와 게임 공지를 두 분류로 나눈 이유. 앱 공지는 이 앱의 일(점검·새 버전)이고 게임 공지는 넥슨의 일이라, 섞이면 한 줄만 보고
 * 어느 쪽 이야기인지 모른다. 이름은 `전체` 목록 화면의 제목이자 빈 문구에 들어간다.
 *
 * `lines` 는 글로 보이는 분류가 보여 주는 최근 글 수다. 배너로 보이는 분류는 받은 것 전부를 넘긴다.
 */
interface NoticeSection {
  label: string
  kind: NoticeKind
  /** 글로 보이는 분류가 보여 주는 최근 글 수. 없으면 배너로 보이는 분류다 */
  lines?: number
}

const NOTICE_SECTIONS: readonly NoticeSection[] = [
  { label: NOTICE_KIND_LABELS.app, kind: 'app', lines: 3 },
  // 넥슨 이벤트 목록은 지금 게시 중인 글만 준다.
  { label: NOTICE_KIND_LABELS.event, kind: 'event' },
  // 넥슨 캐시샵 공지는 캐시아이템 업데이트 소식이다.
  { label: NOTICE_KIND_LABELS.cashshop, kind: 'cashshop' },
  { label: NOTICE_KIND_LABELS.game, kind: 'game', lines: 3 },
  { label: NOTICE_KIND_LABELS.update, kind: 'update', lines: 2 },
]

/** 태블릿은 글로 보이는 분류를 앞에, 배너로 보이는 분류를 뒤에 모은다. */
const LINE_SECTIONS = NOTICE_SECTIONS.filter((section) => section.lines !== undefined)
const BANNER_SECTIONS = NOTICE_SECTIONS.filter((section) => section.lines === undefined)

/** 가로에서 나란히 선 글 소식 열의 사이(px) */
const LINE_COLUMN_GAP_PX = 16

/** 분류 제목 줄. 이름과 그 분류의 목록 화면을 여는 `전체` 다. */
function NoticeSectionHeader(props: { label: string; onOpenAll: () => void }): React.JSX.Element {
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
 * 분류 하나의 본문. **상태 셋을 가르는 자리다** - 아직 모른다 · 받아 봤는데 없다 · 글이 있다.
 *
 * 셋을 안 가르면 받아 보기 전에 `없습니다` 를 말하고, 그러고 나서 내용이 도착할 때 아래가 밀린다.
 *
 * @param props.items `null` 이면 아직 모르는 분류다
 * @param props.bannerWidthPx 배너 줄의 폭. 태블릿만 준다. 없으면 배너가 화면 양끝까지 닿는다
 */
function NoticeSectionBody(props: {
  section: NoticeSection
  items: Notice[] | null
  bannerWidthPx?: number
  onOpen: (notice: Notice) => void
}): React.JSX.Element {
  const { section, items, bannerWidthPx } = props
  const { lines } = section
  const emptyText = useEmptyNoticeText([section.kind], section.label)
  // 폰의 배너는 화면 양끝까지 닿는다. 화면 좌우 여백을 이 줄만 되돌린다. 태블릿은 본문 안의 둥근 칸에 담는다.
  const bannerBoxClass = bannerWidthPx === undefined ? '-mx-4' : 'overflow-hidden rounded-[14px]'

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
    // 분류를 숨기면 화면 순서가 바뀐다.
    return (
      <Card className="px-5 py-4">
        <Text className="text-center text-sm text-text-disabled">{emptyText}</Text>
      </Card>
    )
  }

  return lines === undefined ? (
    <View className={bannerBoxClass}>
      <NoticeBannerRail notices={items} widthPx={bannerWidthPx} onOpen={props.onOpen} />
    </View>
  ) : (
    <NoticeLines notices={items.slice(0, lines)} titleLines={1} onPress={props.onOpen} />
  )
}

export function SettingsScreen(): React.JSX.Element {
  const faq = useFaqSheet('settings')
  // 저장 로직을 새로 갖지 않는다. 통합 키 쓰기·수동 모드 시드·추가분만 동기화·
  // 진행률 보고가 이 액션에 이미 한 벌로 들어 있다. 이름이 **컨텐츠** 인 것은 이전의
  const navigation = useSettingsNavigation()
  const route = useRoute<RouteProp<TabParamList, 'Settings'>>()

  // 보스 수익의 "캐릭터 선택하러 가기"와 두 스케줄러의 빈
  // 상태 CTA 가 캐릭터 관리를 **열어 둔 채로** 이 탭에 보낸다.
  // 목적지가 모달에서 화면으로 바뀌어도 계약은 그대로다.
  //
  // 파라미터는 **마운트 직후 지운다**. 탭 파라미터는 스택에 남아, 안 지우면 탭을 떠났다 돌아올
  // 때마다 그 화면이 다시 밀려 들어온다.
  useEffect(() => {
    if (route.params?.openPicker !== true) return
    navigation.setParams({ openPicker: undefined })
    navigation.navigate('SettingsCharacters')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const displayedVersion = useRunningAppVersion()
  // 다섯 분류의 목록은 쿼리 캐시에서 온다. 저장된 목록이 먼저 서고, 들어올 때마다 다시 받는다. 실패한 분류는 든 값이 선다.
  // 앱 복귀에도 받는다. 전에는 포커스 사건이 없어 더보기를 연 채 돌아오면 새 글이 안 섰다.
  const notices = useNotices(NOTICE_KINDS)
  useRefetchStaleOnFocus(queryKeys.allNotices())

  // 당김은 사용자가 요청한 조회라 아무 일도 안 일어나면 고장으로 읽힌다. 그래서 전부 실패했을 때만
  // 말한다 - 키가 없으면 넥슨 분류 넷이 언제나 실패라, 일부 실패에도 말하면 앱 공지를 제대로
  // 받고도 매번 토스트가 뜬다.
  const refresh = useCallback(async (): Promise<void> => {
    const { allFailed } = await refreshNoticeKinds(NOTICE_KINDS)
    if (allFailed) useToastStore.getState().showError('소식을 불러오지 못했습니다')
  }, [])

  const [showContact, setShowContact] = useState(false)

  const [showTutorials, setShowTutorials] = useState(false)
  const tutorialLayout = useTutorialLayout()

  // 튜토리얼은 화면 위에 뜬다. 재생하는 동안 알림을 눌러 다른 화면으로 가면 그 화면을 덮는다.
  const focused = useScreenFocused()
  useEffect(() => (focused ? stopTutorial : undefined), [focused])

  function play(page: TutorialPage): void {
    // 모달이 떠 있는 동안에는 튜토리얼이 보이지 않는다.
    setShowTutorials(false)
    if (!playTutorial(page, tutorialLayout)) useToastStore.getState().showError('튜토리얼을 불러오지 못했습니다')
  }

  const openNotice = (notice: Notice): void => navigation.navigate('SettingsNoticeDetail', { noticeId: notice.id })

  return (
    <>
      <SettingsView
        faq={faq}
        notices={notices}
        banner={<NexonMaintenanceBanner testID="settings-maintenance-banner" />}
        onRefresh={refresh}
        onOpenSettings={() => navigation.navigate('AppSettings')}
        onOpenNotice={openNotice}
        onOpenNotices={({ kind, label }) => navigation.navigate('SettingsNotices', { kinds: [kind], title: label })}
        onOpenTutorials={() => setShowTutorials(true)}
        onOpenReleaseNotes={() => navigation.navigate('SettingsReleaseNotes')}
        onOpenContact={() => setShowContact(true)}
      />

      {/* 모달은 화면 위에 뜨므로 카드 안도 스크롤 안도 아니다. */}
      {showTutorials && <TutorialListModal onSelect={play} onClose={() => setShowTutorials(false)} />}
      {showContact && (
        <ContactModal
          mailUrl={contactMailUrl(contactDeviceLine(contactDeviceOf(Platform, displayedVersion)))}
          onClose={() => setShowContact(false)}
        />
      )}
    </>
  )
}

export interface SettingsViewProps {
  faq: FaqSheetContent | null
  /** 분류마다의 소식. `null` 이면 아직 모르는 분류다 */
  notices: ReturnType<typeof useNotices>
  banner?: ReactNode
  onRefresh?: () => Promise<void>
  onOpenSettings: () => void
  onOpenNotice: (notice: Notice) => void
  onOpenNotices: (section: Pick<NoticeSection, 'kind' | 'label'>) => void
  onOpenTutorials: () => void
  onOpenReleaseNotes: () => void
  onOpenContact: () => void
}

/** 받은 값만 그리는 더보기. 튜토리얼의 데모 화면도 이것을 쓴다 */
export function SettingsView({
  faq,
  notices,
  banner,
  onRefresh,
  onOpenSettings,
  onOpenNotice,
  onOpenNotices,
  onOpenTutorials,
  onOpenReleaseNotes,
  onOpenContact,
}: SettingsViewProps): React.JSX.Element {
  const layout = useScreenLayout()
  const isTablet = isTabletLayout(layout)
  const bannerWidths: Partial<Record<NoticeKind, number>> = isTablet ? noticeBannerColumnWidths(layout.bodyWidthPx) : {}
  // 돌리면 값이 바뀌므로 `flex-1` 이 아니라 폭으로 준다. RN 은 바뀐 `flexBasis` 를 다시 계산하지 않는다.
  const lineColumnWidth =
    layout.kind === 'wide' ? (layout.bodyWidthPx - LINE_COLUMN_GAP_PX * 2) / 3 : layout.bodyWidthPx

  const renderSection = (section: NoticeSection, widthPx?: number): React.JSX.Element => (
    <TutorialAnchor
      key={section.kind}
      // 태블릿은 글 소식 셋이 한 화면에 들어와 함께 가리킨다.
      name={section.kind === 'app' && !isTablet ? 'more-notices' : null}
      className="gap-2"
      style={widthPx === undefined ? undefined : { width: widthPx }}
    >
      <NoticeSectionHeader
        label={section.label}
        onOpenAll={() => onOpenNotices(section)}
      />
      <NoticeSectionBody
        section={section}
        items={notices[section.kind]}
        bannerWidthPx={bannerWidths[section.kind]}
        onOpen={onOpenNotice}
      />
    </TutorialAnchor>
  )

  return (
    <ScreenScroll
      onRefresh={onRefresh}
      header={
        <PageHeader>
          {/* 설정은 머리의 톱니 원 뒤에 산다. 본문에 두면 매일 보는 소식이 가끔 쓰는 설정에
              밀려 내려간다. 원이 서서 이 줄은 36 이라, 제목이 다른 탭보다 2 낮다. */}
          <PageHeaderTitleRow>
            <Text className="text-lg font-bold text-text">더보기</Text>
            <FaqButton sheet={faq} />
            <TutorialAnchor name="more-settings" className="ml-auto">
              <HeaderButton symbol="settings" label="설정" onPress={onOpenSettings} />
            </TutorialAnchor>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      {banner}
      {/* `screen-Settings` 는 나머지 세 탭 화면과 같은 관례다(`screen-Content`·`-Boss`·`-Profit`).
          이것이 없어서 내비게이션 테스트가 **자리표시자의 같은 testID 를 보고 초록**이었고,
          설정 탭이 통째로 빠진 것을 아무도 못 잡았다(실기기 관측).

          영역 사이만 넓힌다. 머리와 첫 영역 사이는 셸의 간격이다. 함께 벌리면 제목이 내용과 떨어져 보인다. */}
      <View className="gap-7 px-4 pb-4" testID="screen-Settings">
        {/* **소식이 맨 위다.** 이 페이지에서 유일하게 매일 바뀌는 것이고, 나머지는 다 `가끔
            한 번` 이다. 자주 바뀌는 것을 아래 두면 사용자가 스크롤을 배워야 한다. */}
        {isTablet ? (
          <>
            <TutorialAnchor
              name="more-notices"
              testID="settings-notice-lines"
              className={layout.kind === 'wide' ? 'flex-row items-start' : 'gap-7'}
              style={layout.kind === 'wide' ? { gap: LINE_COLUMN_GAP_PX } : undefined}
            >
              {LINE_SECTIONS.map((section) => renderSection(section, lineColumnWidth))}
            </TutorialAnchor>
            <View
              testID="settings-notice-banners"
              className="flex-row items-start"
              style={{ gap: NOTICE_BANNER_GAP_PX }}
            >
              {BANNER_SECTIONS.map((section) => renderSection(section, bannerWidths[section.kind]))}
            </View>
          </>
        ) : (
          NOTICE_SECTIONS.map((section) => renderSection(section))
        )}

        {/* **네 행이 한 카드다.** 앞의 둘은 앱 안에서 끝나고 뒤 둘은 앱을 떠나는데, 카드를
            갈라 두던 근거가 사라졌다 - 응원이 맨 아래여야 한다는 것이었고 고지 네 줄이 설정
            화면으로 가면서 아래 카드가 곧 화면 끝이 됐다. 그러면 두 카드의 경계가 말하는 것이
            없다.

            제목은 `가이드 및 문의` 다(사용자 지정). 튜토리얼과 개발 노트가 가이드이고 뒤 둘이 문의다. */}
        <TutorialAnchor name="more-guides" className="gap-2">
          <SectionTitle>가이드 및 문의</SectionTitle>
          <Card className={SETTINGS_CARD_CLASS} testID="settings-card">
            {/* 태블릿은 네 행이 두 줄이다. 칸 사이는 카드의 행 사이와 같은 4 다. */}
            <ColumnGrid columns={isTablet ? 2 : 1} gapPx={4} testID="settings-guide">
              <SettingsRow label="튜토리얼 다시 보기" onPress={onOpenTutorials} />
              <SettingsRow
                label="개발 노트"
                onPress={onOpenReleaseNotes}
              />
              {/* 앱을 떠나 메일 · 카카오톡 · 스토어로 가는 행 둘이라 오른쪽이 chevron 이 아니라 외부 링크
                  표식이다. chevron 을 쓰면 다른 이동 행과 같은 약속을 하고는 앱을 떠나 버린다.

                  문의는 응원보다 자주 써서 위다. 메일과 오픈채팅 중에서 고르는 모달을 먼저 연다. */}
              <SettingsLinkRow label="문의 · 버그 제보" onPress={onOpenContact} />
              {/* 평생 한 번 누르는 것이라 맨 아래다. */}
              <SettingsLinkRow label="개발자 응원하기(앱 리뷰)" href={storeReviewUrl(Platform.OS)} />
            </ColumnGrid>
          </Card>
        </TutorialAnchor>
      </View>
    </ScreenScroll>
  )
}
