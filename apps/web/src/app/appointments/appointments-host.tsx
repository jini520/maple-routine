'use client'

import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { agendaDays, thisWeekJumpOf } from '@maple-routine/core/features/party-appointments/agenda'
import {
  findNotifiedOccurrence,
  usePartyAppointmentOpenStore,
  type PartyAppointmentCreateKind,
} from '@maple-routine/core/features/party-appointments/open-request'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import { useBossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { partyRowsInWeek, partyWeekStartOf, undecidedPartyCount } from '@maple-routine/core/features/party-appointments/parties'
import { loadPartyAppointments, useParties, usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { occurrenceKeyOf, weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { accentOccurrences } from '@maple-routine/core/features/party-appointments/upcoming'
import { usePartyScheduleViewStore } from '@maple-routine/core/features/party-appointments/view-preference'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react'

import type { AppointmentCharacter } from '../../components/organisms/AppointmentBossList'
import { PartyTimeButton } from '../../components/molecules/PartyTimeButton'
import { AppointmentModal, type AppointmentModalParty, type AppointmentModalTarget } from '../../components/organisms/AppointmentModal'
import { PartyTimeModal } from '../../components/organisms/PartyTimeModal'
import { PartyScheduleBody } from '../../components/templates/PartyScheduleBody'
import { useFrame } from '../../frame/use-frame'
import { useNowMs } from '../../lib/use-now'
import { useBackClosesPages } from '../../navigation/back-closes-page'
import { useWebSession } from '../web-shell'

/** 지난 회차를 가르는 시계가 한 번씩 도는 간격. 앱과 같다 */
const NOW_TICK_MS = 60_000

/** 열린 창. 추가는 ＋ 메뉴에서 고른 항목, 상세는 누른 회차다 */
type OpenModal = PartyAppointmentCreateKind | AppointmentModalTarget

/** 창이 쓰는 약속 목록 · 보스 고르기 원천을 읽어 창에 넘기는 배선. 창이 열린 동안만 붙는다 */
function AppointmentModalWiring(props: Omit<ComponentProps<typeof AppointmentModal>, 'party' | 'pickerSource'>) {
  const party = { ...usePartyAppointments(), ...useParties() }
  const pickerSource = useBossPickerSource()
  return <AppointmentModal {...props} party={party} pickerSource={pickerSource} />
}

/**
 * 겹쳐 연 창이 좁은 폭에서 페이지로 서는 동안의 방문 기록과 스크롤. 열면 맨 위에서 보이고, 닫으면 열기 전에 보던 위치로 돌아간다.
 *
 * 한 번이라도 페이지로 섰으면 폰을 가로로 돌려 중간 폭의 창이 되어도 모두 닫을 때까지 이어진다. 뒤로 가기가 그 창을 닫고, 더한 방문 기록이
 * 남지 않는다.
 *
 * @param opened 겹쳐 연 창의 수
 * @returns `rememberScroll` 은 창을 열기 직전에, `scrollToTop` 은 페이지의 단계를 바꿀 때 부른다
 */
function usePhonePages(opened: number, phone: boolean, onBack: (left: number) => void) {
  const [paged, setPaged] = useState(false)
  if (phone && opened > 0 && !paged) setPaged(true)
  if (opened === 0 && paged) setPaged(false)
  const pages = paged ? opened : 0
  useBackClosesPages(pages, onBack)

  /** 겹친 차례마다, 그 페이지를 열기 전의 스크롤 위치 */
  const scrolls = useRef<number[]>([])
  const shown = useRef(0)
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = pages
    if (pages > before) window.scrollTo(0, 0)
    if (pages >= before) return
    // 뒤로 가기는 브라우저도 스크롤을 되돌린다. 그 뒤에 굴려야 열기 전의 위치가 남는다.
    const frame = requestAnimationFrame(() => window.scrollTo(0, scrolls.current[pages] ?? 0))
    return () => cancelAnimationFrame(frame)
  }, [pages])

  return {
    rememberScroll: () => {
      scrolls.current[opened] = window.scrollY
    },
    scrollToTop: () => {
      if (phone) window.scrollTo(0, 0)
    },
  }
}

/**
 * 파티 스케줄의 배선. 앱의 `AppointmentsScreen` 과 같은 쿼리와 계산으로 본 주의 회차 · 시간표 · 목록을 만들어 본문에 넘긴다.
 *
 * today 위젯에서 회차나 등록 칸을 눌러 오면 열기 요청 스토어에 든 것을 읽어 그 회차가 든 주로 가서 상세를 열거나 그 종류의 추가 창을 연다.
 * 시간 미정인 파티 줄을 눌러 오면 파티 시간 정하기 창을 이번 주로 열고 그 위에 그 파티의 시간 정하기 창을 띄운다. 이 페이지에 있는 채로
 * 요청이 들어와도 같다.
 *
 * 좁은 폭에서는 창이 본문 자리에 서는 페이지다. 주소는 그대로이고 연 페이지마다 방문 기록을 더해, 휴대폰의 뒤로 가기가 하나씩 닫는다.
 */
function AppointmentsContent() {
  const faq = useFaqSheet('appointments')
  const { appointments, stored, loaded } = usePartyAppointments()
  const { parties } = useParties()
  const { characters } = useBossSchedule()
  const [modal, setModal] = useState<OpenModal | null>(null)
  /** 파티 시간 정하기 창이 보는 주. 닫혀 있으면 `null` */
  const [partyWeek, setPartyWeek] = useState<string | null>(null)
  /** 파티 시간 정하기에서 누른 파티. 그 창이 열린 동안 목록 창은 내려가고, 닫으면 보던 주로 돌아온다 */
  const [timeTarget, setTimeTarget] = useState<AppointmentModalParty | null>(null)
  /** today 위젯이 넘긴, 시간 정하기를 열 파티의 id. 파티를 읽으면 연다 */
  const [pendingPartyId, setPendingPartyId] = useState<string | null>(null)

  const phone = useFrame() === 'phone'
  /** 겹쳐 연 창의 수. 파티 시간 정하기 위에 시간 정하기가 선다 */
  const opened = (partyWeek === null ? 0 : 1) + (timeTarget === null && modal === null ? 0 : 1)
  const closeDownTo = useCallback((left: number) => {
    setModal(null)
    setTimeTarget(null)
    if (left === 0) setPartyWeek(null)
  }, [])
  const { rememberScroll, scrollToTop } = usePhonePages(opened, phone, closeDownTo)

  const nowMs = useNowMs(NOW_TICK_MS)
  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const thisWeek = resetWeekStartOf(todayKey)
  const [weekStart, setWeekStart] = useState(thisWeek)

  // 시계가 목요일 자정을 넘긴 렌더. 이번 주를 보고 있었으면 새 이번 주로 옮기고, 다른 주를 보고 있었으면 그대로 둔다. 지난 회차를 살피던
  // 자리를 자정이 빼앗으면 안 된다.
  const previousThisWeek = useRef(thisWeek)
  useEffect(() => {
    const before = previousThisWeek.current
    if (before === thisWeek) return
    previousThisWeek.current = thisWeek
    if (weekStart === before) setWeekStart(thisWeek)
  }, [thisWeek, weekStart])

  /** 읽은 목록에서 열기 요청 스토어에 든 것을 연다. 회차가 없어졌으면 그 주만 연다 */
  const openRequested = useCallback((list: readonly PartyAppointment[]) => {
    const { request, create, partyTime } = usePartyAppointmentOpenStore.getState()
    if (partyTime !== null) {
      usePartyAppointmentOpenStore.getState().clear()
      setPendingPartyId(partyTime)
      return
    }
    if (create !== null) {
      usePartyAppointmentOpenStore.getState().clear()
      setModal(create)
      return
    }
    if (request === null) return
    usePartyAppointmentOpenStore.getState().clear()
    const found = findNotifiedOccurrence(list, request)
    setWeekStart(found.weekStart)
    setModal(found.occurrence === undefined ? null : { occurrence: found.occurrence, weekStart: found.weekStart })
  }, [])

  // 들어올 때와, 이 페이지에 있는 채로 요청이 들어올 때 목록을 읽고 요청을 연다.
  useEffect(() => {
    const loadAndOpen = () => void loadPartyAppointments().then(openRequested)
    loadAndOpen()
    return usePartyAppointmentOpenStore.subscribe((state) => {
      if (state.request !== null || state.create !== null || state.partyTime !== null) loadAndOpen()
    })
  }, [openRequested])

  const view = usePartyScheduleViewStore((state) => state.view)
  const viewLoaded = usePartyScheduleViewStore((state) => state.loaded)
  useEffect(() => {
    if (!viewLoaded) void usePartyScheduleViewStore.getState().load()
  }, [viewLoaded])

  const cardCharacters = useMemo(
    () =>
      new Map<string, AppointmentCharacter>(
        characters.map((character) => [
          character.ocid,
          { name: character.characterName, imageUrl: character.imageUrl ?? null, worldKey: character.worldKey ?? null },
        ]),
      ),
    [characters],
  )
  const occurrences = useMemo(() => occurrencesInWeek(appointments, weekStart), [appointments, weekStart])
  const agenda = useMemo(() => agendaDays(occurrences), [occurrences])
  const accentKeys = useMemo(() => new Set(accentOccurrences(appointments, new Date(nowMs)).map(occurrenceKeyOf)), [appointments, nowMs])
  const timeline = useMemo(() => weekTimeline(occurrences, weekStart, nowMs, accentKeys), [occurrences, weekStart, nowMs, accentKeys])

  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, new Date(nowMs))
  const jump = thisWeekJumpOf(weekStart, thisWeek)
  const buttonWeek = partyWeekStartOf(weekStart, todayKey)
  // 닫으면 파티 시간 정하기 창으로 돌아와 남은 파티를 이어서 정한다. 그 사이 다른 기기가 시간을 정했으면 정한 값으로 연다.
  const pendingParty = parties.find((one) => one.id === pendingPartyId)
  if (pendingParty !== undefined) {
    setPendingPartyId(null)
    const [row] = partyRowsInWeek([pendingParty], stored, thisWeek, () => '')
    setPartyWeek(thisWeek)
    setTimeTarget({ party: pendingParty, occurrence: row?.occurrence ?? null, weekStart: thisWeek })
  }
  // 마지막 파티가 사라지면 창을 여는 버튼도 없으므로 창을 닫는다. 숨기기만 하면 다음에 파티를 등록할 때 창이 저절로 열린다.
  if (partyWeek !== null && parties.length === 0) setPartyWeek(null)

  return (
    <>
      {/* 페이지가 서 있는 동안 본문을 숨긴다. 지우면 닫았을 때 보드를 넘긴 위치와 펼친 시간표가 처음으로 돌아간다. */}
      <div className={phone && opened > 0 ? 'hidden' : 'contents'}>
        <PartyScheduleBody
          faq={faq}
          // 목록을 읽기 전의 빈 목록을 `스케줄이 없어요` 로 그리지 않는다.
          view={viewLoaded && loaded ? view : null}
          onSelectView={(next) => usePartyScheduleViewStore.getState().setView(next)}
          stepper={{
            primary: periodLabel.primary,
            secondary: periodLabel.secondary,
            // 미래 주로도 갈 수 있어서 이번 주로 돌아오는 겹화살표가 양쪽에 있다.
            jumpBack: { label: '이번 주로 이동', disabled: jump !== 'back', onClick: () => setWeekStart(thisWeek) },
            prev: { label: '이전 주', onClick: () => setWeekStart(shiftDateKey(weekStart, -7)) },
            next: { label: '다음 주', onClick: () => setWeekStart(shiftDateKey(weekStart, 7)) },
            jumpForward: { label: '이번 주로 이동', disabled: jump !== 'forward', onClick: () => setWeekStart(thisWeek) },
          }}
          timeline={timeline}
          agenda={agenda}
          todayKey={todayKey}
          nowMs={nowMs}
          characters={cardCharacters}
          onPressOccurrence={(occurrence) => {
            rememberScroll()
            setModal({ occurrence, weekStart })
          }}
          onCreate={(kind) => {
            rememberScroll()
            setModal(kind)
          }}
          partyTime={
            parties.length === 0 ? null : (
              <PartyTimeButton
                undecided={undecidedPartyCount(parties, stored, buttonWeek)}
                onClick={() => {
                  rememberScroll()
                  setPartyWeek(buttonWeek)
                }}
              />
            )
          }
        />
      </div>
      {partyWeek === null || timeTarget !== null ? null : (
        <PartyTimeModal
          parties={parties}
          stored={stored}
          characters={cardCharacters}
          weekStart={partyWeek}
          onChangeWeek={setPartyWeek}
          onSelect={(target) => {
            rememberScroll()
            setTimeTarget(target)
          }}
          onClose={() => setPartyWeek(null)}
        />
      )}
      {timeTarget === null ? null : (
        <AppointmentModalWiring timeTarget={timeTarget} characters={cardCharacters} onChangeStep={scrollToTop} onClose={() => setTimeTarget(null)} />
      )}
      {modal === null ? null : (
        <AppointmentModalWiring
          target={typeof modal === 'string' ? undefined : modal}
          repeats={modal === 'weekly'}
          characters={cardCharacters}
          onChangeStep={scrollToTop}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/** 파티 스케줄 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 조회가 돈다 */
export function AppointmentsHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <AppointmentsContent /> : null
}
