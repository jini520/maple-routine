'use client'

import { buildCharacterGroups } from '@maple-routine/core/features/boss-profit/character-groups'
import { useMonthlyCrystalsUpToWeek } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import { useBossProfitPeriod } from '@maple-routine/core/features/boss-profit/period-query'
import type { BossProfitWeeklySubtotal, CharacterCardStub } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { bossRowParty } from '@maple-routine/core/features/boss-profit/profit-view'
import { useDropPriceStore } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { useBossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import { dropShareSeedOf, type BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { useBossProfitStore } from '@maple-routine/core/features/boss-profit/store'
import { useUnpricedDropCount } from '@maple-routine/core/features/boss-profit/use-unpriced-drop-count'
import { usePeriodLoadErrorToast } from '@maple-routine/core/features/boss-profit/use-period-error-toast'
import { useDropEffectStore } from '@maple-routine/core/features/drop-effect/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { refreshSchedules } from '@maple-routine/core/features/schedule-sync/schedule-query'
import { useCharacterProfiles, useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { useScheduleSyncErrorToast, useStaleCharactersToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { useRecordSummaryPrefetch } from '@maple-routine/core/features/server-sync/record-summary'
import { failWithToast, saveSettled } from '@maple-routine/core/features/manual-save/use-save-wait'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { getCurrentBossProfitPeriod, periodStartDateKey } from '@maple-routine/core/lib/boss/boss-profit-period'
import { activeDifficultiesOf, withOwnDifficulty } from '@maple-routine/core/lib/boss/bosses'
import { partySizeForShares } from '@maple-routine/core/lib/boss/party-shares'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react'

import { DropPriceButton } from '../../components/molecules/DropPriceButton'
import { BossDropModal } from '../../components/organisms/BossDropModal'
import { DropPriceModal, type PriceChain } from '../../components/organisms/DropPriceModal'
import { PartySizeModal } from '../../components/organisms/PartySizeModal'
import type { BossProfitBodyState } from '../../components/templates/BossProfitBody'
import { useFrame } from '../../frame/use-frame'
import { useTutorialLayout } from '../../frame/use-tutorial-layout'
import { scrollBackTo } from '../../navigation/back-closes-page'
import { usePhonePages } from '../../navigation/phone-pages'
import { BossManageHost, BossManagePage } from '../boss/boss-manage-host'
import { StatusStripsHost } from '../status-strips-host'
import { useWebSession } from '../web-shell'
import { ProfitView, rowDrops } from './profit-view'

const EMPTY_ROWS: readonly BossProfitRow[] = []
const EMPTY_SUBTOTALS: readonly BossProfitWeeklySubtotal[] = []
const EMPTY_CARDS: readonly CharacterCardStub[] = []
const EMPTY_DROPS: Record<string, RecordedDrop[]> = {}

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
  const profiles = useCharacterProfiles()
  const maintenance = useNexonMaintenanceStore((state) => state.active)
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

  const mapleIds = useMapleIdOwners(trackedOcids ?? [])
  const weeklyTab = tab === 'weekly'
  // 주간 탭 칩의 월간 몫은 그 주가 끝날 때까지의 그 달 누적이다. 줄에는 그 주에 선 월간 보스만 있어 기록에서 따로 센다.
  const monthlyCrystalsUpToWeek = useMonthlyCrystalsUpToWeek(
    characterGroups.map((group) => group.ocid),
    weeklyTab ? periodKey : null,
    mapleIds?.ofOcid ?? null,
  )
  const status: BossProfitBodyState['kind'] =
    trackedOcids !== null && trackedOcids.length === 0
      ? 'no-characters'
      : isPeriodLoading
        ? 'loading'
        : characterGroups.length === 0 && !periodPendingAggregation
          ? periodState === 'failed'
            ? 'failed'
            : maintenance && Object.keys(profiles).length === 0
              ? 'awaits-names'
              : 'no-kills'
          : 'cards'
  useTutorialPage('boss-profit', {
    visible: managing === null && !pricePage,
    ready: status !== 'loading' && status !== 'failed',
    layout: useTutorialLayout(),
  })

  /**
   * 파티 창의 `적용`. 이 자리는 설정이 아니라 그 줄의 기록을 다시 센다. 비율을 쓰면 두 쪽이라 인원 칸도 2 다. 창은 서버가 받은 뒤에 닫는다.
   * 먼저 닫으면 실패했을 때 고친 값이 사라진다.
   */
  async function applyParty(row: BossProfitRow, next: { partySize: number; shares: BossPartyShareColumns }): Promise<void> {
    const closes = await saveSettled(
      () =>
        setRowParty(row, {
          partySize: partySizeForShares({ myShare: next.shares.crystalMyShare, sharesTotal: next.shares.crystalSharesTotal, splitFeePercent: null }, next.partySize),
          shares: {
            myShare: next.shares.crystalMyShare,
            sharesTotal: next.shares.crystalSharesTotal,
            splitFeePercent: next.shares.splitFeePercent,
            splitFeeAuto: next.shares.splitFeeAuto,
            excluded: next.shares.crystalExcluded === true,
          },
        }),
      '파티원 수를 저장하지 못했습니다',
    )
    if (closes) setPartyRow(null)
  }

  /** 드롭 기록 창의 `추가 완료`. 서버가 받지 않으면 알리고 던져서, 창이 고른 드롭을 든 채 열려 있게 한다 */
  function saveDrops(row: BossProfitRow, drops: RecordedDrop[]): Promise<void> {
    return failWithToast(() => setBossDrops(row, drops), '드롭 기록을 저장하지 못했습니다')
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
      <StatusStripsHost page="profit" />
      <ProfitView
        faq={faq}
        fetchedAt={fetchedAt}
        now={now}
        tab={tab}
        periodKey={periodKey}
        status={status}
        groups={characterGroups}
        dropsByRowKey={dropsByRowKey}
        partyPlans={partyPlans}
        issues={round.characterIssues}
        monthlyCrystals={monthlyCrystalsUpToWeek}
        mapleIds={mapleIds}
        canGoPrevious={snapshot?.canGoPreviousPeriod ?? false}
        selectedOcid={selected}
        isOpen={openedCards.isOpen}
        dropPrice={weeklyTab ? <DropPriceEntry periodKey={periodKey} onOpen={openDropPrice} /> : null}
        onSelectTab={setTab}
        onPrevious={goToPreviousPeriod}
        onNext={goToNextPeriod}
        onCurrent={() => void goToCurrentPeriod()}
        onRetry={() => void retryPeriod()}
        onSelectCard={setSelected}
        onToggleCard={openedCards.toggle}
        onOpenManage={openManage}
        onEditParty={setPartyRow}
        onOpenDrops={setDropRow}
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
          onSave={(drops) => saveDrops(dropRow, drops)}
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
          onApply={(next) => applyParty(partyRow, next)}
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
