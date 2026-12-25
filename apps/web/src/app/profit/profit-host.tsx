'use client'

import { buildCharacterGroups, summarizeWorldCrystals, type CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { useMonthlyCrystalsUpToWeek } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import { useBossProfitPeriod } from '@maple-routine/core/features/boss-profit/period-query'
import type { BossProfitWeeklySubtotal, CharacterCardStub } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { bossRowParty, characterCardFacts, crystalBreakdown, periodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { useDropPriceStore } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { useBossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import { dropRowKey, dropShareSeedOf, type BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { useBossProfitStore } from '@maple-routine/core/features/boss-profit/store'
import { useUnpricedDropCount } from '@maple-routine/core/features/boss-profit/use-unpriced-drop-count'
import { usePeriodLoadErrorToast } from '@maple-routine/core/features/boss-profit/use-period-error-toast'
import { useDropEffectStore } from '@maple-routine/core/features/drop-effect/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { refreshSchedules } from '@maple-routine/core/features/schedule-sync/schedule-query'
import { useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { useScheduleSyncErrorToast, useStaleCharactersToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { useRecordSummaryPrefetch } from '@maple-routine/core/features/server-sync/record-summary'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { tutorialBossRow } from '@maple-routine/core/features/tutorial/boss-row'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import {
  formatBossProfitPeriodLabel,
  getCurrentBossProfitPeriod,
  isLatestPeriod,
  periodStartDateKey,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { activeDifficultiesOf, withOwnDifficulty } from '@maple-routine/core/lib/boss/bosses'
import { partySizeForShares } from '@maple-routine/core/lib/boss/party-shares'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'

import { DropPriceButton } from '../../components/molecules/DropPriceButton'
import { BossDropModal } from '../../components/organisms/BossDropModal'
import { BossProfitRow as BossProfitRowView, MonthlyBossViewRow, WeeklySubtotalRow } from '../../components/organisms/BossProfitRows'
import { DropPriceModal, type PriceChain } from '../../components/organisms/DropPriceModal'
import { PartySizeModal } from '../../components/organisms/PartySizeModal'
import {
  BossManageButton,
  ProfitAccordionCard,
  ProfitDetailCard,
  ProfitRailCard,
  ProfitRowGrid,
  SectionHeader,
} from '../../components/organisms/ProfitCards'
import { ProfitSummaryBar, type CrystalCountView } from '../../components/organisms/ProfitSummaryBar'
import { BossProfitBody, type BossProfitBodyState } from '../../components/templates/BossProfitBody'
import { useFrame } from '../../frame/use-frame'
import { scrollBackTo } from '../../navigation/back-closes-page'
import { usePhonePages } from '../../navigation/phone-pages'
import { BossManageHost, BossManagePage } from '../boss/boss-manage-host'
import { useWebSession } from '../web-shell'

const EMPTY_ROWS: readonly BossProfitRow[] = []
const EMPTY_SUBTOTALS: readonly BossProfitWeeklySubtotal[] = []
const EMPTY_CARDS: readonly CharacterCardStub[] = []
const EMPTY_DROPS: Record<string, RecordedDrop[]> = {}

function rowDrops(dropsByRowKey: Record<string, RecordedDrop[]>, row: BossProfitRow): RecordedDrop[] {
  return dropsByRowKey[dropRowKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)] ?? []
}

function rowKeyOf(row: BossProfitRow): string {
  return `${row.bossKey}-${row.difficulty}-${row.cycle}-${row.periodKey}`
}

/** 제목 줄의 아이템 가격 입력 버튼. 주간 탭에만 서서, 보는 주의 미입력 건수를 그 주 키로만 센다 */
function DropPriceEntry({ periodKey, onOpen }: { readonly periodKey: string; readonly onOpen: () => void }) {
  return <DropPriceButton unpriced={useUnpricedDropCount(periodKey)} onClick={onOpen} />
}

/** 아이템 가격 입력 창의 배선. 가격 입력 목록 스토어는 창을 열 때만 읽는다 */
function DropPriceHost({
  gradeContext,
  ...modal
}: Omit<ComponentProps<typeof DropPriceModal>, 'source'> & {
  readonly gradeContext: LoadedFeeContext | null
}) {
  const { status, periodKey: readPeriodKey, groups, load, savePrice, excludePrice } = useDropPriceStore()
  return <DropPriceModal {...modal} source={{ status, periodKey: readPeriodKey, groups, load, savePrice, excludePrice, gradeContext }} />
}

/**
 * 좁은 폭의 펼친 카드. 펼침은 보이는 자료의 탭 · 기간에 딸려서, 탭이나 기간을 옮기면 모두 접힌다.
 *
 * @param period 보이는 자료가 어느 탭 · 기간의 것인지
 */
function useOpenedCards(period: string) {
  const [opened, setOpened] = useState<{ readonly period: string; readonly ocids: readonly string[] }>({ period, ocids: [] })
  const ocids = opened.period === period ? opened.ocids : []
  return {
    isOpen: (ocid: string) => ocids.includes(ocid),
    toggle: (ocid: string) => setOpened({ period, ocids: ocids.includes(ocid) ? ocids.filter((one) => one !== ocid) : [...ocids, ocid] }),
  }
}

/**
 * 보스 수입의 배선. 앱의 `BossProfitScreen` 과 같은 스토어 · 쿼리 · core 계산으로 레일 · 상세 · 요약을 채운다. 카드 · 줄의 값은 core
 * `profit-view` 가 정하고 여기 남는 것은 배선과 고른 캐릭터, 좁은 폭의 펼친 카드다.
 *
 * 좁은 폭의 `아이템 가격 입력` 은 목록이 본문 자리에 서는 페이지다. 주소는 그대로이고 방문 기록을 더해, 휴대폰의 뒤로 가기가 가격 단계 창부터
 * 닫는다.
 */
function BossProfitContent() {
  const faq = useFaqSheet('profit')
  const {
    tab,
    periodKey,
    setTab,
    goToCurrentPeriod,
    followCurrentPeriod,
    resetToCurrentWeek,
    goToPreviousPeriod,
    goToNextPeriod,
    retryPeriod,
    setRowParty,
    setBossDrops,
    partyPlans,
    loadPartyPlans,
  } = useBossProfitStore()
  const trackedOcids = useTrackedOcids()
  const round = useBossProfitRound()
  const period = useBossProfitPeriod(tab, periodKey)
  useRecordSummaryPrefetch()
  const snapshot = period.snapshot
  const rows = snapshot?.rows ?? EMPTY_ROWS
  const weeklySubtotals = snapshot?.weeklySubtotals ?? EMPTY_SUBTOTALS
  const unqueryableCards = snapshot?.unqueryableCards ?? EMPTY_CARDS
  const dropsByRowKey = snapshot?.dropsByRowKey ?? EMPTY_DROPS
  const periodState = snapshot?.periodState ?? 'confirmedEmpty'
  const periodPendingAggregation = snapshot?.periodPendingAggregation ?? false
  // 불러오는 중은 둘이다. 이 기간을 아직 한 번도 못 읽었거나, 창 동기화를 기다린다.
  const isPeriodLoading = snapshot === null || period.isWindowSyncing
  const fetchedAt = useRealtimeFetchedAt()
  const gradeContext = useMvpGradeContext()
  const effectEnabled = useDropEffectStore((store) => store.enabled)
  const setEffectEnabled = useDropEffectStore((store) => store.setEnabled)
  const [selected, setSelected] = useState<string | null>(null)
  // 좁은 폭의 `보스 관리` 는 창이 아니라 본문 자리에 서는 관리 페이지다. 보스 스케줄러와 같은 창을 쓰기 때문이다.
  const [managing, setManaging] = useState<{ readonly kind: 'window' | 'page'; readonly ocid: string } | null>(null)
  const phone = useFrame() === 'phone'
  // 관리 페이지를 연 때의 스크롤 위치. 닫으면 그 위치에서 보인다.
  const listScroll = useRef(0)
  const closePage = useCallback(() => {
    setManaging(null)
    scrollBackTo(listScroll.current)
  }, [])
  function openManage(ocid: string): void {
    if (!phone) {
      setManaging({ kind: 'window', ocid })
      return
    }
    listScroll.current = window.scrollY
    window.scrollTo(0, 0)
    setManaging({ kind: 'page', ocid })
  }
  const [partyRow, setPartyRow] = useState<BossProfitRow | null>(null)
  const [dropRow, setDropRow] = useState<BossProfitRow | null>(null)
  const openedCards = useOpenedCards(`${period.loadedTab}-${period.loadedPeriodKey}`)
  /** 열린 아이템 가격 입력. 창과 페이지 가운데 어느 것인지는 연 때의 폭으로 정한다 */
  const [dropPrice, setDropPrice] = useState<'window' | 'page' | null>(null)
  const [priceChain, setPriceChain] = useState<PriceChain | null>(null)
  const pricePage = dropPrice === 'page'
  const closeDropPriceTo = useCallback((left: number) => {
    setPriceChain(null)
    if (left === 0) setDropPrice(null)
  }, [])
  const { rememberScroll } = usePhonePages(pricePage ? 1 : 0, pricePage, closeDropPriceTo, priceChain === null ? 0 : 1)
  function openDropPrice(): void {
    rememberScroll()
    setDropPrice(phone ? 'page' : 'window')
  }

  useScheduleSyncErrorToast(round.error, { onRetry: () => void refreshSchedules() })
  // 일부 캐릭터만 실패한 경우도 토스트다. 어느 카드인지는 카드의 배지가 말한다.
  useStaleCharactersToast(round.staleCharacterNames, round.hasNetworkFailure, () => void refreshSchedules())

  // 미완료 줄이 그릴 파티 인원과 비율. 기록이 아니라 설정이라 추적 목록이 오면 따로 읽는다.
  useEffect(() => {
    if (trackedOcids === null) return
    void loadPartyPlans(trackedOcids, new Date())
  }, [trackedOcids, loadPartyPlans])
  // 페이지를 떠나면 주간 · 이번 주로 돌린다. 탭과 기간은 페이지 밖 스토어에 있어 다시 들어와도 그대로다. 앱과 같다.
  useEffect(() => () => resetToCurrentWeek(), [resetToCurrentWeek])

  // `now` 는 렌더당 한 번 만든다. 두 번 만들면 기간 경계를 사이에 두고 현재 기간 판정과 기간 이름이 갈릴 수 있다.
  const now = new Date()
  const currentPeriodKey = getCurrentBossProfitPeriod(tab, now).periodKey
  const isOnCurrentPeriod = periodKey === currentPeriodKey
  // KST 자정을 넘기면 다시 그리고, 지금 기간을 보던 중이었으면 새 기간으로 옮긴다.
  useResetBoundaryTick()
  useEffect(() => {
    followCurrentPeriod(new Date())
  }, [currentPeriodKey, followCurrentPeriod])

  const characterGroups = orderByTracked(buildCharacterGroups([...rows], [...weeklySubtotals], [...unqueryableCards]), trackedOcids ?? [])
  usePeriodLoadErrorToast({
    isFailed: periodState === 'failed' && characterGroups.length > 0,
    isLoading: isPeriodLoading,
    periodKey,
    onRetry: () => void retryPeriod(),
  })

  const summary = periodSummaryFacts(characterGroups, dropsByRowKey)
  const mapleIds = useMapleIdOwners(trackedOcids ?? [])
  const weeklyTab = tab === 'weekly'
  // 주간 탭 칩의 월간 몫은 그 주가 끝날 때까지의 그 달 누적이다. 줄에는 그 주에 선 월간 보스만 있어 기록에서 따로 센다.
  const monthlyCrystalsUpToWeek = useMonthlyCrystalsUpToWeek(
    characterGroups.map((group) => group.ocid),
    weeklyTab ? periodKey : null,
    mapleIds?.ofOcid ?? null,
  )
  const worlds = summarizeWorldCrystals(characterGroups, weeklyTab ? (monthlyCrystalsUpToWeek ?? undefined) : undefined, mapleIds?.ofOcid ?? null)
  const crystals: CrystalCountView | null =
    worlds.length === 0
      ? null
      : {
          weekly: worlds.reduce((sum, world) => sum + world.cleared, 0),
          monthly: worlds.reduce((sum, world) => sum + world.monthlyCleared, 0),
          breakdown: worlds.length > 1 ? crystalBreakdown(worlds, mapleIds?.order ?? [], weeklyTab ? periodKey : null) : null,
        }

  const cards = characterGroups.map((group) => {
    const issue = isOnCurrentPeriod ? round.characterIssues[group.ocid] : undefined
    const facts = characterCardFacts(group, dropsByRowKey, { tab, issue })
    return { group, issue, facts, selectable: !facts.cannotStateAmount }
  })
  // 고른 캐릭터가 탭 · 기간을 바꿔도 남아 있으면 그대로 두고, 없으면 고를 수 있는 첫 카드다.
  const shownCard = cards.find((card) => card.selectable && card.group.ocid === selected) ?? cards.find((card) => card.selectable) ?? null
  const periodLabel = formatBossProfitPeriodLabel(tab, periodKey, now)
  // 넓음 · 중간 폭은 고른 캐릭터의 줄만 보여 그 안에서 고르고, 카드를 펼칠 일이 없다.
  const guideRow = tutorialBossRow((phone ? cards.filter((card) => card.selectable) : shownCard === null ? [] : [shownCard]).map((card) => card.group), partyPlans)
  useTutorialPage('boss-profit', {
    visible: managing === null && !pricePage,
    ready: !isPeriodLoading && characterGroups.length > 0 && period.loadedTab === 'weekly' && period.loadedPeriodKey === currentPeriodKey,
    absent: guideRow === null ? ['party-size', 'difficulty'] : [],
    omit: phone ? [] : ['boss-profit-card'],
  })

  /** 고르거나 펼친 캐릭터의 묶음들. `manage` 는 첫 묶음 머리의 오른쪽 끝에 서는 단추다 */
  function detailSections(group: CharacterGroup, unavailable: boolean, manage?: ReactNode) {
    const monthlyRows = group.bossRows.filter((row) => row.cycle === 'monthly')
    if (tab === 'monthly') {
      return (
        <>
          {monthlyRows.length === 0 ? null : (
            <>
              <SectionHeader label="월간 보스" action={manage} />
              <ProfitRowGrid>
                {monthlyRows.map((row) => (
                  <MonthlyBossViewRow key={rowKeyOf(row)} row={row} drops={rowDrops(dropsByRowKey, row)} />
                ))}
              </ProfitRowGrid>
            </>
          )}
          {group.weeklySubtotals.length === 0 ? null : (
            <>
              <SectionHeader label="주차별 합계" action={monthlyRows.length === 0 ? manage : undefined} />
              <ProfitRowGrid>
                {group.weeklySubtotals.map((subtotal) => (
                  <WeeklySubtotalRow
                    key={subtotal.periodKey}
                    subtotal={subtotal}
                    label={formatBossProfitPeriodLabel('weekly', subtotal.periodKey, now)}
                    unavailable={unavailable}
                    onRetry={() => void retryPeriod()}
                  />
                ))}
              </ProfitRowGrid>
            </>
          )}
        </>
      )
    }
    const weeklyRows = group.bossRows.filter((row) => row.cycle !== 'monthly')
    const bossRow = (row: BossProfitRow) => (
      <BossProfitRowView
        key={rowKeyOf(row)}
        row={row}
        drops={rowDrops(dropsByRowKey, row)}
        party={bossRowParty(row, partyPlans)}
        onEditParty={() => setPartyRow(row)}
        onOpenDrops={() => setDropRow(row)}
        guided={row === guideRow}
      />
    )
    return (
      <>
        {/* 월간 보스가 맨 위에 서고 그 아래가 주간 12 마리다. 주간 머리는 늘 선다. 주간 한도를 숫자로 말하는 유일한 자리다 */}
        {monthlyRows.length === 0 ? null : (
          <>
            <SectionHeader label="월간" action={manage} />
            <ProfitRowGrid>{monthlyRows.map(bossRow)}</ProfitRowGrid>
          </>
        )}
        <SectionHeader
          label="주간"
          count={`${weeklyRows.filter((row) => row.isComplete).length} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
          action={monthlyRows.length === 0 ? manage : undefined}
        />
        <ProfitRowGrid>{weeklyRows.map(bossRow)}</ProfitRowGrid>
      </>
    )
  }

  const state: BossProfitBodyState =
    trackedOcids !== null && trackedOcids.length === 0
      ? { kind: 'no-characters' }
      : isPeriodLoading
        ? { kind: 'loading', message: `${periodLabel.primary} 기록을 불러오고 있어요` }
        : characterGroups.length === 0 && !periodPendingAggregation
          ? periodState === 'failed'
            ? { kind: 'failed', onRetry: () => void retryPeriod() }
            : { kind: 'no-kills' }
          : {
              kind: 'cards',
              // 아직 집계 안 된 날이 있으면 카드가 없어도 요약을 그린다. 그때의 0 메소는 확정이 아니라 덜 온 것이다.
              summary: <ProfitSummaryBar tab={tab} periodName={periodLabel.primary} summary={summary} crystals={crystals} />,
              cards: cards.map((card) =>
                phone ? (
                  <ProfitAccordionCard
                    key={card.group.ocid}
                    group={card.group}
                    facts={card.facts}
                    issue={card.issue}
                    open={openedCards.isOpen(card.group.ocid)}
                    onToggle={() => openedCards.toggle(card.group.ocid)}
                    guided={card.group.ocid === guideRow?.ocid}
                  >
                    {detailSections(card.group, card.issue === 'unavailable', <BossManageButton onClick={() => openManage(card.group.ocid)} />)}
                  </ProfitAccordionCard>
                ) : (
                  <ProfitRailCard
                    key={card.group.ocid}
                    group={card.group}
                    facts={card.facts}
                    issue={card.issue}
                    selected={card === shownCard}
                    onSelect={() => setSelected(card.group.ocid)}
                  />
                ),
              ),
              detail:
                phone || shownCard === null ? null : (
                  <ProfitDetailCard
                    group={shownCard.group}
                    facts={shownCard.facts}
                    issue={shownCard.issue}
                    onManage={() => openManage(shownCard.group.ocid)}
                  >
                    {detailSections(shownCard.group, shownCard.issue === 'unavailable')}
                  </ProfitDetailCard>
                ),
            }

  /** 파티 창의 `적용`. 이 자리는 설정이 아니라 그 줄의 기록을 다시 센다. 비율을 쓰면 두 쪽이라 인원 칸도 2 다 */
  async function applyParty(row: BossProfitRow, next: { partySize: number; shares: BossPartyShareColumns }): Promise<void> {
    setPartyRow(null)
    try {
      await setRowParty(row, {
        partySize: partySizeForShares({ myShare: next.shares.crystalMyShare, sharesTotal: next.shares.crystalSharesTotal, splitFeePercent: null }, next.partySize),
        shares: {
          myShare: next.shares.crystalMyShare,
          sharesTotal: next.shares.crystalSharesTotal,
          splitFeePercent: next.shares.splitFeePercent,
          splitFeeAuto: next.shares.splitFeeAuto,
          excluded: next.shares.crystalExcluded === true,
        },
      })
    } catch {
      useToastStore.getState().showError('파티원 수를 저장하지 못했습니다')
    }
  }

  /** 드롭 기록 창의 `추가 완료`. 창은 곧바로 닫히므로 실패는 토스트가 알린다. 조용히 삼키면 저장된 줄 안다 */
  async function saveDrops(row: BossProfitRow, drops: RecordedDrop[]): Promise<void> {
    try {
      await setBossDrops(row, drops)
    } catch {
      useToastStore.getState().showError('드롭 기록을 저장하지 못했습니다')
    }
  }

  const party = partyRow === null ? null : bossRowParty(partyRow, partyPlans)
  const dropParty = dropRow === null ? null : bossRowParty(dropRow, partyPlans)

  if (managing?.kind === 'page') {
    return <BossManagePage chosen={managing.ocid} onChoose={(ocid) => setManaging({ kind: 'page', ocid })} onClose={closePage} />
  }

  const dropPriceModal =
    dropPrice === null ? null : (
      <DropPriceHost
        periodKey={periodKey}
        gradeContext={gradeContext}
        page={pricePage}
        chain={priceChain}
        onChangeChain={setPriceChain}
        onClose={() => closeDropPriceTo(0)}
      />
    )
  if (pricePage) return dropPriceModal

  return (
    <>
      <BossProfitBody
        faq={faq}
        caption={formatFetchedAt(fetchedAt)}
        head={{
          tab,
          onSelectTab: setTab,
          period: {
            primary: periodLabel.primary,
            secondary: periodLabel.secondary,
            prev: { label: '이전 기간', disabled: !(snapshot?.canGoPreviousPeriod ?? false), onClick: goToPreviousPeriod },
            next: { label: '다음 기간', disabled: isLatestPeriod(tab, periodKey, now), onClick: goToNextPeriod },
            jumpForward: { label: weeklyTab ? '이번 주로 이동' : '이번 달로 이동', disabled: isOnCurrentPeriod, onClick: () => void goToCurrentPeriod() },
          },
          dropPrice: weeklyTab ? <DropPriceEntry periodKey={periodKey} onOpen={openDropPrice} /> : null,
        }}
        state={state}
      />
      {managing?.kind !== 'window' ? null : <BossManageHost ocid={managing.ocid} onClose={() => setManaging(null)} />}
      {dropRow === null || dropParty === null ? null : (
        <BossDropModal
          bossKey={dropRow.bossKey}
          difficulty={dropRow.difficulty}
          periodKey={dropRow.periodKey}
          isComplete={dropRow.isComplete}
          // 기록된 순서 그대로다. 저장 계층이 드롭 표의 차례로 늘어놓은 순서다.
          initialDrops={rowDrops(dropsByRowKey, dropRow)}
          onSave={(drops) => void saveDrops(dropRow, drops)}
          onClose={() => setDropRow(null)}
          dropEffect={{ enabled: effectEnabled, setEnabled: setEffectEnabled }}
          // 분배의 처음 값은 이 줄의 파티 인원과 결정석 비율이다. 매긴 값은 그 뒤 파티 설정을 고쳐도 흔들리지 않는다.
          pricing={{ defaultShare: dropShareSeedOf(dropParty.partySize, dropParty.shares), characterName: dropRow.characterName, ocid: dropRow.ocid, gradeContext }}
        />
      )}
      {dropPriceModal}
      {partyRow === null || party === null ? null : (
        <PartySizeModal
          bossKey={partyRow.bossKey}
          bossName={partyRow.bossName}
          // 이 기록의 난이도는 처치가 정한 사실이라 창에서 바꾸지 않는다.
          difficulties={withOwnDifficulty(activeDifficultiesOf(partyRow.bossKey, partyRow.periodKey, new Date()), partyRow.difficulty)}
          difficulty={partyRow.difficulty}
          partySize={party.partySize}
          maxPartySize={partyRow.maxPartySize}
          shares={{
            crystalMyShare: party.shares.myShare,
            crystalSharesTotal: party.shares.sharesTotal,
            splitFeePercent: party.shares.splitFeePercent,
            splitFeeAuto: party.shares.splitFeeAuto,
            crystalExcluded: party.shares.excluded,
          }}
          // 완료 줄은 그 기록의 가격, 미완료 줄은 그 기간의 가격 표 값이다. 자동 요율도 그 기록 날짜의 등급이다.
          crystalPriceMeso={partyRow.priceMeso}
          autoFee={gradeContext === null ? null : autoFeeFrom(gradeContext, partyRow.ocid, partyRow.defeatedOn ?? periodStartDateKey(partyRow.periodKey))}
          onApply={(next) => void applyParty(partyRow, next)}
          onClose={() => setPartyRow(null)}
        />
      )}
    </>
  )
}

/** 보스 수입 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 조회가 돈다 */
export function ProfitHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <BossProfitContent /> : null
}
