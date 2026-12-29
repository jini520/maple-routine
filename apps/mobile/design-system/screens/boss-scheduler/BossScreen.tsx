/**
 * 보스 스케줄러의 브라우저 판. 헤더 오른쪽 세그먼트로 고른 전체 · 솔로 · 파티의 월간 · 주간 보스 카드와 그 위의 캐릭터 레일을 그린 멈춘 장면이다.
 * 태블릿은 레일 없이 캐릭터마다 판을 쌓는다.
 *
 * 앱은 스케줄 · 수동 추적 · 수동 완료 · 파티 설정 · 고른 캐릭터와 필터를 저장소에서 읽는다. 브라우저 판은 그 값을 장면 값(`BossSchedulerScene`)으로
 * 받는다. 카드 목록 · 고리 · 빈 상태를 가르는 것은 앱과 같은 core 함수다. 탭 셸(배경 그림 · 하단 바)과 스크롤 자리는 부르는 쪽이 감싼다
 */
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import {
  BOSS_CARD_STATUS_LABEL,
  bossCardList,
  bossCardStatus,
  bossPartySize,
  type BossCardStatus,
} from '@maple-routine/core/features/boss-scheduler/boss-cards'
import { displayedBosses, weeklyBossTally, weeklyClearedCount, type DisplayedBoss } from '@maple-routine/core/features/boss-scheduler/displayed-bosses'
import { partySizeKey, type BossCharacterView, type PartyFilter } from '@maple-routine/core/features/boss-scheduler/store'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ScheduleStatus } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { activeDifficultiesNow, bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { isBossBlocked } from '@maple-routine/core/lib/scheduler/required-level'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { ManualTrackedItem } from '@maple-routine/core/storage/manual-tracked-content'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'

import { schedulerCardColumns } from '../../../src/app/content-scheduler/scheduler-board-layout'
import type { CharacterRailEntry } from '../../../src/components/organisms/CharacterRail/CharacterRail'
import type { PartyModalShares } from '../../../src/components/organisms/PartySizeModal/PartySizeModal'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { DESIGN_TOP_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { SlidersHorizontalIcon, SwordsIcon, UsersIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { FadedIllustration, IllustratedCard } from '../../parts/molecules/FadedIllustration'
import { GroupHeader } from '../../parts/molecules/GroupHeader'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { Segment } from '../../parts/molecules/Segment'
import { CharacterPortrait } from '../../parts/organisms/CharacterPortrait'
import { CharacterRail } from '../../parts/organisms/CharacterRail'
import { CharacterUnavailableNotice } from '../../parts/organisms/CharacterUnavailable'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PartySizeModal } from '../../parts/organisms/PartySizeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SchedulerBoard } from '../content-scheduler/SchedulerBoard'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'

const PARTY_FILTERS = ['all', 'solo', 'party'] as const satisfies readonly PartyFilter[]

const PARTY_FILTER_LABELS: Record<PartyFilter, string> = {
  all: '전체',
  solo: '솔로',
  party: '파티',
}

/** 보스 스케줄러와 보스 관리가 읽는 장면 값. 앱은 이 값을 저장소에서 읽는다 */
export interface BossSchedulerScene {
  /** 스케줄을 받는 상태. 받은 캐릭터가 없을 때 받는 중이면 로딩 카드가 선다 */
  readonly status: ScheduleStatus
  /** 받은 캐릭터. 레벨 내림차순이 아니어도 추적 차례로 다시 선다 */
  readonly characters: readonly BossCharacterView[]
  /** 추적하는 캐릭터의 차례. `null` 은 저장소를 아직 안 읽은 것이고, 빈 배열이면 캐릭터 없음이다 */
  readonly trackedOcids: readonly string[] | null
  readonly mode: TrackingMode
  readonly manualTrackedByOcid: Readonly<Record<string, ManualTrackedItem[]>>
  /** 손으로 완료한 보스 key. 캐릭터마다다 */
  readonly manualCompletedByOcid: Readonly<Record<string, readonly string[]>>
  /** 파티 인원. key 는 `partySizeKey` 이고 없는 키는 솔로다 */
  readonly partySizes: Readonly<Record<string, number>>
  /** 결정석 분배 비율. key 는 `partySizeKey` 다 */
  readonly partyShares: Readonly<Record<string, BossPartyShareColumns>>
  /** 고른 솔로 · 파티 필터 */
  readonly partyFilter: PartyFilter
  /** 고른 캐릭터. 없으면 첫 캐릭터다 */
  readonly selectedOcid?: string | null
}

/** 비율을 안 쓰는 파티. 설정이 없는 조합이 이 값을 그린다 */
const NO_SHARES: PartyModalShares = {
  crystalMyShare: null,
  crystalSharesTotal: null,
  splitFeePercent: null,
}

function noop(): void {}

/** 추적 차례로 다시 세운 캐릭터. 앱의 두 화면이 같은 함수로 세운다 */
export function orderedBossCharacters(scene: BossSchedulerScene): BossCharacterView[] {
  return orderByTracked([...scene.characters], [...(scene.trackedOcids ?? [])])
}

/** 장면의 고른 캐릭터. 앱의 두 화면이 같은 규칙으로 고른다 */
export function selectedBossCharacter(scene: BossSchedulerScene): BossCharacterView | null {
  return resolveSelectedCharacter(scene.selectedOcid ?? null, orderedBossCharacters(scene))
}

/**
 * 보스 레일의 칸. 고리는 주간 하나이고, 요구 레벨이 안 되는 보스는 세기 전에 빠진다. 부품 섹션의 `CharacterRail · 보스` 도 이것으로 그린다
 * @example <CharacterRail entries={bossRailEntries(scene, nowMs)} selectedOcid={ocid} onSelect={noop} />
 */
export function bossRailEntries(scene: BossSchedulerScene, nowMs: number): CharacterRailEntry[] {
  const now = new Date(nowMs)
  return orderedBossCharacters(scene).map((character) => {
    const progressible = displayedBosses(character, 'weekly', scene.mode, scene.manualTrackedByOcid, scene.manualCompletedByOcid, now).filter(
      (boss) => !isBossBlocked(character.level ?? null, boss.bossKey, boss.difficulty),
    )
    const tally = weeklyBossTally(progressible, weeklyClearedCount(character, scene.manualCompletedByOcid))
    return {
      ocid: character.ocid,
      characterName: character.characterName,
      level: character.level ?? null,
      imageUrl: character.imageUrl ?? null,
      unavailable: character.error?.kind === 'characterUnavailable',
      rings: [{ label: '주간', completed: tally.total - tally.remaining, total: tally.total }],
    }
  })
}

/**
 * 보스 카드 하나. 그림 카드 위에 난이도 배지 · 보스 이름 · 파티 인원을 얹고, 오른쪽 끝에 진행 불가 · 마감 · 완료 배지를 둔다. 앱은 이 카드를
 * 화면 안에 그려서, 부품 섹션이 그리게 따로 내보낸다
 * @example <BossCard boss={boss} partySize={2} status="complete" />
 */
export function BossCard(props: {
  boss: DisplayedBoss
  partySize?: number
  /** 완료 자리의 배지. 차례(진행 불가 → 마감 → 완료)는 `bossCardStatus` 가 정한다 */
  status: BossCardStatus | null
  /** 없으면 누를 수 없는 카드다. 보스 표에 없는 보스는 파티 설정을 저장할 key 가 없다 */
  onEdit?: () => void
}): React.JSX.Element {
  const { boss, partySize } = props
  const art = bossPortraitArt(boss.portraitAssetId)
  const bossName = bossNameOf(boss.bossKey, boss.apiName)
  const editable = props.onEdit !== undefined

  return (
    <Pressable
      role={editable ? 'button' : undefined}
      aria-label={editable ? `${bossName} 파티 설정` : bossName}
      disabled={!editable}
      onPress={props.onEdit}
      className="rounded-[14px] active:scale-[.985]"
    >
      <IllustratedCard className="relative h-14 overflow-hidden">
        <FadedIllustration source={art.image} crop={art.crop} />

        <View className="h-full flex-row items-center justify-between px-[14px]">
          <View className="flex-row items-center gap-2">
            <Badge variant={boss.difficulty}>{DIFFICULTY_NAME[boss.difficulty]}</Badge>
            <Text className="text-sm font-semibold text-text" style={ILLUSTRATION_TEXT_SHADOW_STYLE}>
              {bossName}
            </Text>
            {partySize !== undefined && partySize > 1 && (
              <View className="flex-row items-center gap-1 rounded-full bg-surface-2 px-2 py-1">
                <UsersIcon className="h-3 w-3 text-text" strokeWidth={2} aria-hidden />
                <Text className="text-xs font-semibold text-text">{partySize}인</Text>
              </View>
            )}
          </View>
          <View className="flex-row items-center gap-1.5">
            {/* 진행 불가 · 마감 · 완료는 같은 상자다. 크기가 다르면 카드 오른쪽 끝이 흔들린다 */}
            {props.status === 'blocked' ? (
              <Badge variant="muted" className="shrink-0">
                {BOSS_CARD_STATUS_LABEL.blocked}
              </Badge>
            ) : props.status === 'closed' ? (
              <Badge variant="muted" weight="bold">
                {BOSS_CARD_STATUS_LABEL.closed}
              </Badge>
            ) : (
              props.status === 'complete' && <Badge variant="secondary">{BOSS_CARD_STATUS_LABEL.complete}</Badge>
            )}
          </View>
        </View>
      </IllustratedCard>
    </Pressable>
  )
}

/**
 * 보스 카드를 누르면 뜨는 파티 인원 모달. 고른 캐릭터가 잡는 그 보스의 난이도 · 파티 설정 · 결정석 가격으로 그린다. 앱은 화면 안에서 띄우고,
 * 캔버스는 하단 바까지 덮게 탭 셸의 창 자리에 끼운다
 * @example <TabScreen page="Boss" overlay={<BossPartyModal scene={scene} bossKey="verus_hilla" />}>…</TabScreen>
 */
export function BossPartyModal(props: { scene: BossSchedulerScene; bossKey: string }): React.JSX.Element | null {
  const { scene, bossKey } = props
  const now = new Date(useSceneNow())
  const selected = selectedBossCharacter(scene)
  const boss = selected === null ? undefined : [...selected.weeklyBosses, ...selected.monthlyBosses].find((one) => one.bossKey === bossKey)
  if (selected === null || boss === undefined) return null
  const key = partySizeKey(selected.ocid, bossKey, boss.difficulty)
  const difficulties = activeDifficultiesNow(bossKey, now)

  return (
    <PartySizeModal
      bossName={bossNameOf(bossKey, boss.apiName)}
      portraitAssetId={boss.portraitAssetId}
      difficulties={difficulties.length > 0 ? difficulties : [boss.difficulty]}
      difficulty={boss.difficulty}
      partySize={scene.partySizes[key] ?? 1}
      maxPartySize={getMaxPartySize(bossKey, boss.difficulty)}
      shares={scene.partyShares[key] ?? NO_SHARES}
      crystalPriceMeso={currentCrystalPriceMeso(bossKey, boss.difficulty, boss.cycle, now)}
      autoFee={null}
      onSelectDifficulty={noop}
      onApply={noop}
      onClose={noop}
    />
  )
}

/**
 * 보스 스케줄러 화면
 * @example <BossScreen scene={SCHEDULE} fetchedAt="2026-11-26T12:34:56" />
 */
export function BossScreen(props: {
  scene: BossSchedulerScene
  /** 머리 아래 갱신 시각 줄의 받은 시각(ISO). 받은 적이 없으면 `null` */
  fetchedAt: string | null
}): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('boss')
  const nowMs = useSceneNow()
  const { mode, partyFilter } = scene

  // 빈 상태는 저장소를 읽고 확인한 뒤에만 그린다
  const isEmpty = scene.trackedOcids !== null && scene.trackedOcids.length === 0
  const characters = orderedBossCharacters(scene)
  const selected = selectedBossCharacter(scene)
  const isSelectedUnavailable = selected?.error?.kind === 'characterUnavailable'

  const layout = useDesignLayout()
  const isTablet = isTabletLayout(layout)

  // 빈 상태 문구는 모드별로 나눈다. 수동 모드만 CTA 를 준다
  function bossEmptyProps(): React.ComponentProps<typeof EmptyState> {
    if (mode === 'manual') {
      return {
        icon: SwordsIcon,
        title: '추적할 보스가 없습니다',
        description: '보스 관리에서 이번에 잡을 보스를 골라주세요',
        action: { label: '보스 관리', onClick: noop },
      }
    }
    return {
      icon: SwordsIcon,
      title: '등록된 보스가 없습니다',
      description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다',
    }
  }

  // 필터가 가린 상태라 CTA 는 필터를 되돌린다
  function filterEmptyProps(): React.ComponentProps<typeof EmptyState> {
    return {
      icon: SlidersHorizontalIcon,
      title: '이 조건에 해당하는 보스가 없습니다',
      description: '솔로·파티 필터를 해제하면 전체 보스를 볼 수 있습니다',
      action: { label: '필터 초기화', onClick: noop },
    }
  }

  /** 캐릭터 하나의 보스 목록. 폰은 고른 하나를, 태블릿은 판마다 하나를 그린다 */
  function renderBosses(character: BossCharacterView): React.JSX.Element {
    const { sections, displayedCount, filteredCount } = bossCardList(character, {
      mode,
      manualTrackedByOcid: scene.manualTrackedByOcid,
      manualCompletedByOcid: scene.manualCompletedByOcid,
      partySizes: scene.partySizes,
      filter: partyFilter,
      now: new Date(nowMs),
    })
    return (
      <>
        {displayedCount === 0 && (mode === 'manual' || !character.isStale) && <EmptyState {...bossEmptyProps()} />}

        {displayedCount > 0 && filteredCount === 0 && <EmptyState {...filterEmptyProps()} />}

        {sections.map((section) => (
          <View key={section.cycle} className="gap-2">
            <GroupHeader
              testID={`boss-section-header-${section.cycle}`}
              label={section.label}
              count={section.count}
              trailing={
                section.season !== null ? (
                  <Badge variant={section.season === 'complete' ? 'secondary' : 'primary'}>
                    {`season ${section.season === 'complete' ? '완료' : '미완료'}`}
                  </Badge>
                ) : null
              }
            />
            {section.bosses.length > 0 && (
              <View className="gap-2">
                <ColumnGrid testID="scheduler-board-cards" columns={schedulerCardColumns(layout)}>
                  {section.bosses.map((boss) => (
                    <BossCard
                      key={`${boss.bossKey ?? boss.apiName}-${boss.difficulty}`}
                      boss={boss}
                      partySize={bossPartySize(scene.partySizes, character.ocid, boss)}
                      status={bossCardStatus(boss, character.level ?? null)}
                      onEdit={boss.bossKey === null ? undefined : noop}
                    />
                  ))}
                </ColumnGrid>
              </View>
            )}
          </View>
        ))}
      </>
    )
  }

  if (isEmpty) {
    // 헤더 셸을 쓰지 않는 가지라 상단 안전영역을 여기서 먹는다
    return (
      <View testID="screen-Boss" className="flex-1 p-4" style={{ paddingTop: DESIGN_TOP_SAFE_AREA_PX }}>
        <PageHeaderTitleRow>
          <Text className="text-lg font-bold text-text">보스 스케줄러</Text>
          <FaqButton sheet={faq} />
        </PageHeaderTitleRow>

        <View className="flex-1 items-center justify-center">
          <EmptyState
            size="page"
            icon="leaf"
            title="표시할 캐릭터가 없습니다"
            description="캐릭터를 선택하면 주간·월간 보스 스케줄을 확인할 수 있습니다"
            action={{ label: '캐릭터 선택하기', onClick: noop }}
          />
        </View>
      </View>
    )
  }

  return (
    <View testID="screen-Boss" className="flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              trailing={
                <View className="flex-row items-center gap-3">
                  {/* 두 모드 모두 선다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이다 */}
                  <Pressable role="button" aria-label="보스 관리" className="shrink-0" onPress={noop}>
                    <Text className="text-xs font-semibold text-text-muted">관리</Text>
                  </Pressable>
                  {characters.length > 0 && selected !== null && (
                    <Segment
                      size="md"
                      className="self-start"
                      options={PARTY_FILTERS}
                      selected={partyFilter}
                      onSelect={noop}
                      labelOf={(filter) => PARTY_FILTER_LABELS[filter]}
                    />
                  )}
                </View>
              }
            >
              <Text className="shrink text-lg font-bold text-text">보스 스케줄러</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <NexonMaintenanceBanner testID="boss-maintenance-banner" />
        {!isTablet && characters.length > 0 && selected !== null && (
          <View className="pb-1">
            <CharacterRail entries={bossRailEntries(scene, nowMs)} selectedOcid={selected.ocid} onSelect={noop} />
          </View>
        )}

        {(scene.status === 'idle' || scene.status === 'loading') && characters.length === 0 && (
          <View className="px-4">
            <LoadingState size="page" message="불러오고 있어요" />
          </View>
        )}

        {!isTablet && characters.length > 0 && isSelectedUnavailable && (
          <View className="px-4">
            <CharacterUnavailableNotice onOpenCharacterManage={noop} />
          </View>
        )}

        {isTablet && characters.length > 0 && (
          <View testID="pull-content" className="gap-3 px-4 pb-4">
            {bossRailEntries(scene, nowMs).map((entry, index) => {
              const ring = entry.rings[0]!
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
                  manageLabel="보스 관리"
                  onManage={noop}
                >
                  {entry.unavailable === true ? <CharacterUnavailableNotice onOpenCharacterManage={noop} /> : renderBosses(characters[index]!)}
                </SchedulerBoard>
              )
            })}
          </View>
        )}

        {!isTablet && characters.length > 0 && selected !== null && !isSelectedUnavailable && (
          <View testID="pull-content" className="gap-4 px-4 pb-4">
            {renderBosses(selected)}
          </View>
        )}
      </ScreenScroll>
    </View>
  )
}
