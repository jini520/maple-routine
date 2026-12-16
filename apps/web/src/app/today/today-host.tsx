'use client'

import { usableDropGroups, useDropHistory } from '@maple-routine/core/features/boss-profit/drop-history-query'
import { useBossProfitPeriod } from '@maple-routine/core/features/boss-profit/period-query'
import { useBossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import { useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useContentSchedulerStore } from '@maple-routine/core/features/content-scheduler/store'
import { useContentSchedule } from '@maple-routine/core/features/content-scheduler/use-content-schedule'
import { useFigureMotionStore } from '@maple-routine/core/features/figure-motion/store'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import { usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useQuickLinksStore } from '@maple-routine/core/features/quick-links/store'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useRefreshProgress } from '@maple-routine/core/features/refresh/progress'
import { useCharacterProfiles, useScheduleQueries } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import { shownOccurrences } from '@maple-routine/core/features/today/next-party'
import { useTodaySharedMapleIdStore } from '@maple-routine/core/features/today/shared-maple-id'
import { buildTodayViewModel } from '@maple-routine/core/features/today/view-model'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { useEffect, useMemo, useState } from 'react'

import { FigureMotionModal } from '../../components/organisms/FigureMotionModal'
import { LoadingWindow } from '../../components/organisms/LoadingWindow'
import { TodayBody } from '../../components/templates/TodayBody'
import { usePruneLookFrames } from '../../lib/use-figure-steps'
import { useNowMs } from '../../lib/use-now'
import { useWebSession } from '../web-shell'

const EMPTY_DROPS = {}
/** 이만큼 끌고 나서야 불러오는 창을 띄운다. 캐시가 찬 회차는 몇백 밀리초에 끝나 그 사이 창을 세우면 번쩍일 뿐이다. 앱과 같은 값이다 */
const SHOW_AFTER_MS = 400
const MINUTE_MS = 60_000

/**
 * 캐릭터 설정을 마치고 처음 들어와 캐시가 없는 동안의 불러오는 창. 앱의 `TodayLoadingModal` 과 같은 때에 선다. 그릴 것이 아직 없는데 도는
 * 중인가 하나를 묻는다. 스냅샷에 스케줄이 하나도 없으면 캐시가 없는 것이다.
 */
function TodayLoading() {
  const { status, snapshot, trackedOcids } = useScheduleQueries()
  const done = useRefreshProgress((state) => state.done)
  const total = useRefreshProgress((state) => state.total)
  const [slow, setSlow] = useState(false)
  // 추적 목록의 `null` 은 0명이 아니라 아직 안 읽은 것이다. 모르는 사이에 세우면 캐릭터가 없는 계정에서도 뜬다.
  const cold = status === 'loading' && snapshot.schedules.size === 0 && trackedOcids !== null && trackedOcids.length > 0

  useEffect(() => {
    if (!cold) return
    const timer = setTimeout(() => setSlow(true), SHOW_AFTER_MS)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [cold])

  if (!cold || !slow) return null
  return <LoadingWindow title="체크리스트를 불러오고 있어요" done={done} total={total} />
}

/**
 * today 의 배선. 앱의 `TodayScreen` 과 같은 쿼리와 스토어를 렌더당 한 번 읽어 core 의 `buildTodayViewModel` 하나를 만들고 본문에 넘긴다.
 * 조립은 core 의 순수 함수가 하고 여기 남는 것은 배선뿐이다.
 *
 * 조회는 쿼리 캐시가 한다. 페이지에 들어올 때 만료된 쿼리를 받고, 탭이 다시 보이면 앱 복귀와 같이 받는다(`boot.ts`). 웹에는 당기는 몸짓이
 * 없어 당겨서 새로 고침은 없다.
 */
function TodayContent() {
  const content = useContentSchedule()
  const boss = useBossSchedule()
  const contentStore = useContentSchedulerStore()
  const bossStore = useBossSchedulerStore()
  const { mode } = useTrackingModeStore()
  const { appointments: partyAppointments } = usePartyAppointments()
  const quickLinks = useQuickLinksStore((state) => state.config)
  const figureMotions = useFigureMotionStore((state) => state.motions)
  const profilesByOcid = useCharacterProfiles()
  const representativeOcid = useCharacterSelectionStore((state) => state.representativeOcid)

  // 렌더당 한 번만 만든다. 두 번 부르면 두 시각이 기간 경계를 사이에 두고 갈려 카운트다운과 기간 판정이 다른 기간을 가리킬 수 있다.
  const now = new Date()
  const weekKey = getCurrentBossProfitPeriod('weekly', now).periodKey
  const week = useBossProfitPeriod('weekly', weekKey)
  const round = useBossProfitRound()
  const dropHistory = useDropHistory()
  const { days: statsDays } = useLedgerDays(statsRanges('weekly', weekKey).current)

  const orderedOcids = content.trackedOcids ?? []
  const [motionOpen, setMotionOpen] = useState(false)
  // 추적 캐릭터의 그림 주소를 다 알 때만 넘긴다. 일부만 알 때 지우면 아직 모르는 캐릭터의 그림까지 지운다.
  const imageUrls = useMemo(() => {
    const ocids = content.trackedOcids
    if (ocids === null || ocids.some((ocid) => profilesByOcid[ocid] === undefined)) return null
    return ocids.map((ocid) => profilesByOcid[ocid]?.imageUrl ?? '')
  }, [content.trackedOcids, profilesByOcid])
  usePruneLookFrames(imageUrls)
  const mapleIds = useMapleIdOwners(orderedOcids)
  const selectedSharedMapleId = useTodaySharedMapleIdStore((state) => state.mapleId)
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)
  const fetchedAt = useRealtimeFetchedAt()
  // 다음 파티 스케줄의 D-day 와 남은 시간은 1분마다 다시 잰다. 앱 위젯과 같은 간격이다.
  const partyNowMs = useNowMs(MINUTE_MS)

  const view = buildTodayViewModel({
    now,
    orderedOcids,
    representativeOcid,
    profilesByOcid,
    contentCharacters: content.characters,
    bossCharacters: boss.characters,
    trackingMode: mode,
    manualContentByOcid: contentStore.manualTrackedByOcid,
    manualBossByOcid: bossStore.manualTrackedByOcid,
    manualCompletedByOcid: boss.manualCompletedByOcid,
    characterIssues: round.characterIssues,
    // 키가 없는 부계정의 캐릭터는 보스 수입 화면처럼 결정석 한도와 이번 주 드롭에서 뺀다.
    profitRows: (week.snapshot?.rows ?? []).filter((row) => week.snapshot?.keyLostMapleIdByOcid[row.ocid] === undefined),
    profitDropsByRowKey: week.snapshot?.dropsByRowKey ?? EMPTY_DROPS,
    dropGroups: usableDropGroups(dropHistory.groups, dropHistory.keyLostMapleIdByOcid),
    statsDays,
    partyAppointments,
    quickLinks,
    figureMotions,
    // MASPI 는 상단 공지 줄의 칩이 보여 today 본문에는 없다.
    maspi: null,
    mapleIds,
    selectedSharedMapleId,
    mapleIdNames,
  })

  const representative = view.representative

  // KST 자정을 넘기면 다시 그린다. 초기화 시각과 기간 값은 이 렌더의 `now` 로 정해져서, 다시 그리지 않으면 지난 기간에 머문다.
  useResetBoundaryTick()

  return (
    <>
      <TodayLoading />
      <TodayBody
        view={view}
        fetchedAt={fetchedAt}
        party={shownOccurrences(view.nextParty, partyNowMs)}
        partyNowMs={partyNowMs}
        onOpenMotion={() => setMotionOpen(true)}
      />
      {motionOpen && representative !== null ? (
        <FigureMotionModal
          name={representative.name}
          imageUrl={representative.imageUrl}
          motion={representative.motion}
          // 저장이 끝난 뒤에 닫는다. 저장이 실패하면 창을 남겨 고른 것을 잃지 않게 한다.
          onApply={(motion) => void useFigureMotionStore.getState().save(representative.ocid, motion).then(() => setMotionOpen(false))}
          onClose={() => setMotionOpen(false)}
        />
      ) : null}
    </>
  )
}

/**
 * today 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 조회가 돈다. 다른 접근은
 * 셸이 다른 주소로 보낸다.
 */
export function TodayHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <TodayContent /> : null
}
