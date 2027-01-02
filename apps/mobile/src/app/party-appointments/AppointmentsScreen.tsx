/**
 * 파티 스케줄 화면. 헤더 오른쪽 세그먼트로 목록 · 보드 보기를 고르고, 위에 주 스테퍼가 있다.
 *
 * 목록 보기는 24시간 시간표 카드와 요일별 목록이고, 보드 보기는 요일 일곱 열이다. 카드를 누르면 상세 시트,
 * 오른쪽 아래 ＋ 로 추가 시트가 열린다. 시간표 막대를 누르면 목록의 그 카드로 스크롤해 잠깐 강조한다.
 */
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { View, type ScrollView } from 'react-native'

import {
  CalendarPlusIcon,
  RepeatIcon,
  Text,
} from '../../components/atoms'
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { Segment } from '../../components/molecules/Segment/Segment'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { SpeedDial } from '../../components/organisms/SpeedDial/SpeedDial'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import type { PartyAppointment, PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { agendaDays, thisWeekJumpOf } from '@maple-routine/core/features/party-appointments/agenda'
import { findNotifiedOccurrence, usePartyAppointmentOpenStore } from '@maple-routine/core/features/party-appointments/open-request'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import { partyWeekStartOf } from '@maple-routine/core/features/party-appointments/parties'
import { loadPartyAppointments, usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { occurrenceKeyOf, weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { accentOccurrences } from '@maple-routine/core/features/party-appointments/upcoming'
import { usePartyScheduleViewStore, type PartyScheduleView } from '@maple-routine/core/features/party-appointments/view-preference'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { FAB_SPACE_PX, FAB_STACK_PX } from '../../lib/fab-metrics'
import { useTopSafeAreaPx } from '../../lib/safe-area'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { tapFeedback } from '@maple-routine/core/native/haptics'
import { useScreenTutorial } from '../tutorial/use-screen-tutorial'
import { AppointmentAgenda } from './AppointmentAgenda'
import { AppointmentBoard } from './AppointmentBoard'
import { AppointmentSheet, type AppointmentSheetTarget } from './AppointmentSheet'
import { cardScrollY } from './card-scroll-target'
import { PartyTimeFab } from './PartyTimeFab'
import { ScheduleTimeline } from './ScheduleTimeline'

/** 지난 약속을 가르는 시계가 한 번씩 도는 간격 */
const NOW_TICK_MS = 60_000


const VIEWS: readonly PartyScheduleView[] = ['list', 'board']
const VIEW_LABELS: Record<PartyScheduleView, string> = { list: '목록', board: '보드' }

/** 막대를 눌러 온 카드를 강조하는 시간 */
const HIGHLIGHT_MS = 1200
/** 카드로 스크롤할 때 카드 위에 남기는 여백 */
const SCROLL_TOP_GAP = 12

export function AppointmentsScreen(): React.JSX.Element {
  const { appointments, loaded } = usePartyAppointments()
  const { characters } = useBossSchedule()
  /** 열린 시트. `add` 는 추가, 회차면 그 상세 */
  // 추가는 ＋ 에서 고른 항목(`once` · `weekly`), 상세는 누른 회차다.
  const [sheet, setSheet] = usePageState<'once' | 'weekly' | AppointmentSheetTarget | null>(null)
  /** 들어올 때 열 시트가 있는지 확인했나. 확인하기 전에 튜토리얼을 시작하면 뒤이어 열린 시트를 덮는다 */
  const [arrived, setArrived] = usePageState(false)

  // 분마다 다시 그려 방금 끝난 약속도 흐려지게 한다.
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), NOW_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const thisWeek = resetWeekStartOf(todayKey)
  const [weekStart, setWeekStart] = usePageState(thisWeek)

  // 주가 바뀐 렌더(분마다 도는 시계가 목요일 자정을 넘겼다). 이번 주를 보고 있었으면 새 이번 주로 옮기고, 다른 주를 보고
  // 있었으면 그대로 둔다. 지난 약속을 살피던 자리를 자정이 빼앗으면 안 된다.
  const previousThisWeek = useRef(thisWeek)
  useEffect(() => {
    const before = previousThisWeek.current
    if (before === thisWeek) return
    previousThisWeek.current = thisWeek
    if (weekStart === before) setWeekStart(thisWeek)
  }, [thisWeek, weekStart, setWeekStart])

  /**
   * 목록을 읽고, 알림을 눌러 왔으면 그 회차가 든 주로 가서 상세를 연다. 약속이 없어졌으면 그 주만 연다.
   * 들어올 때와, 이 화면에 있는 채로 알림을 눌렀을 때 부른다.
   */
  const focused = useRef(false)
  const loadAndOpenNotified = useCallback(async () => {
    const loaded = await loadPartyAppointments()
    // 읽는 동안 떠났으면 두고 다음에 들어올 때 연다. 떠난 화면도 마운트돼 있어서, 여기서 열면 보고 있는 다른 페이지를 덮는다.
    if (!focused.current) return
    setArrived(true)
    const { request, create } = usePartyAppointmentOpenStore.getState()
    // today 위젯이 고른 종류의 새 스케줄 시트. ＋ 메뉴에서 고른 것과 같다.
    if (create !== null) {
      usePartyAppointmentOpenStore.getState().clear()
      setSheet(create)
      return
    }
    if (request === null) return
    usePartyAppointmentOpenStore.getState().clear()
    const found = findNotifiedOccurrence(loaded, request)
    setWeekStart(found.weekStart)
    setSheet(found.occurrence === undefined ? null : { occurrence: found.occurrence, weekStart: found.weekStart })
  }, [setArrived, setSheet, setWeekStart])

  useFocusEffect(
    useCallback(() => {
      focused.current = true
      void loadAndOpenNotified()
      return () => {
        focused.current = false
      }
    }, [loadAndOpenNotified]),
  )
  useEffect(
    () =>
      usePartyAppointmentOpenStore.subscribe((state) => {
        if (state.request !== null || state.create !== null) void loadAndOpenNotified()
      }),
    [loadAndOpenNotified],
  )
  const faces = useMemo(
    () => new Map(characters.map((character) => [character.ocid, character.imageUrl ?? null])),
    [characters],
  )
  const names = useMemo(
    () => new Map(characters.map((character) => [character.ocid, character.characterName])),
    [characters],
  )
  const view = usePartyScheduleViewStore((state) => state.view)
  const viewLoaded = usePartyScheduleViewStore((state) => state.loaded)
  useEffect(() => {
    if (!viewLoaded) void usePartyScheduleViewStore.getState().load()
  }, [viewLoaded])

  function moveWeek(next: string): void {
    setWeekStart(next)
  }

  useScreenTutorial('party-schedule', { ready: viewLoaded && loaded && arrived && sheet === null })

  return (
    <>
      <AppointmentsView
        appointments={appointments}
        characters={characters}
        view={viewLoaded ? view : null}
        nowMs={nowMs}
        weekStart={weekStart}
        partyFab={<PartyTimeFab weekStart={partyWeekStartOf(weekStart, todayKey)} />}
        onSelectView={(next) => usePartyScheduleViewStore.getState().setView(next)}
        onMoveWeek={moveWeek}
        onPressOccurrence={(occurrence) => setSheet({ occurrence, weekStart })}
        onAdd={setSheet}
      />
      {sheet !== null && (
        <AppointmentSheet
          target={typeof sheet === 'string' ? undefined : sheet}
          repeats={sheet === 'weekly'}
          names={names}
          faces={faces}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  )
}

export interface AppointmentsViewProps {
  appointments: readonly PartyAppointment[]
  characters: readonly Pick<BossCharacterView, 'ocid' | 'characterName' | 'imageUrl' | 'worldKey'>[]
  /** 고른 보기. 읽기 전에 그리면 보드를 고른 사용자에게 목록이 한 번 스쳐서 읽기 전에는 `null` 이다 */
  view: PartyScheduleView | null
  nowMs: number
  weekStart: string
  /** ＋ 위에 뜨는 파티 시간 정하기 버튼 */
  partyFab: ReactNode
  /** ＋ 를 펼친 채로 시작한다 */
  dialOpen?: boolean
  onSelectView: (view: PartyScheduleView) => void
  onMoveWeek: (weekStart: string) => void
  onPressOccurrence: (occurrence: PartyAppointmentOccurrence) => void
  onAdd: (repeats: 'once' | 'weekly') => void
}

/** 값을 받아 그리기만 하는 파티 스케줄 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function AppointmentsView(props: AppointmentsViewProps): React.JSX.Element {
  const faq = useFaqSheet('appointments')
  const { appointments, characters, view, nowMs, weekStart, onMoveWeek: moveWeek } = props
  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const thisWeek = resetWeekStartOf(todayKey)
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, new Date(nowMs))
  const jump = thisWeekJumpOf(weekStart, thisWeek)

  const cardCharacters = useMemo(
    () =>
      new Map(
        characters.map((character) => [
          character.ocid,
          { name: character.characterName, imageUrl: character.imageUrl ?? null, worldKey: character.worldKey ?? null },
        ]),
      ),
    [characters],
  )
  const occurrences = useMemo(() => occurrencesInWeek(appointments, weekStart), [appointments, weekStart])
  const days = useMemo(() => agendaDays(occurrences), [occurrences])
  const accentKeys = useMemo(
    () => new Set(accentOccurrences(appointments, new Date(nowMs)).map(occurrenceKeyOf)),
    [appointments, nowMs],
  )
  const timeline = useMemo(
    () => weekTimeline(occurrences, weekStart, nowMs, accentKeys),
    [occurrences, weekStart, nowMs, accentKeys],
  )

  // 시간표 막대에서 목록 카드로 가는 자리. `onLayout` 은 부모 안의 자리라 겹친 상자 셋의 자리와 카드의 목록 안 자리를 더한다.
  const scroller = useRef<ScrollView>(null)
  const topSafeAreaPx = useTopSafeAreaPx()
  const listY = useRef({ content: 0, block: 0, agenda: 0 })
  const cardYs = useRef(new Map<string, number>())
  const [highlightedKey, setHighlightedKey] = usePageState<string | null>(null)
  useEffect(() => {
    if (highlightedKey === null) return
    const timer = setTimeout(() => setHighlightedKey(null), HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  }, [highlightedKey, setHighlightedKey])

  function goToCard(key: string): void {
    const y = cardYs.current.get(key)
    if (y === undefined) return
    tapFeedback()
    const { content, block, agenda } = listY.current
    scroller.current?.scrollTo({
      y: cardScrollY({ cardY: content + block + agenda + y, topSafeAreaPx, gapPx: SCROLL_TOP_GAP }),
      animated: true,
    })
    setHighlightedKey(key)
  }

  return (
    <View testID="screen-Appointments" className="flex-1">
      <ScreenScroll
        ref={scroller}
        header={
          <PageHeader>
            <PageHeaderTitleRow
              trailing={
                <Segment
                  size="lg" className="self-start"
                  options={VIEWS}
                  selected={view ?? 'list'}
                  onSelect={props.onSelectView}
                  labelOf={(value) => VIEW_LABELS[value]}
                />
              }
            >
              <Text className="text-lg font-bold text-text">파티 스케줄</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* 바닥 여백은 떠 있는 ＋ 와 그 위 파티 버튼의 몫이다. 하단바의 몫은 `ScreenScroll` 이 남긴다. */}
        <View
          className="gap-1"
          style={{ paddingBottom: FAB_SPACE_PX + FAB_STACK_PX }}
          onLayout={(event) => (listY.current.content = event.nativeEvent.layout.y)}
        >
          {/* 미래 주로도 갈 수 있어서 이번 주로 돌아오는 겹화살표가 양쪽에 있다. 쓸 수 없는 쪽은 흐리게 막힌다. */}
          <View className="px-4">
            <PeriodStepper
              primary={periodLabel.primary}
              secondary={periodLabel.secondary}
              jumpBack={{ label: '이번 주로 이동', disabled: jump !== 'back', onPress: () => moveWeek(thisWeek) }}
              prev={{ label: '이전 주', onPress: () => moveWeek(shiftDateKey(weekStart, -7)) }}
              next={{ label: '다음 주', onPress: () => moveWeek(shiftDateKey(weekStart, 7)) }}
              jumpForward={{ label: '이번 주로 이동', disabled: jump !== 'forward', onPress: () => moveWeek(thisWeek) }}
            />
          </View>

          {view === 'list' && (
            <View className="gap-4 px-4" onLayout={(event) => (listY.current.block = event.nativeEvent.layout.y)}>
              <ScheduleTimeline days={timeline} todayKey={todayKey} onPressSegment={goToCard} />
              <View onLayout={(event) => (listY.current.agenda = event.nativeEvent.layout.y)}>
                <AppointmentAgenda
                  days={days}
                  todayKey={todayKey}
                  weekLabel={periodLabel.primary}
                  nowMs={nowMs}
                  characters={cardCharacters}
                  highlightedKey={highlightedKey}
                  onMeasureCard={(key, y) => cardYs.current.set(key, y)}
                  onPressOccurrence={props.onPressOccurrence}
                />
              </View>
            </View>
          )}
          {view === 'board' && (
            <AppointmentBoard
              days={timeline}
              todayKey={todayKey}
              weekLabel={periodLabel.primary}
              nowMs={nowMs}
              characters={cardCharacters}
              onPressOccurrence={props.onPressOccurrence}
            />
          )}
        </View>
      </ScreenScroll>
      {/* 매주 반복이 위, ＋ 에 가까운 아래가 한 번만이다. */}
      <SpeedDial
        key={String(props.dialOpen)}
        label="스케줄 추가"
        defaultOpen={props.dialOpen}
        beneath={props.partyFab}
        tutorialAnchor="party-add"
        actions={[
          {
            key: 'weekly',
            label: '매주 반복',
            description: '고정 파티 등록',
            Icon: RepeatIcon,
            tutorialAnchor: 'party-repeat',
            onSelect: () => props.onAdd('weekly'),
          },
          {
            key: 'once',
            label: '한 번만',
            description: '일회성 파티 등록',
            Icon: CalendarPlusIcon,
            tutorialAnchor: 'party-once',
            onSelect: () => props.onAdd('once'),
          },
        ]}
      />
    </View>
  )
}
