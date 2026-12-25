/**
 * 컨텐츠 스케줄러의 브라우저 판. 헤더 오른쪽 세그먼트로 고른 일일 · 주간 · 공유 목록과 그 위의 캐릭터 레일을 그린 멈춘 장면이다. 태블릿은
 * 레일 없이 캐릭터(공유 탭은 메이플 ID)마다 판을 쌓는다.
 *
 * 앱은 스케줄 · 수동 추적 · 고른 캐릭터와 탭 · 메이플 ID 소속을 저장소에서 읽는다. 브라우저 판은 그 값을 장면 값(`ContentSchedulerScene`)으로
 * 받는다. 목록 · 고리 · 빈 상태를 가르는 것은 앱과 같은 core 함수다. 탭 셸(배경 그림 · 하단 바)과 스크롤 자리는 부르는 쪽이 감싼다
 */
import { dailyContentProgress, weeklyContentProgress, weeklyLimitClosedKeys } from '@maple-routine/core/features/content-scheduler/content-completion'
import { characterContentList, sharedContentList, type ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { displayedDailyContents, displayedWeeklyContents } from '@maple-routine/core/features/content-scheduler/displayed-contents'
import { resolveSelectedMapleId, sharedContentsOf, sharedMapleIdsOf } from '@maple-routine/core/features/content-scheduler/shared-contents'
import type { ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import type { ScheduleStatus } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { ManualTrackedItem } from '@maple-routine/core/storage/manual-tracked-content'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'

import { schedulerCardColumns } from '../../../src/app/content-scheduler/scheduler-board-layout'
import type { CharacterRailEntry } from '../../../src/components/organisms/CharacterRail/CharacterRail'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { DESIGN_TOP_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { View } from '../../native'
import { ListChecksIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { GroupHeader } from '../../parts/molecules/GroupHeader'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { Segment } from '../../parts/molecules/Segment'
import { CharacterPortrait } from '../../parts/organisms/CharacterPortrait'
import { CharacterRail } from '../../parts/organisms/CharacterRail'
import { CharacterUnavailableNotice } from '../../parts/organisms/CharacterUnavailable'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { DailyContentCard, WeeklyContentCard } from './ContentCards'
import { SchedulerBoard } from './SchedulerBoard'

/** 주기 탭. 값은 스케줄러가 쓰는 주기이고 화면에는 라벨이 선다 */
const CONTENT_TABS = ['daily', 'weekly', 'shared'] as const
const CONTENT_TAB_LABELS: Record<(typeof CONTENT_TABS)[number], string> = {
  daily: '일일',
  weekly: '주간',
  shared: '공유',
}

/** 컨텐츠 스케줄러와 컨텐츠 관리가 읽는 장면 값. 앱은 이 값을 저장소에서 읽는다 */
export interface ContentSchedulerScene {
  /** 스케줄을 받는 상태. 받은 캐릭터가 없을 때 받는 중이면 로딩 카드가 선다 */
  readonly status: ScheduleStatus
  /** 받은 캐릭터. 레벨 내림차순이 아니어도 추적 차례로 다시 선다 */
  readonly characters: readonly ContentCharacterView[]
  /** 추적하는 캐릭터의 차례. `null` 은 저장소를 아직 안 읽은 것이고, 빈 배열이면 캐릭터 없음이다 */
  readonly trackedOcids: readonly string[] | null
  readonly mode: TrackingMode
  readonly manualTrackedByOcid: Readonly<Record<string, ManualTrackedItem[]>>
  /** 고른 주기 탭 */
  readonly activeTab: ContentTab
  /** 고른 캐릭터. 없으면 첫 캐릭터다 */
  readonly selectedOcid?: string | null
  /** 메이플 ID 소속. `null` 은 아직 못 읽은 것이다 */
  readonly mapleIds: MapleIdOwners | null
  /** 공유 탭에서 고른 메이플 ID. 없으면 고른 캐릭터의 메이플 ID 다 */
  readonly selectedMapleId?: string | null
}

/** 판 머리의 메이플 ID 얼굴 지름 */
const MAPLE_ID_FACE_SIZE = 36

function noop(): void {}

/** 추적 차례로 다시 세운 캐릭터. 앱의 두 화면이 같은 함수로 세운다 */
export function orderedCharacters(scene: ContentSchedulerScene): ContentCharacterView[] {
  return orderByTracked([...scene.characters], [...(scene.trackedOcids ?? [])])
}

/** 수동 모드가 시작 기간 전인 추적 항목을 거르는 기준. 장면의 지금이 든 주간 기간이다 */
function weeklyPeriodKeyAt(nowMs: number): string {
  return getCurrentBossProfitPeriod('weekly', new Date(nowMs)).periodKey
}

/**
 * 컨텐츠 레일의 칸. 고리 하나를 좌우 반원으로 갈라 왼쪽에 일일, 오른쪽에 주간 진행을 단다. 부품 섹션의 `CharacterRail · 컨텐츠` 도 이것으로
 * 그린다
 * @example <CharacterRail entries={contentRailEntries(scene, nowMs)} selectedOcid={ocid} onSelect={noop} />
 */
export function contentRailEntries(scene: ContentSchedulerScene, nowMs: number): CharacterRailEntry[] {
  const weeklyPeriodKey = weeklyPeriodKeyAt(nowMs)
  return orderedCharacters(scene).map((character) => {
    const input = {
      dailyContents: character.dailyContents,
      weeklyContents: character.weeklyContents,
      manualItems: scene.manualTrackedByOcid[character.ocid] ?? [],
    }
    return {
      ocid: character.ocid,
      characterName: character.characterName,
      level: character.level ?? null,
      imageUrl: character.imageUrl ?? null,
      unavailable: character.error?.kind === 'characterUnavailable',
      rings: [
        { label: '일일', ...dailyContentProgress(displayedDailyContents(input, scene.mode, weeklyPeriodKey), character.level ?? null) },
        {
          label: '주간',
          ...weeklyContentProgress(
            displayedWeeklyContents(input, scene.mode, weeklyPeriodKey),
            character.level ?? null,
            weeklyLimitClosedKeys(character.weeklyContents),
          ),
        },
      ],
    }
  })
}

/**
 * 공유 탭 레일의 칸. 얼굴은 메이플 ID 의 대표 캐릭터, 이름은 별칭이고 고리와 레벨이 없다. 부품 섹션의 `CharacterRail · 메이플 ID` 도 이것으로
 * 그린다
 * @example <CharacterRail entries={mapleIdRailEntries(scene, names)} selectedOcid={mapleId} onSelect={noop} />
 */
export function mapleIdRailEntries(scene: ContentSchedulerScene, names: Readonly<Record<string, string>>): CharacterRailEntry[] {
  return sharedMapleIdsOf(orderedCharacters(scene), scene.mapleIds, names).map((entry) => ({
    ocid: entry.mapleId,
    characterName: entry.name,
    level: null,
    imageUrl: entry.representative.imageUrl ?? null,
    rings: [],
  }))
}

/**
 * 컨텐츠 스케줄러 화면
 * @example <ContentScreen scene={DAILY} fetchedAt="2026-11-26T12:34:56" />
 */
export function ContentScreen(props: {
  scene: ContentSchedulerScene
  /** 머리 아래 갱신 시각 줄의 받은 시각(ISO). 받은 적이 없으면 `null` */
  fetchedAt: string | null
}): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('content')
  const nowMs = useSceneNow()
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)
  const { mode, activeTab, mapleIds } = scene

  // 빈 상태는 저장소를 읽고 확인한 뒤에만 그린다
  const isEmpty = scene.trackedOcids !== null && scene.trackedOcids.length === 0
  const characters = orderedCharacters(scene)
  const selected = resolveSelectedCharacter(scene.selectedOcid ?? null, characters)
  const isSelectedUnavailable = selected?.error?.kind === 'characterUnavailable'
  const weeklyPeriodKey = weeklyPeriodKeyAt(nowMs)
  const layout = useDesignLayout()
  const isTablet = isTabletLayout(layout)

  const sharedMapleIds = sharedMapleIdsOf(characters, mapleIds, mapleIdNames)
  const shownMapleId = resolveSelectedMapleId(scene.selectedMapleId ?? null, sharedMapleIds, selected?.ocid ?? null, mapleIds)
  const isSharedTab = activeTab === 'shared'

  /** 묶음 제목과 그 아래 카드. 묶음 사이 16 은 감싸는 목록(`gap-4`)이 든다 */
  function renderGroups(list: ContentList): React.JSX.Element[] {
    return list.groups.map((group) => (
      <View key={group.category ?? 'uncategorized'} className="gap-2">
        <GroupHeader label={group.label} count={group.count === null ? null : `${group.count.completed}/${group.count.total}`} />
        <ColumnGrid testID="scheduler-board-cards" columns={schedulerCardColumns(layout)}>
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
    ))
  }

  // 수동 모드의 추적 항목 편집은 컨텐츠 관리에서 한다. 누르면 아무 일도 없는 멈춘 장면이다
  const manualManageButton = mode === 'manual' && (
    <View role="button" aria-label="컨텐츠 관리" className="shrink-0">
      <Text className="text-xs font-semibold text-text-muted">관리</Text>
    </View>
  )

  // 빈 상태 문구는 탭과 모드별로 나눈다. 수동 모드만 CTA 를 준다
  function contentEmptyProps(tab: 'daily' | 'weekly' | 'shared'): React.ComponentProps<typeof EmptyState> {
    const label = CONTENT_TAB_LABELS[tab]
    const what = tab === 'daily' ? '매일 챙길' : tab === 'weekly' ? '주간' : '공유'
    if (mode === 'manual') {
      return {
        icon: ListChecksIcon,
        title: `추적할 ${label} 컨텐츠가 없습니다`,
        description: `컨텐츠 관리에서 ${what} 항목을 골라주세요`,
        action: { label: '컨텐츠 관리', onClick: noop },
      }
    }
    return {
      icon: ListChecksIcon,
      title: `등록된 ${label} 컨텐츠가 없습니다`,
      description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다',
    }
  }

  /** 캐릭터 하나의 일일이나 주간 목록. 폰은 고른 하나를, 태블릿은 판마다 하나를 그린다 */
  function renderCharacterContents(character: ContentCharacterView, tab: 'daily' | 'weekly'): React.JSX.Element {
    const list = characterContentList(character, tab, { manualItems: scene.manualTrackedByOcid[character.ocid] ?? [], mode, weeklyPeriodKey })
    return (
      <>
        {list.itemCount === 0 && (mode === 'manual' || !character.isStale) && <EmptyState {...contentEmptyProps(tab)} />}
        {renderGroups(list)}
      </>
    )
  }

  /** 메이플 ID 하나의 공유 목록. `null` 은 그릴 메이플 ID 가 없는 것이다 */
  function renderSharedContents(mapleId: string | null): React.JSX.Element {
    const list =
      mapleId === null || mapleIds === null
        ? null
        : sharedContentList(
            sharedContentsOf({ characters, ofOcid: mapleIds.ofOcid, manualTrackedByOcid: scene.manualTrackedByOcid }, mapleId, mode, weeklyPeriodKey),
          )
    return (
      <>
        {(list?.groups.length ?? 0) === 0 && <EmptyState {...contentEmptyProps('shared')} />}
        {list === null ? null : renderGroups(list)}
      </>
    )
  }

  if (isEmpty) {
    // 헤더 셸을 쓰지 않는 가지라 상단 안전영역을 여기서 먹는다
    return (
      <View testID="screen-Content" className="flex-1 p-4" style={{ paddingTop: DESIGN_TOP_SAFE_AREA_PX }}>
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
            action={{ label: '캐릭터 선택하기', onClick: noop }}
          />
        </View>
      </View>
    )
  }

  return (
    <View testID="screen-Content" className="flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              trailing={
                <View className="flex-row items-center gap-3">
                  {manualManageButton}
                  {characters.length > 0 && selected !== null && (
                    <Segment
                      size="md"
                      className="self-start"
                      options={CONTENT_TABS}
                      selected={activeTab}
                      onSelect={noop}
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
        {!isTablet && characters.length > 0 && selected !== null && !isSharedTab && (
          <View className="pb-1">
            <CharacterRail entries={contentRailEntries(scene, nowMs)} selectedOcid={selected.ocid} onSelect={noop} />
          </View>
        )}

        {!isTablet && characters.length > 0 && selected !== null && isSharedTab && shownMapleId !== null && (
          <View className="pb-1">
            <CharacterRail entries={mapleIdRailEntries(scene, mapleIdNames)} selectedOcid={shownMapleId} onSelect={noop} />
          </View>
        )}

        {(scene.status === 'idle' || scene.status === 'loading') && characters.length === 0 && (
          <View className="px-4">
            <LoadingState size="page" message="불러오고 있어요" />
          </View>
        )}

        {!isTablet && characters.length > 0 && isSelectedUnavailable && !isSharedTab && (
          <View className="px-4">
            <CharacterUnavailableNotice onOpenCharacterManage={noop} />
          </View>
        )}

        {characters.length > 0 && selected !== null && isSharedTab && (
          <View testID="pull-content" className={isTablet ? 'gap-3 px-4 pb-4' : 'gap-4 px-4 pb-4'}>
            {mapleIds === null && <LoadingState size="page" message="불러오고 있어요" />}
            {mapleIds !== null && !(isTablet && sharedMapleIds.length > 0) && renderSharedContents(shownMapleId)}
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
                  onManage={mode === 'manual' ? noop : undefined}
                >
                  {renderSharedContents(entry.mapleId)}
                </SchedulerBoard>
              ))}
          </View>
        )}

        {isTablet && characters.length > 0 && activeTab !== 'shared' && (
          <View testID="pull-content" className="gap-3 px-4 pb-4">
            {contentRailEntries(scene, nowMs).map((entry, index) => {
              const character = characters[index]!
              const ring = entry.rings[activeTab === 'daily' ? 0 : 1]!
              return (
                <SchedulerBoard
                  key={entry.ocid}
                  face={
                    <CharacterPortrait
                      variant="compact"
                      characterName={entry.characterName}
                      imageUrl={entry.imageUrl}
                      clears={{ cleared: ring.completed, total: ring.total, label: ring.label }}
                      unavailable={entry.unavailable}
                      mirrored
                    />
                  }
                  name={entry.characterName}
                  caption={entry.level === null ? null : `Lv.${entry.level}`}
                  manageLabel="컨텐츠 관리"
                  onManage={mode === 'manual' ? noop : undefined}
                >
                  {entry.unavailable === true ? (
                    <CharacterUnavailableNotice onOpenCharacterManage={noop} />
                  ) : (
                    renderCharacterContents(character, activeTab)
                  )}
                </SchedulerBoard>
              )
            })}
          </View>
        )}

        {!isTablet && characters.length > 0 && selected !== null && !isSelectedUnavailable && activeTab !== 'shared' && (
          <View testID="pull-content" className="gap-4 px-4 pb-4">
            {renderCharacterContents(selected, activeTab)}
          </View>
        )}
      </ScreenScroll>
    </View>
  )
}
