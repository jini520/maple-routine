/**
 * 화면 캔버스의 `Web/더보기` 페이지. 더보기 · 설정 페이지, NOTICE · 개발 노트 · 자주 묻는 질문 페이지와 그 위에 뜨는 소식 · 계정 · 캐릭터 ·
 * MVP 등급 창, 따로 그린 MVP 등급 묻는 창 · 작업 창 · 계정 관리 알림 창이다. 같은 종류의 Figma 섹션을 캔버스 화면 하나에 묶고, 좁음 · 중간 폭의 페이지는 끝에 둔다.
 *
 * 공지는 웹 디자인 시스템의 운영 공지이고 계정 · 캐릭터 · MVP 등급은 데모 값이다. 두 메이플 ID 는 데모 데이터처럼 6월 4일부터 블랙이다.
 * 데이터 삭제 물음의 건수와 작업 창에 보이는 건수는 Figma 의 같은 창에 적힌 값이다
 */
import type { ReactNode } from 'react'

import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import { API_KEY_FORM_TITLES } from '@maple-routine/core/features/auth/api-key-titles'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { dataStartChoiceRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { dataStartDateText } from '@maple-routine/core/features/data-start-date/copy'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import type { MvpGradeAccountView } from '@maple-routine/core/features/mvp-grade/settings-store'
import { mvpBulkFeeTask, mvpRecalcFeeTask } from '@maple-routine/core/features/mvp-grade/tasks'
import type { TaskStepView } from '@maple-routine/core/features/resumable-task/store'
import { TRACKING_MODE_LABELS } from '@maple-routine/core/features/tracking-mode/copy'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { faqsTable } from '@maple-routine/core/lib/faq/faqs'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { editDateBounds } from '@maple-routine/core/lib/mvp/history'
import type { CacheDataCounts } from '@maple-routine/core/storage/cache-data'
import type { NoticeKind } from '@maple-routine/core/types/notice'
import type { ReleaseNote } from '@maple-routine/core/types/release-notes'
import { Crown } from 'lucide-react'

import { FaqItems } from '../../src/components/molecules/FaqItems'
import { NoticeDetailBody } from '../../src/components/molecules/NoticeDetailBody'
import { ReleaseNoteCard } from '../../src/components/molecules/ReleaseNoteCard'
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
import { DeactivateMapleIdModal } from '../../src/components/organisms/DeactivateMapleIdModal'
import { DataStartAskModal, DataStartSettingsModal } from '../../src/components/organisms/DataStartDateModals'
import { MvpAskModal } from '../../src/components/organisms/MvpAskModal'
import {
  MvpGradeDeleteConfirm,
  MvpGradeEditModal,
  MvpGradeHistoryModal,
  MvpGradeListModal,
} from '../../src/components/organisms/MvpGradeSettingsModals'
import { NoticeDetailModal } from '../../src/components/organisms/NoticeDetailModal'
import { NoticeListModal } from '../../src/components/organisms/NoticeListModal'
import { TaskProgressWindow, TaskResumeWindow } from '../../src/components/organisms/TaskWindows'
import { ThemeModal, WEB_THEME_LABELS } from '../../src/components/organisms/ThemeModal'
import { TrackingModeModal } from '../../src/components/organisms/TrackingModeModal'
import { WorldLeapNoticeModal } from '../../src/components/organisms/WorldLeapNoticeModal'
import { AppSettingsBody } from '../../src/components/templates/AppSettingsBody'
import { MoreBody } from '../../src/components/templates/MoreBody'
import { PostPageBody } from '../../src/components/templates/PostPageBody'
import type { KindFeed } from '../../src/features/notices/notice-feed'
import { latestReleaseNotes } from '../../src/features/notices/release-note-heads'
import { faqPostsOf, type FaqPost } from '../../src/features/posts/faq-posts'
import { FAQ_LIST_PATH, faqPath, NOTICE_LIST_PATH, noticePath, RELEASE_NOTE_LIST_PATH, releaseNotePath } from '../../src/navigation/post-paths'
import { webAppInfoPort } from '../../src/native/adapters/web-native'
import type { WebTheme } from '../../src/theme/theme-boot'
import {
  ADELE,
  CHEONGMYO,
  DEMO_CHARACTERS,
  DEMO_FEE_CONTEXT,
  DEMO_MAPLE_ID,
  DEMO_MAPLE_ID_NAMES,
  DEMO_SECOND_MAPLE_ID,
  KANG_EUNHO,
  SENA,
  TAYO,
  demoMvpAccount,
  type DemoCharacter,
} from '../demo'
import { DEMO_NOTICE_FEED, DEMO_NOTICES, DEMO_UPDATE_BLOCKS, demoNotice } from '../notices'
import { MANAGE } from './entry'
import { noop, pressButton, Pressed, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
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

const FIRST_CHARACTERS = DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_MAPLE_ID)
const SECOND_CHARACTERS = DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_SECOND_MAPLE_ID)

/** 둘째 메이플 ID 의 캐릭터를 모두 뺀 값. 저장하면 그 메이플 ID 가 비활성화된다 */
const SECOND_REMOVED: CharacterManageController = {
  ...CHARACTER_MANAGE,
  selectedOcids: FIRST_CHARACTERS.map((character) => character.ocid),
  selectedViews: CHARACTER_MANAGE.selectedViews.filter((view) => FIRST_CHARACTERS.some((character) => character.ocid === view.ocid)),
  inactiveMapleIds: new Set([DEMO_SECOND_MAPLE_ID]),
  deactivatedBySave: [DEMO_SECOND_MAPLE_ID],
  selectedAccountId: DEMO_SECOND_MAPLE_ID,
  candidates: SECOND_CHARACTERS.map(({ ocid, name, level, imageUrl, world, worldKey, jobClass }) => ({ ocid, name, level, imageUrl, world, worldKey, jobClass })),
  selectableCount: SECOND_CHARACTERS.length,
  isDirty: true,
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
  const button = [...root.querySelectorAll<HTMLButtonElement>('[role="dialog"] button[aria-label="자주 묻는 질문"]')].at(-1)
  if (button !== undefined) pressButton(button)
}

/** 더보기 페이지. 배선(`more-host.tsx`)처럼 소식은 레이아웃이 받은 공지 묶음이다 */
function MorePage({ theme, signedIn = true, children }: { readonly theme: WebTheme; readonly signedIn?: boolean; readonly children?: ReactNode }): React.JSX.Element {
  const faq = useFaqSheet('settings')
  return (
    <WebPage pathname="/settings" theme={theme} signedIn={signedIn}>
      <MoreBody
        faq={faq}
        feed={DEMO_NOTICE_FEED}
        releaseNotes={latestReleaseNotes(RELEASE_NOTES)}
        contactDeviceLine="웹"
        onOpenDetail={noop}
        onOpenList={noop}
        onPlayTutorial={signedIn ? noop : undefined}
        onSignInForSettings={signedIn ? undefined : noop}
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
        // 기록 시작일을 고르지 않은 브라우저처럼 기본값인 18개월 하한을 보인다.
        dataStartLabel={dataStartDateText(DATA_START)}
        onOpenDataStart={noop}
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
function CharactersWindow({ manage = CHARACTER_MANAGE }: { readonly manage?: CharacterManageController }): React.JSX.Element {
  const faq = useFaqSheet('settings-characters')
  return <CharacterManageModal manage={manage} faq={faq} onSave={noop} onClose={noop} />
}

/** 둘째 메이플 ID 를 비활성화할지 묻는 창. 캐릭터 관리 창 위에 선다 */
function DeactivateWindow(): React.JSX.Element {
  return (
    <DeactivateMapleIdModal
      accounts={SECOND_REMOVED.accounts.filter((account) => account.accountId === DEMO_SECOND_MAPLE_ID)}
      portraitByAccountId={SECOND_REMOVED.portraitByAccountId}
      onSave={noop}
      onClose={noop}
    />
  )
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
  return overScene(name, 'more', noticeList(kind, feed))
}

/** 소식 전체 창. 배선(`site-notice-modals.tsx`)처럼 그 분류의 공지 묶음을 넘긴다 */
function noticeList(kind: NoticeKind, feed: KindFeed = DEMO_NOTICE_FEED[kind]): () => ReactNode {
  return () => <NoticeListModal kind={kind} feed={feed} onOpenDetail={noop} onClose={noop} />
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

/** 공지 상세 창의 공지. 앱 공지의 맨 앞 `1.0.14 업데이트 안내` 이고, 서버에서 받은 본문은 그림 앞까지의 블록이다 */
const UPDATE_NOTICE = demoNotice('app')

const ACCOUNTS_VIEW = { hasLogin: true, accounts: [LOGIN_ACCOUNT, SUB_KEY_ACCOUNT], canAdd: true, hasKeylessSubAccount: false }

/** 창 장면과 `Web/Modal` 의 더보기 섹션이 함께 쓰는 창 */
const NOTICE_DETAIL = (): ReactNode => (
  <NoticeDetailModal notice={UPDATE_NOTICE} lookup={{ status: 'found', notice: { ...UPDATE_NOTICE, blocks: [...DEMO_UPDATE_BLOCKS] } }} onClose={noop} />
)
const ABOUT = (): ReactNode => <AboutModal version={VERSION} onOpenPrivacy={noop} onSignOut={noop} onClearData={noop} onDeleteAccount={noop} onClose={noop} />
const THEME = (theme: WebTheme): ReactNode => <ThemeModal current={theme} overFrame={false} onApply={noop} onClose={noop} />
const TRACKING = (): ReactNode => <TrackingModeModal mode="auto" onApply={saved} onClose={noop} />
const SIGN_OUT = (): ReactNode => <SignOutConfirm busy={false} onConfirm={noop} onClose={noop} />
const CLEAR_DATA = (): ReactNode => <ClearDataModal counts={CACHE_COUNTS} busy={false} onConfirm={noop} onClose={noop} />
const DELETE_ACCOUNT = (): ReactNode => <DeleteAccountConfirm busy={false} onConfirm={noop} onClose={noop} />

type PostMode = 'list' | 'post'

/**
 * NOTICE 페이지. 배선(`notice-post-page.tsx`)처럼 앱 공지마다 그 글 주소로 가는 줄과, 고른 공지의 날짜 · 본문이다. 고른 공지는 공지 상세 창과
 * 같은 `1.0.14 업데이트 안내` 이고, 마지막 웹 배포 뒤에 올라온 공지는 없는 때다
 */
function NoticePostPage({ theme, mode }: { readonly theme: WebTheme; readonly mode: PostMode }): React.JSX.Element {
  const faq = useFaqSheet(mode === 'list' ? 'settings-notices' : 'settings-notice-detail')
  return (
    <WebPage pathname={mode === 'list' ? NOTICE_LIST_PATH : noticePath(UPDATE_NOTICE.id)} theme={theme}>
      <PostPageBody
        title="NOTICE"
        faq={faq}
        listHref={NOTICE_LIST_PATH}
        rows={DEMO_NOTICES.app.map((notice) => ({ href: noticePath(notice.id), title: noticeDisplayTitle(notice), sub: formatNoticeDate(notice.publishedAt) }))}
        selectedHref={noticePath(UPDATE_NOTICE.id)}
        mode={mode}
        postTitle={noticeDisplayTitle(UPDATE_NOTICE)}
      >
        <p className="text-xs text-text-muted">{formatNoticeDate(UPDATE_NOTICE.publishedAt)}</p>
        <NoticeDetailBody body={{ kind: 'blocks', blocks: DEMO_UPDATE_BLOCKS }} />
      </PostPageBody>
    </WebPage>
  )
}

/** 개발 노트 페이지. 배선(`release-note-post-page.tsx`)처럼 모든 버전의 줄과 `note` 의 카드다 */
function ReleaseNotePostPage({ theme, note, mode }: { readonly theme: WebTheme; readonly note: ReleaseNote; readonly mode: PostMode }): React.JSX.Element {
  const faq = useFaqSheet('settings-release-notes')
  return (
    <WebPage pathname={mode === 'list' ? RELEASE_NOTE_LIST_PATH : releaseNotePath(note.version)} theme={theme}>
      <PostPageBody
        title="개발 노트"
        faq={faq}
        listHref={RELEASE_NOTE_LIST_PATH}
        rows={RELEASE_NOTES.map(({ version, date }) => ({ href: releaseNotePath(version), title: version, sub: date }))}
        selectedHref={releaseNotePath(note.version)}
        mode={mode}
        postTitle={note.version}
        showHeading={false}
      >
        <ReleaseNoteCard note={note} />
      </PostPageBody>
    </WebPage>
  )
}

/** 자주 묻는 질문 페이지. 배선(`faq-post-page.tsx`)처럼 문항이 있는 묶음의 줄과 첫 묶음의 질문과 답이다 */
function FaqPostPage({ theme, mode }: { readonly theme: WebTheme; readonly mode: PostMode }): React.JSX.Element | null {
  const sheets: readonly FaqPost[] = faqPostsOf(faqsTable.get())
  const sheet = sheets[0]
  if (sheet === undefined) return null
  return (
    <WebPage pathname={mode === 'list' ? FAQ_LIST_PATH : faqPath(sheet.key)} theme={theme}>
      <PostPageBody
        title="자주 묻는 질문"
        faq={null}
        listHref={FAQ_LIST_PATH}
        rows={sheets.map(({ key, title }) => ({ href: faqPath(key), title }))}
        selectedHref={faqPath(sheet.key)}
        mode={mode}
        postTitle={sheet.title}
      >
        <FaqItems items={sheet.items} />
      </PostPageBody>
    </WebPage>
  )
}

/** 좁은 폭의 개발 노트. 가장 최근 노트는 좁은 폭에서 캔버스 화면 한도를 넘기므로 묶음이 여럿인 짧은 노트를 그린다 */
const SHORT_NOTE = RELEASE_NOTES.find(({ version }) => version === '1.0.9') as ReleaseNote
const ACCOUNT_MANAGE = (): ReactNode => (
  <AccountManageModal view={ACCOUNTS_VIEW} nexonLoginEnabled={NEXON_LOGIN_ENABLED} nameOf={nameOf} onAdd={noop} onOpenAccount={noop} onLinkNexon={noop} onClose={noop} />
)
const ACCOUNT_SETTINGS = (): ReactNode => (
  <AccountSettingsModal account={SUB_KEY_ACCOUNT} names={DEMO_MAPLE_ID_NAMES} onSaveNames={saved} onChangeKey={noop} onDeleteKey={noop} onClose={noop} />
)
const CHARACTERS = (): ReactNode => <CharactersWindow />
const MVP_GRADE = (): ReactNode => <MvpGradeWindow />
const MVP_HISTORY = (): ReactNode => <MvpHistoryWindow />
/** 챌린저스에서 지금 월드로 옮긴 캐릭터들의 안내 창 */
const worldLeap = (characters: readonly DemoCharacter[]): ReactNode => (
  <WorldLeapNoticeModal
    notices={characters.map((who) => ({
      kind: 'confirmed',
      from: { ...who, ocid: `challengers-${who.ocid}`, world: '챌린저스', worldKey: 'challengers' },
      to: who,
    }))}
    busy={false}
    onConfirm={noop}
    onClose={noop}
  />
)
const WORLD_LEAP_ONE = (): ReactNode => worldLeap([KANG_EUNHO])
/** 사전 리프 한 번에 옮길 수 있는 가장 많은 수 */
const WORLD_LEAP_FIVE = (): ReactNode => worldLeap([KANG_EUNHO, ADELE, SENA, TAYO, CHEONGMYO])

const MVP_ASK_NEW = (): ReactNode => (
  <MvpAskModal
    ask={{ kind: 'newId', accountIds: [DEMO_MAPLE_ID], bulk: false }}
    accounts={[demoMvpAccount(DEMO_MAPLE_ID)]}
    weeklyOff={false}
    today={TODAY}
    busy={false}
    onDone={noop}
  />
)
const MVP_ASK_WEEKLY = (): ReactNode => (
  <MvpAskModal
    ask={{ kind: 'weekly', accountIds: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID] }}
    accounts={[DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].map(demoMvpAccount)}
    weeklyOff={false}
    today={TODAY}
    busy={false}
    onDone={noop}
  />
)

/** 기록 시작일. 고른 적이 없는 브라우저처럼 18개월 하한이고, 손으로 적은 기록이 없는 사람처럼 이번 주 목요일까지 고른다 */
const DATA_START = historyFloorDateKey(TODAY)
const DATA_START_RANGE = dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: null })
const DATA_START_SETTINGS = (): ReactNode => (
  <DataStartSettingsModal
    current={DATA_START}
    selected={DATA_START}
    range={DATA_START_RANGE}
    onAskRange={async () => true}
    onSelect={noop}
    onApply={saved}
    onClose={noop}
  />
)
const DATA_START_ASK = (): ReactNode => (
  <DataStartAskModal
    selected={DATA_START}
    range={DATA_START_RANGE}
    failed={false}
    onAskRange={async () => true}
    onSelect={noop}
    busy={false}
    onConfirm={noop}
  />
)

/**
 * 창 안의 FAQ 를 연 칸. FAQ 창이 그 창 위에 뜬다
 * @param width 아래 창의 폭
 */
function withFaq(name: string, width: number, height: number, render: () => ReactNode): Scene {
  return windowScene(name, width, height, () => <Pressed after={openModalFaq}>{render()}</Pressed>)
}

/** `Web/Modal` 의 더보기 섹션 칸. Figma 창 목록의 차례이고, 높이는 그린 창을 잰 값이다 */
const MODALS: readonly Scene[] = [
  windowScene('MoreModal · 웹 · 소식 전체 · 공지 사항', 720, 797, noticeList('game')),
  windowScene('MoreModal · 웹 · 소식 전체 · 진행 중인 이벤트', 720, 803, noticeList('event')),
  windowScene('MoreModal · 웹 · 공지 상세', 720, 475, NOTICE_DETAIL),
  windowScene('MoreModal · 웹 · 앱 정보 및 계정', 480, 499, ABOUT),
  windowScene('MoreModal · 웹 · 테마', 480, 405, THEME),
  windowScene('MoreModal · 웹 · 스케줄 관리 방법', 480, 470, TRACKING),
  windowScene('MoreModal · 웹 · 기록 시작일', 480, 366, DATA_START_SETTINGS),
  windowScene('MoreModal · 웹 · 로그아웃 확인', 400, 233, SIGN_OUT),
  windowScene('MoreModal · 웹 · 계정 관리', 480, 434, ACCOUNT_MANAGE),
  windowScene('MoreModal · 웹 · 계정 설정', 480, 469, ACCOUNT_SETTINGS),
  windowScene('MoreModal · 웹 · 캐릭터 관리', 720, 720, CHARACTERS),
  windowScene('MoreModal · 웹 · 메이플 ID 비활성화 확인', 400, 360, () => <DeactivateWindow />),
  windowScene('MoreModal · 웹 · MVP 등급', 480, 507, MVP_GRADE),
  windowScene('MoreModal · 웹 · MVP 등급 이력', 480, 458, MVP_HISTORY),
  windowScene('MoreModal · 웹 · 데이터 삭제 확인', 480, 629, CLEAR_DATA),
  windowScene('MoreModal · 웹 · 계정 삭제 확인', 400, 366, DELETE_ACCOUNT),
  windowScene('MoreModal · 웹 · 소식 전체 · 캐시샵 업데이트', 720, 676, noticeList('cashshop')),
  windowScene('MoreModal · 웹 · 소식 전체 · 불러오는 중', 720, 545, noticeList('game', { status: 'loading' })),
  windowScene('MoreModal · 웹 · 소식 전체 · 이벤트 없음', 720, 303, noticeList('event', { status: 'ready', notices: [] })),
  windowScene('MoreModal · 웹 · 캐릭터 관리 · FAQ · 1', 720, 720, CHARACTERS),
  withFaq('MoreModal · 웹 · 캐릭터 관리 · FAQ · 2', 720, 720, CHARACTERS),
  windowScene('MoreModal · 웹 · MVP 등급 · FAQ · 1', 480, 507, MVP_GRADE),
  withFaq('MoreModal · 웹 · MVP 등급 · FAQ · 2', 480, 670, MVP_GRADE),
  windowScene('MvpAskModal · 웹 · 새 메이플 ID', 480, 464, MVP_ASK_NEW),
  windowScene('MvpAskModal · 웹 · 주간 확인', 480, 633, MVP_ASK_WEEKLY),
  windowScene('DataStartAskModal · 웹', 480, 308, DATA_START_ASK),
  windowScene('WorldLeapNoticeModal · 웹 · 1캐릭터', 400, 361, WORLD_LEAP_ONE),
  windowScene('WorldLeapNoticeModal · 웹 · 5캐릭터', 400, 640, WORLD_LEAP_FIVE),
]

export const page: CanvasPage = {
  name: 'Web/더보기',
  rows: [
    [
      board('web-settings-pages', '더보기 · 설정', [
        { name: '더보기', width: PAGE_WIDTH, height: 1374, render: (theme) => <MorePage theme={theme} /> },
        { name: '더보기 · 로그인 전', width: PAGE_WIDTH, height: 1374, render: (theme) => <MorePage theme={theme} signedIn={false} /> },
        { name: '설정', width: PAGE_WIDTH, height: 943, render: (theme) => <SettingsPage theme={theme} /> },
      ]),
    ],
    [
      board('web-settings-posts', 'NOTICE · 개발 노트 · 자주 묻는 질문 페이지 · 목록 주소는 가장 최근 글을 편다', [
        { name: 'NOTICE', width: PAGE_WIDTH, height: 1329, render: (theme) => <NoticePostPage theme={theme} mode="list" /> },
        { name: '개발 노트', width: PAGE_WIDTH, height: 3107, render: (theme) => <ReleaseNotePostPage theme={theme} note={RELEASE_NOTES[0] as ReleaseNote} mode="list" /> },
        { name: '자주 묻는 질문', width: PAGE_WIDTH, height: 1491, render: (theme) => <FaqPostPage theme={theme} mode="list" /> },
      ]),
    ],
    [
      board('web-settings-posts-narrow', 'NOTICE · 개발 노트 · 자주 묻는 질문 · 좁음 · 중간 폭 · 목록 주소는 목록만, 글 주소는 글만', [
        narrowScene('phone', 'NOTICE · 좁은 폭 390', (theme) => <NoticePostPage theme={theme} mode="list" />, { height: 1409 }),
        narrowScene('phone', '공지 · 좁은 폭 390', (theme) => <NoticePostPage theme={theme} mode="post" />, { height: 1167 }),
        narrowScene('phone', `개발 노트 ${SHORT_NOTE.version} · 좁은 폭 390`, (theme) => <ReleaseNotePostPage theme={theme} note={SHORT_NOTE} mode="post" />, { height: 1156 }),
        narrowScene('phone', '자주 묻는 질문 · 좁은 폭 390', (theme) => <FaqPostPage theme={theme} mode="post" />, { height: 1144 }),
        narrowScene('mid', '공지 · 중간 폭 820', (theme) => <NoticePostPage theme={theme} mode="post" />, { height: 1041 }),
      ]),
    ],
    [
      board('web-settings-notices', '더보기 · 소식 전체', [
        noticeScene('소식 전체 · 공지 사항', 'game'),
        noticeScene('소식 전체 · 진행 중인 이벤트', 'event'),
        noticeScene('소식 전체 · 캐시샵 업데이트', 'cashshop'),
        noticeScene('소식 전체 · 불러오는 중', 'game', { status: 'loading' }),
        noticeScene('소식 전체 · 이벤트 없음', 'event', { status: 'ready', notices: [] }),
      ]),
    ],
    [
      board('web-settings-more-windows', '더보기 · 공지 상세', [overScene('공지 상세', 'more', NOTICE_DETAIL)]),
    ],
    [
      board('web-settings-app-windows', '설정 · 앱 정보 · 테마 · 스케줄 관리 방법 창', [
        overScene('앱 정보 및 계정', 'settings', ABOUT),
        overScene('테마', 'settings', THEME),
        overScene('스케줄 관리 방법', 'settings', TRACKING),
        overScene('기록 시작일', 'settings', DATA_START_SETTINGS),
        overScene('로그아웃 확인', 'settings', SIGN_OUT),
        overScene('데이터 삭제 확인', 'settings', CLEAR_DATA),
        overScene('계정 삭제 확인', 'settings', DELETE_ACCOUNT),
      ]),
    ],
    [
      board('web-settings-account-windows', '설정 · 계정 · 캐릭터 · MVP 등급 창', [
        overScene('계정 관리', 'settings', ACCOUNT_MANAGE),
        overScene('계정 설정', 'settings', ACCOUNT_SETTINGS),
        overScene('캐릭터 관리', 'settings', CHARACTERS),
        overScene('캐릭터 관리 · FAQ', 'settings', CHARACTERS, openModalFaq),
        overScene('MVP 등급', 'settings', MVP_GRADE),
        overScene('MVP 등급 이력', 'settings', MVP_HISTORY),
        overScene('MVP 등급 · FAQ', 'settings', MVP_GRADE, openModalFaq),
      ]),
    ],
    [
      board('web-settings-inactive-maple-id', '설정 · 캐릭터 관리 · 메이플 ID 비활성화', [
        overScene('캐릭터 관리 · 비활성화된 메이플 ID', 'settings', () => <CharactersWindow manage={{ ...SECOND_REMOVED, isDirty: false }} />),
        overScene('메이플 ID 비활성화 확인', 'settings', () => (
          <>
            <CharactersWindow manage={SECOND_REMOVED} />
            <DeactivateWindow />
          </>
        )),
      ]),
    ],
    [board('web-settings-mvp-ask', 'MVP 등급 묻는 창', [windowScene('새 메이플 ID', 480, 464, MVP_ASK_NEW), windowScene('주간 확인', 480, 633, MVP_ASK_WEEKLY)])],
    [board('web-settings-world-leap', '월드 이전 안내 창', [windowScene('1캐릭터', 400, 361, WORLD_LEAP_ONE), windowScene('5캐릭터', 400, 640, WORLD_LEAP_FIVE)])],
    [board('web-settings-data-start-ask', '기록 시작일 묻는 창 · 업데이트 뒤 서버를 받으면 한 번', [windowScene('기록 시작일', 480, 308, DATA_START_ASK)])],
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
    [
      board('web-settings-narrow', '더보기 · 설정 · 좁음 · 중간 폭', [
        narrowScene('phone', '더보기 · 좁은 폭 390', (theme) => <MorePage theme={theme} />, { height: 2227 }),
        narrowScene('phone', '설정 · 좁은 폭 390', (theme) => <SettingsPage theme={theme} />, { height: 1425 }),
        narrowScene('phone', '캐릭터 관리 창 · 두 칸을 위아래 한 열로', (theme) => <SettingsPage theme={theme}>{CHARACTERS()}</SettingsPage>),
        narrowScene('mid', '더보기 · 중간 폭 820', (theme) => <MorePage theme={theme} />, { height: 1767 }),
        narrowScene('mid', '설정 · 중간 폭 820', (theme) => <SettingsPage theme={theme} />, { height: 1097 }),
      ]),
    ],
  ],
  modals: MODALS,
}
