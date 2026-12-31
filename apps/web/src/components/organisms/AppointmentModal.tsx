'use client'

import { orderByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { pickedDifficultyOf, scheduledBossKeys, togglePick } from '@maple-routine/core/features/party-appointments/boss-picker'
import {
  canSave,
  dateInWeek,
  durationOf,
  formatLead,
  initialDraft,
  newAppointmentId,
  nextOccurrenceDateKey,
  weekdayOf,
  withChosenStart,
  withDay,
  type AppointmentDraft,
} from '@maple-routine/core/features/party-appointments/draft'
import { applyDelete, draftFromOccurrence, isPastWeek, repeatWeekdayOf } from '@maple-routine/core/features/party-appointments/edit'
import {
  applyPartyDelete,
  draftOfParty,
  partyOfAppointment,
  type PartyBook,
  type PartyRow,
} from '@maple-routine/core/features/party-appointments/parties'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { removePartySchedule, savePartySchedule, type Parties, type PartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { applyScheduleForm, storedOf, type ScheduleForm } from '@maple-routine/core/features/party-appointments/save-form'
import { WEEKDAY_LABELS, resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointmentBoss, PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { AlertTriangle, Bell, Repeat, type LucideIcon } from 'lucide-react'
import { useId, useMemo, useState, type ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useNowMs } from '../../lib/use-now'
import { BottomDock } from '../atoms/BottomDock'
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
import { PageTitleRow } from './PageTitleRow'

/** 상세로 열 때 누른 회차와 그 회차가 든 리셋 주 */
export interface AppointmentModalTarget {
  readonly occurrence: PartyAppointmentOccurrence
  readonly weekStart: string
}

/** 시간 정하기로 열 때 누른 파티와 보고 있는 리셋 주 */
export interface AppointmentModalParty extends PartyRow {
  readonly weekStart: string
}

/** `time` 은 시간 정하기, `form` 은 추가 · 수정 · 파티 수정이다 */
type Step = 'view' | 'time' | 'form' | 'bosses'

const MEMO_PLACEHOLDER = '파티 방 번호나 준비할 것'

/** 창이 쓰는 지금이 도는 간격. 창은 연 순간의 지금 하나만 쓴다 */
const NOW_TICK_MS = 60_000

/** 단계마다의 머리. 창은 오른쪽 끝에 닫기가 있고 폼 · 보스 단계의 제목 앞에 `‹` 가 선다. 페이지는 닫기 없이 늘 뒤로 단추가 있고, 첫 단계의 뒤로가 닫기다 */
function Header({
  title,
  titleId,
  page,
  onBack,
  onClose,
}: {
  readonly title: string
  readonly titleId: string
  readonly page: boolean
  readonly onBack?: () => void
  readonly onClose: () => void
}) {
  if (page) return <PageTitleRow title={title} faq={null} onBack={onBack ?? onClose} />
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

/** 단계마다의 바닥 버튼 자리. 페이지에서는 화면 아래에 붙는다 */
function Footer({ page, className, children }: { readonly page: boolean; readonly className: string; readonly children: ReactNode }) {
  if (page) return <BottomDock className={`bg-bg ${className}`}>{children}</BottomDock>
  return <div className={`flex shrink-0 flex-col px-[22px] pt-4 pb-[22px] ${className}`}>{children}</div>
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
 * 매주 시간을 정하는 파티는 시간 정하기 단계로 열린다(`timeTarget`). 파티에서 정한 스케줄을 목록에서 열면 상세가 먼저고, `수정` 이 시간
 * 정하기를 연다. `파티 수정` 은 `매주 시간 정하기` 를 켠 수정 폼이고, 매주 반복의 폼에서도 같은 체크 상자로 서로 바꾼다. 시간 정하기
 * 맨 위의 같은 체크 상자를 끄면 체크를 끈 수정 폼으로 넘어간다.
 *
 * `보스 추가` 는 같은 창 안에서 단계를 바꾼다. 창의 크기와 자리는 단계가 바뀌어도 그대로다. `n개 추가` 로 돌아오면 고른 목록이 폼의 보스
 * 목록이 된다.
 *
 * 웹은 알림을 울리지 않는다(알림은 같은 계정으로 동기화된 휴대폰이 울린다). 그래서 알림 체크 상자를 켤 때나 저장할 때 기기 권한 · 알림
 * 스위치를 묻지 않는다.
 *
 * 좁은 폭에서는 창이 아니라 본문 자리에 서는 페이지다. 적던 값과 단계는 이 부품이 들고 있어 폭이 바뀌어 창과 페이지가 바뀌어도 남는다. 본문을
 * 숨기고 방문 기록을 더하는 것은 배선이 한다.
 *
 * 약속 · 파티 목록과 보스 고르기 원천은 배선이 읽어 넘긴다. 지금은 `useNowMs` 로 읽는다.
 *
 * @example <AppointmentModal target={{ occurrence, weekStart }} party={party} pickerSource={source} characters={characters} onClose={close} />
 */
export function AppointmentModal({
  target,
  timeTarget,
  repeats = false,
  initialDraft: draftPatch,
  initialStep = 'form',
  pickedOpened,
  party,
  pickerSource: source,
  characters,
  onChangeStep,
  onClose,
}: {
  /** 없으면 추가, 있으면 그 회차의 상세로 연다 */
  readonly target?: AppointmentModalTarget
  /** 있으면 그 파티의 시간 정하기로 연다 */
  readonly timeTarget?: AppointmentModalParty
  /** 추가할 때 고른 ＋ 메뉴의 항목. 매주 반복이면 true */
  readonly repeats?: boolean
  /** 추가 폼의 기본 값 위에 덧씌울 처음 값 */
  readonly initialDraft?: Partial<AppointmentDraft>
  /** 추가 창이 처음 서는 단계. 보스 고르기로 열면 처음 값의 보스가 골라져 있다. 튜토리얼의 데모 화면이 준다 */
  readonly initialStep?: 'form' | 'bosses'
  /** 보스 추가 단계에서 고른 첫 보스의 난이도 캡슐을 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly pickedOpened?: boolean
  /** 약속과 파티. 화면에 보이는 것 · 저장된 그대로 · 숨길 캐릭터 */
  readonly party: Pick<PartyAppointments, 'appointments' | 'stored' | 'hidden'> & Pick<Parties, 'parties' | 'storedParties'>
  /** 보스 추가 단계의 캐릭터 · 보스 묶음 */
  readonly pickerSource: BossPickerSource
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  /** 단계를 바꿀 때 */
  readonly onChangeStep?: () => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  const page = useFrame() === 'phone'
  const { appointments, stored, hidden, parties, storedParties } = party
  const nowMs = useNowMs(NOW_TICK_MS)
  const [now] = useState(() => new Date(nowMs))
  const [draft, setDraft] = useState<AppointmentDraft>(() =>
    timeTarget !== undefined
      ? draftOfParty(timeTarget.party, timeTarget.occurrence, now)
      : target === undefined
        ? { ...initialDraft(now, repeats), ...draftPatch }
        : draftFromOccurrence(target.occurrence),
  )
  const [saving, setSaving] = useState(false)
  const [step, showStep] = useState<Step>(timeTarget !== undefined ? 'time' : target === undefined ? initialStep : 'view')
  const [thisWeekOnly, setThisWeekOnly] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  /** 삭제의 서버 답을 기다리는 중. 확인 창이 그동안 열려 있다 */
  const [removing, setRemoving] = useState(false)
  const [pickerOcid, setPickerOcid] = useState(() => source.initialOcid)
  const [picked, setPicked] = useState<PartyAppointmentBoss[]>(() => [...(draftPatch?.bosses ?? [])])
  const sections = useMemo(() => source.sectionsOf(pickerOcid), [source, pickerOcid])

  const todayKey = getCurrentKstDateKey(now)
  const book: PartyBook = { parties: storedParties, appointments: stored }
  /** 고치고 있는 파티. 목록에서 연 회차가 파티에서 정한 것이어도 같다 */
  const linked = timeTarget ?? linkedPartyOf(target)
  const editing = target !== undefined || linked !== null
  const schedule = target?.occurrence.appointment.schedule
  const repeating = schedule?.type === 'weekly'
  const past = target !== undefined && isPastWeek(target.weekStart, todayKey)
  // 반복 스케줄은 날짜 대신 요일을 고른다. 이 주만 적용하기는 그 주 한 회차를 옮기는 것이라 날짜다.
  const byWeekday = (step === 'time' || draft.repeats) && !(editing && thisWeekOnly)
  const timeEachWeek = draft.timeEachWeek === true
  const savable = canSave(draft) && !saving
  const startDate = new Date(`${draft.startDateKey}T00:00:00Z`)
  // 상세와 `이 주만 적용하기` 는 반복 요일을 안 바꾼다. 옮긴 회차의 날짜가 아니라 스케줄의 요일을 적는다.
  const repeatWeekday = WEEKDAY_LABELS[repeatWeekdayOf(draft, schedule, step === 'view' || thisWeekOnly)]

  function setStep(next: Step): void {
    showStep(next)
    onChangeStep?.()
  }

  function update(patch: Partial<AppointmentDraft>): void {
    setDraft((current) => ({ ...current, ...patch }))
  }

  function linkedPartyOf(opened: AppointmentModalTarget | undefined): AppointmentModalParty | null {
    if (opened === undefined) return null
    const found = partyOfAppointment(opened.occurrence.appointment, parties)
    return found === null ? null : { party: found, occurrence: opened.occurrence, weekStart: opened.weekStart }
  }

  /** 요일에서 낸 시작 날짜. 추가와 파티 수정은 다음 회차, 시간 정하기와 앞으로 모두 수정은 그 주 안의 그 요일이다 */
  function dateForWeekday(weekday: number, startMinutes: number): string {
    if (linked !== null && step === 'time') return dateInWeek(linked.weekStart, weekday)
    return target === undefined || linked !== null ? nextOccurrenceDateKey(weekday, startMinutes, new Date()) : dateInWeek(target.weekStart, weekday)
  }

  function openedForm(): ScheduleForm {
    if (linked !== null) return { kind: step === 'time' ? 'time' : 'party', party: linked.party }
    if (target === undefined) return { kind: 'create' }
    return { kind: 'edit', appointment: target.occurrence.appointment, weekStart: target.weekStart, thisWeekOnly: repeating && thisWeekOnly }
  }

  /** 서버가 받은 뒤에 창을 닫는다. 받지 않았으면 고친 값을 둔 채 열어 둔다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다 */
  async function submit(): Promise<void> {
    if (!savable) return
    // 고친 값을 먼저 만든다. 만들다 던지면 버튼이 스피너인 채로 남는다.
    const next = applyScheduleForm(book, openedForm(), draft, { hidden, now: new Date(), newId: newAppointmentId })
    setSaving(true)
    const outcome = await savePartySchedule(next)
    setSaving(false)
    if (outcome !== 'failed') onClose()
  }

  /** 서버 답을 기다리는 동안에는 닫지 않는다. 닫고 다른 스케줄을 열면 늦게 끝난 저장이 그 창을 닫는다 */
  function close(): void {
    if (!saving && !removing) onClose()
  }

  /** 기다리는 동안에는 앞 단계로 돌아가지도 않는다. 돌아가면 고치던 값을 버려, 실패했을 때 친 값이 없다 */
  function back(to: () => void): () => void {
    return () => {
      if (!saving && !removing) to()
    }
  }

  /** 확인 창은 서버가 받은 뒤에 닫는다. 먼저 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다 */
  async function remove(): Promise<void> {
    const next =
      linked !== null
        ? applyPartyDelete(book, linked.party, resetWeekStartOf(getCurrentKstDateKey(new Date())))
        : target !== undefined
          ? { ...book, appointments: applyDelete(stored, storedOf(stored, target.occurrence.appointment), target.weekStart) }
          : null
    if (next !== null) {
      setRemoving(true)
      const outcome = await removePartySchedule(next)
      setRemoving(false)
      if (outcome === 'failed') return
    }
    setConfirmingDelete(false)
    onClose()
  }

  function openTime(): void {
    if (linked === null) return
    setDraft(draftOfParty(linked.party, linked.occurrence, now))
    setStep('time')
  }

  function openPartyForm(): void {
    if (linked === null) return
    // 파티에는 요일과 시각이 없다. 그 주에 정한 시간이 있어도 체크를 끄면 미정에서 고른다.
    setDraft({ ...draftOfParty(linked.party, null, now), repeats: true, timeEachWeek: true })
    setStep('form')
  }

  function openEdit(): void {
    if (linked !== null) {
      openTime()
      return
    }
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

  /** 추가 · 수정 · 시간 정하기의 고르는 타일 */
  function editableBand(options: { weekStart?: string; disabled?: boolean } = {}): ReactNode {
    return (
      <AppointmentTimeBand
        {...options}
        todayKey={todayKey}
        startDateKey={draft.startDateKey}
        startMinutes={draft.startMinutes}
        endMinutes={draft.endMinutes}
        endInvalid={durationOf(draft) <= 0}
        undecided={draft.undecided}
        onChangeStart={(dateKey, minutes) => {
          // 반복 추가는 시작 시각이 바뀌면 다음 회차가 이번 주인지 다음 주인지 다시 센다.
          const startDateKey = byWeekday ? dateForWeekday(weekdayOf(dateKey), minutes) : dateKey
          // 시각을 바꾸면 종료는 늘 시작 + 30분이다. 날짜만 바꾸면 종료는 그대로 둔다.
          setDraft((current) =>
            minutes === current.startMinutes && current.undecided?.start !== true
              ? { ...current, startDateKey }
              : { ...withChosenStart(current, minutes), startDateKey },
          )
        }}
        onChangeEnd={(minutes) => update({ endMinutes: minutes })}
        onChangeWeekday={byWeekday ? (weekday) => setDraft((current) => withDay(current, dateForWeekday(weekday, current.startMinutes))) : undefined}
      />
    )
  }

  // 창은 머리와 바닥 사이가 구르고, 페이지는 문서가 구른다.
  const bodyClass = page ? 'flex flex-col gap-4' : 'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pt-[22px] pb-1'
  const primaryClass = page ? 'h-[52px] w-full' : 'w-full'
  const addTitle = draft.repeats ? '반복 스케줄 추가' : '스케줄 추가'
  let content: ReactNode
  if (step === 'bosses') {
    // 보스 추가 단계에서만 센다. 다른 단계에서는 타일이 없다.
    const registered = scheduledBossKeys({
      appointments,
      ocid: pickerOcid,
      dateKey: draft.startDateKey,
      excludeId: (linked?.occurrence ?? target?.occurrence)?.appointment.id,
    })
    content = (
      <>
        <div className={page ? bodyClass : 'flex min-h-0 flex-1 flex-col gap-[13px] overflow-y-auto px-[22px] pt-[22px] pb-4'}>
          <Header title="보스 추가" titleId={titleId} page={page} onBack={back(() => setStep('form'))} onClose={close} />
          <BossPickerBody
            character={<PickerCharacterSelect characters={source.characters} ocid={pickerOcid} onSelect={setPickerOcid} />}
            groups={[
              { key: 'party', label: '파티', tiles: sections.party },
              { key: 'scheduler', label: '스케줄러', tiles: sections.scheduler },
              { key: 'all', label: '모든 보스', tiles: sections.all, onlyWithAll: true },
            ]}
            selectedDifficulty={(tile) => pickedDifficultyOf(picked, pickerOcid, tile.bossKey)}
            isRegistered={(tile) => registered.has(tile.bossKey)}
            page={page}
            onPressTile={(tile) => setPicked((current) => togglePick(current, pickerOcid, tile))}
          />
        </div>
        <BossPickerTray
          picked={picked}
          characters={characters}
          page={page}
          opened={pickedOpened}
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
        <div className={page ? bodyClass : 'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pt-[22px]'}>
          <Header title="스케줄" titleId={titleId} page={page} onClose={close} />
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
            <SummaryTile icon={Repeat} label="반복" value={linked !== null ? '매주 시간 정하기' : draft.repeats ? `매주 ${repeatWeekday}요일` : '한 번만'} on={draft.repeats || linked !== null} />
          </div>
          <MemoInput readOnly value={draft.memo} placeholder={MEMO_PLACEHOLDER} />
        </div>
        <Footer page={page} className="gap-[3px]">
          {past ? (
            <p className="py-2 text-center text-xs text-text-muted">지난 주 스케줄은 볼 수만 있어요</p>
          ) : (
            <>
              <Button variant="primary" onClick={openEdit} className={primaryClass}>
                수정
              </Button>
              {linked === null ? (
                <Button variant="danger" onClick={() => setConfirmingDelete(true)} className="w-full">
                  삭제
                </Button>
              ) : null}
            </>
          )}
        </Footer>
      </>
    )
  } else if (step === 'time' && linked !== null) {
    content = (
      <>
        <div className={bodyClass}>
          <Header title="시간 정하기" titleId={titleId} page={page} onBack={target === undefined ? undefined : back(backToView)} onClose={close} />
          {/* 매주 반복 추가와 같은 자리 · 같은 체크 상자다. 끄면 체크를 끈 파티 수정으로 넘어가 매주 반복으로 저장한다. */}
          <button
            type="button"
            role="checkbox"
            aria-checked
            onClick={() => {
              openPartyForm()
              update({ timeEachWeek: false })
            }}
            className="flex items-center gap-2 self-start"
          >
            <CheckBox checked />
            <span className="text-sm font-semibold text-text">매주 시간 정하기</span>
          </button>
          {editableBand({ weekStart: linked.weekStart })}
          <AppointmentBossList readOnly bosses={draft.bosses} characters={characters} onChange={() => undefined} onAdd={() => undefined} />
          <MemoInput readOnly value={draft.memo} placeholder={MEMO_PLACEHOLDER} />
        </div>
        <Footer page={page} className="gap-[3px]">
          <Button variant="primary" disabled={!canSave(draft)} busy={saving} onClick={() => void submit()} className={primaryClass}>
            저장
          </Button>
          <div className="flex justify-center">
            <button type="button" disabled={saving} onClick={openPartyForm} className="px-[19px] py-2.5 text-base font-bold text-text-muted">
              파티 수정
            </button>
          </div>
        </Footer>
      </>
    )
  } else {
    content = (
      <>
        <div className={bodyClass}>
          <Header
            title={editing ? '스케줄 수정' : addTitle}
            titleId={titleId}
            page={page}
            onBack={linked !== null ? back(openTime) : editing ? back(backToView) : undefined}
            onClose={close}
          />
          {draft.repeats ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={timeEachWeek}
              // 한 회차만 바꾸는 것과 앞으로의 모든 주를 바꾸는 것은 함께 켤 수 없다.
              disabled={thisWeekOnly}
              onClick={() => update({ timeEachWeek: !timeEachWeek })}
              className="flex items-center gap-2 self-start disabled:opacity-40"
            >
              <CheckBox checked={timeEachWeek} />
              <span className="text-sm font-semibold text-text">매주 시간 정하기</span>
            </button>
          ) : null}
          {editableBand({ disabled: timeEachWeek })}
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
        <Footer page={page} className="gap-3">
          {editing && repeating ? (
            // 끄면 이 주부터 앞으로 모두, 켜면 이 주 회차만 바뀐다.
            <button
              type="button"
              role="checkbox"
              aria-checked={thisWeekOnly}
              disabled={timeEachWeek}
              onClick={toggleThisWeekOnly}
              className="flex items-center gap-2 self-start disabled:opacity-40"
            >
              <CheckBox checked={thisWeekOnly} />
              <span className="text-sm font-semibold text-text">이 주만 적용하기</span>
              <span className="text-xs text-text-muted tabular-nums">
                {startDate.getUTCMonth() + 1}/{startDate.getUTCDate()} ({WEEKDAY_LABELS[startDate.getUTCDay()]})
              </span>
            </button>
          ) : null}
          <div className="flex flex-col gap-[3px]">
            <Button variant="primary" disabled={!canSave(draft)} busy={saving} onClick={() => void submit()} className={primaryClass}>
              저장
            </Button>
            {linked === null ? null : (
              <Button variant="danger" disabled={saving} onClick={() => setConfirmingDelete(true)} className="w-full">
                삭제
              </Button>
            )}
          </div>
        </Footer>
      </>
    )
  }

  return (
    <>
      {page ? (
        <div className="flex flex-col px-4">{content}</div>
      ) : (
        <ModalFrame width={720} labelledBy={titleId} onClose={close} className="h-[82dvh] overflow-hidden rounded-[28px]">
          {content}
        </ModalFrame>
      )}
      {confirmingDelete ? (
        <NoticeModal
          icon={AlertTriangle}
          tone="rise"
          title={repeating || linked !== null ? '반복 스케줄을 삭제할까요?' : '스케줄을 삭제할까요?'}
          description={
            linked !== null
              ? '이번 주부터 이 파티의 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.'
              : repeating
                ? `이번 주부터 매주 ${repeatWeekday}요일 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.`
                : '삭제한 스케줄은 되돌릴 수 없어요.'
          }
          // 되돌릴 수 없는 동작이라 주 버튼이 취소다. 삭제는 아래 빨간 글자.
          action={{ label: '취소', onClick: () => setConfirmingDelete(false), disabled: removing }}
          secondary={{ label: repeating || linked !== null ? '이번 주부터 삭제' : '삭제', danger: true, busy: removing, onClick: () => void remove() }}
          onClose={() => {
            if (!removing) setConfirmingDelete(false)
          }}
        />
      ) : null}
    </>
  )
}
