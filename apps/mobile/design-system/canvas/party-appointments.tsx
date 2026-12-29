/**
 * Figma `App/파티 스케줄` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 부품 · 창과 시트 섹션마다 캔버스 화면 하나이고, 화면 섹션은
 * 테마 여섯으로 그린 장면 · 라이트와 다크로 그린 상태 · 시트 장면으로 나눈다. 캔버스 화면은 줄이 테마이고 열이 장면이라 그린 테마가 다른
 * 장면을 한 판에 두지 못하기 때문이다. 값은 Figma 화면에 그려 둔 그대로이고, 보스 이름은 게임 데이터 fixture 에서 읽는다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { AppointmentDraft } from '@maple-routine/core/features/party-appointments/draft'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { occurrenceKeyOf, weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { accentOccurrences } from '@maple-routine/core/features/party-appointments/upcoming'
import { supportedDifficultiesOf } from '@maple-routine/core/lib/boss/bosses'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment, PartyAppointmentBoss, PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import type { ReactNode } from 'react'

import { occurrenceCharactersOf, type OccurrenceCharacterInfo } from '../../src/app/party-appointments/occurrence-characters'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { ADELE, CHEONGMYO, JINGYEOK_CANNON, KANG_EUNHO, SENA, TAYO, type DemoCharacter } from '../demo'
import { Card } from '../parts/atoms/Card'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { AppointmentAlarmField } from '../screens/party-appointments/AppointmentAlarmField'
import { AppointmentBossList } from '../screens/party-appointments/AppointmentBossList'
import { AppointmentMemoField } from '../screens/party-appointments/AppointmentMemoField'
import { AppointmentNotice, AppointmentSheet, type AppointmentNoticeKind } from '../screens/party-appointments/AppointmentSheet'
import { AppointmentsScreen } from '../screens/party-appointments/AppointmentsScreen'
import { AppointmentSummaryTiles } from '../screens/party-appointments/AppointmentSummaryTiles'
import { AppointmentTimeBand } from '../screens/party-appointments/AppointmentTimeBand'
import { AppointmentWeekdayTile } from '../screens/party-appointments/AppointmentWeekdayTile'
import { CharacterGroupHeader } from '../screens/party-appointments/CharacterGroupHeader'
import { OccurrenceCard } from '../screens/party-appointments/OccurrenceCard'
import { OccurrenceCharacterCells } from '../screens/party-appointments/OccurrenceCharacterCells'
import { OccurrenceExtras } from '../screens/party-appointments/OccurrenceExtras'
import { PartyTimeScreen } from '../screens/party-appointments/PartyTimeScreen'
import { PickerCharacterSelect } from '../screens/party-appointments/PickerCharacterSelect'
import { ScheduleTimeline } from '../screens/party-appointments/ScheduleTimeline'
import { ScrollAt, StackScreen, TabScreen, type ScrollPosition } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'

/** 화면의 지금. today 와 같은 목요일 18:30 이라 목요일 10:00 회차는 끝났고 금요일 14:00 회차가 다음이다 */
const PARTY_NOW = Date.parse('2026-11-26T18:30:00+09:00')
/** 보는 리셋 주의 목요일 */
const THIS_WEEK = '2026-11-26'
/** 반복 약속이 시작된 주. 이번 주보다 앞이기만 하면 된다 */
const FROM_WEEK = '2026-11-19'

function noop(): void {}

/** 캐릭터 하나의 보스 한 판 */
function boss(character: DemoCharacter, bossKey: string, difficulty: string): PartyAppointmentBoss {
  return { bossKey, difficulty, ocid: character.ocid }
}

/** 매주 `weekday`(0 = 일요일) `time` 에 서는 약속 */
function weekly(
  id: string,
  weekday: number,
  time: string,
  minutes: number,
  leadMinutes: number | null,
  bosses: PartyAppointmentBoss[],
  memo?: string,
): PartyAppointment {
  return {
    id,
    bosses,
    timeKst: time,
    durationMinutes: minutes,
    leadMinutes,
    schedule: { type: 'weekly', weekday, fromWeek: FROM_WEEK, untilWeek: null },
    exceptions: {},
    ...(memo === undefined ? {} : { memo }),
  }
}

/** 이번 주 약속. Figma 목록의 회차 여덟이고, 토요일 17:00 만 한 번이다 */
const APPOINTMENTS: PartyAppointment[] = [
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a11', 4, '10:00', 150, 10, [boss(ADELE, 'bardrix', 'extreme'), boss(ADELE, 'limbo', 'extreme')], '목요일 오전 보스'),
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a02', 5, '14:00', 120, 10, [boss(KANG_EUNHO, 'jupiter', 'hard')]),
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a13', 6, '11:30', 180, 30, [boss(CHEONGMYO, 'kaling', 'extreme'), boss(CHEONGMYO, 'bellona', 'hard')], '카링 끝나고 바로 벨로나'),
  {
    id: '2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a14',
    bosses: [ADELE, KANG_EUNHO, JINGYEOK_CANNON, SENA].map((character) => boss(character, 'black_mage', 'extreme')),
    timeKst: '17:00',
    durationMinutes: 180,
    leadMinutes: 60,
    schedule: { type: 'once', dateKey: '2026-11-28' },
    exceptions: {},
    memo: '월간 보스 같이 가요',
  },
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a15', 0, '18:00', 150, 30, [boss(SENA, 'limbo', 'extreme')]),
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a16', 1, '19:30', 120, 10, [boss(JINGYEOK_CANNON, 'first_adversary', 'extreme')]),
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a17', 2, '13:00', 120, null, [boss(ADELE, 'guardian_kalos', 'extreme'), boss(SENA, 'radiant_malefic_star', 'hard')]),
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a18', 3, '20:00', 150, 10, [boss(TAYO, 'chosen_seren', 'extreme')], '세렌 연습'),
]

const DEMO = [ADELE, KANG_EUNHO, JINGYEOK_CANNON, SENA, CHEONGMYO, TAYO]
const CHARACTERS: ReadonlyMap<string, OccurrenceCharacterInfo> = new Map(
  DEMO.map((character) => [character.ocid, { name: character.name, imageUrl: character.imageUrl, worldKey: character.worldKey }]),
)
const NAMES: ReadonlyMap<string, string> = new Map(DEMO.map((character) => [character.ocid, character.name]))
const FACES: ReadonlyMap<string, string | null> = new Map(DEMO.map((character) => [character.ocid, character.imageUrl]))

const OCCURRENCES = occurrencesInWeek(APPOINTMENTS, THIS_WEEK)
/** 시간표. 화면처럼 다음 회차(금요일 14:00)를 강조한다 */
const TIMELINE = weekTimeline(OCCURRENCES, THIS_WEEK, PARTY_NOW, new Set(accentOccurrences(APPOINTMENTS, new Date(PARTY_NOW)).map(occurrenceKeyOf)))

/** 상세 · 수정 · 보스 추가로 여는 회차. 청묘의 토요일 11:30 카링 · 벨로나다 */
const SATURDAY: PartyAppointmentOccurrence = OCCURRENCES.find((occurrence) => occurrence.appointment.id === APPOINTMENTS[2]!.id)!
const SATURDAY_TARGET = { occurrence: SATURDAY, weekStart: THIS_WEEK }

/** 매주 시간을 정하는 파티 넷. 둘은 이번 주 시간을 정했고 둘은 시간 미정이다 */
const PARTIES: readonly Party[] = [
  { id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf01', bosses: [boss(TAYO, 'chosen_seren', 'extreme')], leadMinutes: 10, memo: '세렌 연습' },
  { id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf02', bosses: [boss(CHEONGMYO, 'kaling', 'extreme'), boss(CHEONGMYO, 'bellona', 'hard')], leadMinutes: 30 },
  { id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf03', bosses: [boss(SENA, 'limbo', 'extreme')], leadMinutes: 30 },
  { id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf04', bosses: [boss(JINGYEOK_CANNON, 'first_adversary', 'extreme')], leadMinutes: 10 },
]

/** 파티에서 정한 이번 주의 스케줄 */
function decided(id: string, party: Party, dateKey: string, time: string, minutes: number): PartyAppointment {
  return {
    id,
    bosses: party.bosses,
    timeKst: time,
    durationMinutes: minutes,
    leadMinutes: party.leadMinutes,
    schedule: { type: 'once', dateKey },
    exceptions: {},
    partyId: party.id,
  }
}
const DECIDED: readonly PartyAppointment[] = [
  decided('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a31', PARTIES[2]!, '2026-11-29', '18:00', 150),
  decided('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a32', PARTIES[3]!, '2026-11-30', '19:30', 120),
]
const UNDECIDED_PARTY = { party: PARTIES[0]!, occurrence: null, weekStart: THIS_WEEK }
const DECIDED_PARTY = { party: PARTIES[2]!, occurrence: occurrencesInWeek(DECIDED, THIS_WEEK)[0]!, weekStart: THIS_WEEK }

/** 추가 시트에 적어 둔 값. 아델의 대적자 · 찬란한 흉성을 21:00 까지, 10분 전 알림과 메모다 */
const ADD_DRAFT: Partial<AppointmentDraft> = {
  endMinutes: 21 * 60,
  bosses: [boss(ADELE, 'first_adversary', 'extreme'), boss(ADELE, 'radiant_malefic_star', 'hard')],
  alarmOn: true,
  leadMinutes: 10,
  memo: '파티 방 7번',
}

/** 보스 타일 하나. 타일은 난이도를 적지 않아 가장 높은 난이도를 쓴다 */
function tile(bossKey: string): PickerTile {
  const difficulties = supportedDifficultiesOf(bossKey)
  return { bossKey, difficulty: difficulties[difficulties.length - 1] ?? '' }
}

/** Figma 가 그린 청묘의 `파티` · `스케줄러` 묶음 */
const PICKER_SECTIONS = {
  party: ['guardian_kalos', 'chosen_seren', 'lotus', 'verus_hilla'].map(tile),
  scheduler: ['bardrix', 'limbo', 'jupiter', 'kaling', 'first_adversary', 'bellona', 'radiant_malefic_star', 'darknell', 'black_mage'].map(tile),
  all: [],
}
const PICKER: BossPickerSource = {
  characters: [
    {
      ocid: CHEONGMYO.ocid,
      name: CHEONGMYO.name,
      level: CHEONGMYO.level,
      imageUrl: CHEONGMYO.imageUrl,
      worldKey: CHEONGMYO.worldKey,
      registeredCount: PICKER_SECTIONS.party.length + PICKER_SECTIONS.scheduler.length,
    },
  ],
  initialOcid: CHEONGMYO.ocid,
  sectionsOf: () => PICKER_SECTIONS,
}

/** 장면의 시각 상자. 끝난 회차 · 다음 회차 · 남은 시간이 화면의 지금으로 서게 한다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={PARTY_NOW}>{children}</SceneClockContext.Provider>
}

type ScreenProps = Partial<Parameters<typeof AppointmentsScreen>[0]>

/** 파티 스케줄 탭 화면 한 장. `overlay` 는 하단 바까지 덮는 시트다 */
function partyScene(name: string, position: ScrollPosition, screen: ScreenProps = {}, overlay?: ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Appointments" overlay={overlay}>
          <ScrollAt position={position}>
            <AppointmentsScreen appointments={APPOINTMENTS} characters={CHARACTERS} view="list" {...screen} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 파티 시간 정하기 화면 한 장. `overlay` 는 그 위의 시트다 */
function partyTimeScene(name: string, overlay?: ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <PartyTimeScreen parties={PARTIES} stored={DECIDED} names={NAMES} />
          {overlay}
        </StackScreen>
      </AtNow>
    ),
  }
}

type SheetProps = Partial<Parameters<typeof AppointmentSheet>[0]>

function sheet(props: SheetProps): ReactNode {
  return <AppointmentSheet names={NAMES} faces={FACES} onClose={noop} appointments={APPOINTMENTS} pickerSource={PICKER} {...props} />
}

/** 시트의 상태. 이름은 Figma 변형 이름이다 */
const SHEETS: readonly [string, SheetProps][] = [
  ['상세', { target: SATURDAY_TARGET }],
  ['수정', { target: SATURDAY_TARGET, initialStep: 'form' }],
  ['반복 추가', { repeats: true }],
  ['반복 추가 · 매주 시간 정하기', { repeats: true, initialDraft: { timeEachWeek: true } }],
  ['추가', { initialDraft: ADD_DRAFT }],
  ['보스 추가', { target: SATURDAY_TARGET, initialStep: 'bosses' }],
  ['시간 정하기 · 시간 미정', { party: UNDECIDED_PARTY }],
  ['시간 정하기 · 정함', { party: DECIDED_PARTY }],
  ['파티 수정', { party: DECIDED_PARTY, initialStep: 'form' }],
]

/** 시트 위 확인 창의 상태와 창 높이. 이름은 Figma 변형 이름이다 */
const NOTICES: readonly [string, { notice: AppointmentNoticeKind; repeatWeekday?: string; party?: boolean; atSave?: boolean }, number][] = [
  ['반복 삭제 확인', { notice: 'delete', repeatWeekday: '토' }, 199],
  ['파티 삭제 확인', { notice: 'delete', party: true }, 199],
  ['스케줄 알림 꺼짐', { notice: 'switch', atSave: true }, 181],
  ['스케줄 삭제 확인', { notice: 'delete' }, 182],
  ['기기 알림 꺼짐 · 저장할 때', { notice: 'permission', atSave: true }, 199],
  ['기기 알림 꺼짐 · 켤 때', { notice: 'permission' }, 166],
]

/** 화면 전용 부품 하나를 화면 안쪽 폭의 상자에 담은 칸 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

/** 시트 안의 부품 하나. 시트 바탕 위에 시트의 좌우 여백까지 담는다 */
function sheetPart(name: string, height: number, render: () => ReactNode): PartItem {
  return part(name, 370, height, () => <div className="bg-bg py-4">{render()}</div>)
}

/** 목록 카드와 보드 카드. Figma 부품처럼 금요일 14:00 회차에 캐릭터 묶음만 바꾼다 */
function cardOf(bosses: PartyAppointmentBoss[]): PartyAppointmentOccurrence {
  const appointment = weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a20', 5, '14:00', 120, 10, bosses, '목요일 오전 보스')
  return occurrencesInWeek([appointment], THIS_WEEK)[0]!
}

function card(name: string, bosses: PartyAppointmentBoss[], compact: boolean, height: number): PartItem {
  const width = compact ? 280 : 358
  return part(name, width, height, () => (
    <Card style={{ width }}>
      <OccurrenceCard occurrence={cardOf(bosses)} characters={CHARACTERS} nowMs={PARTY_NOW} todayKey={THIS_WEEK} compact={compact} onPress={noop} />
    </Card>
  ))
}

const FOUR_BLACK_MAGE = [ADELE, KANG_EUNHO, JINGYEOK_CANNON, SENA].map((character) => boss(character, 'black_mage', 'extreme'))
const ADELE_GROUP = occurrenceCharactersOf([boss(ADELE, 'bardrix', 'extreme')], CHARACTERS)
const SATURDAY_BOSSES = SATURDAY.bosses

const PARTS_ITEMS: readonly PartItem[] = [
  part('OccurrenceExtras', 98, 16, () => <OccurrenceExtras leadMinutes={10} repeats />),
  part('OccurrenceCharacterCells · 기본', 334, 74, () => <OccurrenceCharacterCells characters={ADELE_GROUP} />),
  part('OccurrenceCharacterCells · 작게', 334, 66, () => <OccurrenceCharacterCells characters={ADELE_GROUP} compact />),
  card('OccurrenceCard · 캐릭터 하나', [boss(KANG_EUNHO, 'jupiter', 'hard')], false, 154),
  card('OccurrenceCard · 캐릭터 둘', [boss(ADELE, 'guardian_kalos', 'extreme'), boss(SENA, 'radiant_malefic_star', 'hard')], false, 154),
  card('OccurrenceCard · 캐릭터 넷', FOUR_BLACK_MAGE, false, 234),
  card('OccurrenceCard · 캐릭터 하나 · 작게', [boss(KANG_EUNHO, 'bardrix', 'hard')], true, 146),
  card('OccurrenceCard · 캐릭터 둘 · 작게', [boss(ADELE, 'guardian_kalos', 'extreme'), boss(SENA, 'bardrix', 'hard')], true, 146),
  card('OccurrenceCard · 캐릭터 넷 · 작게', FOUR_BLACK_MAGE, true, 218),
  part('ScheduleTimeline · 오늘', 358, 93, () => <ScheduleTimeline days={TIMELINE} todayKey={THIS_WEEK} onPressSegment={noop} />),
  part('ScheduleTimeline · 주간', 358, 297, () => <ScheduleTimeline days={TIMELINE} todayKey={THIS_WEEK} onPressSegment={noop} initialExpanded />),
  sheetPart('AppointmentTimeBand · 추가', 158, () => (
    <AppointmentTimeBand todayKey={THIS_WEEK} startDateKey={THIS_WEEK} startMinutes={19 * 60} endMinutes={21 * 60} endInvalid={false} onChangeStart={noop} onChangeEnd={noop} />
  )),
  sheetPart('AppointmentTimeBand · 상세', 158, () => (
    <AppointmentTimeBand todayKey={THIS_WEEK} startDateKey="2026-11-28" startMinutes={11 * 60 + 30} endMinutes={14 * 60 + 30} endInvalid={false} readOnly onChangeStart={noop} onChangeEnd={noop} />
  )),
  sheetPart('AppointmentTimeBand · 지난 주', 158, () => (
    <AppointmentTimeBand todayKey={THIS_WEEK} startDateKey="2026-11-21" startMinutes={11 * 60 + 30} endMinutes={14 * 60 + 30} endInvalid={false} readOnly muted onChangeStart={noop} onChangeEnd={noop} />
  )),
  sheetPart('AppointmentTimeBand · 시간 미정', 199, () => (
    <AppointmentTimeBand todayKey="2026-11-28" weekStart={THIS_WEEK} undecided={{ day: true, start: true }} startDateKey={THIS_WEEK} startMinutes={0} endMinutes={30} endInvalid={false} onChangeStart={noop} onChangeEnd={noop} onChangeWeekday={noop} />
  )),
  sheetPart('AppointmentWeekdayTile', 133, () => (
    <div className="flex px-4">
      <AppointmentWeekdayTile weekday={4} endsNextDay={false} onChange={noop} />
    </div>
  )),
  sheetPart('AppointmentWeekdayTile · 다음 날까지', 133, () => (
    <div className="flex px-4">
      <AppointmentWeekdayTile weekday={6} endsNextDay onChange={noop} />
    </div>
  )),
  sheetPart('AppointmentWeekdayTile · 한 주의 날짜', 133, () => (
    <div className="flex px-4">
      <AppointmentWeekdayTile weekday={0} weekStart={THIS_WEEK} todayKey="2026-11-28" endsNextDay={false} onChange={noop} />
    </div>
  )),
  sheetPart('AppointmentBossList · 수정', 228, () => <AppointmentBossList bosses={SATURDAY_BOSSES} names={NAMES} faces={FACES} onChange={noop} onAdd={noop} />),
  sheetPart('AppointmentBossList · 상세', 174, () => <AppointmentBossList readOnly bosses={SATURDAY_BOSSES} names={NAMES} faces={FACES} onChange={noop} onAdd={noop} />),
  part('CharacterGroupHeader', 120, 20, () => <CharacterGroupHeader name={CHEONGMYO.name} imageUrl={CHEONGMYO.imageUrl} count={2} />),
  sheetPart('AppointmentAlarmField · 켬', 93, () => <AppointmentAlarmField alarmOn leadMinutes={10} onToggle={noop} onChangeLead={noop} />),
  sheetPart('AppointmentAlarmField · 끔', 93, () => <AppointmentAlarmField alarmOn={false} leadMinutes={10} onToggle={noop} onChangeLead={noop} />),
  sheetPart('AppointmentSummaryTiles', 89, () => <AppointmentSummaryTiles leadMinutes={30} repeats weekday="토" />),
  sheetPart('AppointmentMemoField · 수정', 95, () => <AppointmentMemoField memo={SATURDAY.appointment.memo ?? ''} onPress={noop} />),
  sheetPart('AppointmentMemoField · 상세', 95, () => <AppointmentMemoField readOnly memo={SATURDAY.appointment.memo ?? ''} onPress={noop} />),
  sheetPart('PickerCharacterSelect', 80, () => (
    <div className="px-4">
      <PickerCharacterSelect characters={PICKER.characters} ocid={CHEONGMYO.ocid} onSelect={noop} />
    </div>
  )),
]

/** 화면 위에 뜨는 창 · 시트 하나의 부품 칸. 기기 폭에 창 높이와 위아래 여백을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

function FaqOf(): React.JSX.Element | null {
  const faq = useFaqSheet('appointments')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 시트 칸의 높이. 시트 높이에 아래 여백 10 을 더한 장면 상자다 */
const SHEET_HEIGHTS: Readonly<Record<string, number>> = {
  상세: 650,
  수정: 782,
  '반복 추가': 602,
  '반복 추가 · 매주 시간 정하기': 602,
  추가: 673,
  '보스 추가': 715,
  '시간 정하기 · 시간 미정': 564,
  '시간 정하기 · 정함': 482,
  '파티 수정': 722,
}

const LAYER_ITEMS: readonly PartItem[] = [
  ...SHEETS.map(([name, props]) => layer(`AppointmentSheet · ${name}`, SHEET_HEIGHTS[name] ?? 749, () => sheet(props))),
  ...NOTICES.map(([name, props, height]) =>
    layer(`AppointmentSheet · NoticeModal · ${name}`, height + 80, () => (
      <AppointmentNotice notice={props.notice} repeatWeekday={props.repeatWeekday} party={props.party} atSave={props.atSave} onClose={noop} />
    )),
  ),
  layer('AppointmentsScreen · FaqSheet', 749, () => <FaqOf />),
]

/** App/Modal 에 놓는 창 칸. 이 페이지의 창 · 시트 칸 그대로다 */
export const MODAL_ITEMS: readonly PartItem[] = LAYER_ITEMS

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = {
  list: partyScene('목록', 'top'),
  add: partyScene('반복 추가', 'top', {}, sheet({ repeats: true })),
  undecided: partyScene('반복 추가 · 매주 시간 정하기', 'top', {}, sheet({ repeats: true, initialDraft: { timeEachWeek: true } })),
  saved: partyScene('시간 미정 파티 있음', 'top', { undecidedParties: 1 }),
} as const

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태와 시트를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** Figma 프레임에서 잰 굴린 거리. 토요일 머리가 화면 위에 서는 자리다 */
const SATURDAY_SCROLL = 572
/** Figma 프레임에서 잰 보드의 가로 굴린 거리. 토요일 열이 왼쪽 여백에 붙는 자리다 */
const SATURDAY_BOARD_SCROLL = 600

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...partyScene('세로 목록', 'top', { undecidedParties: 2 }), device: 'tablet-port' },
  { ...partyScene('세로 보드 보기', 'top', { undecidedParties: 2, view: 'board' }), device: 'tablet-port' },
  { ...partyTimeScene('세로 파티 시간 정하기'), device: 'tablet-port' },
  {
    ...partyScene('세로 반복 스케줄 추가', 'top', {}, sheet({ repeats: true, initialDraft: { ...ADD_DRAFT, bosses: FOUR_BLACK_MAGE } })),
    device: 'tablet-port',
  },
  { ...partyScene('가로 목록', 'top', { undecidedParties: 2 }), device: 'tablet-land' },
  { ...partyScene('가로 보드 보기', 'top', { undecidedParties: 2, view: 'board' }), device: 'tablet-land' },
  { ...partyScene('가로 스케줄 상세', 'top', {}, sheet({ target: SATURDAY_TARGET })), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/파티 스케줄',
  rows: [
    [
      { kind: 'parts', id: 'party-appointments-parts', title: '파티 스케줄 · 부품', width: 1640, items: PARTS_ITEMS },
      { kind: 'parts', id: 'party-appointments-layers', title: '파티 스케줄 · 창 · 시트', width: 2380, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'party-appointments-screen',
        title: '파티 스케줄 · 화면',
        themes: ALL_THEMES,
        scenes: [partyScene('맨 위', 'top'), partyScene('맨 아래', 'bottom')],
      },
      {
        kind: 'screens',
        id: 'party-appointments-state',
        title: '파티 스케줄 · 상태',
        themes: TWO_THEMES,
        scenes: [
          partyScene('주간 시간표 펼침', 'top', { timelineExpanded: true }),
          partyScene('시간 미정 파티 있음', 'top', { undecidedParties: 2 }),
          partyScene('추가 메뉴 열림', 'top', { dialOpen: true }),
          partyScene('스케줄 없음', 'top', { appointments: [] }),
          partyScene('토요일까지 내림', SATURDAY_SCROLL),
          partyScene('보드 보기', 'top', { view: 'board' }),
          partyScene('보드 보기 · 토요일로 넘김', 'top', { view: 'board', boardScrollX: SATURDAY_BOARD_SCROLL }),
        ],
      },
      {
        kind: 'screens',
        id: 'party-appointments-party-time',
        title: '파티 스케줄 · 파티 시간 정하기',
        themes: TWO_THEMES,
        scenes: [
          partyTimeScene('파티 시간 정하기'),
          partyTimeScene('시간 미정인 파티', sheet({ party: UNDECIDED_PARTY })),
          partyTimeScene('시간을 정한 파티', sheet({ party: DECIDED_PARTY })),
          partyTimeScene('파티 수정', sheet({ party: DECIDED_PARTY, initialStep: 'form' })),
          partyTimeScene('파티 삭제 확인', sheet({ party: DECIDED_PARTY, initialStep: 'form', initialNotice: { kind: 'delete' } })),
        ],
      },
      {
        kind: 'screens',
        id: 'party-appointments-sheet',
        title: '파티 스케줄 · 시트',
        themes: TWO_THEMES,
        scenes: [
          partyScene('스케줄 상세', 'top', {}, sheet({ target: SATURDAY_TARGET })),
          partyScene('스케줄 수정', 'top', {}, sheet({ target: SATURDAY_TARGET, initialStep: 'form' })),
          partyScene('반복 스케줄 추가', 'top', {}, sheet({ repeats: true })),
          partyScene('반복 스케줄 추가 · 매주 시간 정하기', 'top', {}, sheet({ repeats: true, initialDraft: { timeEachWeek: true } })),
          partyScene('스케줄 추가', 'top', {}, sheet({ initialDraft: ADD_DRAFT })),
          partyScene('보스 추가', 'top', {}, sheet({ target: SATURDAY_TARGET, initialStep: 'bosses' })),
          partyScene('반복 스케줄 삭제 확인', 'top', {}, sheet({ target: SATURDAY_TARGET, initialNotice: { kind: 'delete' } })),
          partyScene('스케줄 알림 꺼짐', 'top', {}, sheet({ initialDraft: ADD_DRAFT, initialNotice: { kind: 'switch', atSave: true } })),
        ],
      },
    ],
  ],
}
