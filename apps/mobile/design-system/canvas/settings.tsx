/**
 * 화면 캔버스의 `App/더보기` 페이지. 더보기 탭과 그 아래 설정 · 소식 · 계정 · MVP 등급 · 캐릭터 관리 화면의 부품 · 창 · 시트 · 화면 · 상태다.
 *
 * 공지는 운영 공지(`notices.ts`)이고 계정 · 캐릭터 · MVP 등급은 데모 값이다. 두 메이플 ID 는 6월 4일부터 블랙이다. 데이터 삭제 물음의 건수와
 * 작업 진행 창의 건수, 등급 시트 · 등급 기록 삭제 창의 날짜는 Figma 의 같은 창에 적힌 값이다
 */
import type { ReactNode } from 'react'

import { summarizeAccount } from '@maple-routine/core/features/character-manage/derivations'
import type { ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import { dataStartChoiceRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import { mvpBulkFeeTask, mvpRecalcFeeTask } from '@maple-routine/core/features/mvp-grade/tasks'
import { NOTICE_KIND_LABELS } from '@maple-routine/core/features/notice/notice-display'
import type { TaskProgressView } from '@maple-routine/core/features/resumable-task/store'
import type { MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'
import { DEFAULT_BAR_ORDER } from '@maple-routine/core/navigation/bar-groups'
import type { CacheDataCounts } from '@maple-routine/core/storage/cache-data'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'

import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import {
  ADELE,
  DEMO_CHARACTERS,
  DEMO_MAPLE_ID,
  DEMO_SECOND_MAPLE_ID,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  type DemoCharacter,
} from '../demo'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { UnregistrableKeyModal } from '../screens/auth/UnregistrableKeyModal'
import { GradeChangeSheet, GradeEditSheet } from '../screens/mvp-grade/MvpGradeSheets'
import { TaskHost, type TaskHostScene } from '../screens/resumable-task/TaskHost'
import { AppSettingsScreen, type AppSettingsScene } from '../screens/settings/AppSettingsScreen'
import { CacheClearConfirm } from '../screens/settings/CacheClearConfirm'
import { ContactModal } from '../screens/settings/ContactModal'
import { DeleteAccountConfirm } from '../screens/settings/DeleteAccountConfirm'
import { NoticeBannerCard } from '../screens/settings/NoticeBannerCard'
import { BannerDots, NoticeBannerSlide } from '../screens/settings/NoticeBannerRail'
import { NoticeLines } from '../screens/settings/NoticeLines'
import { SectionTitle } from '../screens/settings/SectionTitle'
import { SettingsAboutScreen, type SettingsAboutScene } from '../screens/settings/SettingsAboutScreen'
import { ApiKeyDeleteNotice, SettingsAccountDetailScreen } from '../screens/settings/SettingsAccountDetailScreen'
import {
  AccountLimitNotice,
  ReplaceExistingKeyNotice,
  SettingsAccountsScreen,
  type SceneAccount,
  type SettingsAccountsScene,
} from '../screens/settings/SettingsAccountsScreen'
import { SettingsBarOrderScreen } from '../screens/settings/SettingsBarOrderScreen'
import { DeactivateMapleIdModal } from '../screens/settings/DeactivateMapleIdModal'
import { CharacterSaveProgress, SettingsCharactersScreen, type SettingsCharactersScene } from '../screens/settings/SettingsCharactersScreen'
import { SettingsLinkRow } from '../screens/settings/SettingsLinkRow'
import { MvpGradeDeleteNotice, SettingsMvpGradeHistoryScreen } from '../screens/settings/SettingsMvpGradeHistoryScreen'
import { SettingsMvpGradeScreen, type SettingsMvpGradeScene } from '../screens/settings/SettingsMvpGradeScreen'
import { SettingsNoticeAlertsScreen, type SettingsNoticeAlertsScene } from '../screens/settings/SettingsNoticeAlertsScreen'
import { SettingsNoticeDetailScreen } from '../screens/settings/SettingsNoticeDetailScreen'
import { SettingsNoticesScreen, type SettingsNoticesScene } from '../screens/settings/SettingsNoticesScreen'
import { SettingsReleaseNotesScreen } from '../screens/settings/SettingsReleaseNotesScreen'
import { NoticeSectionHeader, SettingsScreen, type SettingsScene } from '../screens/settings/SettingsScreen'
import { SettingsRow } from '../screens/settings/SettingsRow'
import { SettingsTextSizeScreen } from '../screens/settings/SettingsTextSizeScreen'
import { SettingsThemeScreen } from '../screens/settings/SettingsThemeScreen'
import { SignOutConfirm } from '../screens/settings/SignOutConfirm'
import { ThemePreview, ThemeTile } from '../screens/settings/ThemeSelector'
import { TutorialListModal } from '../screens/settings/TutorialListModal'
import { TrackingModeModal } from '../screens/settings/TrackingModeModal'
import { DataStartDateModal } from '../screens/data-start-date/DataStartDateModal'
import { ValueBadge } from '../screens/settings/ValueBadge'
import { useThemeAppearance } from '../theme'
import { ScrollAt, StackScreen, TabScreen } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'
import { LEDGER_NOW, TODAY } from './ledger'
import { DEMO_NOTICES, DEMO_UPDATE_BLOCKS } from './notices'

function noop(): void {}

async function noopAsync(): Promise<void> {}

/** 그리는 앱의 버전. 앱 정보 · 개발 노트 · 설정 바닥이 같은 값을 읽는다 */
const APP_VERSION = '1.0.14+1'

const SETTINGS: SettingsScene = { notices: DEMO_NOTICES }

/** 소식 전체 한 분류의 장면 값. 제목은 앱처럼 분류 이름이다 */
function noticesOf(kind: NoticeKind, notices: readonly Notice[] | null | undefined): SettingsNoticesScene {
  return { kinds: [kind], title: NOTICE_KIND_LABELS[kind], byKind: notices === undefined ? {} : { [kind]: notices } }
}

const UPDATE_NOTICE: Notice = { ...DEMO_NOTICES.app[0], blocks: [...DEMO_UPDATE_BLOCKS] }

/** 기록 시작일. 고른 적이 없는 기기처럼 18개월 하한이다 */
const DATA_START_DATE = historyFloorDateKey(TODAY)

/** 설정 장면의 값. 테마는 그 줄의 테마라 그리는 자리에서 넣는다 */
const APP_SETTINGS: Omit<AppSettingsScene, 'theme'> = {
  trackedCount: DEMO_CHARACTERS.length,
  textSize: 'default',
  trackingMode: 'auto',
  dataStartDate: DATA_START_DATE,
  dataStartRange: dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: null }),
  version: APP_VERSION,
}

/** 메이플 ID 의 대표 캐릭터. 그 ID 에서 레벨이 가장 높은 캐릭터다 */
const REPRESENTATIVES: Readonly<Record<string, DemoCharacter>> = {
  [DEMO_MAPLE_ID]: KANG_EUNHO,
  [DEMO_SECOND_MAPLE_ID]: JINGYEOK_CANNON,
}

const LOGIN_ACCOUNT: SceneAccount = {
  key: 'nexon-login',
  kind: 'login',
  label: '넥슨 ID 계정',
  invalid: false,
  mapleIds: [{ accountId: DEMO_MAPLE_ID, representative: KANG_EUNHO.name }],
}

const SUB_KEY_ACCOUNT: SceneAccount = {
  key: 'nexon-api-key-1',
  kind: 'subKey',
  label: 'API 키 1 계정',
  invalid: false,
  mapleIds: [{ accountId: DEMO_SECOND_MAPLE_ID, representative: JINGYEOK_CANNON.name }],
} satisfies Pick<ManagedAccount, 'key' | 'kind' | 'label' | 'invalid' | 'mapleIds'>

const ACCOUNTS: SettingsAccountsScene = {
  view: { hasLogin: true, accounts: [LOGIN_ACCOUNT, SUB_KEY_ACCOUNT], hasKeylessSubAccount: false },
}

/** 앱 정보 장면의 값. 최신 버전을 쓰는 기기다 */
const ABOUT: SettingsAboutScene = {
  liveUpdate: { currentVersion: APP_VERSION, status: 'up-to-date', availableVersion: null, downloadProgress: 0, channel: '' },
  counts: null,
}

/** 데이터 삭제 물음의 그룹마다 건수. Figma 의 같은 창에 적힌 값이다 */
const CACHE_COUNTS: CacheDataCounts = {
  manualCharacters: 6,
  bossClears: 284,
  bossDrops: 41,
  cashbookEntries: 52,
  enhancementDays: 12,
  cacheEntries: 136,
}

const NOTICE_ALERTS: SettingsNoticeAlertsScene = {
  subscriptions: { app: true, game: true, event: true, update: false, cashshop: false },
  partyAlarmOn: true,
  scheduleAlertOn: true,
  blockedByPermission: false,
  permissionGranted: true,
  exactAlarm: 'enabled',
}

/** 두 메이플 ID 의 등급 이력. 데모 데이터처럼 6월 4일부터 블랙이다 */
const BLACK_SINCE_JUNE: MvpGradeEntry[] = [{ startDate: '2026-06-04', grade: 'black' }]

function mvpAccountOf(accountId: string): MvpGradeAccountView {
  const representative = REPRESENTATIVES[accountId] ?? KANG_EUNHO
  return {
    accountId,
    summary: {
      accountId,
      representative,
      characterCount: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId).length,
    },
    portraitUrl: representative.imageUrl,
    history: BLACK_SINCE_JUNE,
  }
}

const MVP_GRADE: SettingsMvpGradeScene = {
  status: 'ready',
  accounts: [mvpAccountOf(DEMO_MAPLE_ID), mvpAccountOf(DEMO_SECOND_MAPLE_ID)],
  weeklyOff: false,
}

/** 캐릭터 관리 장면의 값. 여섯 캐릭터를 모두 골랐고 아델이 대표다 */
const CHARACTERS: SettingsCharactersScene = {
  characters: DEMO_CHARACTERS,
  selectedOcids: DEMO_CHARACTERS.map((character) => character.ocid),
  representativeOcid: ADELE.ocid,
  selectedAccountId: DEMO_MAPLE_ID,
}

/** 둘째 메이플 ID 의 캐릭터를 모두 뺀 값. 저장하면 그 메이플 ID 가 비활성화된다 */
const SECOND_REMOVED: SettingsCharactersScene = {
  ...CHARACTERS,
  selectedOcids: DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_MAPLE_ID).map((character) => character.ocid),
  selectedAccountId: DEMO_SECOND_MAPLE_ID,
  isDirty: true,
}

const SECOND_CHARACTERS = DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_SECOND_MAPLE_ID)

/** 둘째 메이플 ID 를 비활성화할지 묻는 창 */
function DeactivateSecond(): React.JSX.Element | null {
  const summary = summarizeAccount({ accountId: DEMO_SECOND_MAPLE_ID, characters: SECOND_CHARACTERS })
  if (summary === null) return null
  const face = SECOND_CHARACTERS.find((character) => character.ocid === summary.representative.ocid)?.imageUrl ?? null
  return <DeactivateMapleIdModal accounts={[summary]} portraitByAccountId={{ [DEMO_SECOND_MAPLE_ID]: face }} onSave={noop} onClose={noop} />
}

/** 등급 기록 고치기 시트 · 등급 기록 삭제 창의 기록. 11월 27일부터 골드다 */
const GOLD_ENTRY: MvpGradeEntry = { startDate: '2026-11-27', grade: 'gold' }

/** 6월 4일 블랙 뒤에 11월 27일 골드가 든 이력 */
const GOLD_SINCE_NOVEMBER: MvpGradeEntry[] = [...BLACK_SINCE_JUNE, GOLD_ENTRY]

/**
 * 진행 창의 값. 작업의 제목 · 단계 이름은 core 작업 정의에서 읽고, 건수는 Figma 의 같은 창에 적힌 값이다
 * @param task 작업 정의
 * @param steps 단계마다 상태와 처리한 수 · 전체 수
 */
function progressOf(task: typeof mvpBulkFeeTask, steps: readonly (readonly ['done' | 'run' | 'wait', number, number])[]): TaskHostScene {
  const progress: TaskProgressView = {
    icon: task.icon,
    title: task.title,
    unit: task.unit ?? '건',
    steps: task.steps.map((step, index) => {
      const [state, done, total] = steps[index] ?? ['wait', 0, 0]
      return { label: step.label, sub: step.sub, state, done, total }
    }),
    done: steps.reduce((sum, [, done]) => sum + done, 0),
    total: steps.reduce((sum, [, , total]) => sum + total, 0),
  }
  return { progress, resume: null, running: true }
}

const BULK_FEE_PROGRESS = progressOf(mvpBulkFeeTask, [
  ['done', 812, 812],
  ['run', 0, 428],
])

const RECALC_FEE_PROGRESS = progressOf(mvpRecalcFeeTask, [
  ['done', 1240, 1240],
  ['done', 428, 428],
  ['run', 96, 310],
  ['wait', 0, 312],
])

const RESUME: TaskHostScene = {
  progress: null,
  resume: [
    { name: mvpBulkFeeTask.name, done: 812, total: 1240, unit: '건', waiting: false },
    { name: mvpRecalcFeeTask.name, done: 0, total: 2290, unit: '건', waiting: true },
  ],
  running: false,
}

/** 장면의 시각 상자. 설정 바닥의 해와 등급 시트의 오늘이 화면의 오늘로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={LEDGER_NOW}>{children}</SceneClockContext.Provider>
}

/** 하위 페이지 한 장. 루트 스택에 쌓이는 화면이라 하단 바가 없다. 굴림은 `position` 하나로 정한다. 안에 `ScrollAt` 을 또 두면 이 맨 위가 덮어쓴다 */
function stackScene(name: string, render: () => ReactNode, position: 'top' | 'bottom' = 'top'): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <ScrollAt position={position}>{render()}</ScrollAt>
        </StackScreen>
      </AtNow>
    ),
  }
}

/** 더보기 탭 한 장. `overlay` 는 하단 바까지 덮는 창이다 */
function tabScene(name: string, position: 'top' | 'bottom', overlay?: ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Settings" overlay={overlay}>
          <ScrollAt position={position}>
            <SettingsScreen scene={SETTINGS} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 그 줄의 테마를 값으로 고르고 있는 설정 화면 */
function AppSettingsAtTheme(props: { readonly overlay?: AppSettingsScene['overlay'] }): React.JSX.Element {
  const { theme } = useThemeAppearance()
  return <AppSettingsScreen scene={{ ...APP_SETTINGS, theme, overlay: props.overlay }} />
}

/** 그 줄의 테마를 고르고 있는 테마 화면 */
function ThemeAtTheme(): React.JSX.Element {
  const { theme } = useThemeAppearance()
  return <SettingsThemeScreen scene={{ theme, overFrame: false }} />
}

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = { accounts: stackScene('계정 관리', () => <SettingsAccountsScreen scene={ACCOUNTS} />) } as const

function aboutScene(name: string, scene: SettingsAboutScene): Scene {
  return stackScene(name, () => <SettingsAboutScreen scene={scene} />)
}

/** 부품 하나의 칸. 장면의 시각 상자 안에 그린다 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

const PARTS_ITEMS: readonly PartItem[] = [
  part('SectionTitle', 34, 20, () => <SectionTitle>알림</SectionTitle>),
  part('NoticeSectionHeader', 358, 20, () => <NoticeSectionHeader label={NOTICE_KIND_LABELS.app} onOpenAll={noop} />),
  part('NoticeLines', 358, 71, () => <NoticeLines notices={DEMO_NOTICES.app.slice(0, 1)} titleLines={1} onPress={noop} />),
  part('SettingsRow', 346, 48, () => <SettingsRow label="캐릭터 관리" onPress={noop} rightContent={<ValueBadge>{DEMO_CHARACTERS.length}개</ValueBadge>} />),
  part('SettingsLinkRow', 346, 48, () => <SettingsLinkRow label="문의 · 버그 제보" onPress={noop} />),
  part('ThemePreview', 154, 60, () => (
    <div style={{ width: 154 }}>
      <ThemePreview name="머쉬맘" />
    </div>
  )),
  part('ThemeTile · selected=false', 170, 104, () => <ThemeTile name="혼테일" isSelected={false} onSelect={noop} />),
  part('ThemeTile · selected=true', 170, 104, () => <ThemeTile name="머쉬맘" isSelected onSelect={noop} />),
  part('NoticeBannerSlide · kind=event', 390, 164, () => <NoticeBannerSlide notice={DEMO_NOTICES.event[0]} onPress={noop} />),
  part('NoticeBannerSlide · kind=cashshop', 390, 114, () => <NoticeBannerSlide notice={DEMO_NOTICES.cashshop[0]} onPress={noop} />),
  part('BannerDots', 66, 6, () => <BannerDots count={DEMO_NOTICES.event.length} />),
  part('NoticeBannerCard · kind=event', 358, 214, () => <NoticeBannerCard notice={DEMO_NOTICES.event[0]} onPress={noop} />),
  part('NoticeBannerCard · kind=cashshop', 358, 168, () => <NoticeBannerCard notice={DEMO_NOTICES.cashshop[0]} onPress={noop} />),
]

function CharactersFaq(): React.JSX.Element | null {
  const faq = useFaqSheet('settings-characters')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

function MvpGradeFaq(): React.JSX.Element | null {
  const faq = useFaqSheet('settings-mvp-grade')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭의 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

/** 창 칸의 높이는 브라우저에 그린 창 높이에 위아래 여백 40 씩을 더한 값이고, 시트 칸의 높이는 시트 높이에 아래 여백 10 을 더한 값이다 */
const LAYER_ITEMS: readonly PartItem[] = [
  layer('SignOutConfirm', 297, () => <SignOutConfirm isOpen isSigningOut={false} onConfirm={noop} onCancel={noop} />),
  layer('CacheClearConfirm', 645, () => <CacheClearConfirm isOpen isClearing={false} counts={CACHE_COUNTS} onConfirm={noop} onCancel={noop} />),
  layer('DeleteAccountConfirm', 347, () => <DeleteAccountConfirm isOpen isDeleting={false} onConfirm={noop} onCancel={noop} />),
  layer('SettingsAccountDetailScreen · NoticeModal · API 키 삭제 확인', 347, () => <ApiKeyDeleteNotice />),
  layer('SettingsAccountsScreen · NoticeModal · 계정 한도', 246, () => <AccountLimitNotice />),
  layer('SettingsAccountsScreen · NoticeModal · 이미 등록된 키', 228, () => <ReplaceExistingKeyNotice label={SUB_KEY_ACCOUNT.label} />),
  layer('TutorialListModal', 448, () => <TutorialListModal onClose={noop} />),
  layer('ContactModal', 302, () => <ContactModal onClose={noop} />),
  layer('TrackingModeModal', 464, () => <TrackingModeModal mode="auto" onClose={noop} />),
  layer('DataStartDateModal', 307, () => (
    <DataStartDateModal onClose={noop} current={DATA_START_DATE} scene={{ selected: DATA_START_DATE, range: APP_SETTINGS.dataStartRange }} />
  )),
  layer('UnregistrableKeyModal · 개발 단계 키', 356, () => <UnregistrableKeyModal reason="developmentStage" onClose={noop} />),
  layer('UnregistrableKeyModal · 확인 안 되는 키', 330, () => <UnregistrableKeyModal reason="invalid" onClose={noop} />),
  layer('UnregistrableKeyModal · 이미 등록된 계정', 297, () => <UnregistrableKeyModal reason="alreadyRegistered" onClose={noop} />),
  layer('SettingsMvpGradeHistoryScreen · NoticeModal · 등급 기록 삭제 확인', 279, () => <MvpGradeDeleteNotice entry={GOLD_ENTRY} />),
  layer('TaskHost · 진행 · 지난 기록 수수료 적용', 345, () => <TaskHost scene={BULK_FEE_PROGRESS} />),
  layer('TaskHost · 진행 · 자동 수수료 다시 계산', 399, () => <TaskHost scene={RECALC_FEE_PROGRESS} />),
  layer('TaskHost · 이어서 진행', 366, () => <TaskHost scene={RESUME} />),
  layer('SettingsCharactersScreen · TaskProgressModal · 저장 중', 213, () => <CharacterSaveProgress completed={4} total={9} />),
  layer('DeactivateMapleIdModal', 356, () => <DeactivateSecond />),
  layer('GradeChangeSheet', 278, () => (
    <GradeChangeSheet history={BLACK_SINCE_JUNE} todayDateKey="2026-11-30" onSave={noopAsync} onClose={noop} />
  )),
  layer('GradeEditSheet', 311, () => (
    <GradeEditSheet history={GOLD_SINCE_NOVEMBER} todayDateKey="2026-11-30" startDate={GOLD_ENTRY.startDate} onSave={noopAsync} onClose={noop} onDelete={noop} />
  )),
  layer('SettingsCharactersScreen · FaqSheet', 688, () => <CharactersFaq />),
  layer('SettingsMvpGradeScreen · FaqSheet', 711, () => <MvpGradeFaq />),
]

/** App/Modal 에 놓는 창 칸. 이 페이지의 창 · 시트 칸 그대로다 */
export const MODAL_ITEMS: readonly PartItem[] = LAYER_ITEMS

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...tabScene('세로 더보기', 'top'), device: 'tablet-port' },
  { ...stackScene('세로 설정', () => <AppSettingsAtTheme />), device: 'tablet-port' },
  { ...stackScene('세로 캐릭터 관리', () => <SettingsCharactersScreen scene={CHARACTERS} />), device: 'tablet-port' },
  { ...stackScene('세로 테마', () => <ThemeAtTheme />), device: 'tablet-port' },
  {
    ...stackScene('세로 소식 전체 · 진행 중인 이벤트', () => <SettingsNoticesScreen scene={noticesOf('event', DEMO_NOTICES.event)} />),
    device: 'tablet-port',
  },
  { ...tabScene('가로 더보기', 'top'), device: 'tablet-land' },
  { ...stackScene('가로 캐릭터 관리', () => <SettingsCharactersScreen scene={CHARACTERS} />), device: 'tablet-land' },
  { ...stackScene('가로 테마', () => <ThemeAtTheme />), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/더보기',
  rows: [
    [
      { kind: 'parts', id: 'settings-parts', title: '더보기 · 부품', width: 1700, items: PARTS_ITEMS },
      { kind: 'parts', id: 'settings-layers', title: '더보기 · 창 · 시트', width: 3910, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'settings-screen',
        title: '더보기 · 화면',
        themes: ALL_THEMES,
        scenes: [
          tabScene('더보기 · 맨 위', 'top'),
          tabScene('더보기 · 맨 아래', 'bottom'),
          stackScene('설정', () => <AppSettingsAtTheme />),
          stackScene('소식 전체 · NOTICE', () => <SettingsNoticesScreen scene={noticesOf('app', DEMO_NOTICES.app)} />),
          stackScene('소식 전체 · 진행 중인 이벤트', () => <SettingsNoticesScreen scene={noticesOf('event', DEMO_NOTICES.event)} />),
          stackScene('소식 전체 · 캐시샵 업데이트', () => <SettingsNoticesScreen scene={noticesOf('cashshop', DEMO_NOTICES.cashshop)} />),
          stackScene('공지 상세', () => <SettingsNoticeDetailScreen scene={{ notice: UPDATE_NOTICE }} />),
          stackScene('개발 노트', () => <SettingsReleaseNotesScreen scene={{ runningVersion: APP_VERSION }} />),
          stackScene('테마', () => <ThemeAtTheme />),
          stackScene('글자 크기', () => <SettingsTextSizeScreen scene={{ size: 'default' }} />),
          stackScene('하단 탭 순서', () => <SettingsBarOrderScreen scene={{ order: DEFAULT_BAR_ORDER }} />),
          stackScene('계정 관리', () => <SettingsAccountsScreen scene={ACCOUNTS} />),
          stackScene('계정 설정', () => <SettingsAccountDetailScreen scene={{ account: SUB_KEY_ACCOUNT }} />),
          aboutScene('앱 정보 및 계정', ABOUT),
          stackScene('알림 설정', () => <SettingsNoticeAlertsScreen scene={NOTICE_ALERTS} />),
          stackScene('MVP 등급', () => <SettingsMvpGradeScreen scene={MVP_GRADE} />),
          stackScene('MVP 등급 이력', () => <SettingsMvpGradeHistoryScreen scene={{ account: MVP_GRADE.accounts[0] }} />),
          stackScene('캐릭터 관리', () => <SettingsCharactersScreen scene={CHARACTERS} />),
        ],
      },
      {
        kind: 'screens',
        id: 'settings-state',
        title: '더보기 · 상태',
        themes: TWO_THEMES,
        scenes: [
          stackScene('계정 관리 · 부계정 없음', () => (
            <SettingsAccountsScreen scene={{ view: { hasLogin: true, accounts: [LOGIN_ACCOUNT], hasKeylessSubAccount: false } }} />
          )),
          stackScene('소식 전체 · 불러오는 중', () => <SettingsNoticesScreen scene={noticesOf('app', undefined)} />),
          stackScene('소식 전체 · 이벤트 없음', () => <SettingsNoticesScreen scene={noticesOf('event', [])} />),
          stackScene('MVP 등급 · 불러오는 중', () => <SettingsMvpGradeScreen scene={{ ...MVP_GRADE, status: 'loading', accounts: [] }} />),
          aboutScene('로그아웃 물음', { ...ABOUT, overlay: 'signOut' }),
          aboutScene('데이터 삭제 물음', { ...ABOUT, counts: CACHE_COUNTS, overlay: 'cacheClear' }),
          aboutScene('계정 삭제 물음', { ...ABOUT, overlay: 'deleteAccount' }),
          stackScene('API 키 삭제 물음', () => <SettingsAccountDetailScreen scene={{ account: SUB_KEY_ACCOUNT, overlay: 'deleteKey' }} />),
          stackScene('계정 한도 안내', () => <SettingsAccountsScreen scene={{ ...ACCOUNTS, overlay: 'limit' }} />),
          stackScene('캐릭터 관리 · 비활성화된 메이플 ID', () => <SettingsCharactersScreen scene={{ ...SECOND_REMOVED, isDirty: false }} />),
          stackScene('메이플 ID 비활성화 물음', () => (
            <>
              <SettingsCharactersScreen scene={SECOND_REMOVED} />
              <DeactivateSecond />
            </>
          )),
          tabScene('튜토리얼 다시 보기', 'top', <TutorialListModal onClose={noop} />),
          tabScene('문의 · 버그 제보', 'top', <ContactModal onClose={noop} />),
          stackScene('스케줄 관리 방법', () => <AppSettingsAtTheme overlay="tracking-mode" />),
          stackScene('설정 · 맨 아래', () => <AppSettingsAtTheme />, 'bottom'),
          stackScene('기록 시작일', () => <AppSettingsAtTheme overlay="data-start-date" />, 'bottom'),
        ],
      },
    ],
  ],
}
