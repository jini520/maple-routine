/**
 * 컨텐츠 스케줄러. 일일 · 주간 컨텐츠와 메이플 ID 마다의 공유 컨텐츠 진행 상태(`docs/features/content-scheduler.md`).
 *
 * **이 화면에 걸린 ADR 이 스물하나다.** 대부분은 화면에 안 보이는 판단이라(캐시 우선 표시 · 실패의
 * 목적지 · 빈 상태의 판정 시점) 아래 주석이 그 자리를 지목한다.
 */
import { memo, useCallback, useDeferredValue, useEffect } from 'react'
import { Pressable, View } from 'react-native'

import type { ManualTrackedItem } from '@maple-routine/core/types'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import {
  useContentSchedulerStore,
  type ContentCharacterView,
  type ContentTab,
} from '@maple-routine/core/features/content-scheduler/store'
import { useContentSchedule } from '@maple-routine/core/features/content-scheduler/use-content-schedule'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRefetchStaleOnFocus } from '../../hooks/useRefetchStaleOnFocus'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterSelection } from '@maple-routine/core/features/character-selection/use-selection'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { useScheduleSyncErrorToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import {
  resolveSelectedMapleId,
  sharedContentsOf,
  sharedMapleIdsOf,
} from '@maple-routine/core/features/content-scheduler/shared-contents'
import { displayedDailyContents, displayedWeeklyContents } from '@maple-routine/core/features/content-scheduler/displayed-contents'

import { ListChecksIcon, Text } from '../../components/atoms'
import { dailyContentProgress, weeklyContentProgress, weeklyLimitClosedKeys } from '@maple-routine/core/features/content-scheduler/content-completion'
import { characterContentList, sharedContentList, type ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'

import { CharacterPortrait } from '../../components/organisms/CharacterPortrait/CharacterPortrait'
import { CharacterRail, type CharacterRailEntry } from '../../components/organisms/CharacterRail/CharacterRail'
import { CharacterUnavailableNotice } from '../../components/organisms/CharacterUnavailable/CharacterUnavailableNotice'
import { CharacterAvatar } from '../../components/molecules/CharacterAvatar/CharacterAvatar'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { GroupHeader } from '../../components/molecules/GroupHeader/GroupHeader'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { Segment } from '../../components/molecules/Segment/Segment'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { useTopSafeAreaPx } from '../../lib/safe-area'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import { useOpenTab } from '../../hooks/useOpenTab'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { DailyContentCard, WeeklyContentCard } from './ContentCards'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { SchedulerBoard } from './SchedulerBoard'
import { schedulerCardColumns } from './scheduler-board-layout'

/** 주기 탭. 값은 스케줄러가 쓰는 주기이고 화면에는 라벨이 선다. */
const CONTENT_TABS = ['daily', 'weekly', 'shared'] as const
const CONTENT_TAB_LABELS: Record<(typeof CONTENT_TABS)[number], string> = {
  daily: '일일',
  weekly: '주간',
  shared: '공유',
}

/** 판 머리의 메이플 ID 얼굴 지름 */
const MAPLE_ID_FACE_SIZE = 36

/** 태블릿이 처음 그리는 판의 수. 나머지는 이어서 그린다. 캐릭터가 많으면 한 번에 그리는 동안 누른 것이 기다린다 */
const FIRST_BOARD_COUNT = 4

/** 추적 항목이 없는 캐릭터의 값. 렌더마다 새 배열이면 판이 매번 다시 그려진다 */
const NO_ITEMS: ManualTrackedItem[] = []

/** 목록과 진행을 가르는 값 */
interface CharacterContentInput {
  character: ContentCharacterView
  tab: 'daily' | 'weekly'
  manualItems: ManualTrackedItem[]
  mode: TrackingMode
  /** 수동 모드가 시작 기간 전인 추적 항목을 거르는 기준 */
  weeklyPeriodKey: string
}

/**
 * 한 캐릭터의 일일이나 주간 진행. 레일의 링과 태블릿 판의 링이 함께 쓴다.
 *
 * 링이 세는 것도 요구 레벨을 탄다. 링 · 카드 목록 · today 가 같은 판정을 봐야 셋의 숫자가 맞는다.
 */
function contentProgressOf(input: CharacterContentInput): { completed: number; total: number } {
  const { character, manualItems, mode, weeklyPeriodKey } = input
  const contents = { dailyContents: character.dailyContents, weeklyContents: character.weeklyContents, manualItems }
  const level = character.level ?? null
  return input.tab === 'daily'
    ? dailyContentProgress(displayedDailyContents(contents, mode, weeklyPeriodKey), level)
    : weeklyContentProgress(displayedWeeklyContents(contents, mode, weeklyPeriodKey), level, weeklyLimitClosedKeys(character.weeklyContents))
}

/**
 * 빈 상태 문구. 탭(일일 · 주간 · 공유)과 모드(수동/자동)별로 나눈다. 수동 모드만 CTA를 준다.
 * 자동 모드가 지시하는 곳("게임에서 등록")은 앱 밖이라 데려다줄 수 없다.
 */
function contentEmptyProps(tab: ContentTab, mode: TrackingMode, onManage: () => void): React.ComponentProps<typeof EmptyState> {
  const label = CONTENT_TAB_LABELS[tab]
  const what = tab === 'daily' ? '매일 챙길' : tab === 'weekly' ? '주간' : '공유'
  if (mode === 'manual') {
    return {
      icon: ListChecksIcon,
      title: `추적할 ${label} 컨텐츠가 없습니다`,
      description: `컨텐츠 관리에서 ${what} 항목을 골라주세요`,
      action: { label: '컨텐츠 관리', onClick: onManage },
    }
  }
  return {
    icon: ListChecksIcon,
    title: `등록된 ${label} 컨텐츠가 없습니다`,
    description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다',
  }
}

/** 묶음 제목과 그 아래 카드. 묶음 사이 16 은 감싸는 목록(`gap-4`)이 든다. */
function ContentGroups({ list }: { list: ContentList }): React.JSX.Element {
  const columns = schedulerCardColumns(useScreenLayout())
  return (
    <>
      {list.groups.map((group) => (
        <View key={group.category ?? 'uncategorized'} className="gap-2">
          <GroupHeader
            label={group.label}
            count={group.count === null ? null : `${group.count.completed}/${group.count.total}`}
          />
          <ColumnGrid testID="scheduler-board-cards" columns={columns}>
            {group.items.map((item) => (
              <View key={`${item.section}:${item.content.contentKey ?? item.content.apiName}`}>
                {item.section === 'daily' ? (
                  <DailyContentCard content={item.content} characterLevel={list.characterLevel} />
                ) : (
                  <WeeklyContentCard
                    content={item.content}
                    characterLevel={list.characterLevel}
                    isWeeklyLimitClosed={item.content.contentKey !== null && list.closedKeys.has(item.content.contentKey)}
                  />
                )}
              </View>
            ))}
          </ColumnGrid>
        </View>
      ))}
    </>
  )
}

/** 캐릭터 하나의 일일이나 주간 목록. 폰은 고른 하나를, 태블릿은 판마다 하나를 그린다. */
function CharacterContents(props: CharacterContentInput & { onManage: () => void }): React.JSX.Element {
  const { character, tab, mode } = props
  const list = characterContentList(character, tab, props)
  return (
    <>
      {list.itemCount === 0 && (mode === 'manual' || !character.isStale) && (
        <EmptyState {...contentEmptyProps(tab, mode, props.onManage)} />
      )}
      <ContentGroups list={list} />
    </>
  )
}

/** 메이플 ID 하나의 공유 목록. `null` 은 그릴 메이플 ID 가 없는 것이다. */
function SharedContents(props: { list: ContentList | null; mode: TrackingMode; onManage: () => void }): React.JSX.Element {
  return (
    <>
      {(props.list?.groups.length ?? 0) === 0 && <EmptyState {...contentEmptyProps('shared', props.mode, props.onManage)} />}
      {props.list !== null && <ContentGroups list={props.list} />}
    </>
  )
}

/** 캐릭터 하나의 판. 캐릭터가 많아 바뀌지 않은 판은 다시 그리지 않는다. */
const CharacterBoard = memo(function CharacterBoard(
  props: CharacterContentInput & { onManage: (ocid: string) => void; onOpenCharacterManage: () => void },
): React.JSX.Element {
  const { character, tab, mode } = props
  const { completed, total } = contentProgressOf(props)
  const isUnavailable = character.error?.kind === 'characterUnavailable'
  const manage = (): void => props.onManage(character.ocid)
  return (
    <SchedulerBoard
      face={
        <CharacterPortrait
          variant="compact"
          characterName={character.characterName}
          imageUrl={character.imageUrl ?? null}
          clears={{ cleared: completed, total, label: CONTENT_TAB_LABELS[tab] }}
          unavailable={isUnavailable}
          mirrored
        />
      }
      name={character.characterName}
      caption={character.level == null ? null : `Lv.${character.level}`}
      manageLabel="컨텐츠 관리"
      onManage={mode === 'manual' ? manage : undefined}
    >
      {isUnavailable ? (
        <CharacterUnavailableNotice onOpenCharacterManage={props.onOpenCharacterManage} />
      ) : (
        <CharacterContents
          character={character}
          tab={tab}
          manualItems={props.manualItems}
          mode={mode}
          weeklyPeriodKey={props.weeklyPeriodKey}
          onManage={manage}
        />
      )}
    </SchedulerBoard>
  )
})

/** 태블릿의 일일 · 주간 목록. 추적하는 캐릭터마다 판을 하나씩 쌓는다. */
function CharacterBoards(
  props: Omit<React.ComponentProps<typeof CharacterBoard>, 'character' | 'manualItems'> & {
    characters: readonly ContentCharacterView[]
    manualTrackedByOcid: Readonly<Record<string, ManualTrackedItem[]>> | null
  },
): React.JSX.Element {
  const { characters, manualTrackedByOcid, tab, ...rest } = props
  // 판을 모두 바꾸는 일은 뒤로 미룬다. 머리의 탭이 먼저 움직인다.
  const shownTab = useDeferredValue(tab)
  const count = useDeferredValue(characters.length, FIRST_BOARD_COUNT)
  return (
    <>
      {characters.slice(0, count).map((character) => (
        <CharacterBoard
          key={character.ocid}
          {...rest}
          character={character}
          tab={shownTab}
          manualItems={manualTrackedByOcid?.[character.ocid] ?? NO_ITEMS}
        />
      ))}
    </>
  )
}

export function ContentScreen(): React.JSX.Element {
  const faq = useFaqSheet('content')
  // 스케줄은 캐시에서 온다. 마운트에 만료면 받고, 앱이 돌아오면 신선해도 받는다.
  const { status, characters: storeCharacters, error, trackedOcids, refresh } = useContentSchedule()
  const {
    manualTrackedByOcid,
    // 탭은 스토어 소유다. 관리 페이지가 같은 값을 읽어 보던 탭 그대로 열린다.
    activeTab,
    setActiveTab,
    selectedMapleId,
    setSelectedMapleId,
    resetView,
  } = useContentSchedulerStore()
  // 고른 캐릭터는 컨텐츠 칸에 둔다. 컨텐츠 관리가 같은 칸을 쓴다.
  const { selectedOcid, select } = useCharacterSelection('content')
  const clearSelection = useCharacterSelectionStore((state) => state.clearSelection)
  // 페이지를 떠나면 이 화면이 새로 마운트되므로 언마운트가 곧 떠날 때다. 화면 밖 스토어에 든 고른 캐릭터와 탭은 새로
  // 마운트하는 것만으로는 처음으로 돌아가지 않아 여기서 돌린다.
  useEffect(
    () => () => {
      clearSelection('content')
      resetView()
    },
    [clearSelection, resetView],
  )
  // **당김이 시작한 회차에만** 인디케이터가 돈다. 헤더 버튼·자동 조회는 같은
  // 재조회를 부르지만 인디케이터는 안 연다. 버튼은 자기 스피너와 **조회 중...** 을 이미 갖고 있고
  // 자동 조회는 원래 조용해야 하는 것이다.
  const { mode } = useTrackingModeStore()
  const navigation = useScreenNavigation()
  const openTab = useOpenTab()
  const topSafeAreaPx = useTopSafeAreaPx()
  // 태블릿은 레일로 하나를 고르지 않고 캐릭터(공유 탭은 메이플 ID)마다 판을 쌓는다.
  const isTablet = isTabletLayout(useScreenLayout())
  // 동기화 전체 실패는 인라인 문단이 아니라 토스트로 알린다. 지속 상태("n분 전")는
  // 새로고침 옆 표기가 이미 담당하고, 토스트에는 원인을 푸는 액션을 붙일 수 있다.
  useScheduleSyncErrorToast(error, { onRetry: () => void refresh() })

  // 이 화면은 탭이라 계속 살아 있고 마운트의 자동 조회는 한 번뿐이다. 돌아올 때 만료됐으면 다시 받는다.
  useRefetchStaleOnFocus(queryKeys.scheduleRound())
  // KST 자정을 넘기면 다시 그린다. 아래 기간 값이 렌더의 `new Date()` 로 정해진다.
  useResetBoundaryTick()

  // `null` 은 "0명"이 아니라 **"저장소를 아직 안 읽었다"** 다. 둘을 `||` 로 묶으면
  // 콜드 스타트 첫 페인트가 아직 모르는 사실을 단정한다. 빈 상태는 읽고 확인한 뒤에만 그린다.
  const isEmpty = trackedOcids !== null && trackedOcids.length === 0

  // 스토어가 내는 것은 **기준 순서**(레벨 내림차순)이고, 화면 순서는 사용자가
  // 캐릭터 관리에서 정한 저장 배열 순서다. core 를 안 고치는 이유는 `orderByTracked` 머리에 있다.
  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])
  // 공유 탭은 캐릭터 대신 메이플 ID 를 고른다. 소속은 기기에 남긴 값이고, 못 읽은 동안은 고를 메이플 ID 가 없다.
  const mapleIds = useMapleIdOwners(trackedOcids ?? [])
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)

  /**
   * 머리 아래 한 줄이 읽는 값. **실시간 데이터를 마지막으로 받은 시각 하나**다.
   *
   * 페이지마다 따로 재지 않는다. 화면 다섯이 같은 실시간 원천을 공유하므로, 따로 재면 같은 한
   * 번의 조회로 그린 데이터인데 값이 갈린다. 적는 자리는 `syncSchedules` 회차와 오늘이 든 강화
   * 조회 둘뿐이고, 기기 DB 읽기와 과거 기간 조회는 거기 안 닿는다.
   */
  const fetchedAt = useRealtimeFetchedAt()

  // 칸을 함께 쓰는 관리 화면과 **같은 규칙**으로 고른다. 폴백을 화면마다 두면 같은 칸인데 화면마다 다른 캐릭터가 된다.
  const selected = resolveSelectedCharacter(selectedOcid, characters)

  // 캐릭터별 실패도 인라인 문단이 아니라 토스트다(보스 스케줄러와 동일한 배선).
  // syncSchedules가 캐릭터 단위 실패를 던지지 않고 결과에 실어 반환하므로 실패의 대부분이 위의
  // 전역 error가 아니라 이 값으로 온다.
  // **조회 불가는 토스트로 안 말한다.** 그 실패는 사건이 아니라 그 캐릭터를 고르고 있는 동안
  // 계속 참인 상태라, 토스트로 두면 고를 때마다·돌아올 때마다 같은 문구가 다시 뜬다. 내용 자리에
  // `CharacterUnavailableNotice` 가 서고 거기에 처방(캐릭터 관리로 이동)이 붙는다.
  // 태블릿은 모든 캐릭터가 보이므로 그 가운데 첫 실패를 알린다.
  const isSelectedUnavailable = selected?.error?.kind === 'characterUnavailable'
  const shownCharacters = isTablet ? characters : selected === null ? [] : [selected]
  const shownError = shownCharacters.find((one) => one.error !== null && one.error.kind !== 'characterUnavailable')?.error ?? null
  useScheduleSyncErrorToast(shownError, { onRetry: () => void refresh() })

  // 수동 모드가 시작 기간 전인 추적 항목을 거르는 기준. 지금 할 수 있는 일을 그리는 화면이라 지금이다.
  const weeklyPeriodKey = getCurrentBossProfitPeriod('weekly', new Date()).periodKey

  // 판정은 `features/content-scheduler/displayed-contents` 가 갖는다. today 의 `남은 스케줄`이
  // 같은 수를 세므로 화면 안에 두면 두 벌이 되고, 실제로 갈라졌던 자리다(모든 캐릭터 **일퀘 18**).
  // 여기 남는 것은 **스토어에서 꺼내 넘기는 일** 뿐이다.
  function contentInputOf(character: ContentCharacterView, tab: 'daily' | 'weekly'): CharacterContentInput {
    return { character, tab, manualItems: manualTrackedByOcid?.[character.ocid] ?? NO_ITEMS, mode, weeklyPeriodKey }
  }

  // 공유 탭. 메이플 ID 하나의 공유 컨텐츠를 그 추적 캐릭터 가운데 가장 앞선 값으로 그린다.
  const sharedMapleIds = sharedMapleIdsOf(characters, mapleIds, mapleIdNames)
  const shownMapleId = resolveSelectedMapleId(selectedMapleId, sharedMapleIds, selected?.ocid ?? null, mapleIds)
  // 레일 칸은 캐릭터 레일과 같은 모양이다. 얼굴은 대표 캐릭터, 둥근 이름은 별칭이고, 진행 고리와 레벨 글자는 없다.
  const sharedRailEntries: CharacterRailEntry[] = sharedMapleIds.map((entry) => ({
    ocid: entry.mapleId,
    characterName: entry.name,
    level: null,
    imageUrl: entry.representative.imageUrl ?? null,
    rings: [],
  }))
  const isSharedTab = activeTab === 'shared'

  // 공유 탭은 일일과 주간이 한 카테고리에 함께 선다. 요구 레벨로 진행 불가를 달지 않는다. 그 메이플 ID 의 어느 캐릭터든 진행할 수 있다.
  function sharedListOf(mapleId: string | null): ContentList | null {
    if (mapleId === null || mapleIds === null) return null
    return sharedContentList(
      sharedContentsOf({ characters, ofOcid: mapleIds.ofOcid, manualTrackedByOcid: manualTrackedByOcid ?? {} }, mapleId, mode, weeklyPeriodKey),
    )
  }

  // 링 **하나를 좌·우 반원으로 가른다**. 왼쪽 일일, 오른쪽 주간. 둘 다 12시에서
  // 시작해 아래로 차므로 두 반원을 나란히 읽을 수 있다.
  const railEntries: CharacterRailEntry[] = characters.map((character) => ({
    ocid: character.ocid,
    characterName: character.characterName,
    level: character.level ?? null,
    imageUrl: character.imageUrl ?? null,
    // 동기화가 이 캐릭터를 조회하지 못했다. 링의 진행도는 마지막으로 본 값이라 지우지 않고
    // 표식만 얹는다.
    unavailable: character.error?.kind === 'characterUnavailable',
    rings: [
      { label: '일일', ...contentProgressOf(contentInputOf(character, 'daily')) },
      { label: '주간', ...contentProgressOf(contentInputOf(character, 'weekly')) },
    ],
  }))

  // 이 화면은 더 이상 피커를 열지 않는다. 추적 목록을 고르는 자리는 설정
  // 하나뿐이라, 빈 상태 CTA 는 모달 대신 **설정 탭을 피커가 열린 채로** 연다.
  const goToCharacterManage = useCallback(() => openTab('Settings', { openPicker: true }), [openTab])

  const goToContentManage = useCallback(() => navigation.navigate('ContentManage'), [navigation])

  // 컨텐츠 관리는 이 화면이 고른 캐릭터와 메이플 ID 로 열린다. 판의 `관리` 는 그 판의 것을 먼저 고른다.
  const manageCharacter = useCallback(
    (ocid: string) => {
      select(ocid)
      goToContentManage()
    },
    [select, goToContentManage],
  )

  function manageMapleId(mapleId: string): void {
    setSelectedMapleId(mapleId)
    goToContentManage()
  }

  // 수동 모드의 추적 항목 편집은 이 화면이 아니라 전용 관리 페이지에서 한다.
  // 잘린 버튼은 목적지를 잃는다. 줄어드는 것은 시각 텍스트뿐이다.
  // 글자는 `관리` 로 짧다. 스크린 리더는 버튼 이름만 읽어서 무엇의 관리인지 이름에 남긴다.
  const manualManageButton = mode === 'manual' && (
    <Pressable
      role="button"
      aria-label="컨텐츠 관리"
      className="shrink-0"
      onPress={goToContentManage}
    >
      <Text className="text-xs font-semibold text-text-muted">관리</Text>
    </Pressable>
  )

  if (isEmpty) {
    // 헤더 셸을 쓰지 않는 가지라(제목 줄이 목록 없이 혼자 선다) 상단 안전영역을 여기서 먹는다.
    // 높이는 `flex-1` 이다. 탭 상자가 이미 탭바를 뺀 크기다.
    return (
      <View testID="screen-Content" className="flex-1 p-4" style={{ paddingTop: topSafeAreaPx }}>
        {/* 헤더 셸을 안 쓰는 가지에서도 제목 줄은 같은 프리미티브다. 빈 상태와
            목록 상태를 오갈 때 제목이 튀면 그것이 가장 눈에 띄는 자리다. */}
        <PageHeaderTitleRow>
          <Text className="text-lg font-bold text-text">컨텐츠 스케줄러</Text>
          <FaqButton sheet={faq} />
        </PageHeaderTitleRow>

        <View className="flex-1 items-center justify-center">
          <EmptyState
            size="page"
            icon="leaf"
            title="표시할 캐릭터가 없습니다"
            description="캐릭터를 선택하면 일일·주간 컨텐츠를 확인할 수 있습니다"
            action={{ label: '캐릭터 선택하기', onClick: goToCharacterManage }}
          />
        </View>
      </View>
    )
  }

  return (
    <View testID="screen-Content" className="flex-1">
      <ScreenScroll
        // 당김은 헤더 버튼과 **같은 재조회**를 부르고, 색만
        // 테마에서 넘긴다. `refreshing` 이 `status` 라서 헤더 버튼으로 시작한 재조회에도 플랫폼
        // 인디케이터가 뜬다. 그 대가는 ADR 이 적는다.
        onRefresh={refresh}
        header={
          // 헤더는 제목 줄 하나다. 레일과 로딩 카드는 콘텐츠로 내려갔다.
          <PageHeader>
            {/* 오른쪽에 둘이 선다. 주기 탭은 **이 화면에서 무엇을 보는가**이고 `컨텐츠 관리` 는
                **다른 페이지로 가는 것**이라, 성질이 달라도 자리는 같은 쪽이다.

                이 줄이 이 앱에서 가장 붐빈다. 제목이 일곱 자라 셋을 담으면 남는 폭이 거의
                없다. 제목에 `shrink` 를 준 것이 그래서이고, 좁은 기기에서 제목이 먼저 줄어든다. */}
            <PageHeaderTitleRow
              fetchedAt={fetchedAt}
              trailing={
                <View className="flex-row items-center gap-3">
                  {manualManageButton}
                  {characters.length > 0 && selected !== null && (
                    // 탭이 셋이라 중간 크기다. 큰 크기면 기준 폭 360 에서 제목이 잘린다.
                    <Segment
                      size="md"
                      className="self-start"
                      options={CONTENT_TABS}
                      selected={activeTab}
                      onSelect={setActiveTab}
                      labelOf={(value) => CONTENT_TAB_LABELS[value]}
                    />
                  )}
                </View>
              }
            >
              <Text className="shrink text-lg font-bold text-text">컨텐츠 스케줄러</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <NexonMaintenanceBanner testID="content-maintenance-banner" />
        {/* 캐릭터를 고르는 장치라 콘텐츠다. 조건이 **줄 밖**에 있다. 안에 두면 캐릭터가 없는
            동안(첫 조회) 빈 줄이 남아 콘텐츠 간격을 두 번 먹는다.

            좌우 여백을 주지 않는다. 레일이 자기 안쪽 스크롤로 그 16 을 든다.

            아래 여백은 **감싸는 뷰**가 든다. 레일 아래에 오는 것이 셋이라서다 - 카드 덩어리 ·
            첫 조회 중의 로딩 카드 · 조회할 수 없는 캐릭터를 골랐을 때의 안내. 레일 안에 넣으면
            관리 화면 둘까지 같이 벌어진다. */}
        {!isTablet && characters.length > 0 && selected !== null && !isSharedTab && (
          <View className="pb-1">
            <CharacterRail
              entries={railEntries}
              selectedOcid={selected.ocid}
              onSelect={(ocid) => {
                void select(ocid)
              }}
            />
          </View>
        )}

        {/* 공유 탭은 같은 자리에 메이플 ID 레일이 선다. 메이플 ID 가 하나여도 그린다. 이 탭의 값이 누구의 것인지 보이게 한다.
            골라도 고른 캐릭터는 그대로다. */}
        {!isTablet && characters.length > 0 && selected !== null && isSharedTab && shownMapleId !== null && (
          <View className="pb-1">
            <CharacterRail entries={sharedRailEntries} selectedOcid={shownMapleId} onSelect={setSelectedMapleId} />
          </View>
        )}

        {/* 캐시된 characters가 있으면 재검증(status: 'loading') 중에도 계속 보여준다.
            셸 승계 카드는 보여줄 데이터가 아예 없을 때만 그린다. */}
        {(status === 'idle' || status === 'loading') && characters.length === 0 && (
          <View className="px-4">
            <LoadingState size="page" message="불러오고 있어요" />
          </View>
        )}

        {/* 조회할 수 없는 캐릭터를 고르면 내용 자리가 통째로 이 안내다. 그 캐릭터의 목록은
            **빈 것이 아니라 모르는 것**이라, 빈 상태로 그리면 다 했다 로 읽힌다. */}
        {!isTablet && characters.length > 0 && isSelectedUnavailable && !isSharedTab && (
          <View className="px-4">
            <CharacterUnavailableNotice onOpenCharacterManage={goToCharacterManage} />
          </View>
        )}

        {characters.length > 0 && selected !== null && isSharedTab && (
          <View testID="pull-content" className={isTablet ? 'gap-3 px-4 pb-4' : 'gap-4 px-4 pb-4'}>
            {/* 소속을 아직 못 읽었으면 빈 것이 아니라 모르는 것이다. 빈 상태로 그리면 할 일이 없다로 읽힌다. */}
            {mapleIds === null && <LoadingState size="page" message="불러오고 있어요" />}

            {mapleIds !== null && !(isTablet && sharedMapleIds.length > 0) && (
              <SharedContents list={sharedListOf(shownMapleId)} mode={mode} onManage={goToContentManage} />
            )}

            {mapleIds !== null &&
              isTablet &&
              sharedMapleIds.map((entry) => (
                <SchedulerBoard
                  key={entry.mapleId}
                  face={
                    <CharacterAvatar
                      overFrame
                      imageUrl={entry.representative.imageUrl ?? null}
                      name={entry.name}
                      size={MAPLE_ID_FACE_SIZE}
                      className="bg-surface-2"
                      mirrored
                    />
                  }
                  name={entry.name}
                  caption={characters
                    .filter((character) => mapleIds.ofOcid[character.ocid] === entry.mapleId)
                    .map((character) => character.characterName)
                    .join(' · ')}
                  manageLabel="컨텐츠 관리"
                  onManage={mode === 'manual' ? () => manageMapleId(entry.mapleId) : undefined}
                >
                  <SharedContents list={sharedListOf(entry.mapleId)} mode={mode} onManage={() => manageMapleId(entry.mapleId)} />
                </SchedulerBoard>
              ))}
          </View>
        )}

        {isTablet && characters.length > 0 && activeTab !== 'shared' && (
          <View testID="pull-content" className="gap-3 px-4 pb-4">
            <CharacterBoards
              characters={characters}
              tab={activeTab}
              manualTrackedByOcid={manualTrackedByOcid}
              mode={mode}
              weeklyPeriodKey={weeklyPeriodKey}
              onManage={manageCharacter}
              onOpenCharacterManage={goToCharacterManage}
            />
          </View>
        )}

        {!isTablet && characters.length > 0 && selected !== null && !isSelectedUnavailable && activeTab !== 'shared' && (
          <View testID="pull-content" className="gap-4 px-4 pb-4">
            {/* 목록이 묶음 제목으로 시작해서 위에 비워 둘 높이가 없다. 빈 상태도 그 제목이 서는 자리에 선다. */}
            <CharacterContents key={activeTab} {...contentInputOf(selected, activeTab)} onManage={goToContentManage} />
          </View>
        )}
      </ScreenScroll>
    </View>
  )
}
