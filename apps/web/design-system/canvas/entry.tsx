/**
 * Figma `Web/진입` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 페이지 섹션마다 캔버스 화면 하나이고, 장면은 Figma 처럼 1440×1006 으로
 * 자른 비로그인 홈 위에 배선이 세우는 창을 띄운다. 좁은 폭에서 화면을 덮는 페이지와 중간 폭의 창도 화면 한 장으로 자른다. 창의 제목 · 설명 ·
 * 단추 글은 배선(`onboarding-host.tsx`)이 넘기는 그대로다. Figma 의 `진입 · 부품` 섹션에서 페이지 섹션에 없는 인증 알림 창만 옮긴다. 진입 창
 * 변형과 두 창의 변형은 페이지 섹션에, 작은 부품 · 표식은 웹 디자인 시스템에 있다. 값은 Figma 화면에 그려 둔 그대로다
 */
import { deletionDateText } from '@maple-routine/core/features/auth/account-deletion'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { sortAccountSummaries, summarizeAccount } from '@maple-routine/core/features/character-manage/derivations'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { dataStartChoiceRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { DATA_START_DESCRIPTION, DATA_START_TITLE } from '@maple-routine/core/features/data-start-date/copy'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { SignInPullState } from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import type { FaqSheetKey } from '@maple-routine/core/lib/faq/faqs'
import type { MvpGradeKey } from '@maple-routine/core/types/game-data'
import type { ReactNode } from 'react'

import { ApiKeyForm } from '../../src/components/organisms/ApiKeyForm'
import {
  AccountDeletionNotice,
  ApiKeyIssueNotice,
  DevelopmentStageKeyNotice,
  RateLimitNotice,
  UnsyncedRecordsNotice,
} from '../../src/components/organisms/AuthNotices'
import { CharacterSetupColumns } from '../../src/components/organisms/CharacterSetupColumns'
import { DataStartDateRow } from '../../src/components/organisms/DataStartDateModals'
import { GameDataFailedLock } from '../../src/components/organisms/GameDataFailedLock'
import { MvpConfirmCard, MvpPickCard, MvpWeeklyOffRow } from '../../src/components/organisms/MvpGradeCards'
import { OnboardingWaitWindow, OnboardingWindow } from '../../src/components/organisms/OnboardingWindow'
import { PhoneFirstSyncWindow } from '../../src/components/organisms/PhoneFirstSyncWindow'
import { ServerMaintenanceLock } from '../../src/components/organisms/ServerMaintenanceLock'
import { WaitingRoomLock } from '../../src/components/organisms/WaitingRoomLock'
import { SignInPullWindow } from '../../src/components/organisms/SignInPullWindow'
import { NexonFinishingWindow, SignInWindow, type SignInStep } from '../../src/components/organisms/SignInWindow'
import type { ToastItem } from '@maple-routine/core/features/toast/store'
import { ToastList } from '../../src/components/organisms/ToastStack'
import { LandingBody } from '../../src/components/templates/LandingBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, KANG_EUNHO, demoMvpAccount, type DemoCharacter } from '../demo'
import { DEMO_NOTICE_FEED } from '../notices'
import { noop, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

/** 장면의 오늘. 페이지 틀의 지금(`SCENE_NOW`)과 같은 날이다 */
const TODAY = '2026-11-26'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 비로그인 홈 위에 `layer` 를 띄운 그림 */
function homeWith(layer: () => ReactNode, pathname = '/'): Scene['render'] {
  return (theme) => (
    <WebPage pathname={pathname} theme={theme} signedIn={false}>
      <LandingBody feed={DEMO_NOTICE_FEED} onOpenDetail={noop} onOpenList={noop} onSignInPress={noop} />
      {layer()}
    </WebPage>
  )
}

/**
 * 비로그인 홈 위에 창 하나를 띄운 장면
 * @param pathname 상단 바가 그리는 주소. 넥슨에서 돌아온 주소는 `/auth/nexon` 이다
 */
function overHome(name: string, layer: () => ReactNode, pathname?: string): Scene {
  return { name, width: PAGE_WIDTH, height: VIEWPORT_HEIGHT, render: homeWith(layer, pathname) }
}

function board(id: string, title: string, items: readonly Scene[], themes: readonly WebTheme[] = BOTH): Board {
  return { id, title, themes, items }
}

/** 배선의 `useFaqOpener` 처럼, 그 화면의 자주 묻는 질문이 있으면 머리에 단추를 단다 */
function useFaqButton(key: FaqSheetKey): (() => void) | null {
  return useFaqSheet(key) === null ? null : noop
}

/** 로그인 창 한 단계. 키 입력 단계의 칸은 비어 있다 */
function SignInScene({ step }: { readonly step: SignInStep }): React.JSX.Element {
  return (
    <SignInWindow
      step={step}
      nexonLoginEnabled={NEXON_LOGIN_ENABLED}
      onOpenFaq={useFaqButton('sign-in')}
      onClose={noop}
      onBack={noop}
      onNexonLogin={noop}
      onStartWithApiKey={noop}
      onContinueWithApiKey={noop}
      apiKeyForm={<ApiKeyForm submitting={false} onSubmit={noop} />}
    />
  )
}

/** 고른 캐릭터. 아델이 대표이고, 첫 메이플 ID 의 나머지(세나 · 타요)가 오른쪽 후보다 */
const SELECTED: readonly DemoCharacter[] = [ADELE, KANG_EUNHO]

const ON_FIRST_ID = DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_MAPLE_ID)

const ACCOUNTS = sortAccountSummaries(
  [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].flatMap((accountId) => {
    const summary = summarizeAccount({ accountId, characters: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId) })
    return summary === null ? [] : [summary]
  }),
)

/** 캐릭터 설정의 관리 상태. 배선이 `useCharacterManage` 에서 받는 값이다 */
export const MANAGE: CharacterManageController = {
  accounts: ACCOUNTS,
  accountGroups: {},
  inactiveMapleIds: new Set(),
  deactivatedBySave: [],
  portraitByAccountId: Object.fromEntries(
    ACCOUNTS.map((account) => [account.accountId, DEMO_CHARACTERS.find((character) => character.ocid === account.representative.ocid)?.imageUrl ?? null]),
  ),
  selectedAccountId: DEMO_MAPLE_ID,
  isAccountsLoading: false,
  accountsError: null,
  accountsCredentialType: 'login',
  selectedOcids: SELECTED.map((character) => character.ocid),
  selectedViews: SELECTED.map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    jobClass: character.jobClass,
    worldKey: character.worldKey,
    imageUrl: character.imageUrl,
    unavailable: false,
  })),
  representativeOcid: ADELE.ocid,
  candidates: ON_FIRST_ID.filter((character) => !SELECTED.includes(character)).map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    imageUrl: character.imageUrl,
    world: character.world,
    worldKey: character.worldKey,
    jobClass: character.jobClass,
  })),
  selectableCount: ON_FIRST_ID.length,
  isRosterLoading: false,
  rosterError: null,
  isDirty: true,
  selectAccount: noop,
  addCharacter: noop,
  replaceSelection: noop,
  removeCharacter: noop,
  moveCharacter: noop,
  setRepresentative: noop,
  retryAccounts: noop,
  retryRoster: noop,
}

/** 캐릭터 설정 창. 배선의 `CharacterSetupStep` 이다 */
function CharacterSetupScene(): React.JSX.Element {
  return (
    <OnboardingWindow
      title="관리할 캐릭터를 선택해주세요"
      description="선택한 캐릭터만 스케줄러 목록에 표시됩니다. 최소 한 개는 선택해주세요."
      onBack={noop}
      onOpenFaq={useFaqButton('settings-characters')}
      action={{ label: '계속하기', onClick: noop }}
    >
      <CharacterSetupColumns manage={MANAGE} onBackToSignIn={noop} />
    </OnboardingWindow>
  )
}

/** MVP 등급을 물을 메이플 ID. 주계정은 블랙을, 부계정은 일반을 골랐다 */
const MVP_ACCOUNTS = [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].map(demoMvpAccount)
const MVP_GRADES: Readonly<Record<string, MvpGradeKey>> = { [DEMO_MAPLE_ID]: 'black', [DEMO_SECOND_MAPLE_ID]: 'normal' }

/** 배선의 적용 시작일 줄 이름 */
const START_LABEL = '적용 시작일'

/** MVP 등급 고르기 창. 배선의 `MvpPickStep` 이다 */
function MvpPickScene(): React.JSX.Element {
  return (
    <OnboardingWindow
      width={480}
      title="MVP 등급을 알려주세요"
      description="고른 캐릭터의 메이플 ID마다 골라 주세요. 고르지 않으면 일반으로 계산해요."
      onBack={noop}
      onOpenFaq={useFaqButton('settings-mvp-grade')}
      action={{ label: '다음', onClick: noop }}
    >
      <div className="flex flex-col gap-4">
        {MVP_ACCOUNTS.map((account) => (
          <MvpPickCard
            key={account.accountId}
            account={account}
            grade={MVP_GRADES[account.accountId] ?? 'normal'}
            onGrade={noop}
            start={TODAY}
            startLabel={START_LABEL}
            floorDate={historyFloorDateKey(TODAY)}
            today={TODAY}
            onStart={noop}
          />
        ))}
      </div>
    </OnboardingWindow>
  )
}

/**
 * MVP 등급 확인 창. 배선의 `MvpConfirmStep` 이다
 * @param asksDataStartDate 다음에 기록 시작일 단계가 서나. 서면 단추가 `다음` 이다
 */
function MvpConfirmScene({ asksDataStartDate }: { readonly asksDataStartDate: boolean }): React.JSX.Element {
  return (
    <OnboardingWindow
      width={480}
      title="이 등급이 맞나요?"
      description="경매장 수수료와 스타포스 비용을 이 등급으로 계산해요."
      onBack={noop}
      onOpenFaq={useFaqButton('mvp-grade-confirm')}
      action={{ label: asksDataStartDate ? '다음' : '시작하기', onClick: noop }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          {MVP_ACCOUNTS.map((account) => (
            <MvpConfirmCard key={account.accountId} account={account} grade={MVP_GRADES[account.accountId] ?? 'normal'} start={TODAY} startLabel={START_LABEL} />
          ))}
        </div>
        <MvpWeeklyOffRow checked={false} onChange={noop} />
      </div>
    </OnboardingWindow>
  )
}

/** 기록 시작일 단계의 처음 값. 18개월 하한이고, 손으로 적은 기록이 없는 새 사용자라 이번 주 목요일까지 고른다 */
const DATA_START = historyFloorDateKey(TODAY)
const DATA_START_RANGE = dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: null })

/** 기록 시작일 창. 배선의 `DataStartStep` 이다 */
function DataStartScene(): React.JSX.Element {
  return (
    <OnboardingWindow
      width={480}
      title={DATA_START_TITLE}
      description={DATA_START_DESCRIPTION}
      onBack={noop}
      onOpenFaq={null}
      action={{ label: '시작하기', onClick: noop }}
    >
      <DataStartDateRow dateKey={DATA_START} range={DATA_START_RANGE} onAskRange={async () => true} onChange={noop} />
    </OnboardingWindow>
  )
}

/** 로그인 뒤 기록 받기의 장면마다 이름과 상태 */
const PULL_STATES: readonly (readonly [string, SignInPullState])[] = [
  ['로그인 확인 중', { phase: 'login', method: 'nexon' }],
  ['받는 중', { phase: 'pulling', method: 'nexon' }],
  ['받지 못함', { phase: 'failed', method: 'nexon' }],
]

/** 점검이 끝나는 시각 */
const MAINTENANCE_UNTIL = Date.parse('2026-12-02T06:00:00+09:00')

/** 삭제 예정일. 계정 삭제를 신청하고 기다리는 날의 끝이다 */
const DELETES_AT = new Date(2026, 11, 8)

/** 인증 알림 창 칸. 창 폭 400 에 둘레 40 씩이다 */
function notice(name: string, height: number, render: () => ReactNode): Scene {
  return { name, width: 480, height, render }
}

const CHECKLIST_WAIT = (): ReactNode => <OnboardingWaitWindow label="체크리스트를 준비하고 있어요" />
const MAINTENANCE = (): ReactNode => <ServerMaintenanceLock until={MAINTENANCE_UNTIL} />
const WAITING_ROOM = (): ReactNode => <WaitingRoomLock ahead={12} etaSeconds={20} />
const GAME_DATA_FAILED = (): ReactNode => <GameDataFailedLock onRetry={noop} />
const STORAGE_BLOCKED = (): ReactNode => <GameDataFailedLock storageBlocked onRetry={noop} />
const PHONE_FIRST = (notYet: boolean) => (): ReactNode => <PhoneFirstSyncWindow notYet={notYet} checking={false} onRecheck={noop} onStartWithoutPhone={noop} />

/** API 키를 확인하면 뜨는 토스트 */
const KEY_CHECKED: ToastItem = { id: 'api-key', variant: 'success', message: 'API 키를 확인했어요', duration: null }
/** 넥슨 로그인을 마치지 못하면 뜨는 토스트. 글은 `features/auth/nexon-redirect.ts` 의 실패 문구다 */
const NEXON_FAILED: ToastItem = { id: 'nexon-failed', variant: 'error', message: '넥슨 로그인에 실패했습니다', duration: null }

/**
 * 인증 알림 창. 섹션 칸 이름 · Figma 창 목록 이름 · 칸 높이 · 그리기 함수다
 */
const AUTH_NOTICES: readonly (readonly [string, string, number, () => ReactNode])[] = [
  ['DevelopmentStageKeyNotice', 'DevelopmentStageKeyModal · 웹', 432, () => <DevelopmentStageKeyNotice onClose={noop} />],
  ['RateLimitNotice · 첫 번째', 'RateLimitNoticeModal · 웹 · 첫 번째', 439, () => <RateLimitNotice attempt={1} canEnterOtherKey onRetry={noop} onEnterOtherKey={noop} />],
  ['RateLimitNotice · 두 번째부터', 'RateLimitNoticeModal · 웹 · 두 번째부터', 439, () => <RateLimitNotice attempt={2} canEnterOtherKey onRetry={noop} onEnterOtherKey={noop} />],
  ['ApiKeyIssueNotice · 무효 키', 'ApiKeyNoticeModal · 웹 · 무효 키', 287, () => <ApiKeyIssueNotice issue={{ kind: 'invalid', destination: 'signIn' }} onConfirm={noop} />],
  ['ApiKeyIssueNotice · 로그인 만료', 'ApiKeyNoticeModal · 웹 · 로그인 만료', 287, () => <ApiKeyIssueNotice issue={{ kind: 'signInRequired' }} onConfirm={noop} />],
  ['UnsyncedRecordsNotice', 'UnsyncedRecordsModal · 웹', 360, () => <UnsyncedRecordsNotice count={3} onAnswer={noop} />],
  [
    'AccountDeletionNotice',
    'AccountDeletionPrompt · 웹',
    343,
    () => <AccountDeletionNotice dateText={deletionDateText(DELETES_AT)} busy={false} onCancelDeletion={noop} onSignOut={noop} />,
  ],
]

/** 토스트만 그린 칸. 토스트는 화면 위 16px 에 서서 칸의 위아래도 16px 씩이다 */
function toastScene(name: string, toast: ToastItem): Scene {
  return { name, width: 400, height: 76, render: () => <ToastList toasts={[toast]} onDismiss={noop} /> }
}

/** `Web/Modal` 의 진입 섹션 칸. 높이는 그린 창을 잰 값이다 */
const MODALS: readonly Scene[] = [
  windowScene('EntryModal · 웹 · 로그인', 480, 504, () => <SignInScene step="login" />),
  windowScene('EntryModal · 웹 · API 키 경고', 480, 504, () => <SignInScene step="warning" />),
  windowScene('EntryModal · 웹 · API 키 입력', 480, 504, () => <SignInScene step="key" />),
  windowScene('EntryModal · 웹 · 캐릭터 설정', 720, 720, () => <CharacterSetupScene />),
  windowScene('EntryModal · 웹 · 체크리스트 준비 중', 720, 720, CHECKLIST_WAIT),
  windowScene('EntryModal · 웹 · MVP 등급 고르기', 480, 713, () => <MvpPickScene />),
  windowScene('EntryModal · 웹 · MVP 등급 확인', 480, 668, () => <MvpConfirmScene asksDataStartDate />),
  windowScene('EntryModal · 웹 · 기록 시작일', 480, 328, () => <DataStartScene />),
  windowScene('EntryModal · 웹 · 서버 점검', 400, 219, MAINTENANCE),
  windowScene('EntryModal · 웹 · 서버 대기실', 400, 271, WAITING_ROOM),
  windowScene('EntryModal · 웹 · 게임 데이터 받지 못함', 400, 250, GAME_DATA_FAILED),
  windowScene('EntryModal · 웹 · 저장소 막힘', 400, 267, STORAGE_BLOCKED),
  windowScene('EntryModal · 웹 · 넥슨 로그인 마무리', 480, 504, () => <NexonFinishingWindow />),
  ...AUTH_NOTICES.map(([, name, height, render]) => windowScene(name, 400, height, render)),
  toastScene('Toast · 웹 · 성공', KEY_CHECKED),
  toastScene('Toast · 웹 · 실패', NEXON_FAILED),
  windowScene('PhoneFirstSyncWindow · 웹 · 기본', 480, 465, PHONE_FIRST(false)),
  windowScene('PhoneFirstSyncWindow · 웹 · 아직 없음', 480, 535, PHONE_FIRST(true)),
]

export const page: CanvasPage = {
  name: 'Web/진입',
  rows: [
    [board('web-entry-sign-in', '진입 · 로그인', [overHome('로그인 · 상단 바 `로그인` 이나 `로그인하고 시작하기` 를 누르면', () => <SignInScene step="login" />)])],
    [
      board('web-entry-key-warning', '진입 · API 키 경고', [
        overHome('API 키 경고 · 로그인 창의 `API 키로 시작하기` 를 누르면', () => <SignInScene step="warning" />),
      ]),
    ],
    [board('web-entry-key', '진입 · API 키 입력', [overHome('API 키 입력 · 경고에서 `그래도 API 키로 시작하기` 를 누르면', () => <SignInScene step="key" />)])],
    [
      board('web-entry-character-setup', '진입 · 캐릭터 설정', [
        overHome('캐릭터 설정 · 로그인이 끝나면 같은 자리에 넓은 창', () => <CharacterSetupScene />),
      ]),
    ],
    [
      board('web-entry-checklist', '진입 · 체크리스트 준비 중', [
        overHome('체크리스트 준비 중 · 수동 모드에서 `계속하기` 를 누르면', CHECKLIST_WAIT),
      ]),
    ],
    [
      board('web-entry-mvp-pick', '진입 · MVP 등급 고르기', [
        overHome('MVP 등급 고르기 · 물어볼 메이플 ID 가 있으면 `계속하기` 다음', () => <MvpPickScene />),
      ]),
    ],
    [
      board('web-entry-mvp-confirm', '진입 · MVP 등급 확인', [
        overHome('MVP 등급 확인 · `다음` 을 누르면', () => <MvpConfirmScene asksDataStartDate />),
        overHome('MVP 등급 확인 · 서버의 기록 시작일이 왔으면 마지막 단계', () => <MvpConfirmScene asksDataStartDate={false} />),
      ]),
    ],
    [board('web-entry-data-start', '진입 · 기록 시작일', [overHome('기록 시작일 · MVP 등급 확인에서 `다음` 을 누르면', () => <DataStartScene />)])],
    [
      board('web-entry-maintenance', '진입 · 서버 점검', [
        overHome('서버 점검 · 우리 서버를 점검하는 동안 어느 페이지든', MAINTENANCE),
      ]),
    ],
    [
      board('web-entry-waiting-room', '진입 · 서버 대기실', [
        overHome('서버 대기실 · 서버가 바빠 차례를 기다리는 동안 어느 페이지든', WAITING_ROOM),
      ]),
    ],
    [
      board('web-entry-game-data-failed', '진입 · 게임 데이터 받지 못함', [
        overHome('게임 데이터 받지 못함 · 게임 데이터를 받지 못하면 어느 페이지든', GAME_DATA_FAILED),
        overHome('저장소 막힘 · 브라우저가 저장소를 막아 게임 데이터를 두지 못하면 어느 페이지든', STORAGE_BLOCKED),
      ]),
    ],
    [
      board('web-entry-nexon-finishing', '진입 · 넥슨 로그인 마무리', [
        overHome('넥슨 로그인 마무리 · 넥슨에서 그만두고 돌아온 주소(/auth/nexon)에서', () => <NexonFinishingWindow />, '/auth/nexon'),
      ]),
    ],
    [
      board('web-entry-toast', '진입 · 토스트', [
        overHome('토스트 · API 키를 확인하면 캐릭터 설정 창과 함께 화면 위 가운데에 잠깐 뜬다', () => (
          <>
            <CharacterSetupScene />
            <ToastList toasts={[KEY_CHECKED]} onDismiss={noop} />
          </>
        )),
      ]),
    ],
    [
      board(
        'web-entry-sign-in-pull',
        '진입 · 로그인 뒤 기록 받기',
        PULL_STATES.map(([name, state]) => overHome(`로그인 뒤 기록 받기 · ${name}`, () => <SignInPullWindow state={state} onRetry={noop} onClose={noop} />)),
      ),
    ],
    [
      board('web-entry-phone-first', '진입 · 휴대폰 기록 먼저 올리기', [
        overHome('휴대폰 기록 먼저 올리기 · 기본', PHONE_FIRST(false)),
        overHome('휴대폰 기록 먼저 올리기 · 아직 없음', PHONE_FIRST(true)),
      ]),
    ],
    [
      board(
        'web-entry-auth-notices',
        '진입 · 부품 · 인증 알림 창',
        AUTH_NOTICES.map(([name, , height, render]) => notice(name, height, render)),
        ['light'],
      ),
    ],
    [
      board('web-entry-phone', '진입 · 좁은 폭', [
        narrowScene('phone', '로그인 · 화면을 덮는 페이지', homeWith(() => <SignInScene step="login" />)),
        narrowScene('phone', 'API 키 경고 · 로그인 페이지 위의 창', homeWith(() => <SignInScene step="warning" />)),
        narrowScene('phone', 'API 키 입력', homeWith(() => <SignInScene step="key" />)),
        narrowScene('phone', '캐릭터 설정 · 두 칸을 위아래 한 열로', homeWith(() => <CharacterSetupScene />)),
        narrowScene('phone', '체크리스트 준비 중', homeWith(CHECKLIST_WAIT)),
        narrowScene('phone', 'MVP 등급 고르기', homeWith(() => <MvpPickScene />)),
        narrowScene('phone', 'MVP 등급 확인', homeWith(() => <MvpConfirmScene asksDataStartDate />)),
        narrowScene('phone', '기록 시작일', homeWith(() => <DataStartScene />)),
      ]),
      board('web-entry-mid', '진입 · 중간 폭', [
        narrowScene('mid', '로그인', homeWith(() => <SignInScene step="login" />)),
        narrowScene('mid', '캐릭터 설정 · 두 칸 그대로', homeWith(() => <CharacterSetupScene />)),
      ]),
    ],
  ],
  modals: MODALS,
}
