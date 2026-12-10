'use client'

import { orderByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { isPicked, scheduledBossKeys, togglePick } from '@maple-routine/core/features/party-appointments/boss-picker'
import {
  canSave,
  dateInWeek,
  durationOf,
  formatLead,
  initialDraft,
  newAppointmentId,
  nextOccurrenceDateKey,
  toAppointment,
  weekdayOf,
  withStart,
  type AppointmentDraft,
} from '@maple-routine/core/features/party-appointments/draft'
import { applyDelete, applyEdit, draftFromOccurrence, isPastWeek, repeatWeekdayOf } from '@maple-routine/core/features/party-appointments/edit'
import { withHiddenBosses } from '@maple-routine/core/features/party-appointments/hidden-bosses'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { savePartyAppointments, type PartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointment, PartyAppointmentBoss, PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { AlertTriangle, Bell, Repeat, type LucideIcon } from 'lucide-react'
import { useId, useMemo, useState, type ReactNode } from 'react'

import { useNowMs } from '../../lib/use-now'
import { Button } from '../atoms/Button'
import { CheckBox } from '../atoms/CheckBox'
import { IconBadge } from '../atoms/IconBadge'
import { IconButton } from '../atoms/IconButton'
import { ModalBackButton } from '../atoms/ModalBackButton'
import { MemoInput } from '../molecules/MemoInput'
import { PickerCharacterSelect } from '../molecules/PickerCharacterSelect'
import { AppointmentAlarmField } from './AppointmentAlarmField'
import { AppointmentBossList, type AppointmentCharacter } from './AppointmentBossList'
import { AppointmentTimeBand } from './AppointmentTimeBand'
import { BossPickerBody, BossPickerTray } from './BossPicker'
import { ModalFrame } from './ModalFrame'
import { NoticeModal } from './NoticeModal'

/** 상세로 열 때 누른 회차와 그 회차가 든 리셋 주 */
export interface AppointmentModalTarget {
  readonly occurrence: PartyAppointmentOccurrence
  readonly weekStart: string
}

type Step = 'view' | 'form' | 'bosses'

const MEMO_PLACEHOLDER = '파티 방 번호나 준비할 것'

/** 창이 쓰는 지금이 도는 간격. 창은 연 순간의 지금 하나만 쓴다 */
const NOW_TICK_MS = 60_000

/** 창 머리. 폼 · 보스 단계는 제목 바로 앞에 `‹` 가 선다 */
function Header({ title, titleId, onBack, onClose }: { readonly title: string; readonly titleId: string; readonly onBack?: () => void; readonly onClose: () => void }) {
  return (
    <div className="flex items-center gap-1.5">
      {onBack === undefined ? null : <ModalBackButton onClick={onBack} />}
      <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
        {title}
      </h2>
      <IconButton label="닫기" icon="x" onClick={onClose} />
    </div>
  )
}

/** 상세의 알림 · 반복 타일. 켜져 있으면 주황 원과 굵은 값, 꺼져 있으면 회색 원과 흐린 값 */
function SummaryTile({ icon, label, value, on }: { readonly icon: LucideIcon; readonly label: string; readonly value: string; readonly on: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[12px] bg-field px-2.5 py-1.5">
      <IconBadge icon={icon} tone={on ? 'accent' : 'muted'} size={32} />
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-text-muted">{label}</span>
        <span className={`truncate text-sm ${on ? 'font-bold text-text' : 'text-text-subtle'}`}>{value}</span>
      </span>
    </div>
  )
}

/**
 * 파티 스케줄 창(720). 앱의 `AppointmentSheet` 를 넓힌 것이다. ＋ 메뉴의 항목(매주 반복 · 한 번만)을 고르면 추가 폼으로, 회차 카드를 누르면
 * 상세로 열린다. 상세는 폼의 읽기 모드이고 바닥의 `수정` 을 누르면 같은 창이 수정 폼이 된다. 반복 스케줄이면 저장 위에 `이 주만 적용하기` 가
 * 선다. 지난 주 스케줄은 읽기만 한다.
 *
 * `보스 추가` 는 같은 창 안에서 단계를 바꾼다. 창의 크기와 자리는 단계가 바뀌어도 그대로다. `n개 추가` 로 돌아오면 고른 목록이 폼의 보스
 * 목록이 된다.
 *
 * 웹은 알림을 울리지 않는다(알림은 같은 계정으로 동기화된 휴대폰이 울린다). 그래서 알림 체크 상자를 켤 때나 저장할 때 기기 권한 · 알림
 * 스위치를 묻지 않는다.
 *
 * 약속 목록과 보스 고르기 원천은 배선이 읽어 넘긴다. 지금은 `useNowMs` 로 읽는다.
 *
 * @example <AppointmentModal target={{ occurrence, weekStart }} party={party} pickerSource={source} characters={characters} onClose={close} />
 */
export function AppointmentModal({
  target,
  repeats = false,
  initialDraft: draftPatch,
  party,
  pickerSource: source,
  characters,
  onClose,
}: {
  /** 없으면 추가, 있으면 그 회차의 상세로 연다 */
  readonly target?: AppointmentModalTarget
  /** 추가할 때 고른 ＋ 메뉴의 항목. 매주 반복이면 true */
  readonly repeats?: boolean
  /** 추가 폼의 기본 값 위에 덧씌울 처음 값 */
  readonly initialDraft?: Partial<AppointmentDraft>
  /** 약속 목록. 화면에 보이는 것 · 저장된 그대로 · 숨길 캐릭터 */
  readonly party: Pick<PartyAppointments, 'appointments' | 'stored' | 'hidden'>
  /** 보스 추가 단계의 캐릭터 · 보스 묶음 */
  readonly pickerSource: BossPickerSource
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly onClose: () => void
}) {
  const titleId = useId()
  const { appointments, stored, hidden } = party
  const nowMs = useNowMs(NOW_TICK_MS)
  const [now] = useState(() => new Date(nowMs))
  const [draft, setDraft] = useState<AppointmentDraft>(() =>
    target === undefined ? { ...initialDraft(now, repeats), ...draftPatch } : draftFromOccurrence(target.occurrence),
  )
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState<Step>(target === undefined ? 'form' : 'view')
  const [thisWeekOnly, setThisWeekOnly] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [pickerOcid, setPickerOcid] = useState(() => source.initialOcid)
  const [picked, setPicked] = useState<PartyAppointmentBoss[]>([])
  const sections = useMemo(() => source.sectionsOf(pickerOcid), [source, pickerOcid])

  const todayKey = getCurrentKstDateKey(now)
  const editing = target !== undefined
  const schedule = target?.occurrence.appointment.schedule
  const repeating = schedule?.type === 'weekly'
  const past = target !== undefined && isPastWeek(target.weekStart, todayKey)
  // 반복 스케줄은 날짜 대신 요일을 고른다. 이 주만 적용하기는 그 주 한 회차를 옮기는 것이라 날짜다.
  const byWeekday = draft.repeats && !(editing && thisWeekOnly)
  const savable = canSave(draft) && !saving
  const startDate = new Date(`${draft.startDateKey}T00:00:00Z`)
  // 상세와 `이 주만 적용하기` 는 반복 요일을 안 바꾼다. 옮긴 회차의 날짜가 아니라 스케줄의 요일을 적는다.
  const repeatWeekday = WEEKDAY_LABELS[repeatWeekdayOf(draft, schedule, step === 'view' || thisWeekOnly)]

  function update(patch: Partial<AppointmentDraft>): void {
    setDraft((current) => ({ ...current, ...patch }))
  }

  /**
   * 화면의 스케줄에 해당하는 저장된 그대로의 스케줄. 화면의 스케줄은 숨은 보스를 뺀 것이라, 그대로 저장하면 숨은 보스가 서버와 키가
   * 멀쩡한 다른 기기에서까지 지워진다.
   */
  function storedOf(appointment: PartyAppointment): PartyAppointment {
    return stored.find((one) => one.id === appointment.id) ?? appointment
  }

  /** 요일에서 낸 시작 날짜. 추가는 다음 회차, 앞으로 모두 수정은 그 주 안의 그 요일이다 */
  function dateForWeekday(weekday: number, startMinutes: number): string {
    return target === undefined ? nextOccurrenceDateKey(weekday, startMinutes, new Date()) : dateInWeek(target.weekStart, weekday)
  }

  async function submit(): Promise<void> {
    if (!savable) return
    setSaving(true)
    try {
      const id = newAppointmentId()
      if (target === undefined) {
        await savePartyAppointments([...stored, toAppointment(draft, id)])
      } else {
        const original = storedOf(target.occurrence.appointment)
        const kept = withHiddenBosses(draft, original, target.weekStart, hidden)
        await savePartyAppointments(applyEdit(stored, original, target.weekStart, kept, { thisWeekOnly: repeating && thisWeekOnly, newId: id }))
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function remove(): Promise<void> {
    if (target === undefined) return
    setConfirmingDelete(false)
    await savePartyAppointments(applyDelete(stored, storedOf(target.occurrence.appointment), target.weekStart))
    onClose()
  }

  function openEdit(): void {
    if (target !== undefined && schedule?.type === 'weekly') {
      // 이 주만 고친 회차는 이 주만 적용하기를 켠 채 고친 날짜로 연다. 아니면 앞으로 모두이고 스케줄의 반복 요일에서 시작한다.
      const overridden = target.occurrence.appointment.exceptions[target.weekStart] !== undefined
      setThisWeekOnly(overridden)
      update({ startDateKey: overridden ? target.occurrence.dateKey : dateInWeek(target.weekStart, schedule.weekday) })
    }
    setStep('form')
  }

  function backToView(): void {
    // 고치던 값은 버린다. 상세는 저장된 회차를 보여 준다.
    if (target !== undefined) setDraft(draftFromOccurrence(target.occurrence))
    setThisWeekOnly(false)
    setStep('view')
  }

  function toggleThisWeekOnly(): void {
    // 켜면 그 회차의 날짜, 끄면 그 주 안의 반복 요일로 돌아간다.
    if (target !== undefined && schedule?.type === 'weekly') {
      update({ startDateKey: thisWeekOnly ? dateInWeek(target.weekStart, schedule.weekday) : target.occurrence.dateKey })
    }
    setThisWeekOnly(!thisWeekOnly)
  }

  const addTitle = draft.repeats ? '반복 스케줄 추가' : '스케줄 추가'
  let content: ReactNode
  if (step === 'bosses') {
    // 보스 추가 단계에서만 센다. 다른 단계에서는 타일이 없다.
    const registered = scheduledBossKeys({
      appointments,
      ocid: pickerOcid,
      dateKey: draft.startDateKey,
      excludeId: target?.occurrence.appointment.id,
    })
    content = (
      <>
        <div className="flex min-h-0 flex-1 flex-col gap-[13px] overflow-y-auto px-[22px] pt-[22px] pb-4">
          <Header title="보스 추가" titleId={titleId} onBack={() => setStep('form')} onClose={onClose} />
          <BossPickerBody
            character={<PickerCharacterSelect characters={source.characters} ocid={pickerOcid} onSelect={setPickerOcid} />}
            groups={[
              { key: 'party', label: '파티', tiles: sections.party },
              { key: 'scheduler', label: '스케줄러', tiles: sections.scheduler },
              { key: 'all', label: '모든 보스', tiles: sections.all, onlyWithAll: true },
            ]}
            isSelected={(tile) => isPicked(picked, pickerOcid, tile.bossKey)}
            isRegistered={(tile) => registered.has(tile.bossKey)}
            onPressTile={(tile) => setPicked((current) => togglePick(current, pickerOcid, tile))}
          />
        </div>
        <BossPickerTray
          picked={picked}
          characters={characters}
          onChange={setPicked}
          onConfirm={() => {
            // 저장되는 한 줄은 캐릭터 묶음 차례다. 화면과 알림 문구가 같은 차례를 본다.
            update({ bosses: orderByCharacter(picked) })
            setStep('form')
          }}
        />
      </>
    )
  } else if (step === 'view') {
    content = (
      <>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pt-[22px]">
          <Header title="스케줄" titleId={titleId} onClose={onClose} />
          <AppointmentTimeBand
            todayKey={todayKey}
            startDateKey={draft.startDateKey}
            startMinutes={draft.startMinutes}
            endMinutes={draft.endMinutes}
            endInvalid={false}
            readOnly
            muted={past}
            onChangeStart={() => undefined}
            onChangeEnd={() => undefined}
          />
          <AppointmentBossList readOnly bosses={draft.bosses} characters={characters} onChange={() => undefined} onAdd={() => undefined} />
          <div className="flex gap-1.5">
            <SummaryTile icon={Bell} label="알림" value={draft.alarmOn ? formatLead(draft.leadMinutes) : '없음'} on={draft.alarmOn} />
            <SummaryTile icon={Repeat} label="반복" value={draft.repeats ? `매주 ${repeatWeekday}요일` : '한 번만'} on={draft.repeats} />
          </div>
          <MemoInput readOnly value={draft.memo} placeholder={MEMO_PLACEHOLDER} />
        </div>
        <div className="flex shrink-0 flex-col gap-[3px] px-[22px] pt-4 pb-[22px]">
          {past ? (
            <p className="py-2 text-center text-xs text-text-muted">지난 주 스케줄은 볼 수만 있어요</p>
          ) : (
            <>
              <Button variant="primary" onClick={openEdit} className="w-full">
                수정
              </Button>
              <Button variant="danger" onClick={() => setConfirmingDelete(true)} className="w-full">
                삭제
              </Button>
            </>
          )}
        </div>
      </>
    )
  } else {
    content = (
      <>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pt-[22px] pb-1">
          <Header title={editing ? '스케줄 수정' : addTitle} titleId={titleId} onBack={editing ? backToView : undefined} onClose={onClose} />
          <AppointmentTimeBand
            todayKey={todayKey}
            startDateKey={draft.startDateKey}
            startMinutes={draft.startMinutes}
            endMinutes={draft.endMinutes}
            endInvalid={durationOf(draft) <= 0}
            onChangeStart={(dateKey, minutes) => {
              // 반복 추가는 시작 시각이 바뀌면 다음 회차가 이번 주인지 다음 주인지 다시 센다.
              const startDateKey = byWeekday ? dateForWeekday(weekdayOf(dateKey), minutes) : dateKey
              // 시각을 바꾸면 종료는 늘 시작 + 30분이다. 날짜만 바꾸면 종료는 그대로 둔다.
              setDraft((current) => (minutes === current.startMinutes ? { ...current, startDateKey } : withStart(current, startDateKey, minutes)))
            }}
            onChangeEnd={(minutes) => update({ endMinutes: minutes })}
            onChangeWeekday={byWeekday ? (weekday) => update({ startDateKey: dateForWeekday(weekday, draft.startMinutes) }) : undefined}
          />
          <AppointmentBossList
            bosses={draft.bosses}
            characters={characters}
            onChange={(bosses) => update({ bosses })}
            onAdd={() => {
              setPicked([...draft.bosses])
              setStep('bosses')
            }}
          />
          <AppointmentAlarmField
            alarmOn={draft.alarmOn}
            leadMinutes={draft.leadMinutes}
            onToggle={(alarmOn) => update({ alarmOn })}
            onChangeLead={(leadMinutes) => update({ leadMinutes })}
          />
          <MemoInput value={draft.memo} placeholder={MEMO_PLACEHOLDER} onChange={(memo) => update({ memo })} />
        </div>
        <div className="flex shrink-0 flex-col gap-3 px-[22px] pt-4 pb-[22px]">
          {editing && repeating ? (
            // 끄면 이 주부터 앞으로 모두, 켜면 이 주 회차만 바뀐다.
            <button
              type="button"
              role="checkbox"
              aria-checked={thisWeekOnly}
              onClick={toggleThisWeekOnly}
              className="flex items-center gap-2 self-start"
            >
              <CheckBox checked={thisWeekOnly} />
              <span className="text-sm font-bold text-text">이 주만 적용하기</span>
              <span className="text-xs text-text-muted tabular-nums">
                {startDate.getUTCMonth() + 1}/{startDate.getUTCDate()} ({WEEKDAY_LABELS[startDate.getUTCDay()]})
              </span>
            </button>
          ) : null}
          <Button variant="primary" disabled={!canSave(draft)} busy={saving} onClick={() => void submit()} className="w-full">
            저장
          </Button>
        </div>
      </>
    )
  }

  return (
    <>
      <ModalFrame width={720} labelledBy={titleId} onClose={onClose} className="h-[82dvh] overflow-hidden rounded-[28px]">
        {content}
      </ModalFrame>
      {confirmingDelete ? (
        <NoticeModal
          icon={AlertTriangle}
          tone="rise"
          title={repeating ? '반복 스케줄을 삭제할까요?' : '스케줄을 삭제할까요?'}
          description={
            repeating ? `이번 주부터 매주 ${repeatWeekday}요일 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.` : '삭제한 스케줄은 되돌릴 수 없어요.'
          }
          // 되돌릴 수 없는 동작이라 주 버튼이 취소다. 삭제는 아래 빨간 글자.
          action={{ label: '취소', onClick: () => setConfirmingDelete(false) }}
          secondary={{ label: repeating ? '이번 주부터 삭제' : '삭제', danger: true, onClick: () => void remove() }}
          onClose={() => setConfirmingDelete(false)}
        />
      ) : null}
    </>
  )
}
