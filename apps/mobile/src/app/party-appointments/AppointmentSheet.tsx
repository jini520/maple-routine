/**
 * 약속을 적고 보고 고치는 시트. ＋ 의 항목(한 번만 · 매주 반복)을 고르면 추가로, 목록의 약속을 누르면 상세로 열린다.
 *
 * 상세는 추가 시트의 읽기 모드다(고르개 · 손잡이 · `✕` · 보스 추가 칸 없음, 알림 · 반복은 타일). 바닥의 `수정` 을
 * 누르면 같은 시트가 수정 모드가 되고, 반복 약속이면 저장 위에 `이 주만 적용하기` 가 선다. 지난 주 약속은 읽기만 한다.
 *
 * 위에서부터 날짜 · 시작 · 종료 타일, 보스 목록, 알림이고 바닥에 저장이 고정된다. 한 번 · 반복은 ＋ 에서 정해져
 * 시트에서 바꾸지 못한다. 저장은 보스가
 * 하나 이상이고 종료가 시작보다 늦을 때만 켜진다. 같은 캐릭터 · 같은 보스의 약속이 있어도 묻지 않는다.
 *
 * 매주 시간을 정하는 파티는 시간 정하기 단계로 열린다(`party`). 파티에서 정한 스케줄을 목록에서 열면 상세가 먼저고, `수정` 이 시간
 * 정하기를 연다. `파티 수정` 은 `매주 시간 정하기` 를 켠 수정 폼이고, 매주 반복의 폼에서도 같은 체크 상자로 서로 바꾼다. 시간 정하기
 * 맨 위의 같은 체크 상자를 끄면 체크를 끈 수정 폼으로 넘어간다.
 *
 * `+ 보스 추가` 는 같은 시트 안에서 단계를 바꾼다(`stepKey`). 보스 추가 단계는 머리 · 본문 · 바닥을 통째로
 * 갈아 끼우고, `n개 추가` 로 돌아오면 고른 목록이 시트의 보스 목록이 된다.
 */
import { SheetActionButton } from '../../components/organisms/BottomSheet/SheetActionButton'
import { useEffect, useState, type ReactNode } from 'react'
import { Platform, Pressable, View } from 'react-native'

import { AlertTriangleIcon, BellIcon, BellOffIcon, CheckBox, ChevronLeftIcon, Text } from '../../components/atoms'
import { BottomSheet } from '../../components/organisms/BottomSheet/BottomSheet'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import {
  canSave,
  dateInWeek,
  durationOf,
  formatClock,
  initialDraft,
  newAppointmentId,
  nextOccurrenceDateKey,
  weekdayOf,
  withChosenStart,
  withDay,
  type AppointmentDraft,
} from '@maple-routine/core/features/party-appointments/draft'
import {
  applyDelete,
  draftFromOccurrence,
  isPastWeek,
  repeatWeekdayOf,
} from '@maple-routine/core/features/party-appointments/edit'
import { orderByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { checkAlarmGate, ensureNotificationPermission, type AlarmGateResult } from '@maple-routine/core/features/party-appointments/alarm-gate'
import { usePartyAlarmSettingsStore } from '@maple-routine/core/features/party-appointments/alarm-settings'
import {
  applyPartyDelete,
  draftOfParty,
  partyOfAppointment,
  type PartyBook,
  type PartyRow,
} from '@maple-routine/core/features/party-appointments/parties'
import { removePartySchedule, savePartySchedule, useParties, usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { applyScheduleForm, storedOf, type ScheduleForm } from '@maple-routine/core/features/party-appointments/save-form'
import { bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { WEEKDAY_LABELS, resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import type { AppointmentSheetSeed } from '@maple-routine/core/features/tutorial/demo/party'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { openNotificationSettings } from '../settings/notification-settings-link'
import { AppointmentAlarmField } from './AppointmentAlarmField'
import { AppointmentBossList } from './AppointmentBossList'
import { AppointmentMemoField } from './AppointmentMemoField'
import { AppointmentSummaryTiles } from './AppointmentSummaryTiles'
import { AppointmentTimeBand } from './AppointmentTimeBand'
import { BossDifficultyPopover } from '../../components/organisms/BossPicker/BossDifficultyPopover'
import { BossPickerBody } from '../../components/organisms/BossPicker/BossPickerBody'
import { pickedDifficultyOf, scheduledBossKeys } from '@maple-routine/core/features/party-appointments/boss-picker'
import { PickerCharacterSelect } from './PickerCharacterSelect'
import { BossPickerTray } from '../../components/organisms/BossPicker/BossPickerTray'
import { useBossPicker } from './useBossPicker'

/** 보스 추가 단계의 시트 높이 하한(화면의 65%, 사용자 지정) */
const BOSS_STEP_MIN_HEIGHT_RATIO = 0.65

/** 상세로 열 때 누른 회차와 그 회차가 든 리셋 주 */
export interface AppointmentSheetTarget {
  occurrence: PartyAppointmentOccurrence
  weekStart: string
}

/** 시간 정하기로 열 때 누른 파티와 보고 있는 리셋 주 */
export interface AppointmentSheetParty extends PartyRow {
  weekStart: string
}

/** `time` 은 시간 정하기, `form` 은 추가 · 수정 · 파티 수정이다 */
type Step = 'view' | 'time' | 'form' | 'bosses'

/** 걸린 확인과 그것이 저장할 때 걸렸는지 */
type AlarmBlock = Exclude<AlarmGateResult, { kind: 'ok' }> & { atSave: boolean }

export interface AppointmentSheetProps {
  /** 없으면 추가, 있으면 그 회차의 상세로 연다 */
  target?: AppointmentSheetTarget
  /** 있으면 그 파티의 시간 정하기로 연다 */
  party?: AppointmentSheetParty
  /** 추가할 때 고른 ＋ 의 항목. 매주 반복이면 true */
  repeats?: boolean
  /** 데모 화면이 적어 두고 여는 값 */
  seed?: AppointmentSheetSeed
  names: ReadonlyMap<string, string>
  /** 캐릭터 `ocid → 얼굴 그림 URL` */
  faces: ReadonlyMap<string, string | null>
  onClose: () => void
}

/** 앞 단계로 돌아가는 `‹` 와 제목 */
function BackHeader(props: { label: string; title: string; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable
      role="button"
      aria-label={props.label}
      onPress={props.onPress}
      className="flex-row items-center gap-1 self-start"
    >
      <ChevronLeftIcon className="h-5 w-5 text-text" strokeWidth={2} aria-hidden />
      <Text className="text-base font-bold text-text">{props.title}</Text>
    </Pressable>
  )
}

/** 바닥 주 버튼 아래의 작은 글자 버튼. `disabled` 는 같은 시트의 저장을 기다리는 동안 */
function FooterTextButton(props: { label: string; danger?: boolean; disabled?: boolean; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable role="button" aria-label={props.label} disabled={props.disabled} onPress={props.onPress} className="items-center py-2">
      <Text className={`text-xs font-semibold ${props.danger === true ? 'text-error-ink' : 'text-text-muted'}`}>
        {props.label}
      </Text>
    </Pressable>
  )
}

export function AppointmentSheet(props: AppointmentSheetProps): React.JSX.Element {
  const { appointments, stored, hidden } = usePartyAppointments()
  const { parties, storedParties } = useParties()
  const { target, seed } = props
  const [now] = useState(() => seed?.now ?? new Date())
  const [draft, setDraft] = useState<AppointmentDraft>(() =>
    props.party !== undefined
      ? draftOfParty(props.party.party, props.party.occurrence, now)
      : target === undefined
        ? (seed?.draft ?? initialDraft(now, props.repeats ?? false))
        : draftFromOccurrence(target.occurrence),
  )
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState<Step>(
    props.party !== undefined ? 'time' : target === undefined ? (seed?.step ?? 'form') : 'view',
  )
  const [thisWeekOnly, setThisWeekOnly] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  /** 삭제의 서버 답을 기다리는 중. 확인 창이 그동안 열려 있다 */
  const [removing, setRemoving] = useState(false)
  /** 알림 체크 상자를 켤 때나 저장할 때 걸린 확인. 걸린 것이 없으면 `null` */
  const [alarmBlock, setAlarmBlock] = useState<AlarmBlock | null>(null)
  const alarmSwitch = usePartyAlarmSettingsStore()
  const picker = useBossPicker(seed === undefined ? undefined : { source: seed.source, picked: seed.draft?.bosses ?? [] })
  const todayKey = getCurrentKstDateKey(now)
  const book: PartyBook = { parties: storedParties, appointments: stored }
  /** 고치고 있는 파티. 목록에서 연 회차가 파티에서 정한 것이어도 같다 */
  const linked = props.party ?? linkedPartyOf(target)
  const editing = target !== undefined || linked !== null
  const schedule = target?.occurrence.appointment.schedule
  const repeating = schedule?.type === 'weekly'
  const past = target !== undefined && isPastWeek(target.weekStart, todayKey)

  function linkedPartyOf(opened: AppointmentSheetTarget | undefined): AppointmentSheetParty | null {
    if (opened === undefined) return null
    const party = partyOfAppointment(opened.occurrence.appointment, parties)
    return party === null ? null : { party, occurrence: opened.occurrence, weekStart: opened.weekStart }
  }

  function update(patch: Partial<AppointmentDraft>): void {
    setDraft((current) => ({ ...current, ...patch }))
  }

  // 반복 약속은 날짜 대신 요일을 고른다. 이 주만 적용하기는 그 주 한 회차를 옮기는 것이라 날짜다.
  const byWeekday = (step === 'time' || draft.repeats) && !(editing && thisWeekOnly)

  /** 요일에서 낸 시작 날짜. 추가와 파티 수정은 다음 회차, 시간 정하기와 앞으로 모두 수정은 그 주 W 안의 그 요일이다 */
  function dateForWeekday(weekday: number, startMinutes: number): string {
    if (linked !== null && step === 'time') return dateInWeek(linked.weekStart, weekday)
    return target === undefined || linked !== null ? nextOccurrenceDateKey(weekday, startMinutes, new Date()) : dateInWeek(target.weekStart, weekday)
  }

  useEffect(() => {
    if (!alarmSwitch.loaded) void alarmSwitch.load()
  }, [alarmSwitch])

  /**
   * 알림 체크 상자를 켤 때 기기 권한 → `파티 스케줄 알림` 스위치 차례로 보고 걸리는 첫 하나의 모달을 띄운다.
   * 체크 상자는 먼저 켠다.
   */
  async function turnAlarmOn(): Promise<void> {
    update({ alarmOn: true })
    const result = await checkAlarm()
    if (result.kind !== 'ok') setAlarmBlock({ ...result, atSave: false })
  }

  function checkAlarm(): Promise<AlarmGateResult> {
    return checkAlarmGate({
      ensurePermission: ensureNotificationPermission,
      switchEnabled: usePartyAlarmSettingsStore.getState().enabled,
    })
  }

  const timeEachWeek = draft.timeEachWeek === true
  const endInvalid = durationOf(draft) <= 0
  const savable = canSave(draft) && !saving
  const weekday = WEEKDAY_LABELS[new Date(`${draft.startDateKey}T00:00:00Z`).getUTCDay()]
  // 상세와 `이 주만 적용하기` 는 반복 요일을 안 바꾼다. 옮긴 회차의 날짜가 아니라 약속의 요일을 적는다.
  const repeatWeekday =
    WEEKDAY_LABELS[repeatWeekdayOf(draft, target?.occurrence.appointment.schedule, step === 'view' || thisWeekOnly)]

  /**
   * 알림이 켜져 있으면 저장할 값으로 세 확인을 다시 보고 저장한다.
   * 켤 때 본 것만 믿으면 설정에서 권한을 켜지 않고 돌아온 약속이 알림을 단 채 저장된다.
   */
  async function submit(): Promise<void> {
    if (!savable) return
    if (draft.alarmOn) {
      setSaving(true)
      const result = await checkAlarm().finally(() => setSaving(false))
      if (result.kind !== 'ok') {
        setAlarmBlock({ ...result, atSave: true })
        return
      }
    }
    await persist(draft)
  }

  function openedForm(): ScheduleForm {
    if (linked !== null) return { kind: step === 'time' ? 'time' : 'party', party: linked.party }
    if (target === undefined) return { kind: 'create' }
    return {
      kind: 'edit',
      appointment: target.occurrence.appointment,
      weekStart: target.weekStart,
      thisWeekOnly: repeating && thisWeekOnly,
    }
  }

  /** 서버가 받은 뒤에 시트를 닫는다. 받지 않았으면 고친 값을 둔 채 열어 둔다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다 */
  async function persist(values: AppointmentDraft): Promise<void> {
    // 고친 값을 먼저 만든다. 만들다 던지면 버튼이 스피너인 채로 남는다.
    const next = applyScheduleForm(book, openedForm(), values, { hidden, now: new Date(), newId: newAppointmentId })
    setSaving(true)
    const outcome = await savePartySchedule(next)
    setSaving(false)
    if (outcome !== 'failed') props.onClose()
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
    props.onClose()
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

  function backToView(): void {
    // 고치던 값은 버린다. 상세는 저장된 회차를 보여 준다.
    if (target !== undefined) setDraft(draftFromOccurrence(target.occurrence))
    setThisWeekOnly(false)
    setStep('view')
  }

  const saveWithoutAlarm = {
    label: '알림 없이 저장',
    onPress: () => {
      setAlarmBlock(null)
      update({ alarmOn: false })
      void persist({ ...draft, alarmOn: false })
    },
  }

  const inBosses = step === 'bosses'
  const startDate = new Date(`${draft.startDateKey}T00:00:00Z`)
  const editingIndex = picker.editing?.index ?? null
  const editingBoss = editingIndex === null ? undefined : picker.picked[editingIndex]

  const addTitle = draft.repeats ? '반복 스케줄 추가' : '스케줄 추가'
  const viewHeader = <Text className="text-base font-bold text-text">스케줄</Text>
  const formHeader = editing ? (
    <BackHeader
      label={linked === null ? '상세로 돌아가기' : '시간 정하기로 돌아가기'}
      title="스케줄 수정"
      onPress={linked === null ? backToView : openTime}
    />
  ) : (
    <Text className="text-base font-bold text-text">{addTitle}</Text>
  )
  const timeHeader =
    target === undefined ? (
      <Text className="text-base font-bold text-text">시간 정하기</Text>
    ) : (
      <BackHeader label="상세로 돌아가기" title="시간 정하기" onPress={backToView} />
    )
  const bossesHeader = <BackHeader label="뒤로" title="보스 추가" onPress={() => setStep('form')} />

  const viewFooter = past ? (
    <Text className="py-2 text-center text-xs text-text-muted">지난 주 스케줄은 볼 수만 있어요</Text>
  ) : (
    // 다른 시트와 같은 바닥. 전폭 주 버튼 아래에 되돌릴 수 없는 동작을 작은 빨간 글자로 둔다.
    <View className="gap-1">
      <SheetActionButton
        label="수정"
        onPress={() => {
          if (linked !== null) {
            openTime()
            return
          }
          if (target !== undefined && schedule?.type === 'weekly') {
            // 이 주만 고친 회차는 이 주만 적용하기를 켠 채 고친 날짜로 연다. 아니면 앞으로 모두이고 약속의 반복 요일에서 시작한다.
            const overridden = target.occurrence.appointment.exceptions[target.weekStart] !== undefined
            setThisWeekOnly(overridden)
            update({ startDateKey: overridden ? target.occurrence.dateKey : dateInWeek(target.weekStart, schedule.weekday) })
          }
          setStep('form')
        }}
      />
      {linked === null && <FooterTextButton label="삭제" danger onPress={() => setConfirmingDelete(true)} />}
    </View>
  )

  const timeFooter = (
    <View className="gap-1">
      <SheetActionButton label="저장" disabled={!savable} busy={saving} onPress={() => void submit()} />
      <FooterTextButton label="파티 수정" disabled={saving} onPress={openPartyForm} />
    </View>
  )

  const formFooter = (
    <View className="gap-3">
      {editing && repeating && (
        // 끄면 이 주부터 앞으로 모두, 켜면 이 주 회차만 바뀐다.
        <Pressable
          role="checkbox"
          aria-label="이 주만 적용하기"
          aria-checked={thisWeekOnly}
          // 한 회차만 바꾸는 것과 앞으로의 모든 주를 바꾸는 것은 함께 켤 수 없다.
          disabled={timeEachWeek}
          onPress={() => {
            // 끄면 요일 타일로 돌아간다. 이 주만 다른 주 날짜로 옮겼어도 앞으로 모두는 그 주 W 부터다.
            // 켜면 그 회차의 날짜, 끄면 그 주 W 안의 반복 요일로 돌아간다.
            if (target !== undefined && schedule?.type === 'weekly') {
              update({
                startDateKey: thisWeekOnly ? dateInWeek(target.weekStart, schedule.weekday) : target.occurrence.dateKey,
              })
            }
            setThisWeekOnly(!thisWeekOnly)
          }}
          className={`flex-row items-center gap-2 self-start ${timeEachWeek ? 'opacity-40' : ''}`}
        >
          <CheckBox checked={thisWeekOnly} />
          <Text className="text-sm font-semibold text-text">이 주만 적용하기</Text>
          <Text className="text-xs text-text-muted">
            {startDate.getUTCMonth() + 1}/{startDate.getUTCDate()} ({weekday})
          </Text>
        </Pressable>
      )}
      <View className="gap-1">
        <SheetActionButton label="저장" disabled={!savable} busy={saving} onPress={() => void submit()} />
        {linked !== null && <FooterTextButton label="삭제" danger disabled={saving} onPress={() => setConfirmingDelete(true)} />}
      </View>
    </View>
  )
  const bossesFooter = (
    <BossPickerTray
      picked={picker.picked}
      grouped
      countLabel={`${picker.picked.length}개 선택됨`}
      confirmLabel={`${picker.picked.length}개 추가`}
      emptyLabel="보스를 선택해주세요"
      names={props.names}
      faces={props.faces}
      flight={picker.flight}
      onFlightDone={picker.endFlight}
      onReorder={picker.setPicked}
      onPressItem={picker.openEditing}
      opened={seed?.editing}
      onConfirm={() => {
        // 저장되는 한 줄은 캐릭터 묶음 순서다. 화면과 알림 문구가 같은 순서를 본다.
        update({ bosses: orderByCharacter(picker.picked) })
        setStep('form')
      }}
    />
  )

  function editMemo(): void {
    const [first] = draft.bosses
    const boss = first === undefined ? '' : bossShortNameOf(first.bossKey, first.bossKey)
    // 매주 시간을 정하거나 아직 고르지 않았으면 적을 시각이 없다.
    const clock = timeEachWeek || draft.undecided?.start === true ? '' : formatClock(draft.startMinutes)
    const more = draft.bosses.length > 1 ? ` 외 ${draft.bosses.length - 1}마리` : ''
    openInputCard({
      label: '메모',
      context: [clock, `${boss}${more}`].filter((part) => part !== '').join(' · '),
      text: true,
      multiline: true,
      placeholder: '파티 방 번호나 준비할 것',
      value: draft.memo,
      onConfirm: (memo) => update({ memo }),
    })
  }

  /** 추가 · 수정 · 시간 정하기의 고르는 타일 */
  function editableBand(options: { weekStart?: string; disabled?: boolean } = {}): React.JSX.Element {
    return (
      <AppointmentTimeBand
        {...options}
        todayKey={todayKey}
        startDateKey={draft.startDateKey}
        startMinutes={draft.startMinutes}
        endMinutes={draft.endMinutes}
        endInvalid={endInvalid}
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
        onChangeWeekday={
          byWeekday
            ? (weekday) => setDraft((current) => withDay(current, dateForWeekday(weekday, current.startMinutes)))
            : undefined
        }
      />
    )
  }

  const formBody = (
    // 띠 · 보스 · 알림 사이 20, 알림과 바닥 줄 사이에 8 을 더 둔다.
    <View className="gap-5 pb-2">
      {draft.repeats ? (
        <View className="gap-3">
          <TutorialAnchor name="party-weekly-time" className="mx-4 self-start">
            <Pressable
              role="checkbox"
              aria-label="매주 시간 정하기"
              aria-checked={timeEachWeek}
              disabled={thisWeekOnly}
              onPress={() => update({ timeEachWeek: !timeEachWeek })}
              className={`flex-row items-center gap-2 ${thisWeekOnly ? 'opacity-40' : ''}`}
            >
              <CheckBox checked={timeEachWeek} />
              <Text className="text-sm font-semibold text-text">매주 시간 정하기</Text>
            </Pressable>
          </TutorialAnchor>
          {/* 타일을 없애면 체크할 때마다 시트 높이가 바뀐다. */}
          {editableBand({ disabled: timeEachWeek })}
        </View>
      ) : (
        editableBand()
      )}
      <AppointmentBossList
        bosses={draft.bosses}
        names={props.names}
        faces={props.faces}
        onChange={(bosses) => update({ bosses })}
        onAdd={() => {
          picker.begin(draft.bosses)
          setStep('bosses')
        }}
      />
      <AppointmentAlarmField
        alarmOn={draft.alarmOn}
        leadMinutes={draft.leadMinutes}
        onToggle={(alarmOn) => {
          if (alarmOn) void turnAlarmOn()
          else update({ alarmOn: false })
        }}
        onChangeLead={(leadMinutes) => update({ leadMinutes })}
      />
      <AppointmentMemoField memo={draft.memo} onPress={editMemo} />
    </View>
  )
  const viewBody = (
    <View className="gap-5 pb-2">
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
      <AppointmentBossList
        readOnly
        bosses={draft.bosses}
        names={props.names}
        faces={props.faces}
        onChange={() => undefined}
        onAdd={() => undefined}
      />
      <AppointmentSummaryTiles
        leadMinutes={draft.alarmOn ? draft.leadMinutes : null}
        repeats={draft.repeats}
        weekday={repeatWeekday ?? ''}
        timeEachWeek={linked !== null}
      />
      <AppointmentMemoField readOnly memo={draft.memo} onPress={() => undefined} />
    </View>
  )
  const timeBody = linked !== null && (
    <View className="gap-5 pb-2">
      <View className="gap-3">
        {/* 매주 반복 추가와 같은 자리 · 같은 체크 상자다. 끄면 체크를 끈 파티 수정으로 넘어가 매주 반복으로 저장한다. */}
        <Pressable
          role="checkbox"
          aria-label="매주 시간 정하기"
          aria-checked
          onPress={() => {
            openPartyForm()
            update({ timeEachWeek: false })
          }}
          className="mx-4 flex-row items-center gap-2 self-start"
        >
          <CheckBox checked />
          <Text className="text-sm font-semibold text-text">매주 시간 정하기</Text>
        </Pressable>
        {editableBand({ weekStart: linked.weekStart })}
      </View>
      <AppointmentBossList
        readOnly
        bosses={draft.bosses}
        names={props.names}
        faces={props.faces}
        onChange={() => undefined}
        onAdd={() => undefined}
      />
      <AppointmentMemoField readOnly memo={draft.memo} onPress={() => undefined} />
    </View>
  )
  // 보스 추가 단계에서만 센다. 다른 단계에서는 타일이 없다.
  const registeredBossKeys = inBosses
    ? scheduledBossKeys({
        appointments,
        ocid: picker.ocid,
        dateKey: draft.startDateKey,
        excludeId: (linked?.occurrence ?? target?.occurrence)?.appointment.id,
      })
    : null
  const bossesBody = (
    <BossPickerBody
      character={<PickerCharacterSelect characters={picker.characters} ocid={picker.ocid} onSelect={picker.setOcid} />}
      toggleBelow
      groups={[
        { key: 'party', label: '파티', tiles: picker.sections.party },
        { key: 'scheduler', label: '스케줄러', tiles: picker.sections.scheduler },
        { key: 'all', label: '모든 보스', tiles: picker.sections.all, onlyWithAll: true },
      ]}
      selectedDifficulty={(tile) => pickedDifficultyOf(picker.picked, picker.ocid, tile.bossKey)}
      isRegistered={(tile) => registeredBossKeys?.has(tile.bossKey) === true}
      onPressTile={picker.pressTile}
    />
  )

  const steps: Record<Step, { label: string; header: ReactNode; footer: ReactNode; body: ReactNode }> = {
    view: { label: '스케줄', header: viewHeader, footer: viewFooter, body: viewBody },
    time: { label: '시간 정하기', header: timeHeader, footer: timeFooter, body: timeBody },
    form: { label: editing ? '스케줄 수정' : addTitle, header: formHeader, footer: formFooter, body: formBody },
    bosses: { label: '보스 추가', header: bossesHeader, footer: bossesFooter, body: bossesBody },
  }
  const shown = steps[step]

  // 시트는 하나다. 단계마다 다른 시트를 그리면 단계를 바꿀 때 닫혔다 다시 열린다.
  return (
    <>
      <BottomSheet
        testId="appointment-sheet"
        label={shown.label}
        stepKey={step}
        resetScrollKey={step}
        // 보스 추가는 선택 줄이 펼쳐지며 바닥이 자란다. 처음부터 넉넉히 열어 시트가 덜 출렁이게 한다.
        minHeightRatio={inBosses ? BOSS_STEP_MIN_HEIGHT_RATIO : undefined}
        onClose={props.onClose}
        closeDisabled={saving || removing}
        header={shown.header}
        footer={shown.footer}
      >
        {shown.body}
      </BottomSheet>
      {alarmBlock?.kind === 'permission' && (
        <NoticeModal
          icon={BellOffIcon}
          tone="error"
          title="알림이 꺼져 있어요"
          description="기기에서 이 앱의 알림이 꺼져 있어요. 설정에서 알림을 켜주세요."
          action={{
            label: '설정 열기',
            onPress: () => {
              setAlarmBlock(null)
              void openNotificationSettings(Platform.OS).catch(() => undefined)
            },
          }}
          // 저장할 때만 알림을 끄고 저장하는 길이 있다. 닫기 X 는 켤 때 체크 상자를 켠 채, 저장할 때 저장하지 않고 닫는다.
          secondaryAction={alarmBlock.atSave ? saveWithoutAlarm : undefined}
          onClose={() => setAlarmBlock(null)}
          testId="appointment-alarm-permission-modal"
        />
      )}
      {alarmBlock?.kind === 'switch' && (
        <NoticeModal
          icon={BellIcon}
          tone="primary"
          title="스케줄 알림이 꺼져있어요"
          description="스케줄 알림이 꺼져있어요. 알림을 켤까요?"
          action={{
            label: '알림 켜기',
            onPress: () => {
              setAlarmBlock(null)
              void alarmSwitch.setEnabled(true)
              if (alarmBlock.atSave) void persist(draft)
            },
          }}
          secondaryAction={alarmBlock.atSave ? saveWithoutAlarm : undefined}
          onClose={() => setAlarmBlock(null)}
          testId="appointment-alarm-switch-modal"
        />
      )}
      {confirmingDelete && (
        <NoticeModal
          icon={AlertTriangleIcon}
          tone="error"
          title={repeating || linked !== null ? '반복 스케줄을 삭제할까요?' : '스케줄을 삭제할까요?'}
          description={
            linked !== null
              ? '이번 주부터 이 파티의 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.'
              : repeating
                ? `이번 주부터 매주 ${repeatWeekday}요일 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.`
                : '삭제한 스케줄은 되돌릴 수 없어요.'
          }
          // 되돌릴 수 없는 동작이라 주 버튼이 취소다. 삭제는 아래 빨간 글자.
          action={{ label: '취소', onPress: () => setConfirmingDelete(false), disabled: removing }}
          secondaryAction={{
            label: repeating || linked !== null ? '이번 주부터 삭제' : '삭제',
            danger: true,
            busy: removing,
            disabled: removing,
            onPress: () => void remove(),
          }}
          onClose={() => setConfirmingDelete(false)}
          closeDisabled={removing}
          testId="appointment-delete-modal"
        />
      )}
      {inBosses && picker.editing !== null && editingBoss !== undefined && (
        <BossDifficultyPopover
          bossKey={editingBoss.bossKey}
          difficulty={editingBoss.difficulty}
          anchor={picker.editing.anchor}
          onSelect={(difficulty) => {
            picker.setPicked(picker.picked.map((boss, at) => (at === editingIndex ? { ...boss, difficulty } : boss)))
            picker.closeEditing()
          }}
          onRemove={() => {
            picker.setPicked(picker.picked.filter((_, at) => at !== editingIndex))
            picker.closeEditing()
          }}
          onClose={picker.closeEditing}
        />
      )}
    </>
  )
}
