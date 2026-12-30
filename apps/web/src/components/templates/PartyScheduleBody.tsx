'use client'

import type { AgendaDay } from '@maple-routine/core/features/party-appointments/agenda'
import type { PartyAppointmentCreateKind } from '@maple-routine/core/features/party-appointments/open-request'
import { occurrenceKeyOf, type TimelineDay } from '@maple-routine/core/features/party-appointments/timeline'
import type { PartyScheduleView } from '@maple-routine/core/features/party-appointments/view-preference'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { CalendarClock, CalendarPlus, Repeat } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { EmptyState } from '../molecules/EmptyState'
import { PeriodStepper, type StepperAction } from '../molecules/PeriodStepper'
import { Segment } from '../molecules/Segment'
import { AddMenu, type AddMenuItem } from '../organisms/AddMenu'
import type { AppointmentCharacter } from '../organisms/AppointmentBossList'
import { AppointmentBoard, startedOn } from '../organisms/AppointmentBoard'
import { OccurrenceCard } from '../organisms/OccurrenceCard'
import { PageTitleRow } from '../organisms/PageTitleRow'
import { ScheduleTimeline } from '../organisms/ScheduleTimeline'

const VIEWS: readonly PartyScheduleView[] = ['list', 'board']
const VIEW_LABELS: Record<PartyScheduleView, string> = { list: '목록', board: '보드' }

/** ＋ 메뉴. 앱의 떠 있는 ＋ 와 같은 항목이고, 위에서부터 읽혀 매주 반복이 먼저다 */
const CREATE_ITEMS: readonly AddMenuItem<PartyAppointmentCreateKind>[] = [
  { key: 'weekly', label: '매주 반복', description: '고정 파티 등록', icon: Repeat },
  { key: 'once', label: '한 번만', description: '일회성 파티 등록', icon: CalendarPlus },
]

/** 막대를 눌러 온 카드를 강조하는 시간. 앱과 같다 */
const HIGHLIGHT_MS = 1200

/** 기간 스테퍼에 넘길 것 */
export interface PartyWeekStepper {
  readonly primary: string
  readonly secondary: string
  readonly jumpBack: StepperAction
  readonly prev: StepperAction
  readonly next: StepperAction
  readonly jumpForward: StepperAction
}

function Empty({ weekLabel }: { readonly weekLabel: string }) {
  // 버튼이 없다. ＋ 가 같은 페이지 제목 줄에 있다.
  return <EmptyState icon={CalendarClock} title={`${weekLabel} 파티 스케줄이 없어요`} description="파티 보스 스케줄을 적어 두면 시작 전에 알려 드려요" />
}

/** 목록 보기의 날 머리. 요일과 `11월 26일` 이다 */
function DayHeader({ dateKey }: { readonly dateKey: string }) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  return (
    <h3 className="flex items-baseline gap-1.5">
      <span className="text-lg font-bold text-text">{WEEKDAY_LABELS[date.getUTCDay()]}</span>
      <span className="text-sm text-text-muted tabular-nums">{`${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`}</span>
    </h3>
  )
}

/**
 * 파티 스케줄 본문. 앱의 `AppointmentsScreen` 과 같은 차례다. 제목 줄(제목 · 물음표 · `목록|보드` · 시간 미정 · ＋), 주 스테퍼, 그 아래가 보기다.
 *
 * 목록 보기는 시간표 판과 요일별 카드 목록이고, 보드 보기는 요일 일곱 열이다. 시간표 막대를 누르면 그 카드로 내려가 잠깐 주황 바탕을 준다.
 * 보기는 저장해 둔 값을 읽은 뒤에만 그린다. 읽기 전에 그리면 보드를 고른 사람에게 목록이 한 번 스친다.
 *
 * 좁은 폭은 제목 줄 오른쪽의 셋을 제목 아래 줄로 내리고 주 스테퍼를 가운데에 둔다. 한 줄에 두면 제목이 잘린다.
 *
 * @example <PartyScheduleBody view={view} … onPressOccurrence={openDetail} onCreate={openCreate} />
 */
export function PartyScheduleBody({
  faq,
  view,
  onSelectView,
  stepper,
  timeline,
  agenda,
  todayKey,
  nowMs,
  characters,
  onPressOccurrence,
  onCreate,
  partyTime,
  menuOpened,
}: {
  readonly faq: FaqSheetContent | null
  /** 저장해 둔 보기. 아직 못 읽었으면 `null` 이고 보기 자리를 비운다 */
  readonly view: PartyScheduleView | null
  readonly onSelectView: (view: PartyScheduleView) => void
  readonly stepper: PartyWeekStepper
  /** 보는 주의 일곱 줄(목 → 수) */
  readonly timeline: readonly TimelineDay[]
  /** 스케줄이 있는 날만 모은 목록 */
  readonly agenda: readonly AgendaDay[]
  readonly todayKey: string
  readonly nowMs: number
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly onPressOccurrence: (occurrence: PartyAppointmentOccurrence) => void
  readonly onCreate: (kind: PartyAppointmentCreateKind) => void
  /** ＋ 왼쪽의 파티 시간 정하기 버튼(`PartyTimeButton`) 자리. 등록한 파티가 없으면 비운다 */
  readonly partyTime?: ReactNode
  /** ＋ 메뉴를 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly menuOpened?: boolean
}) {
  const phone = useFrame() === 'phone'
  const agendaRef = useRef<HTMLDivElement>(null)
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null)
  useEffect(() => {
    if (highlightedKey === null) return
    const timer = setTimeout(() => setHighlightedKey(null), HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  }, [highlightedKey])

  function goToCard(key: string): void {
    const card = agendaRef.current?.querySelector(`[data-occurrence-key="${CSS.escape(key)}"]`)
    if (card === null || card === undefined) return
    card.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setHighlightedKey(key)
  }

  const empty = timeline.every((day) => startedOn(day).length === 0)

  const actions = (
    <>
      {view === null ? null : <Segment label="보기" size="lg" options={VIEWS} selected={view} onSelect={onSelectView} labelOf={(value) => VIEW_LABELS[value]} />}
      {partyTime}
      <AddMenu label="스케줄 추가" items={CREATE_ITEMS} onSelect={onCreate} opened={menuOpened} />
    </>
  )

  return (
    <div className={`flex flex-col phone:gap-4 phone:px-4 ${view === 'board' ? 'gap-5' : 'gap-4'}`}>
      {phone ? (
        <div className="flex flex-col gap-3">
          <PageTitleRow title="파티 스케줄" faq={faq} />
          <div className="flex items-center justify-end gap-2.5">{actions}</div>
        </div>
      ) : (
        <PageTitleRow title="파티 스케줄" faq={faq}>
          {actions}
        </PageTitleRow>
      )}
      <div className="flex phone:justify-center">
        <PeriodStepper {...stepper} />
      </div>
      {view === 'list' ? (
        <>
          <ScheduleTimeline days={timeline} todayKey={todayKey} onPressSegment={goToCard} />
          {agenda.length === 0 ? (
            <Empty weekLabel={stepper.primary} />
          ) : (
            <div ref={agendaRef} className="flex flex-col gap-[22px] pt-2.5">
              {agenda.map((day) => (
                <section key={day.dateKey} className="flex flex-col gap-2.5">
                  <DayHeader dateKey={day.dateKey} />
                  {day.occurrences.map((occurrence) => {
                    const key = occurrenceKeyOf(occurrence)
                    return (
                      // 막대를 눌러 내려올 때 카드 위에 조금 여백을 남긴다.
                      <div key={key} data-occurrence-key={key} className="scroll-mt-3">
                        <OccurrenceCard
                          occurrence={occurrence}
                          characters={characters}
                          nowMs={nowMs}
                          todayKey={todayKey}
                          variant="list"
                          highlighted={highlightedKey === key}
                          onClick={() => onPressOccurrence(occurrence)}
                        />
                      </div>
                    )
                  })}
                </section>
              ))}
            </div>
          )}
        </>
      ) : null}
      {view === 'board' ? (
        empty ? (
          <Empty weekLabel={stepper.primary} />
        ) : (
          <AppointmentBoard days={timeline} todayKey={todayKey} nowMs={nowMs} characters={characters} onPressOccurrence={onPressOccurrence} />
        )
      ) : null}
    </div>
  )
}
