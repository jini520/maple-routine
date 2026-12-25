/**
 * 약속을 적고 보고 고치는 시트의 브라우저 판. 상세(읽기 모드) · 시간 정하기 · 추가 · 수정 · 보스 추가 단계를 앱과 같은 머리 · 본문 · 바닥으로 그린다.
 *
 * 앱은 저장된 약속 · 고르개 캐릭터를 저장소에서 읽는다. 브라우저 판은 그 값을 `appointments` · `pickerSource` 로 받고, 연 단계 ·
 * 적어 둔 값 · 시트 위의 확인 창을 `initialStep` · `initialDraft` · `initialNotice` 로 받아 한 장면을 연다. 저장 · 삭제 · 알림 권한
 * 묻기는 브라우저에 없어 누르면 창만 닫는다. 확인 창은 창만 따로 그릴 수 있게 `AppointmentNotice` 로 내보낸다
 */
import { useState, type ReactNode } from 'react'

import { orderByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { isPicked, scheduledBossKeys } from '@maple-routine/core/features/party-appointments/boss-picker'
import { canSave, dateInWeek, durationOf, initialDraft, type AppointmentDraft } from '@maple-routine/core/features/party-appointments/draft'
import { draftFromOccurrence, isPastWeek, repeatWeekdayOf } from '@maple-routine/core/features/party-appointments/edit'
import { draftOfParty } from '@maple-routine/core/features/party-appointments/parties'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointment, PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import type { AppointmentSheetProps } from '../../../src/app/party-appointments/AppointmentSheet'
import { useSceneNow } from '../../clock'
import { Pressable, View } from '../../native'
import { CheckBox } from '../../parts/atoms/CheckBox'
import { AlertTriangleIcon, BellIcon, BellOffIcon, ChevronLeftIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BossPickerBody, BossPickerTray } from '../../parts/organisms/BossPicker'
import { BottomSheet, SheetActionButton } from '../../parts/organisms/BottomSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { TutorialAnchor } from '../../tutorial-anchor'
import { AppointmentAlarmField } from './AppointmentAlarmField'
import { AppointmentBossList } from './AppointmentBossList'
import { AppointmentMemoField } from './AppointmentMemoField'
import { AppointmentSummaryTiles } from './AppointmentSummaryTiles'
import { AppointmentTimeBand } from './AppointmentTimeBand'
import { PickerCharacterSelect } from './PickerCharacterSelect'

export type { AppointmentSheetParty, AppointmentSheetProps, AppointmentSheetTarget } from '../../../src/app/party-appointments/AppointmentSheet'

/** 보스 추가 단계의 시트 높이 하한(화면의 65%) */
const BOSS_STEP_MIN_HEIGHT_RATIO = 0.65

type Step = 'view' | 'time' | 'form' | 'bosses'

/** 시트 위에 뜨는 확인 창. 삭제 확인 · 스케줄 알림 스위치 · 기기 알림 권한 */
export type AppointmentNoticeKind = 'delete' | 'switch' | 'permission'

const EMPTY_PICKER: BossPickerSource = { characters: [], initialOcid: '', sectionsOf: () => ({ party: [], scheduler: [], all: [] }) }

function noop(): void {}

/**
 * 시트 위의 확인 창 하나. 반복 약속을 지울 때는 `repeatWeekday`(`토`)를, 매주 시간을 정하는 파티를 지울 때는
 * `party` 를 준다. `atSave` 는 저장할 때 걸린 알림 확인이라 알림 없이 저장하는
 * 길이 붙는다
 * @example <AppointmentNotice notice="delete" repeatWeekday="토" onClose={close} />
 */
export function AppointmentNotice(props: {
  notice: AppointmentNoticeKind
  repeatWeekday?: string
  party?: boolean
  atSave?: boolean
  onClose: () => void
}): React.JSX.Element {
  const saveWithoutAlarm = props.atSave === true ? { label: '알림 없이 저장', onPress: props.onClose } : undefined
  if (props.notice === 'permission') {
    return (
      <NoticeModal
        icon={BellOffIcon}
        tone="error"
        title="알림이 꺼져 있어요"
        description="기기에서 이 앱의 알림이 꺼져 있어요. 설정에서 알림을 켜주세요."
        action={{ label: '설정 열기', onPress: props.onClose }}
        secondaryAction={saveWithoutAlarm}
        onClose={props.onClose}
        testId="appointment-alarm-permission-modal"
      />
    )
  }
  if (props.notice === 'switch') {
    return (
      <NoticeModal
        icon={BellIcon}
        tone="primary"
        title="스케줄 알림이 꺼져있어요"
        description="스케줄 알림이 꺼져있어요. 알림을 켤까요?"
        action={{ label: '알림 켜기', onPress: props.onClose }}
        secondaryAction={saveWithoutAlarm}
        onClose={props.onClose}
        testId="appointment-alarm-switch-modal"
      />
    )
  }
  const repeating = props.repeatWeekday !== undefined || props.party === true
  return (
    <NoticeModal
      icon={AlertTriangleIcon}
      tone="error"
      title={repeating ? '반복 스케줄을 삭제할까요?' : '스케줄을 삭제할까요?'}
      description={
        props.party === true
          ? '이번 주부터 이 파티의 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.'
          : repeating
            ? `이번 주부터 매주 ${props.repeatWeekday}요일 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.`
            : '삭제한 스케줄은 되돌릴 수 없어요.'
      }
      action={{ label: '취소', onPress: props.onClose }}
      secondaryAction={{ label: repeating ? '이번 주부터 삭제' : '삭제', danger: true, onPress: props.onClose }}
      onClose={props.onClose}
      testId="appointment-delete-modal"
    />
  )
}

/** 앞 단계로 돌아가는 `‹` 와 제목 */
function BackHeader(props: { label: string; title: string; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable role="button" aria-label={props.label} onPress={props.onPress} className="flex-row items-center gap-1 self-start">
      <ChevronLeftIcon className="h-5 w-5 text-text" strokeWidth={2} aria-hidden />
      <Text className="text-base font-bold text-text">{props.title}</Text>
    </Pressable>
  )
}

/** 바닥 주 버튼 아래의 작은 글자 버튼 */
function FooterTextButton(props: { label: string; danger?: boolean; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable role="button" aria-label={props.label} onPress={props.onPress} className="items-center py-2">
      <Text className={`text-xs font-semibold ${props.danger === true ? 'text-error-ink' : 'text-text-muted'}`}>{props.label}</Text>
    </Pressable>
  )
}

/**
 * 스케줄 시트. 연 단계 · 적어 둔 값 · 확인 창으로 장면 하나를 연다
 * @example <AppointmentSheet target={target} names={names} faces={faces} onClose={close} initialStep="form" />
 */
export function AppointmentSheet(
  props: AppointmentSheetProps & {
    /** 저장된 약속. 보스 추가 단계가 이미 잡힌 보스를 가른다 */
    appointments?: readonly PartyAppointment[]
    /** 보스 추가 단계의 캐릭터와 보스 묶음 */
    pickerSource?: BossPickerSource
    /** 연 단계. 없으면 추가는 `form`, 상세는 `view`, 파티는 `time` 이다. 파티를 `form` 으로 열면 `파티 수정` 을 누른 장면이다. 상세에서 `form` 으로 열면 `수정` 을 누른 장면이다 */
    initialStep?: Step
    /** 처음 값 위에 덧씌우는 값 */
    initialDraft?: Partial<AppointmentDraft>
    /** 시트 위에 뜬 확인 창 */
    initialNotice?: { kind: AppointmentNoticeKind; atSave?: boolean }
  },
): React.JSX.Element {
  const { target } = props
  const now = new Date(useSceneNow())
  const todayKey = getCurrentKstDateKey(now)
  const linked = props.party ?? null
  const editing = target !== undefined || linked !== null
  const schedule = target?.occurrence.appointment.schedule
  const repeating = schedule?.type === 'weekly'
  const past = target !== undefined && isPastWeek(target.weekStart, todayKey)
  const firstStep: Step = props.initialStep ?? (linked !== null ? 'time' : editing ? 'view' : 'form')
  // 상세에서 `수정` 을 누르면 반복 약속은 그 주의 반복 요일에서, 이 주만 고친 회차는 고친 날짜에서 연다.
  const overridden = target !== undefined && target.occurrence.appointment.exceptions[target.weekStart] !== undefined
  const editsWeekly = target !== undefined && firstStep !== 'view' && schedule?.type === 'weekly'

  const [draft, setDraft] = useState<AppointmentDraft>(() => {
    if (linked !== null) {
      return firstStep === 'time' ? draftOfParty(linked.party, linked.occurrence, now) : { ...draftOfParty(linked.party, null, now), repeats: true, timeEachWeek: true }
    }
    const base = target === undefined ? initialDraft(now, props.repeats ?? false) : draftFromOccurrence(target.occurrence)
    const opened =
      editsWeekly && target !== undefined && schedule?.type === 'weekly'
        ? { ...base, startDateKey: overridden ? target.occurrence.dateKey : dateInWeek(target.weekStart, schedule.weekday) }
        : base
    return { ...opened, ...props.initialDraft }
  })
  const [step, setStep] = useState<Step>(firstStep)
  const [thisWeekOnly, setThisWeekOnly] = useState(editsWeekly && overridden)
  const [notice, setNotice] = useState(props.initialNotice ?? null)
  const source = props.pickerSource ?? EMPTY_PICKER
  const [ocid, setOcid] = useState(source.initialOcid)
  // 보스 추가 단계는 시트의 보스 목록을 그대로 받아 와 선택 줄에 둔다.
  const [picked, setPicked] = useState<PartyAppointmentBoss[]>(() => [...draft.bosses])

  function update(patch: Partial<AppointmentDraft>): void {
    setDraft((current) => ({ ...current, ...patch }))
  }

  const timeEachWeek = draft.timeEachWeek === true
  const savable = canSave(draft)
  const weekday = WEEKDAY_LABELS[new Date(`${draft.startDateKey}T00:00:00Z`).getUTCDay()]
  const repeatWeekday = WEEKDAY_LABELS[repeatWeekdayOf(draft, schedule, step === 'view' || thisWeekOnly)]
  const byWeekday = (step === 'time' || draft.repeats) && !(editing && thisWeekOnly)
  const inBosses = step === 'bosses'
  const startDate = new Date(`${draft.startDateKey}T00:00:00Z`)

  const addTitle = draft.repeats ? '반복 스케줄 추가' : '스케줄 추가'
  const viewHeader = <Text className="text-base font-bold text-text">스케줄</Text>
  const formHeader = editing ? (
    <BackHeader
      label={linked === null ? '상세로 돌아가기' : '시간 정하기로 돌아가기'}
      title="스케줄 수정"
      onPress={() => setStep(linked === null ? 'view' : 'time')}
    />
  ) : (
    <Text className="text-base font-bold text-text">{addTitle}</Text>
  )
  const timeHeader = <Text className="text-base font-bold text-text">시간 정하기</Text>
  const bossesHeader = <BackHeader label="뒤로" title="보스 추가" onPress={() => setStep('form')} />

  const viewFooter = past ? (
    <Text className="py-2 text-center text-xs text-text-muted">지난 주 스케줄은 볼 수만 있어요</Text>
  ) : (
    <View className="gap-1">
      <SheetActionButton label="수정" onPress={() => setStep('form')} />
      {linked === null && <FooterTextButton label="삭제" danger onPress={() => setNotice({ kind: 'delete' })} />}
    </View>
  )
  const timeFooter = (
    <View className="gap-1">
      <SheetActionButton label="저장" disabled={!savable} onPress={() => props.onClose()} />
      <FooterTextButton label="파티 수정" onPress={noop} />
    </View>
  )
  const formFooter = (
    <View className="gap-3">
      {editing && repeating && (
        <Pressable
          role="checkbox"
          aria-label="이 주만 적용하기"
          disabled={timeEachWeek}
          onPress={() => setThisWeekOnly(!thisWeekOnly)}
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
        <SheetActionButton label="저장" disabled={!savable} onPress={() => props.onClose()} />
        {linked !== null && <FooterTextButton label="삭제" danger onPress={() => setNotice({ kind: 'delete' })} />}
      </View>
    </View>
  )
  const bossesFooter = (
    <BossPickerTray
      picked={picked}
      grouped
      countLabel={`${picked.length}개 선택됨`}
      confirmLabel={`${picked.length}개 추가`}
      emptyLabel="보스를 선택해주세요"
      names={props.names}
      faces={props.faces}
      flight={null}
      onFlightDone={noop}
      onReorder={setPicked}
      onPressItem={noop}
      onConfirm={() => {
        update({ bosses: orderByCharacter(picked) })
        setStep('form')
      }}
    />
  )

  /** 추가 · 수정 · 시간 정하기의 고르는 타일 */
  function editableBand(options: { weekStart?: string; disabled?: boolean } = {}): React.JSX.Element {
    return (
      <AppointmentTimeBand
        {...options}
        todayKey={todayKey}
        startDateKey={draft.startDateKey}
        startMinutes={draft.startMinutes}
        endMinutes={draft.endMinutes}
        endInvalid={durationOf(draft) <= 0}
        undecided={draft.undecided}
        onChangeStart={noop}
        onChangeEnd={noop}
        onChangeWeekday={byWeekday ? noop : undefined}
      />
    )
  }

  const formBody = (
    <View className="gap-5 pb-2">
      {draft.repeats ? (
        <View className="gap-3">
          <TutorialAnchor name="party-weekly-time" className="mx-4 self-start">
            <Pressable
              role="checkbox"
              aria-label="매주 시간 정하기"
              disabled={thisWeekOnly}
              onPress={() => update({ timeEachWeek: !timeEachWeek })}
              className={`flex-row items-center gap-2 ${thisWeekOnly ? 'opacity-40' : ''}`}
            >
              <CheckBox checked={timeEachWeek} />
              <Text className="text-sm font-semibold text-text">매주 시간 정하기</Text>
            </Pressable>
          </TutorialAnchor>
          {editableBand({ disabled: timeEachWeek })}
        </View>
      ) : (
        editableBand()
      )}
      <View>
        <AppointmentBossList
          bosses={draft.bosses}
          names={props.names}
          faces={props.faces}
          onChange={(bosses) => update({ bosses })}
          onAdd={() => {
            setPicked([...draft.bosses])
            setStep('bosses')
          }}
        />
        <TutorialAnchor name="party-bosses" pointerEvents="none" className="absolute inset-x-2.5 inset-y-0" />
      </View>
      <AppointmentAlarmField
        alarmOn={draft.alarmOn}
        leadMinutes={draft.leadMinutes}
        onToggle={(alarmOn) => update({ alarmOn })}
        onChangeLead={(leadMinutes) => update({ leadMinutes })}
      />
      <AppointmentMemoField memo={draft.memo} onPress={noop} />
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
        onChangeStart={noop}
        onChangeEnd={noop}
      />
      <AppointmentBossList readOnly bosses={draft.bosses} names={props.names} faces={props.faces} onChange={noop} onAdd={noop} />
      <AppointmentSummaryTiles leadMinutes={draft.alarmOn ? draft.leadMinutes : null} repeats={draft.repeats} weekday={repeatWeekday ?? ''} />
      <AppointmentMemoField readOnly memo={draft.memo} onPress={noop} />
    </View>
  )
  const timeBody = linked !== null && (
    <View className="gap-5 pb-2">
      <View className="gap-3">
        <Pressable role="checkbox" aria-label="매주 시간 정하기" aria-checked onPress={noop} className="mx-4 flex-row items-center gap-2 self-start">
          <CheckBox checked />
          <Text className="text-sm font-semibold text-text">매주 시간 정하기</Text>
        </Pressable>
        {editableBand({ weekStart: linked.weekStart })}
      </View>
      <AppointmentBossList readOnly bosses={draft.bosses} names={props.names} faces={props.faces} onChange={noop} onAdd={noop} />
      <AppointmentMemoField readOnly memo={draft.memo} onPress={noop} />
    </View>
  )
  const registeredBossKeys = inBosses
    ? scheduledBossKeys({ appointments: props.appointments ?? [], ocid, dateKey: draft.startDateKey, excludeId: target?.occurrence.appointment.id })
    : null
  const sections = source.sectionsOf(ocid)
  const bossesBody = (
    <BossPickerBody
      character={<PickerCharacterSelect characters={source.characters} ocid={ocid} onSelect={setOcid} />}
      toggleBelow
      groups={[
        { key: 'party', label: '파티', tiles: sections.party },
        { key: 'scheduler', label: '스케줄러', tiles: sections.scheduler },
        { key: 'all', label: '모든 보스', tiles: sections.all, onlyWithAll: true },
      ]}
      isSelected={(tile) => isPicked(picked, ocid, tile.bossKey)}
      isRegistered={(tile) => registeredBossKeys?.has(tile.bossKey) === true}
      onPressTile={noop}
    />
  )

  const steps: Record<Step, { label: string; header: ReactNode; footer: ReactNode; body: ReactNode }> = {
    view: { label: '스케줄', header: viewHeader, footer: viewFooter, body: viewBody },
    time: { label: '시간 정하기', header: timeHeader, footer: timeFooter, body: timeBody },
    form: { label: editing ? '스케줄 수정' : addTitle, header: formHeader, footer: formFooter, body: formBody },
    bosses: { label: '보스 추가', header: bossesHeader, footer: bossesFooter, body: bossesBody },
  }
  const shown = steps[step]

  return (
    <>
      <BottomSheet
        testId="appointment-sheet"
        label={shown.label}
        stepKey={step}
        resetScrollKey={step}
        minHeightRatio={inBosses ? BOSS_STEP_MIN_HEIGHT_RATIO : undefined}
        onClose={props.onClose}
        header={shown.header}
        footer={shown.footer}
      >
        {shown.body}
      </BottomSheet>
      {notice !== null && (
        <AppointmentNotice
          notice={notice.kind}
          repeatWeekday={notice.kind === 'delete' && repeating ? repeatWeekday : undefined}
          party={linked !== null}
          atSave={notice.atSave}
          onClose={() => setNotice(null)}
        />
      )}
    </>
  )
}
