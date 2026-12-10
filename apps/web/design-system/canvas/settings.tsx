/**
 * 화면 캔버스의 `Web/더보기` 페이지. 더보기 · 설정 페이지와 그 위에 뜨는 소식 · 계정 · 캐릭터 · MVP 등급 창, 따로 그린 MVP 등급 묻는 창 ·
 * 작업 창 · 계정 관리 알림 창이다. 같은 종류의 Figma 섹션을 캔버스 화면 하나에 묶는다.
 *
 * 공지는 웹 디자인 시스템의 운영 공지이고 계정 · 캐릭터 · MVP 등급은 데모 값이다. 두 메이플 ID 는 데모 데이터처럼 6월 4일부터 블랙이다.
 * 데이터 삭제 물음의 건수와 작업 창에 보이는 건수는 Figma 의 같은 창에 적힌 값이다
 */
import type { ReactNode } from 'react'

import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import { API_KEY_FORM_TITLES } from '@maple-routine/core/features/auth/api-key-titles'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import { mvpBulkFeeTask, mvpRecalcFeeTask } from '@maple-routine/core/features/mvp-grade/tasks'
import type { TaskStepView } from '@maple-routine/core/features/resumable-task/store'
import { TRACKING_MODE_LABELS } from '@maple-routine/core/features/tracking-mode/copy'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { editDateBounds } from '@maple-routine/core/lib/mvp/history'
import type { CacheDataCounts } from '@maple-routine/core/storage/cache-data'
import type { NoticeKind } from '@maple-routine/core/types/notice'
import { Crown } from 'lucide-react'

import {
  AccountLimitNotice,
  AccountManageModal,
  AccountSettingsModal,
  ApiKeyDeleteConfirm,
  ReplaceExistingKeyNotice,
  UnregistrableKeyNotice,
} from '../../src/components/organisms/AccountManageModals'
import { ClearDataModal, DeleteAccountConfirm, SignOutConfirm } from '../../src/components/organisms/AccountConfirms'
import { AboutModal } from '../../src/components/organisms/AboutModal'
import { ApiKeyForm } from '../../src/components/organisms/ApiKeyForm'
import { ApiKeyWindow } from '../../src/components/organisms/ApiKeyWindow'
import { CharacterManageModal } from '../../src/components/organisms/CharacterManageModal'
import { ContactModal } from '../../src/components/organisms/ContactModal'
import { MvpAskModal } from '../../src/components/organisms/MvpAskModal'
import {
  MvpGradeDeleteConfirm,
  MvpGradeEditModal,
  MvpGradeHistoryModal,
  MvpGradeListModal,
} from '../../src/components/organisms/MvpGradeSettingsModals'
import { NoticeDetailModal } from '../../src/components/organisms/NoticeDetailModal'
import { NoticeListModal } from '../../src/components/organisms/NoticeListModal'
import { ReleaseNotesModal } from '../../src/components/organisms/ReleaseNotesModal'
import { TaskProgressWindow, TaskResumeWindow } from '../../src/components/organisms/TaskWindows'
import { ThemeModal, WEB_THEME_LABELS } from '../../src/components/organisms/ThemeModal'
import { TrackingModeModal } from '../../src/components/organisms/TrackingModeModal'
import { AppSettingsBody } from '../../src/components/templates/AppSettingsBody'
import { MoreBody } from '../../src/components/templates/MoreBody'
import type { KindFeed } from '../../src/features/notices/notice-feed'
import { webAppInfoPort } from '../../src/native/adapters/web-native'
import type { WebTheme } from '../../src/theme/theme-boot'
import {
  ADELE,
  DEMO_CHARACTERS,
  DEMO_FEE_CONTEXT,
  DEMO_MAPLE_ID,
  DEMO_MAPLE_ID_NAMES,
  DEMO_SECOND_MAPLE_ID,
  demoMvpAccount,
} from '../demo'
import { DEMO_NOTICE_FEED, DEMO_UPDATE_BLOCKS, demoNotice } from '../notices'
import { MANAGE } from './entry'
import { AtNow, noop, Pressed, WebPage } from './frame'
import { PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
import { TODAY } from './ledger'

const BOTH: readonly WebTheme[] = ['light', 'dark']
const saved = (): Promise<void> => Promise.resolve()

/** 설정의 버전 줄과 앱 정보 창의 현재 버전. 배선처럼 웹 `package.json` 의 버전이다 */
const VERSION = formatAppVersion(webAppInfoPort.version())

/** 캐릭터 관리 창의 관리 상태. 데모 캐릭터 여섯을 모두 골랐고 아델이 대표라, 첫 메이플 ID 에 더할 캐릭터가 없다 */
const CHARACTER_MANAGE: CharacterManageController = {
  ...MANAGE,
  selectedOcids: DEMO_CHARACTERS.map((character) => character.ocid),
  selectedViews: DEMO_CHARACTERS.map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    jobClass: character.jobClass,
    worldKey: character.worldKey,
    imageUrl: character.imageUrl,
    unavailable: false,
  })),
  representativeOcid: ADELE.ocid,
  candidates: [],
  isDirty: false,
}

/** 메이플 ID 의 보이는 이름. 배선의 `useMapleIdNameOf` 처럼 바꾼 이름이 있으면 그것이다 */
const nameOf = (accountId: string): string => mapleIdNameOf(accountId, DEMO_MAPLE_ID_NAMES)

/** 메이플 ID 와 그 대표 캐릭터. 대표는 그 ID 에서 레벨이 가장 높은 캐릭터다 */
function mapleIdOf(accountId: string): ManagedAccount['mapleIds'][number] {
  return { accountId, representative: demoMvpAccount(accountId).summary?.representative.name ?? null }
}

const LOGIN_ACCOUNT: ManagedAccount = {
  key: 'nexon-login',
  kind: 'login',
  label: '넥슨 ID 계정',
  apiKey: null,
  invalid: false,
  mapleIds: [mapleIdOf(DEMO_MAPLE_ID)],
  mapleIdHashes: [],
}

const SUB_KEY_ACCOUNT: ManagedAccount = {
  key: 'nexon-api-key-1',
  kind: 'subKey',
  label: 'API 키 1 계정',
  apiKey: { type: 'key', id: 'nexon-api-key-1', label: '', value: '', loginId: 'nexon-login' },
  invalid: false,
  mapleIds: [mapleIdOf(DEMO_SECOND_MAPLE_ID)],
  mapleIdHashes: [],
}

/** 로그인하지 않은 사용자의 메인 키 계정 */
const MAIN_KEY_ACCOUNT: ManagedAccount = {
  ...SUB_KEY_ACCOUNT,
  key: 'nexon-api-key-main',
  kind: 'mainKey',
  label: 'API 키 계정',
  apiKey: { type: 'key', id: 'nexon-api-key-main', label: '', value: '', loginId: null },
  mapleIds: [mapleIdOf(DEMO_MAPLE_ID)],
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

/** MVP 등급 창의 메이플 ID. 대표 캐릭터 · 얼굴은 데모 캐릭터에서, 등급 이력은 자동 수수료가 읽는 데모 이력에서 낸다 */
function mvpAccountOf(accountId: string): MvpGradeAccountView {
  const { summary, portraitUrl } = demoMvpAccount(accountId)
  return { accountId, summary, portraitUrl, history: [...(DEMO_FEE_CONTEXT.histories.get(accountId) ?? [])] }
}

const MVP_ACCOUNTS: readonly MvpGradeAccountView[] = [mvpAccountOf(DEMO_MAPLE_ID), mvpAccountOf(DEMO_SECOND_MAPLE_ID)]
const MAIN_MVP = MVP_ACCOUNTS[0] as MvpGradeAccountView
const MAIN_ENTRY = MAIN_MVP.history[0] as MvpGradeAccountView['history'][number]

/** 자동 수수료 다시 계산의 단계마다 상태와 건수. 대기 두 단계의 건수는 창에 보이지 않아 전체가 Figma 의 1,240 이 되게 나눈다 */
const RECALC_STEPS: TaskStepView[] = mvpRecalcFeeTask.steps.map((step, index) => {
  const [state, done, total] = ([['done', 600, 600], ['run', 212, 420], ['wait', 0, 160], ['wait', 0, 60]] as const)[index] ?? ['wait', 0, 0]
  return { label: step.label, sub: step.sub, state, done, total }
})

/** 창 제목 옆 FAQ 물음표를 누르는 `Pressed` 의 `after`. 뒤 페이지 제목에도 같은 이름의 물음표가 있어, 창 안의 마지막 것을 누른다 */
function openModalFaq(root: HTMLElement): void {
  ;[...root.querySelectorAll<HTMLButtonElement>('[role="dialog"] button[aria-label="자주 묻는 질문"]')].at(-1)?.click()
}

/** 더보기 페이지. 배선(`more-host.tsx`)처럼 소식은 레이아웃이 받은 공지 묶음이다 */
function MorePage({ theme, children }: { readonly theme: WebTheme; readonly children?: ReactNode }): React.JSX.Element {
  const faq = useFaqSheet('settings')
  return (
    <WebPage pathname="/settings" theme={theme}>
      <MoreBody
        faq={faq}
        feed={DEMO_NOTICE_FEED}
        onOpenDetail={noop}
        onOpenList={noop}
        onOpenReleaseNotes={noop}
        onOpenContact={noop}
      />
      {children}
    </WebPage>
  )
}

/** 설정 페이지. 배선(`settings-host.tsx`)이 넘기는 값을 데모 값으로 넣는다 */
function SettingsPage({ theme, children }: { readonly theme: WebTheme; readonly children?: ReactNode }): React.JSX.Element {
  const faq = useFaqSheet('app-settings')
  return (
    <WebPage pathname="/settings/app" theme={theme}>
      <AppSettingsBody
        faq={faq}
        characterCount={CHARACTER_MANAGE.selectedOcids.length}
        trackingLabel={TRACKING_MODE_LABELS.auto}
        themeLabel={WEB_THEME_LABELS[theme]}
        version={VERSION}
        onOpenAccounts={noop}
        onOpenCharacters={noop}
        onOpenBosses={noop}
        onOpenTrackingMode={noop}
        onOpenTheme={noop}
        onOpenMvpGrade={noop}
        onOpenAbout={noop}
      />
      {children}
    </WebPage>
  )
}

/** 캐릭터 관리 창. 배선(`characters-host.tsx`)처럼 FAQ 는 캐릭터 관리의 것이다 */
function CharactersWindow(): React.JSX.Element {
  const faq = useFaqSheet('settings-characters')
  return <CharacterManageModal manage={CHARACTER_MANAGE} faq={faq} onSave={noop} onClose={noop} />
}

/** MVP 등급 창. 배선(`mvp-grade-settings-host.tsx`)의 목록 창이다 */
function MvpGradeWindow(): React.JSX.Element {
  const faq = useFaqSheet('settings-mvp-grade')
  return (
    <MvpGradeListModal
      status="ready"
      accounts={MVP_ACCOUNTS}
      weeklyOff={false}
      faq={faq}
      onRetry={noop}
      onChange={noop}
      onOpenHistory={noop}
      onWeeklyCheck={noop}
      onClose={noop}
    />
  )
}

/** MVP 등급 이력 창. 주계정의 이력이다 */
function MvpHistoryWindow(): React.JSX.Element {
  const faq = useFaqSheet('settings-mvp-grade-history')
  return <MvpGradeHistoryModal account={MAIN_MVP} faq={faq} onChange={noop} onEdit={noop} onClose={noop} />
}

/**
 * 페이지를 화면 한 장으로 자르고 그 위에 창을 띄운 장면
 * @param after 그린 뒤 할 일. 창 안의 FAQ 를 연다
 */
function overScene(
  name: string,
  where: 'more' | 'settings',
  layer: (theme: WebTheme) => ReactNode,
  after?: (root: HTMLElement) => void,
): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed after={after}>
        {where === 'more' ? (
          <MorePage theme={theme}>{layer(theme)}</MorePage>
        ) : (
          <SettingsPage theme={theme}>{layer(theme)}</SettingsPage>
        )}
      </Pressed>
    ),
  }
}

/** 소식 전체 창이 뜬 더보기. 배선(`site-notice-modals.tsx`)처럼 그 분류의 공지 묶음을 넘긴다 */
function noticeScene(name: string, kind: NoticeKind, feed: KindFeed = DEMO_NOTICE_FEED[kind]): Scene {
  return overScene(name, 'more', () => <NoticeListModal kind={kind} feed={feed} onOpenDetail={noop} onClose={noop} />)
}

/**
 * 창만 그린 칸. 창 폭에 둘레 40 씩이다
 * @param width 창의 폭
 * @param height 창의 높이에 둘레 40 씩을 더한 높이
 */
function windowScene(name: string, width: number, height: number, render: () => ReactNode): Scene {
  return { name, width: width + 80, height, render: () => <AtNow>{render()}</AtNow> }
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

/** 문의 메일 본문의 끝 줄. 배선은 브라우저 정보를 붙이지만, 창에 보이지 않고 캔버스 빌드는 브라우저 밖에서 그려 앞머리만 둔다 */
const CONTACT_DEVICE_LINE = '웹'

/** 공지 상세 창의 공지. 앱 공지의 맨 앞 `1.0.14 업데이트 안내` 이고, 서버에서 받은 본문은 그림 앞까지의 블록이다 */
const UPDATE_NOTICE = demoNotice('app')

const ACCOUNTS_VIEW = { hasLogin: true, accounts: [LOGIN_ACCOUNT, SUB_KEY_ACCOUNT], canAdd: true, hasKeylessSubAccount: false }

export const page: CanvasPage = {
  name: 'Web/더보기',
  rows: [
    [
      board('web-settings-pages', '더보기 · 설정', [
        { name: '더보기', width: PAGE_WIDTH, height: 1270, render: (theme) => <MorePage theme={theme} /> },
        { name: '설정', width: PAGE_WIDTH, height: 954, render: (theme) => <SettingsPage theme={theme} /> },
      ]),
    ],
    [
      board('web-settings-notices', '더보기 · 소식 전체', [
        noticeScene('소식 전체 · NOTICE', 'app'),
        noticeScene('소식 전체 · 진행 중인 이벤트', 'event'),
        noticeScene('소식 전체 · 캐시샵 업데이트', 'cashshop'),
        noticeScene('소식 전체 · 불러오는 중', 'app', { status: 'loading' }),
        noticeScene('소식 전체 · 이벤트 없음', 'event', { status: 'ready', notices: [] }),
      ]),
    ],
    [
      board('web-settings-more-windows', '더보기 · 공지 상세 · 개발 노트 · 문의', [
        overScene('공지 상세', 'more', () => (
          <NoticeDetailModal notice={UPDATE_NOTICE} lookup={{ status: 'found', notice: { ...UPDATE_NOTICE, blocks: [...DEMO_UPDATE_BLOCKS] } }} onClose={noop} />
        )),
        overScene('개발 노트', 'more', () => <ReleaseNotesModal notes={RELEASE_NOTES} onClose={noop} />),
        overScene('문의 · 버그 제보', 'more', () => <ContactModal deviceLine={CONTACT_DEVICE_LINE} onClose={noop} />),
      ]),
    ],
    [
      board('web-settings-app-windows', '설정 · 앱 정보 · 테마 · 스케줄 관리 방법 창', [
        overScene('앱 정보 및 계정', 'settings', () => (
          <AboutModal version={VERSION} onOpenPrivacy={noop} onSignOut={noop} onClearData={noop} onDeleteAccount={noop} onClose={noop} />
        )),
        overScene('테마', 'settings', (theme) => <ThemeModal current={theme} overFrame={false} onApply={noop} onClose={noop} />),
        overScene('스케줄 관리 방법', 'settings', () => <TrackingModeModal mode="auto" onApply={saved} onClose={noop} />),
        overScene('로그아웃 확인', 'settings', () => <SignOutConfirm busy={false} onConfirm={noop} onClose={noop} />),
        overScene('데이터 삭제 확인', 'settings', () => <ClearDataModal counts={CACHE_COUNTS} busy={false} onConfirm={noop} onClose={noop} />),
        overScene('계정 삭제 확인', 'settings', () => <DeleteAccountConfirm busy={false} onConfirm={noop} onClose={noop} />),
      ]),
    ],
    [
      board('web-settings-account-windows', '설정 · 계정 · 캐릭터 · MVP 등급 창', [
        overScene('계정 관리', 'settings', () => (
          <AccountManageModal
            view={ACCOUNTS_VIEW}
            nexonLoginEnabled={NEXON_LOGIN_ENABLED}
            nameOf={nameOf}
            onAdd={noop}
            onOpenAccount={noop}
            onLinkNexon={noop}
            onClose={noop}
          />
        )),
        overScene('계정 설정', 'settings', () => (
          <AccountSettingsModal account={SUB_KEY_ACCOUNT} names={DEMO_MAPLE_ID_NAMES} onSaveNames={saved} onChangeKey={noop} onDeleteKey={noop} onClose={noop} />
        )),
        overScene('캐릭터 관리', 'settings', () => <CharactersWindow />),
        overScene('캐릭터 관리 · FAQ', 'settings', () => <CharactersWindow />, openModalFaq),
        overScene('MVP 등급', 'settings', () => <MvpGradeWindow />),
        overScene('MVP 등급 이력', 'settings', () => <MvpHistoryWindow />),
        overScene('MVP 등급 · FAQ', 'settings', () => <MvpGradeWindow />, openModalFaq),
      ]),
    ],
    [
      board('web-settings-mvp-ask', 'MVP 등급 묻는 창', [
        windowScene('새 메이플 ID', 480, 464, () => (
          <MvpAskModal
            ask={{ kind: 'newId', accountIds: [DEMO_MAPLE_ID], bulk: false }}
            accounts={[demoMvpAccount(DEMO_MAPLE_ID)]}
            weeklyOff={false}
            today={TODAY}
            busy={false}
            onDone={noop}
          />
        )),
        windowScene('주간 확인', 480, 633, () => (
          <MvpAskModal
            ask={{ kind: 'weekly', accountIds: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID] }}
            accounts={[DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].map(demoMvpAccount)}
            weeklyOff={false}
            today={TODAY}
            busy={false}
            onDone={noop}
          />
        )),
      ]),
    ],
    [
      board('web-settings-mvp-change', 'MVP 등급 변경 · 작업 창', [
        windowScene('등급 변경', 480, 392, () => (
          <MvpGradeEditModal
            kind="change"
            date={TODAY}
            min={historyFloorDateKey(TODAY)}
            max={TODAY}
            initialGrade={MAIN_ENTRY.grade}
            onSave={saved}
            onClose={noop}
          />
        )),
        windowScene('등급 기록 고치기', 480, 429, () => {
          const bounds = editDateBounds(MAIN_MVP.history, MAIN_ENTRY.startDate, historyFloorDateKey(TODAY), TODAY)
          return (
            <MvpGradeEditModal
              kind="edit"
              date={MAIN_ENTRY.startDate}
              min={bounds.min}
              max={bounds.max}
              initialGrade={MAIN_ENTRY.grade}
              onSave={saved}
              onDelete={noop}
              onClose={noop}
            />
          )
        }),
        windowScene('기록 지우기 확인', 400, 326, () => <MvpGradeDeleteConfirm entry={MAIN_ENTRY} onConfirm={noop} onClose={noop} />),
        windowScene('작업 진행 창', 400, 397, () => (
          <TaskProgressWindow
            icon={Crown}
            title={mvpRecalcFeeTask.title}
            unit="건"
            done={RECALC_STEPS.reduce((sum, step) => sum + step.done, 0)}
            total={RECALC_STEPS.reduce((sum, step) => sum + step.total, 0)}
            steps={RECALC_STEPS}
          />
        )),
        windowScene('이어서 하기 창', 400, 417, () => (
          <TaskResumeWindow
            tasks={[
              { name: mvpBulkFeeTask.name, done: 400, total: 1000, unit: '건', waiting: false },
              { name: mvpRecalcFeeTask.name, done: 0, total: 300, unit: '건', waiting: true },
            ]}
            busy={false}
            onResume={noop}
          />
        )),
      ]),
    ],
    [
      board('web-settings-account-notices', '계정 관리 · 키 입력 · 알림 창', [
        windowScene('로그인 전', 480, 399, () => (
          <AccountManageModal
            view={{ hasLogin: false, accounts: [MAIN_KEY_ACCOUNT], canAdd: false, hasKeylessSubAccount: false }}
            nexonLoginEnabled={NEXON_LOGIN_ENABLED}
            nameOf={nameOf}
            onAdd={noop}
            onOpenAccount={noop}
            onLinkNexon={noop}
            onClose={noop}
          />
        )),
        windowScene('API 키 없음', 480, 507, () => (
          <AccountManageModal
            view={{ hasLogin: true, accounts: [LOGIN_ACCOUNT], canAdd: true, hasKeylessSubAccount: false }}
            nexonLoginEnabled={NEXON_LOGIN_ENABLED}
            nameOf={nameOf}
            onAdd={noop}
            onOpenAccount={noop}
            onLinkNexon={noop}
            onClose={noop}
          />
        )),
        windowScene('유효하지 않은 키', 480, 494, () => (
          <AccountManageModal
            view={{ hasLogin: true, accounts: [LOGIN_ACCOUNT, { ...SUB_KEY_ACCOUNT, invalid: true }], canAdd: true, hasKeylessSubAccount: true }}
            nexonLoginEnabled={NEXON_LOGIN_ENABLED}
            nameOf={nameOf}
            onAdd={noop}
            onOpenAccount={noop}
            onLinkNexon={noop}
            onClose={noop}
          />
        )),
        windowScene('API 키 추가', 480, 339, () => (
          <ApiKeyWindow title={API_KEY_FORM_TITLES.add} form={<ApiKeyForm submitting={false} onSubmit={noop} />} onClose={noop} />
        )),
        windowScene('API 키 변경', 480, 339, () => (
          <ApiKeyWindow title={API_KEY_FORM_TITLES.change} form={<ApiKeyForm submitting={false} onSubmit={noop} />} onClose={noop} />
        )),
        windowScene('API 키 삭제 확인', 400, 366, () => <ApiKeyDeleteConfirm busy={false} onConfirm={noop} onClose={noop} />),
        windowScene('등록할 수 없는 키', 400, 346, () => <UnregistrableKeyNotice reason="invalid" onClose={noop} />),
        windowScene('이미 등록된 계정의 키', 400, 287, () => (
          <ReplaceExistingKeyNotice label={SUB_KEY_ACCOUNT.label} busy={false} onReplace={noop} onClose={noop} />
        )),
        windowScene('더 추가할 수 없어요', 400, 287, () => <AccountLimitNotice onClose={noop} />),
      ]),
    ],
  ],
}
