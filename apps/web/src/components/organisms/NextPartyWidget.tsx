'use client'

import { formatLead } from '@maple-routine/core/features/party-appointments/draft'
import { usePartyAppointmentOpenStore, type PartyAppointmentCreateKind } from '@maple-routine/core/features/party-appointments/open-request'
import { dDayLabelOf, whenLabelOf } from '@maple-routine/core/features/today/next-party'
import type { NextPartyView, UndecidedPartyView } from '@maple-routine/core/features/today/view-model'
import { Bell, CalendarPlus, ChevronRight, Repeat, StickyNote, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

import type { FrameKind } from '../../frame/frame-boot'
import { useFrame } from '../../frame/use-frame'
import { IconBadge } from '../atoms/IconBadge'
import { MID_TODAY_GROUP_COLUMNS, OccurrenceGroup } from '../molecules/OccurrenceGroup'
import { PartyTimeRow } from '../molecules/PartyTimeRow'
import { WidgetPanel } from '../molecules/WidgetPanel'

const APPOINTMENTS_PATH = '/appointments'

const CREATE_KINDS: readonly { kind: PartyAppointmentCreateKind; label: string; description: string; icon: LucideIcon }[] = [
  { kind: 'weekly', label: '매주 반복', description: '고정 파티 등록', icon: Repeat },
  { kind: 'once', label: '한 번만', description: '일회성 파티 등록', icon: CalendarPlus },
]

function Memo({ memo }: { readonly memo: string }) {
  return (
    <div className="flex flex-col gap-[5px] rounded-2xl bg-field px-[11px] py-2.5">
      <span className="flex items-center gap-1 text-xs font-bold text-text-muted">
        <StickyNote size={14} strokeWidth={2} aria-hidden="true" />
        메모
      </span>
      <p className="line-clamp-2 text-xs break-words text-text">{memo}</p>
    </div>
  )
}

/** 회차 하나. 왼쪽(220)에 D-day 와 날짜 또는 남은 시간 · 메모, 오른쪽에 시각 줄과 캐릭터 칸이다. 누르면 파티 스케줄에서 그 회차를 연다 */
function SideOccurrence({ occurrence, nowMs }: { readonly occurrence: NextPartyView; readonly nowMs: number }) {
  return (
    <Link
      href={APPOINTMENTS_PATH}
      aria-label={`${occurrence.timeKst} 파티 스케줄 상세`}
      onClick={() => usePartyAppointmentOpenStore.getState().open({ appointmentId: occurrence.appointmentId, dateKey: occurrence.dateKey })}
      className="flex gap-4 rounded-2xl"
    >
      <div className="flex w-[220px] shrink-0 flex-col gap-[5px]">
        <span className="text-2xl font-bold text-text tabular-nums">{dDayLabelOf(occurrence, nowMs)}</span>
        <span className="text-base font-bold text-accent-ink tabular-nums">{whenLabelOf(occurrence, nowMs)}</span>
        {occurrence.memo === undefined ? null : <Memo memo={occurrence.memo} />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex items-center gap-[11px]">
          <TimeLine occurrence={occurrence} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {occurrence.groups.map((group) => (
            <OccurrenceGroup key={group.ocid} name={group.name} imageUrl={group.imageUrl} worldKey={group.worldKey} bosses={group.bosses} />
          ))}
        </div>
      </div>
    </Link>
  )
}

/** 시각 · 알림 · 반복. 넓은 폭은 오른쪽 칸의 첫 줄이고, 좁음 · 중간 폭은 D-day 줄에 잇는다 */
function TimeLine({ occurrence }: { readonly occurrence: NextPartyView }) {
  return (
    <>
      <span className="text-sm font-bold text-text tabular-nums">{`${occurrence.timeKst} ~ ${occurrence.endClock}`}</span>
      {occurrence.leadMinutes === null ? null : (
        <span className="flex items-center gap-1 self-center text-xs font-bold text-accent-ink">
          <Bell size={16} strokeWidth={2} aria-hidden="true" />
          {formatLead(occurrence.leadMinutes)}
        </span>
      )}
      {occurrence.repeats ? (
        <span className="flex items-center gap-1 self-center text-xs text-text-muted">
          <Repeat size={16} strokeWidth={2} aria-hidden="true" />
          매주
        </span>
      ) : null}
    </>
  )
}

/**
 * 좁음 · 중간 폭의 회차 하나. 판이 좁아 왼쪽 220 칸을 두지 않고 D-day · 날짜 또는 남은 시간 · 시각 · 알림 · 반복을 위 한 줄에, 메모와
 * 캐릭터 칸을 그 아래에 놓는다. 좁은 폭은 시각 줄을 D-day 아래 줄로 내리고 캐릭터 칸을 둘씩 놓는다
 */
function StackedOccurrence({ occurrence, nowMs, phone }: { readonly occurrence: NextPartyView; readonly nowMs: number; readonly phone: boolean }) {
  return (
    <Link
      href={APPOINTMENTS_PATH}
      aria-label={`${occurrence.timeKst} 파티 스케줄 상세`}
      onClick={() => usePartyAppointmentOpenStore.getState().open({ appointmentId: occurrence.appointmentId, dateKey: occurrence.dateKey })}
      className="flex flex-col gap-2.5 rounded-2xl"
    >
      <div className="flex flex-wrap items-baseline gap-x-[11px] gap-y-1">
        <span className="text-2xl font-bold text-text tabular-nums">{dDayLabelOf(occurrence, nowMs)}</span>
        <span className="text-base font-bold text-accent-ink tabular-nums">{whenLabelOf(occurrence, nowMs)}</span>
        {phone ? <span aria-hidden="true" className="basis-full" /> : <span aria-hidden="true" className="w-2" />}
        <TimeLine occurrence={occurrence} />
      </div>
      {occurrence.memo === undefined ? null : <Memo memo={occurrence.memo} />}
      <div className="flex flex-wrap gap-1.5">
        {occurrence.groups.map((group) => (
          <OccurrenceGroup
            key={group.ocid}
            name={group.name}
            imageUrl={group.imageUrl}
            worldKey={group.worldKey}
            bosses={group.bosses}
            fit={phone ? 'pair' : MID_TODAY_GROUP_COLUMNS}
          />
        ))}
      </div>
    </Link>
  )
}

/** 폭 구간에 맞는 회차 하나 */
function Occurrence({ occurrence, nowMs, frame }: { readonly occurrence: NextPartyView; readonly nowMs: number; readonly frame: FrameKind }) {
  if (frame === 'wide') return <SideOccurrence occurrence={occurrence} nowMs={nowMs} />
  return <StackedOccurrence occurrence={occurrence} nowMs={nowMs} phone={frame === 'phone'} />
}

/** 한 열이면 줄 하나가 판을 다 써서 보스 이름과 `시간 정하기` 사이가 멀어지고, 중간 폭에서 세 열이면 이름 칸이 거의 남지 않음 */
const UNDECIDED_COLUMNS: Record<FrameKind, string> = {
  wide: 'grid grid-cols-3 gap-1.5',
  mid: 'grid grid-cols-2 gap-1.5',
  phone: 'flex flex-col gap-1.5',
}

/** 이번 주 시간을 정하지 않은 파티의 줄. 누르면 파티 스케줄에서 파티 시간 정하기 창 위에 그 파티의 시간 정하기 창을 연다 */
function UndecidedParties({ parties, frame }: { readonly parties: readonly UndecidedPartyView[]; readonly frame: FrameKind }) {
  if (parties.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-text-muted">시간 미정</span>
      <div className={UNDECIDED_COLUMNS[frame]}>
        {parties.map(({ party, characterNames }) => (
          <PartyTimeRow
            key={party.id}
            party={party}
            characterNames={characterNames}
            occurrence={null}
            href={APPOINTMENTS_PATH}
            onClick={() => usePartyAppointmentOpenStore.getState().openPartyTime(party.id)}
          />
        ))}
      </div>
    </div>
  )
}

/** 그릴 회차가 없을 때의 등록 칸 둘. 누르면 파티 스케줄에서 그 종류의 등록 창을 연다 */
function CreateCells() {
  return (
    <div className="flex gap-1.5">
      {CREATE_KINDS.map(({ kind, label, description, icon }) => (
        <Link
          key={kind}
          href={APPOINTMENTS_PATH}
          aria-label={`${label} 파티 스케줄 등록`}
          onClick={() => usePartyAppointmentOpenStore.getState().openCreate(kind)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-field p-2.5 hover:bg-hover"
        >
          <IconBadge icon={icon} tone="accent" size={32} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-semibold text-text">{label}</span>
            <span className="truncate text-11 text-text-muted">{description}</span>
          </span>
        </Link>
      ))}
    </div>
  )
}

/**
 * 다음 파티 스케줄. 그릴 회차(`shownOccurrences`)를 시작 순으로 위아래로 쌓는다. 회차가 없으면 `매주 반복` · `한 번만` 등록 칸 둘이다.
 * 이번 주 시간을 정하지 않은 파티가 있으면 그 아래에 파티 줄을 둔다. 파티는 요일과 시각이 없어 회차로 서지 않으므로 이 줄로만 보인다.
 * 제목 줄의 `파티 스케줄` · 회차 · 등록 칸 · 파티 줄 모두 파티 스케줄로 간다.
 *
 * @example <NextPartyWidget occurrences={shownOccurrences(view.nextParty, nowMs)} undecided={view.undecidedParties} nowMs={nowMs} />
 */
export function NextPartyWidget({
  occurrences,
  undecided,
  nowMs,
}: {
  /** 그릴 회차(`shownOccurrences`). 비면 등록 칸이다 */
  readonly occurrences: readonly NextPartyView[]
  /** 이번 주 시간을 정하지 않은 파티 */
  readonly undecided: readonly UndecidedPartyView[]
  /** D-day 와 남은 시간을 재는 지금. 부르는 쪽이 1분마다 바꾼다 */
  readonly nowMs: number
}) {
  const frame = useFrame()
  return (
    <WidgetPanel
      title="다음 파티 스케줄"
      trailing={
        occurrences.length === 0 ? (
          <span className="text-xs text-text-muted">예정된 파티가 없습니다</span>
        ) : (
          <Link href={APPOINTMENTS_PATH} className="flex items-center text-xs text-text-muted hover:text-text">
            파티 스케줄
            <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
          </Link>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {occurrences.length === 0 ? (
          <CreateCells />
        ) : (
          <div className="flex flex-col gap-[22px]">
            {occurrences.map((occurrence) => (
              <Occurrence key={`${occurrence.appointmentId}:${occurrence.dateKey}`} occurrence={occurrence} nowMs={nowMs} frame={frame} />
            ))}
          </div>
        )}
        <UndecidedParties parties={undecided} frame={frame} />
      </div>
    </WidgetPanel>
  )
}
