/**
 * 보스 수입의 브라우저 판. 머리의 주간 · 월간 세그먼트, 기간 이동과 총 수입 요약, 캐릭터 카드 목록과 주간 탭의 아이템 가격 입력 버튼을 그린 멈춘
 * 장면이다
 *
 * 앱은 기간의 행 · 주차 소계 · 드롭과 회차의 실패를 쿼리 캐시에서 읽는다. 브라우저 판은 그 값을 장면 값(`BossProfitScene`)으로 받는다. 카드
 * 차례 · 금액 · 결정석 수를 세는 것은 앱과 같은 core 함수다. 팝오버가 열린 장면은 연 트리거를 브라우저에서 재서 그 아래에 띄운다. 앱이 누른
 * 트리거를 재서 띄우는 것과 같다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import { buildCharacterGroups } from '@maple-routine/core/features/boss-profit/character-groups'
import type { MonthlyCrystalsByWorld } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import type { BossPartyPlan } from '@maple-routine/core/features/boss-profit/party-plans'
import type { BossProfitWeeklySubtotal } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { characterCardFacts, periodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import type { CharacterIssueKind } from '@maple-routine/core/features/boss-profit/round-view'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { monthlyCrystalMesoOf, type CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { appImage } from '@maple-routine/core/lib/assets/asset-lookup'
import {
  formatBossProfitPeriodLabel,
  getCurrentBossProfitPeriod,
  isLatestPeriod,
  type PeriodDataState,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import { BossProfitContextProvider, type BossProfitContextValue } from '../../../src/app/boss-profit/boss-profit-context'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { FAB_CONTENT_GAP_PX, FAB_SPACE_PX } from '../../../src/lib/fab-metrics'
import { characterListWidth } from '../../../src/app/boss-profit/character-list-width'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { DESIGN_TOP_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { View } from '../../native'
import { AnimatedNumber } from '../../parts/atoms/AnimatedNumber'
import { Button } from '../../parts/atoms/Button'
import { ChevronDownIcon, ProfitIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { ValuableDropMark } from '../../parts/organisms/ValuableDropMark'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { TutorialAnchor } from '../../tutorial-anchor'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { CharacterAccordion, CharacterDetailCard } from './CharacterAccordion'
import { DropPriceFab } from './DropPriceFab'
import { CrystalSummaryChip, WorldCrystalPopover } from './HeadlineChips'
import { ItemRevenuePopover } from './ItemRevenuePopover'
import { POPOVER_ANCHOR_ATTRIBUTE, anchorMark } from './ItemRevenueTrigger'

const BOSS_PROFIT_TABS = ['weekly', 'monthly'] as const
const BOSS_PROFIT_TAB_LABELS: Record<(typeof BOSS_PROFIT_TABS)[number], string> = {
  weekly: '주간',
  monthly: '월간',
}

/** 총 수입 내역 상자에 싣는 아이템 건수 */
const PERIOD_REVENUE_LIST_LIMIT = 10
/** 카드 수입 내역 상자에 싣는 아이템 건수 */
const CARD_REVENUE_LIST_LIMIT = 5

function noop(): void {}

/** 장면에서 연 팝오버. 총 수입 내역 · 월드별 결정석 · 캐릭터 카드의 아이템 수입 셋이다 */
export type BossProfitPopover = { readonly kind: 'total' } | { readonly kind: 'world' } | { readonly kind: 'character'; readonly ocid: string }

/** 보스 수입이 읽는 장면 값. 앱은 이 값을 쿼리 캐시와 기기 기록에서 읽는다 */
export interface BossProfitScene {
  readonly tab: 'weekly' | 'monthly'
  readonly periodKey: string
  /** 이 기간을 아직 한 번도 못 읽었다. 카드 자리에 불러오는 중 카드가 선다 */
  readonly loading: boolean
  /** 기간의 상태. 카드가 없을 때 빈 상태와 불러오지 못함을 가른다 */
  readonly periodState: PeriodDataState
  /** 넥슨이 점검 중이라 추적 캐릭터의 이름을 하나도 모르는가. 카드가 없을 때 처치한 보스가 없다는 말을 대신한다 */
  readonly awaitsCharacterNames?: boolean
  readonly rows: readonly BossProfitRow[]
  /** 월간 탭의 주차 소계. 주간 탭은 비어 있다 */
  readonly weeklySubtotals: readonly BossProfitWeeklySubtotal[]
  /** 보스 줄 key(`dropRowKey`) → 기록한 드롭 */
  readonly dropsByRowKey: Readonly<Record<string, RecordedDrop[]>>
  /** 추적하는 캐릭터의 차례. 비면 캐릭터 없음이다 */
  readonly trackedOcids: readonly string[]
  /** 이번 회차에 동기화가 실패한 캐릭터와 그 종류 */
  readonly characterIssues: Readonly<Record<string, CharacterIssueKind>>
  /** 미완료 줄의 파티 인원. key 는 `partyPlanKey` 다 */
  readonly partyPlans: Readonly<Record<string, BossPartyPlan>>
  /** 주간 탭 결정석 칩의 월간 몫. 그 주가 끝날 때까지의 그 달 누적이다 */
  readonly monthlyByWorld: MonthlyCrystalsByWorld | null
  readonly mapleIds: MapleIdOwners | null
  readonly canGoPreviousPeriod: boolean
  /** 값을 안 매긴 이 주의 드롭 수. 떠 있는 버튼의 배지다 */
  readonly unpricedDrops: number
  /** 편 카드의 캐릭터. 태블릿은 첫 캐릭터가 왼쪽 목록에서 고른 캐릭터다 */
  readonly expandedOcids: readonly string[]
  readonly popover?: BossProfitPopover
}

/**
 * 장면 값의 캐릭터 카드. 앱처럼 추적 차례로 선다. 부품 섹션의 칸도 이것으로 그린다
 * @example const groups = bossProfitGroups(scene)
 */
export function bossProfitGroups(scene: BossProfitScene): CharacterGroup[] {
  return orderByTracked(buildCharacterGroups([...scene.rows], [...scene.weeklySubtotals]), [...scene.trackedOcids])
}

/**
 * 자손이 읽는 기간 · 탭 맥락. 앱의 화면이 내리는 값과 같은 모양이고, 고치는 함수는 아무것도 안 한다
 * @example <BossProfitContextProvider value={bossProfitContextOf(scene, now)}>…</BossProfitContextProvider>
 */
export function bossProfitContextOf(scene: BossProfitScene, now: Date): BossProfitContextValue {
  return {
    tab: scene.tab,
    periodKey: scene.periodKey,
    loadedTab: scene.tab,
    loadedPeriodKey: scene.periodKey,
    now,
    dropsByRowKey: { ...scene.dropsByRowKey },
    partyPlans: { ...scene.partyPlans },
    characterIssues: scene.characterIssues,
    openedBosses: null,
    setRowParty: async () => undefined,
    setBossDrops: async () => undefined,
    onRetryPeriod: noop,
  }
}

/**
 * 기간의 총 수입 요약 카드. 부품 섹션의 `ProfitSummaryCard` 칸도 이것으로 그린다
 * @example <ProfitSummaryCard scene={scene} groups={groups} />
 */
export function ProfitSummaryCard(props: {
  readonly scene: BossProfitScene
  readonly groups: CharacterGroup[]
  readonly worldOpen?: boolean
  readonly detailOpen?: boolean
}): React.JSX.Element {
  const { scene, groups } = props
  const now = new Date(useSceneNow())
  const label = formatBossProfitPeriodLabel(scene.tab, scene.periodKey, now)
  const facts = periodSummaryFacts(groups, { ...scene.dropsByRowKey })
  const mesoPouchIcon = appImage('meso_pouch')
  const beside = characterListWidth(useDesignLayout()) !== undefined
  const totalLabel = <Text className="text-11 font-bold text-text-muted">{label.primary} 총 수입</Text>
  const totalMark = facts.valuableDrops.length > 0 ? <ValuableDropMark drops={facts.valuableDrops} label="이 기간 고가 드롭" /> : null
  const totalAmount = (
    <View className="flex-row items-center gap-2.5">
      {mesoPouchIcon !== null && (
        <img data-testid="boss-profit-total-icon" src={imageUri(mesoPouchIcon)} alt="" className="h-7 w-7 shrink-0" style={{ objectFit: 'contain' }} />
      )}
      <Text className="text-2xl font-bold text-primary-ink" style={TABULAR_NUMS}>
        <AnimatedNumber identity={`total|${scene.tab}`} value={facts.totalMeso} />{' '}
        <Text className="text-xs font-normal text-text-muted">메소</Text>
      </Text>
    </View>
  )
  const totalChips = (
    <View className="flex-row items-center gap-1.5">
      {scene.tab === 'weekly' ? (
        <CrystalSummaryChip
          weekKey={scene.periodKey}
          groups={groups}
          monthlyByWorld={scene.monthlyByWorld ?? undefined}
          mapleIds={scene.mapleIds}
          open={props.worldOpen}
        />
      ) : (
        <CrystalSummaryChip variant="monthly" weekKey={null} groups={groups} mapleIds={scene.mapleIds} open={props.worldOpen} />
      )}
      <div
        className="rn-view ml-auto h-[30px] shrink-0 flex-row items-center gap-0.5 rounded-[10px] bg-card-inset px-2.5"
        role="button"
        aria-label="총 수입 자세히 보기"
        aria-expanded={props.detailOpen === true}
        {...anchorMark(props.detailOpen === true)}
      >
        <Text className="text-xs font-semibold text-text-muted">자세히</Text>
        <ChevronDownIcon className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={2.5} aria-hidden />
      </div>
    </View>
  )
  return beside ? (
    <TutorialAnchor name="boss-profit-total" testID="boss-profit-summary" className="flex-row flex-wrap items-center justify-between gap-y-2 rounded-[14px] bg-surface px-4 py-3">
      <View className="gap-1">
        <View className="h-6 flex-row items-center gap-1.5">
          {totalLabel}
          {totalMark}
        </View>
        {totalAmount}
      </View>
      {totalChips}
    </TutorialAnchor>
  ) : (
    <TutorialAnchor name="boss-profit-total" testID="boss-profit-summary" className="gap-2 rounded-[14px] bg-surface p-3">
      <View className="h-6 flex-row items-center">
        {totalLabel}
        {totalMark !== null && <View className="ml-auto">{totalMark}</View>}
      </View>
      {totalAmount}
      {totalChips}
    </TutorialAnchor>
  )
}

/**
 * 연 트리거의 자리. 화면 상자 왼쪽 위 끝에서 잰 값이고, 트리거의 크기가 바뀌면 다시 잰다. 연 것이 없으면 `null` 이다
 * @returns 화면 상자를 받을 ref 와 앵커
 */
function useOpenedAnchor(opened: boolean): { root: React.RefObject<HTMLDivElement | null>; anchor: PopoverAnchorRect | null } {
  const root = useRef<HTMLDivElement | null>(null)
  const [anchor, setAnchor] = useState<PopoverAnchorRect | null>(null)
  useLayoutEffect(() => {
    const box = root.current
    const trigger = box?.querySelector<HTMLElement>(`[${POPOVER_ANCHOR_ATTRIBUTE}]`)
    if (!opened || box === null || box === undefined || trigger === null || trigger === undefined) return undefined
    const measure = (): void => {
      const outer = box.getBoundingClientRect()
      const inner = trigger.getBoundingClientRect()
      setAnchor({ left: inner.left - outer.left, top: inner.top - outer.top, width: inner.width, height: inner.height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(trigger)
    return () => observer.disconnect()
  }, [opened])
  return { root, anchor }
}

export function BossProfitScreen(props: { readonly scene: BossProfitScene; readonly fetchedAt: string | null }): React.JSX.Element {
  const { scene } = props
  const listWidth = characterListWidth(useDesignLayout())
  const faq = useFaqSheet('profit')
  const nowMs = useSceneNow()
  const now = new Date(nowMs)
  const { root, anchor } = useOpenedAnchor(scene.popover !== undefined)

  if (scene.trackedOcids.length === 0) {
    return (
      <View testID="screen-Profit" className="flex-1 p-4" style={{ paddingTop: DESIGN_TOP_SAFE_AREA_PX }}>
        <PageHeaderTitleRow>
          <Text className="text-lg font-bold text-text">보스 수입</Text>
          <FaqButton sheet={faq} />
        </PageHeaderTitleRow>

        <View className="flex-1 items-center justify-center">
          <EmptyState
            size="page"
            icon="leaf"
            title="추적 중인 캐릭터가 없습니다"
            description="설정에서 캐릭터를 선택하면 수입 현황을 확인할 수 있습니다"
            action={{ label: '캐릭터 선택하러 가기', onClick: noop }}
          />
        </View>
      </View>
    )
  }

  const groups = bossProfitGroups(scene)
  const isCurrentPeriod = isLatestPeriod(scene.tab, scene.periodKey, now)
  const isOnCurrentPeriod = scene.periodKey === getCurrentBossProfitPeriod(scene.tab, now).periodKey
  const periodLabel = formatBossProfitPeriodLabel(scene.tab, scene.periodKey, now)
  const showsDropPriceFab = scene.tab === 'weekly'
  const context = bossProfitContextOf(scene, now)
  const summary = periodSummaryFacts(groups, context.dropsByRowKey)
  const opened = scene.popover
  const openedGroup = opened?.kind === 'character' ? groups.find((group) => group.ocid === opened.ocid) : undefined
  const issueOf = (group: CharacterGroup) => (isOnCurrentPeriod ? scene.characterIssues[group.ocid] : undefined)
  const characterCard = (group: CharacterGroup, pick?: { selected: boolean; onSelect: () => void }) => (
    <CharacterAccordion
      key={`${scene.tab}-${scene.periodKey}-${group.ocid}`}
      group={group}
      issue={issueOf(group)}
      onOpenCharacterManage={noop}
      pick={pick}
      expanded={scene.expandedOcids.includes(group.ocid)}
      itemOpen={opened?.kind === 'character' && opened.ocid === group.ocid}
    />
  )
  const pickableGroups = groups.filter((group) => !characterCardFacts(group, context.dropsByRowKey, { tab: scene.tab, issue: issueOf(group) }).cannotStateAmount)
  const pickedGroup = pickableGroups.find((group) => group.ocid === scene.expandedOcids[0]) ?? pickableGroups[0]
  const openedFacts = openedGroup === undefined ? null : characterCardFacts(openedGroup, context.dropsByRowKey, { tab: scene.tab, issue: scene.characterIssues[openedGroup.ocid] })

  return (
    <BossProfitContextProvider value={context}>
      <div ref={root} data-testid="screen-Profit" className="rn-view flex-1">
        <ScreenScroll
          header={
            <PageHeader>
              <PageHeaderTitleRow
                fetchedAt={props.fetchedAt}
                trailing={
                  <View className="flex-row items-center gap-1">
                    <TutorialAnchor name="boss-profit-manage">
                      <Button variant="text" size="sm" onPress={noop}>
                        보스 관리
                      </Button>
                    </TutorialAnchor>
                    <Segment
                      size="lg"
                      className="self-start"
                      options={BOSS_PROFIT_TABS}
                      selected={scene.tab}
                      onSelect={noop}
                      labelOf={(value) => BOSS_PROFIT_TAB_LABELS[value]}
                    />
                  </View>
                }
              >
                <Text className="text-lg font-bold text-text">보스 수입</Text>
                <FaqButton sheet={faq} />
              </PageHeaderTitleRow>
            </PageHeader>
          }
        >
          <NexonMaintenanceBanner testID="profit-maintenance-banner" />
          <View className="px-4">
            <PeriodStepper
              primary={periodLabel.primary}
              secondary={periodLabel.secondary}
              prev={{ label: '이전 기간', disabled: !scene.canGoPreviousPeriod, onPress: noop }}
              next={{ label: '다음 기간', disabled: isCurrentPeriod, onPress: noop }}
              jumpForward={{ label: scene.tab === 'weekly' ? '이번 주로 이동' : '이번 달로 이동', disabled: isOnCurrentPeriod, onPress: noop }}
            />
            {!scene.loading && groups.length > 0 && (
              <ProfitSummaryCard scene={scene} groups={groups} worldOpen={opened?.kind === 'world'} detailOpen={opened?.kind === 'total'} />
            )}
          </View>

          <View testID="pull-content" className="gap-2 px-4" style={{ paddingBottom: showsDropPriceFab ? FAB_SPACE_PX : FAB_CONTENT_GAP_PX }}>
            {scene.loading && <LoadingState message={`${periodLabel.primary} 기록을 불러오고 있어요`} />}

            {!scene.loading &&
              groups.length === 0 &&
              (scene.periodState === 'failed' ? (
                <ErrorState
                  title="이 기간을 불러오지 못했습니다"
                  description="네트워크 상태를 확인해주세요"
                  action={{ label: '다시 시도', onClick: noop }}
                />
              ) : scene.awaitsCharacterNames === true ? (
                <EmptyState icon={ProfitIcon} title={MAINTENANCE_CHARACTER_TEXT} />
              ) : (
                <EmptyState icon={ProfitIcon} title="아직 처치한 보스가 없습니다" description="보스를 처치하면 수입이 자동으로 집계됩니다" />
              ))}

            {!scene.loading &&
              groups.length > 0 &&
              (listWidth !== undefined ? (
                <View className="flex-row items-start gap-3">
                  <View className="gap-2" style={{ width: listWidth }}>
                    {groups.map((group) => characterCard(group, { selected: group === pickedGroup, onSelect: noop }))}
                  </View>
                  <View className="min-w-0 flex-1">
                    {pickedGroup !== undefined && <CharacterDetailCard group={pickedGroup} issue={issueOf(pickedGroup)} />}
                  </View>
                </View>
              ) : (
                groups.map((group) => characterCard(group))
              ))}
          </View>
        </ScreenScroll>

        {showsDropPriceFab && <DropPriceFab periodKey={scene.periodKey} unpriced={scene.unpricedDrops} />}

        {opened?.kind === 'total' && (
          <ItemRevenuePopover
            drops={summary.revenueDrops}
            limit={PERIOD_REVENUE_LIST_LIMIT}
            crystalMeso={summary.crystalMeso}
            monthlyCrystalMeso={summary.monthlyCrystalMeso}
            itemMeso={summary.itemMeso}
            anchor={anchor}
            onClose={noop}
          />
        )}
        {opened?.kind === 'world' && (
          <WorldCrystalPopover
            variant={scene.tab}
            weekKey={scene.tab === 'weekly' ? scene.periodKey : null}
            groups={groups}
            monthlyByWorld={scene.tab === 'weekly' ? (scene.monthlyByWorld ?? undefined) : undefined}
            mapleIds={scene.mapleIds}
            anchor={anchor}
            onClose={noop}
          />
        )}
        {openedGroup !== undefined && openedFacts !== null && (
          <ItemRevenuePopover
            drops={openedFacts.revenueDrops}
            limit={CARD_REVENUE_LIST_LIMIT}
            weeklyLines={openedFacts.weeklyItemLines}
            crystalMeso={openedFacts.totalMeso - openedFacts.itemMeso}
            monthlyCrystalMeso={monthlyCrystalMesoOf(openedGroup)}
            itemMeso={openedFacts.itemMeso}
            anchor={anchor}
            onClose={noop}
          />
        )}
      </div>
    </BossProfitContextProvider>
  )
}
