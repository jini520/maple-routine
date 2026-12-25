/**
 * Figma `Web/파티 스케줄` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 페이지 섹션은 목록 · 보드 · 끝까지 넘긴 보드이고, 나머지 섹션은
 * 화면 한 장(1440×1006)으로 자른 목록 위에 파티 스케줄 창이나 팝오버를 띄운다. 창 섹션은 캔버스 파일 수를 줄이려고 몇 개씩 캔버스 화면
 * 하나에 묶는다. 좁음 · 중간 폭의 페이지는 끝에 둔다. 창의 단계와 팝오버는 장면을 그린 뒤 단추를 눌러 연다(`Pressed`). `파티 스케줄 · 부품`
 * 섹션은 옮기지 않는다. 창 · 팝오버와 본문은 페이지 섹션에, 작은 부품은 웹 디자인 시스템에 있다. 값은 Figma 화면에 그려 둔 그대로다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { agendaDays, thisWeekJumpOf } from '@maple-routine/core/features/party-appointments/agenda'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import type { AppointmentDraft } from '@maple-routine/core/features/party-appointments/draft'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { occurrenceKeyOf, weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { accentOccurrences } from '@maple-routine/core/features/party-appointments/upcoming'
import type { PartyScheduleView } from '@maple-routine/core/features/party-appointments/view-preference'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { supportedDifficultiesOf } from '@maple-routine/core/lib/boss/bosses'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment, PartyAppointmentBoss, PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import type { ReactNode } from 'react'

import type { AppointmentCharacter } from '../../src/components/organisms/AppointmentBossList'
import { PartyTimeButton } from '../../src/components/molecules/PartyTimeButton'
import { AppointmentModal, type AppointmentModalParty } from '../../src/components/organisms/AppointmentModal'
import { PartyTimeModal } from '../../src/components/organisms/PartyTimeModal'
import { PartyScheduleBody, type PartyWeekStepper } from '../../src/components/templates/PartyScheduleBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE, CHEONGMYO, DEMO_CHARACTERS, JINGYEOK_CANNON, KANG_EUNHO, SENA, TAYO, type DemoCharacter } from '../demo'
import { noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

/** 보는 리셋 주의 목요일. 장면의 지금(`SCENE_NOW`, 목요일 18:30)이 든 주다 */
const THIS_WEEK = '2026-11-26'
/** 반복 약속이 시작된 주. 이번 주보다 앞이기만 하면 된다 */
const FROM_WEEK = '2026-11-19'

const BOTH: readonly WebTheme[] = ['light', 'dark']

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
  weekly('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a02', 5, '14:00', 120, 10, [
    boss(KANG_EUNHO, 'jupiter', 'hard'),
    boss(KANG_EUNHO, 'guardian_kalos', 'extreme'),
    boss(JINGYEOK_CANNON, 'jupiter', 'hard'),
    boss(JINGYEOK_CANNON, 'guardian_kalos', 'extreme'),
    boss(CHEONGMYO, 'jupiter', 'hard'),
    boss(SENA, 'jupiter', 'hard'),
  ]),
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

/** 매주 시간을 정하는 파티 넷. 둘은 이번 주 시간을 정했고 둘은 시간 미정이다 */
const PARTIES: Party[] = [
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

/** 배선이 창에 넘기는 약속과 파티 목록. 데모에는 숨길 캐릭터가 없다 */
const PARTY = { appointments: APPOINTMENTS, stored: APPOINTMENTS, hidden: () => false, parties: PARTIES, storedParties: PARTIES }

/** 배선(`appointments-host.tsx`)이 스케줄러 캐릭터에서 만드는 `ocid → 이름 · 얼굴 · 월드` */
const CHARACTERS: ReadonlyMap<string, AppointmentCharacter> = new Map(
  DEMO_CHARACTERS.map((character) => [character.ocid, { name: character.name, imageUrl: character.imageUrl, worldKey: character.worldKey }]),
)

const TODAY = THIS_WEEK
const OCCURRENCES = occurrencesInWeek(APPOINTMENTS, THIS_WEEK)
const AGENDA = agendaDays(OCCURRENCES)
/** 시간표. 배선처럼 다음 회차(금요일 14:00)를 강조한다 */
const TIMELINE = weekTimeline(OCCURRENCES, THIS_WEEK, SCENE_NOW, new Set(accentOccurrences(APPOINTMENTS, new Date(SCENE_NOW)).map(occurrenceKeyOf)))

/** 주 이동 줄. 배선처럼 이번 주를 보고 있어 양쪽 겹화살표가 막힌다 */
const PERIOD = formatBossProfitPeriodLabel('weekly', THIS_WEEK, new Date(SCENE_NOW))
const JUMP = thisWeekJumpOf(THIS_WEEK, THIS_WEEK)
const STEPPER: PartyWeekStepper = {
  primary: PERIOD.primary,
  secondary: PERIOD.secondary,
  jumpBack: { label: '이번 주로 이동', disabled: JUMP !== 'back', onClick: noop },
  prev: { label: '이전 주', onClick: noop },
  next: { label: '다음 주', onClick: noop },
  jumpForward: { label: '이번 주로 이동', disabled: JUMP !== 'forward', onClick: noop },
}

/** 상세 · 수정 · 삭제 확인으로 여는 회차. 금요일 14:00 회차다 */
const FRIDAY: PartyAppointmentOccurrence = OCCURRENCES.find((occurrence) => occurrence.appointment.id === APPOINTMENTS[1]!.id)!
const FRIDAY_TARGET = { occurrence: FRIDAY, weekStart: THIS_WEEK }

/** 추가 폼에 적어 둔 값. 토요일 23:00 부터 다음 날 00:30 까지 넷의 보스 일곱과 10분 전 알림이다 */
const ADD_DRAFT: Partial<AppointmentDraft> = {
  startDateKey: '2026-11-28',
  startMinutes: 23 * 60,
  endMinutes: 30,
  bosses: [
    boss(ADELE, 'guardian_kalos', 'chaos'),
    ...[KANG_EUNHO, JINGYEOK_CANNON, SENA].flatMap((character) => [boss(character, 'lotus', 'extreme'), boss(character, 'radiant_malefic_star', 'normal')]),
  ],
  alarmOn: true,
  leadMinutes: 10,
}

/** 보스 타일 하나. 타일은 난이도를 적지 않아 가장 높은 난이도를 쓴다 */
function tile(bossKey: string): PickerTile {
  const difficulties = supportedDifficultiesOf(bossKey)
  return { bossKey, difficulty: difficulties[difficulties.length - 1] ?? '' }
}

/** Figma 가 그린 아델의 `파티` · `스케줄러` 묶음. 다른 캐릭터는 그리지 않아 비운다 */
const ADELE_SECTIONS = {
  party: ['guardian_kalos', 'lotus', 'first_adversary', 'kaling', 'radiant_malefic_star'].map(tile),
  scheduler: ['chosen_seren', 'limbo', 'bardrix'].map(tile),
  all: [],
}
const NO_SECTIONS = { party: [], scheduler: [], all: [] }
const sectionsOf = (ocid: string) => (ocid === ADELE.ocid ? ADELE_SECTIONS : NO_SECTIONS)

/** 배선이 창에 넘기는 보스 고르기 원천. 아델로 연다 */
const PICKER: BossPickerSource = {
  characters: DEMO_CHARACTERS.map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    imageUrl: character.imageUrl,
    worldKey: character.worldKey,
    registeredCount: sectionsOf(character.ocid).scheduler.length,
  })),
  initialOcid: ADELE.ocid,
  sectionsOf,
}

/**
 * 파티 스케줄 페이지 한 장. `children` 은 배선처럼 본문 뒤에 띄우는 창이다. 좁은 폭의 스케줄 · 파티 시간 정하기는 본문 자리에 서는 페이지라,
 * 배선처럼 `covered` 로 본문을 숨긴다
 */
function PartyPage({
  theme,
  view,
  partyTime,
  covered = false,
  children,
}: {
  readonly theme: WebTheme
  readonly view: PartyScheduleView
  readonly covered?: boolean
  readonly partyTime?: ReactNode
  readonly children?: ReactNode
}): React.JSX.Element {
  const faq = useFaqSheet('appointments')
  return (
    <WebPage pathname="/appointments" theme={theme}>
      {covered ? null : (
        <PartyScheduleBody
          faq={faq}
          view={view}
          onSelectView={noop}
          stepper={STEPPER}
          timeline={TIMELINE}
          agenda={AGENDA}
          todayKey={TODAY}
          nowMs={SCENE_NOW}
          characters={CHARACTERS}
          onPressOccurrence={noop}
          onCreate={noop}
          partyTime={partyTime}
        />
      )}
      {children}
    </WebPage>
  )
}

/** 파티 스케줄 창. 배선이 넘기는 약속 목록 · 보스 고르기 원천을 데모 값으로 넣는다 */
function Modal({
  target,
  timeTarget,
  repeats,
  draft,
}: {
  readonly target?: typeof FRIDAY_TARGET
  readonly timeTarget?: AppointmentModalParty
  readonly repeats?: boolean
  readonly draft?: Partial<AppointmentDraft>
}) {
  return <AppointmentModal target={target} timeTarget={timeTarget} repeats={repeats} initialDraft={draft} party={PARTY} pickerSource={PICKER} characters={CHARACTERS} onClose={noop} />
}

/** 파티 시간 정하기 창 */
function PartyList() {
  return <PartyTimeModal parties={PARTIES} stored={DECIDED} characters={CHARACTERS} weekStart={THIS_WEEK} onChangeWeek={noop} onSelect={noop} onClose={noop} />
}

/**
 * 화면 한 장으로 자른 목록 위에 창이나 팝오버를 띄운 장면
 * @param names 그린 뒤 차례로 누를 단추
 * @param partyTime 제목 줄의 시간 미정 버튼. 등록한 파티가 있는 장면만 준다
 */
function overList(name: string, layer: ReactNode, names?: readonly string[], partyTime?: ReactNode): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names}>
        <PartyPage theme={theme} view="list" partyTime={partyTime}>
          {layer}
        </PartyPage>
      </Pressed>
    ),
  }
}

/**
 * 좁은 폭에서 창 대신 여는 ‹ 페이지
 * @param names 그린 뒤 차례로 누를 단추
 */
function phonePage(name: string, height: number, layer: ReactNode, names?: readonly string[]): Scene {
  return narrowScene(
    'phone',
    name,
    (theme) => (
      <Pressed names={names}>
        <PartyPage theme={theme} view="list" covered>
          {layer}
        </PartyPage>
      </Pressed>
    ),
    { height },
  )
}

/** 가로로 넘치는 보드를 끝까지 넘긴다 */
function scrollBoardToEnd(root: HTMLElement): void {
  const scroller = [...root.querySelectorAll('div')].find((element) => getComputedStyle(element).overflowX === 'auto' && element.scrollWidth > element.clientWidth)
  if (scroller !== undefined) scroller.scrollLeft = scroller.scrollWidth - scroller.clientWidth
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

/** 보스 추가 장면이 누르는 단추. 보스 고르기를 열고 스우의 난이도 팝오버를 연다 */
const BOSS_STEPS = ['보스 추가', '스우 난이도 변경 · 제거']
const PARTY_BUTTON = <PartyTimeButton undecided={2} onClick={noop} />
const WEEKLY_TIME_DRAFT: Partial<AppointmentDraft> = { ...ADD_DRAFT, timeEachWeek: true }
const MEMO_DRAFT: Partial<AppointmentDraft> = { ...ADD_DRAFT, memo: '3채널 파티 방, 엘릭서 챙기기' }

/**
 * `Web/Modal` 의 파티 스케줄 섹션 칸. 높이는 그린 창을 잰 값이다. 반복 스케줄 삭제 확인은 확인 창의 글이 상세 창 부품 안에 있어, 배선처럼
 * 상세 창 위에 띄운 그대로 그린다
 */
const MODALS: readonly Scene[] = [
  windowScene('AppointmentModal · 웹 · 상세', 720, 905, () => <Modal target={FRIDAY_TARGET} />),
  windowScene('AppointmentModal · 웹 · 추가 폼', 720, 905, () => <Modal repeats draft={ADD_DRAFT} />),
  windowScene('AppointmentModal · 웹 · 보스 추가', 720, 905, () => (
    <Pressed names={BOSS_STEPS}>
      <Modal repeats draft={ADD_DRAFT} />
    </Pressed>
  )),
  windowScene('AppointmentModal · 웹 · 수정', 720, 905, () => (
    <Pressed names={['수정']}>
      <Modal target={FRIDAY_TARGET} />
    </Pressed>
  )),
  windowScene('AppointmentModal · 웹 · 메모 입력', 720, 905, () => <Modal repeats draft={MEMO_DRAFT} />),
  windowScene('AppointmentModal · 웹 · 매주 시간 정하기를 켠 추가 폼', 720, 905, () => <Modal repeats draft={WEEKLY_TIME_DRAFT} />),
  windowScene('PartyTimeModal · 웹', 480, 558, () => <PartyList />),
  windowScene('AppointmentModal · 웹 · 시간 정하기 · 시간 미정', 720, 905, () => <Modal timeTarget={UNDECIDED_PARTY} />),
  windowScene('AppointmentModal · 웹 · 시간 정하기 · 정함', 720, 905, () => <Modal timeTarget={DECIDED_PARTY} />),
  windowScene('AppointmentModal · 웹 · 파티 수정', 720, 905, () => (
    <Pressed names={['파티 수정']}>
      <Modal timeTarget={DECIDED_PARTY} />
    </Pressed>
  )),
  windowScene('NoticeModal · 파티 삭제 확인', 720, 905, () => (
    <Pressed names={['파티 수정', '삭제']}>
      <Modal timeTarget={DECIDED_PARTY} />
    </Pressed>
  )),
  windowScene('NoticeModal · 반복 스케줄 삭제 확인', 720, 905, () => (
    <Pressed names={['삭제']}>
      <Modal target={FRIDAY_TARGET} />
    </Pressed>
  )),
]

/** `Web/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = {
  list: (theme) => <PartyPage theme={theme} view="list" />,
  menu: (theme) => (
    <Pressed names={['스케줄 추가']}>
      <PartyPage theme={theme} view="list" />
    </Pressed>
  ),
  add: (theme) => (
    <PartyPage theme={theme} view="list">
      <Modal repeats />
    </PartyPage>
  ),
  undecided: (theme) => (
    <PartyPage theme={theme} view="list">
      <Modal repeats draft={{ timeEachWeek: true }} />
    </PartyPage>
  ),
  saved: (theme) => <PartyPage theme={theme} view="list" partyTime={<PartyTimeButton undecided={1} onClick={noop} />} />,
} satisfies Record<string, Scene['render']>

export const page: CanvasPage = {
  name: 'Web/파티 스케줄',
  rows: [
    [
      board('web-party-page', '파티 스케줄 · 페이지', [
        { name: '목록', width: PAGE_WIDTH, height: 2499, render: (theme) => <PartyPage theme={theme} view="list" /> },
        { name: '보드', width: PAGE_WIDTH, height: 1145, render: (theme) => <PartyPage theme={theme} view="board" /> },
        {
          name: '보드 · 끝까지 넘긴 모양',
          width: PAGE_WIDTH,
          height: 1145,
          render: (theme) => (
            <Pressed after={scrollBoardToEnd}>
              <PartyPage theme={theme} view="board" />
            </Pressed>
          ),
        },
      ]),
    ],
    [
      board('web-party-windows', '파티 스케줄 · 상세 · 추가 창', [
        overList('상세 · 일정을 누르면', <Modal target={FRIDAY_TARGET} />),
        overList('추가 메뉴 · ＋ 를 누르면', null, ['스케줄 추가']),
        overList('추가 폼 · 매주 반복', <Modal repeats draft={ADD_DRAFT} />),
        overList('매주 시간 정하기를 켜면', <Modal repeats draft={WEEKLY_TIME_DRAFT} />),
        overList('시간 고르기 · 시작 · 종료 타일을 누르면', <Modal repeats draft={ADD_DRAFT} />, ['시작 시각 고르기']),
        overList('직접 알림 · 알림의 직접을 누르면', <Modal repeats draft={{ ...ADD_DRAFT, leadMinutes: 90 }} />, ['직접 · 1시간 30분 전']),
        overList('메모 입력 · 메모 칸을 눌러 바로 쓴다', <Modal repeats draft={MEMO_DRAFT} />),
      ]),
    ],
    [
      board('web-party-windows-more', '파티 스케줄 · 한 번만 · 보스 추가 · 수정 · 삭제 창', [
        overList('한 번만 추가 · 날짜 타일을 누르면', <Modal draft={ADD_DRAFT} />, ['날짜 고르기']),
        overList('보스 추가 · 보스 추가 칸을 누르면', <Modal repeats draft={ADD_DRAFT} />, BOSS_STEPS),
        overList('수정 · 상세에서 수정을 누르면', <Modal target={FRIDAY_TARGET} />, ['수정']),
        overList('삭제 확인 · 상세에서 삭제를 누르면', <Modal target={FRIDAY_TARGET} />, ['삭제']),
      ]),
    ],
    [
      board('web-party-time-windows', '파티 스케줄 · 파티 시간 정하기 · 파티 수정 창', [
        overList('시간 미정 버튼 · 등록한 파티가 있으면', null, undefined, PARTY_BUTTON),
        overList('파티 시간 정하기 · 시간 미정을 누르면', <PartyList />, undefined, PARTY_BUTTON),
        overList('시간 정하기 · 시간 미정인 파티를 누르면', <Modal timeTarget={UNDECIDED_PARTY} />, undefined, PARTY_BUTTON),
        overList('시간 정하기 · 시간을 정한 파티를 누르면', <Modal timeTarget={DECIDED_PARTY} />, undefined, PARTY_BUTTON),
        overList('파티 수정 · 시간 정하기에서 파티 수정을 누르면', <Modal timeTarget={DECIDED_PARTY} />, ['파티 수정'], PARTY_BUTTON),
        overList('파티 삭제 확인 · 파티 수정에서 삭제를 누르면', <Modal timeTarget={DECIDED_PARTY} />, ['파티 수정', '삭제'], PARTY_BUTTON),
      ]),
    ],
    [
      board('web-party-phone', '파티 스케줄 · 좁은 폭', [
        narrowScene('phone', '목록', (theme) => <PartyPage theme={theme} view="list" partyTime={PARTY_BUTTON} />, { height: 2781 }),
        narrowScene('phone', '보드 · 손으로 넘긴다', (theme) => <PartyPage theme={theme} view="board" partyTime={PARTY_BUTTON} />, { height: 1472 }),
        phonePage('상세 페이지', 1395, <Modal target={FRIDAY_TARGET} />),
      ]),
      board('web-party-phone-forms', '파티 스케줄 · 좁은 폭 · 추가 · 시간 정하기 페이지', [
        phonePage('추가 · 매주 반복', 1682, <Modal repeats draft={ADD_DRAFT} />),
        phonePage('추가 · 한 번만', 1590, <Modal draft={ADD_DRAFT} />),
        phonePage('보스 추가 · 타일은 한 줄에 다섯', 1322, <Modal repeats draft={ADD_DRAFT} />, BOSS_STEPS.slice(0, 1)),
        phonePage('파티 시간 정하기', 1131, <PartyList />),
        phonePage('시간 정하기 · 시간을 정한 파티', 1081, <Modal timeTarget={DECIDED_PARTY} />),
      ]),
      board('web-party-mid', '파티 스케줄 · 중간 폭', [
        narrowScene('mid', '목록', (theme) => <PartyPage theme={theme} view="list" partyTime={PARTY_BUTTON} />, { height: 2713 }),
        narrowScene('mid', '보드', (theme) => <PartyPage theme={theme} view="board" partyTime={PARTY_BUTTON} />, { height: 1199 }),
        narrowScene('mid', '추가 창 · 날짜와 시각이 두 줄로 접히고 보스 묶음은 두 열', (theme) => (
          <PartyPage theme={theme} view="list" partyTime={PARTY_BUTTON}>
            <Modal draft={ADD_DRAFT} />
          </PartyPage>
        )),
      ]),
    ],
  ],
  modals: MODALS,
}
