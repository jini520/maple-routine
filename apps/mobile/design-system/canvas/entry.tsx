/**
 * 화면 캔버스의 `App/진입` 페이지. 앱을 처음 켜서 앱이 열리기까지 서는 스플래시 · 로그인 · 캐릭터 설정 · MVP 등급 · 기록 시작일 온보딩과, 앱을 잠그는
 * 서버 점검 · 게임 데이터 · 처음 동기화 · 로그인 뒤 받기 화면의 부품 · 창 · 시트 · 화면 · 상태다.
 *
 * 캐릭터 · 메이플 ID 는 데모 값이다. 받을 크기 · 건수 · 점검 종료 시각 · 삭제 날짜는 Figma 의 같은 창에 적힌 값이다
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { dataStartChoiceRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { DATA_START_LABEL } from '@maple-routine/core/features/data-start-date/copy'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { GameDataStatus } from '@maple-routine/core/features/game-data/sync'
import type { MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import type { FirstSyncLockState } from '@maple-routine/core/features/server-sync/first-sync-lock'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'

import type { UpdatePromptActions, UpdatePromptState } from '../../src/app/UpdatePromptModal'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, JINGYEOK_CANNON, KANG_EUNHO, type DemoCharacter } from '../demo'
import { CalendarPopover } from '../parts/organisms/CalendarPopover'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { AccountDeletionPrompt } from '../screens/auth/AccountDeletionPrompt'
import { ApiKeyNoticeModal, type ApiKeyNoticeModalScene } from '../screens/auth/ApiKeyNoticeModal'
import { ApiKeySheet } from '../screens/auth/ApiKeySheet'
import { ApiKeyWarningModal } from '../screens/auth/ApiKeyWarningModal'
import { DevelopmentStageKeyModal } from '../screens/auth/DevelopmentStageKeyModal'
import { NameLockup, SignInScreen, type SignInScene } from '../screens/auth/SignInScreen'
import { UnsyncedRecordsModal } from '../screens/auth/UnsyncedRecordsModal'
import { BootSplash } from '../screens/BootSplash'
import { CharacterSetupScreen, type CharacterSetupScene } from '../screens/character-setup/CharacterSetupScreen'
import { DataStartDateScreen, type DataStartDateScene } from '../screens/data-start-date/DataStartDateScreen'
import { DeviceConversionFailed } from '../screens/device-conversion/DeviceConversionFailed'
import { GameDataLock } from '../screens/game-data/GameDataLock'
import { MvpGradeConfirmScreen, MvpGradePickScreen, type MvpGradeOnboardingScene } from '../screens/mvp-grade/MvpGradeOnboarding'
import { ServerMaintenanceLock } from '../screens/server-maintenance/ServerMaintenanceLock'
import { WaitingRoomLock } from '../screens/server-waiting-room/WaitingRoomLock'
import { FirstSyncGuide, type FirstSyncGuideScene } from '../screens/server-sync/FirstSyncGuide'
import { FirstSyncLock } from '../screens/server-sync/FirstSyncLock'
import { SignInPullLock, type SignInPullLockScene } from '../screens/server-sync/SignInPullLock'
import { UpdatePromptModal } from '../screens/UpdatePromptModal'
import { StackScreen } from './frame'
import type { CanvasPage, PartItem, Scene } from './layout'
import { LEDGER_NOW, TODAY } from './ledger'

function noop(): void {}

/** 장면의 시각 상자. 차례 기다림의 남은 초와 MVP 등급의 오늘(11월 26일)이 화면의 지금으로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={LEDGER_NOW}>{children}</SceneClockContext.Provider>
}

/** 화면 한 장. 앱의 진입 화면은 하단 바 없이 테마 배경 그림 위에 선다 */
function scene(name: string, render: () => ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>{render()}</StackScreen>
      </AtNow>
    ),
  }
}

/** 캐릭터 설정 장면의 값. 첫째 메이플 ID 의 네 캐릭터 가운데 아델 · 강은호를 골랐고 아델이 대표다 */
const CHARACTER_SETUP: CharacterSetupScene = {
  characters: DEMO_CHARACTERS,
  selectedOcids: [ADELE.ocid, KANG_EUNHO.ocid],
  representativeOcid: ADELE.ocid,
  selectedAccountId: DEMO_MAPLE_ID,
}

/** MVP 등급을 물을 메이플 ID 하나. 대표 캐릭터는 그 ID 에서 레벨이 가장 높은 캐릭터다 */
function mvpAccountOf(accountId: string, representative: DemoCharacter): MvpAskAccount {
  return {
    accountId,
    summary: { accountId, representative, characterCount: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId).length },
    portraitUrl: representative.imageUrl,
    currentGrade: null,
  }
}

/** 온보딩 MVP 등급 장면의 값. 고르기 · 확인 장면이 같은 값을 그린다. 첫째 ID 는 블랙, 둘째 ID 는 일반을 골랐다 */
const MVP_ONBOARDING: MvpGradeOnboardingScene = {
  ask: { kind: 'select', accountIds: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID], bulk: false },
  accounts: [mvpAccountOf(DEMO_MAPLE_ID, KANG_EUNHO), mvpAccountOf(DEMO_SECOND_MAPLE_ID, JINGYEOK_CANNON)],
  grades: { [DEMO_MAPLE_ID]: 'black', [DEMO_SECOND_MAPLE_ID]: 'normal' },
  starts: {},
  weeklyOff: false,
  asksDataStartDate: true,
}

/** 기록 시작일 단계의 값. 처음 값인 18개월 하한을 골랐고, 손으로 적은 기록이 없는 새 사용자라 이번 주 목요일까지 고른다 */
const DATA_START: DataStartDateScene = {
  selected: historyFloorDateKey(TODAY),
  range: dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: null }),
}

/**
 * 안의 기록 시작일 날짜 칸 밑에 달력을 연 상자. 칸의 자리를 상자 안에서 재어 앵커로 넘긴다. 캔버스가 화면을 줄여 그리면 잰 값도 줄어 있어
 * 상자의 실제 폭과 견줘 되돌린다
 */
function WithDataStartCalendar(props: { readonly scene: DataStartDateScene; readonly children: ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const [monthKey, setMonthKey] = useState(monthKeyOf(props.scene.selected))
  useLayoutEffect(() => {
    const root = box.current
    const target = root?.querySelector<HTMLElement>(`[aria-label="${DATA_START_LABEL} 고르기"]`)
    if (root === null || root === undefined || target === null || target === undefined) return
    const outer = root.getBoundingClientRect()
    const inner = target.getBoundingClientRect()
    const scale = outer.width / root.offsetWidth || 1
    setAnchor({
      left: (inner.left - outer.left) / scale,
      top: (inner.top - outer.top) / scale,
      width: inner.width / scale,
      height: inner.height / scale,
    })
  }, [])
  return (
    <div ref={box} className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}>
      {props.children}
      {anchor !== null && (
        <CalendarPopover
          selected={props.scene.selected}
          min={props.scene.range.min}
          max={props.scene.range.max}
          monthKey={monthKey}
          onChangeMonth={setMonthKey}
          onConfirm={noop}
          anchor={anchor}
          onClose={noop}
        />
      )}
    </div>
  )
}

/** 받기 전 확인 · 받는 중 창의 크기. Figma 의 같은 창에 적힌 값이고, 앱처럼 1MB 를 1,000,000 바이트로 센다 */
const GAME_DATA_BYTES = 2_400_000
const IMAGE_TOTAL_BYTES = 41_800_000

const GAME_DATA_CONFIRM: GameDataStatus = {
  phase: 'confirm',
  progress: { dataBytes: GAME_DATA_BYTES, imageBytes: 0, imageTotal: IMAGE_TOTAL_BYTES },
}

const GAME_DATA_DOWNLOADING: GameDataStatus = {
  phase: 'downloading',
  progress: { dataBytes: GAME_DATA_BYTES, imageBytes: 18_600_000, imageTotal: IMAGE_TOTAL_BYTES },
}

const GAME_DATA_FAILED: GameDataStatus = { phase: 'failed', progress: { dataBytes: null, imageBytes: 0, imageTotal: 0 } }

/** 서버 점검이 끝날 시각. Figma 의 창에 적힌 12월 2일 06:00 이다 */
const MAINTENANCE_UNTIL = Date.parse('2026-12-02T06:00:00+09:00')

/** 처음 동기화의 올릴 줄 수. Figma 의 창에 적힌 값이다 */
const FIRST_SYNC_TOTAL = 918

const FIRST_SYNC_PULLING: FirstSyncLockState = {
  phase: 'running',
  step: 'pull',
  pulled: null,
  sent: 0,
  total: FIRST_SYNC_TOTAL,
  retryAt: null,
  dismissed: false,
}

const FIRST_SYNC_PUSHING: FirstSyncLockState = { ...FIRST_SYNC_PULLING, step: 'push', pulled: 12, sent: 340 }

/** 서버가 붐벼 12초 뒤 다시 보내는 올리기 */
const FIRST_SYNC_WAITING: FirstSyncLockState = { ...FIRST_SYNC_PUSHING, retryAt: LEDGER_NOW + 12_000 }

const FIRST_SYNC_FAILED: FirstSyncLockState = { ...FIRST_SYNC_PULLING, phase: 'failed' }

const SIGN_IN_PULL_LOGIN: SignInPullLockScene = { phase: 'login', method: 'nexon' }

const SIGN_IN_PULL_PULLING: SignInPullLockScene = { phase: 'pulling', method: 'nexon' }

const SIGN_IN_PULL_FAILED: SignInPullLockScene = { phase: 'failed', method: 'nexon' }

const GUIDE: FirstSyncGuideScene = { view: 'guide', checking: false, notYet: false }

const GUIDE_NOT_YET: FirstSyncGuideScene = { ...GUIDE, notYet: true }

/** 스토어 업데이트가 필요한 기기. 지금 바이너리는 1.0.14 이고 1.1.0 부터 받을 수 있는 업데이트다 */
const STORE_REQUIRED: UpdatePromptState = {
  status: 'store-required',
  currentVersion: '1.0.14',
  availableVersion: '1.1.0',
  availableSize: 0,
  availableHighlights: [],
  minNativeVersion: '1.1.0',
  downloadProgress: 0,
  channel: 'production',
  justUpdated: false,
}

const UPDATE_ACTIONS: UpdatePromptActions = {
  startDownload: async () => undefined,
  confirmCellularDownload: async () => undefined,
  apply: async () => undefined,
  openStore: async () => undefined,
  dismiss: noop,
  dismissUpdated: noop,
}

const INVALID_KEY: ApiKeyNoticeModalScene = { notice: { kind: 'invalid' }, destination: 'signIn', keyRole: null }

const SIGN_IN_REQUIRED: ApiKeyNoticeModalScene = { notice: { kind: 'signInRequired' }, destination: null, keyRole: null }

const RATE_LIMITED: ApiKeyNoticeModalScene = { notice: { kind: 'rateLimited', attempt: 1 }, destination: null, keyRole: 'main' }

/** 계정을 지울 날. Figma 의 창에 적힌 날이고, 글자가 브라우저 시간대의 날짜라 그 시간대의 날로 만든다 */
const DELETES_AT = new Date(2026, 11, 30)

function signIn(name: string, value: SignInScene): Scene {
  return scene(name, () => <SignInScreen scene={value} />)
}

/** 로그인 화면 위에 로그인 뒤 받기 창이 선 장면. 앱은 받기 창을 내비게이터 밖에 띄운다 */
function signInPull(name: string, value: SignInPullLockScene): Scene {
  return scene(name, () => (
    <>
      <SignInScreen scene={{}} />
      <SignInPullLock scene={value} />
    </>
  ))
}

/** 부품 하나의 칸 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

const PARTS_ITEMS: readonly PartItem[] = [part('NameLockup', 199, 40, () => <NameLockup />)]

function SignInFaq(): React.JSX.Element | null {
  const faq = useFaqSheet('sign-in')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭의 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

/**
 * 창 칸의 높이는 브라우저에 그린 창 높이에 위아래 여백 40 씩을 더한 값이고, 시트 칸의 높이는 시트 높이에 여백 10 을 더한 값이다. 상단 시트는
 * 앱처럼 칸 높이에서 위아래 안전영역을 뺀 만큼만 서서, 칸의 높이가 시트 높이에 그 몫을 더한 값이다
 */
const LAYER_ITEMS: readonly PartItem[] = [
  layer('ApiKeyWarningModal', 382, () => <ApiKeyWarningModal onClose={noop} onNexonLogin={noop} onContinueWithApiKey={noop} />),
  layer('ApiKeySheet', 355, () => <ApiKeySheet isSubmitting={false} onSubmit={noop} onClose={noop} />),
  layer('ServerMaintenanceLock', 223, () => <ServerMaintenanceLock until={MAINTENANCE_UNTIL} />),
  layer('WaitingRoomLock', 292, () => <WaitingRoomLock ahead={12} etaSeconds={20} />),
  layer('GameDataLock · 받기 전 확인', 358, () => <GameDataLock status={GAME_DATA_CONFIRM} />),
  layer('GameDataLock · 받는 중', 313, () => <GameDataLock status={GAME_DATA_DOWNLOADING} />),
  layer('GameDataLock · 받지 못함', 254, () => <GameDataLock status={GAME_DATA_FAILED} />),
  layer('ApiKeyNoticeModal · 무효 키', 229, () => <ApiKeyNoticeModal scene={INVALID_KEY} />),
  layer('ApiKeyNoticeModal · 로그인 만료', 229, () => <ApiKeyNoticeModal scene={SIGN_IN_REQUIRED} />),
  layer('RateLimitNoticeModal · 첫 번째', 409, () => <ApiKeyNoticeModal scene={RATE_LIMITED} />),
  layer('RateLimitNoticeModal · 두 번째부터', 409, () => (
    <ApiKeyNoticeModal scene={{ ...RATE_LIMITED, notice: { kind: 'rateLimited', attempt: 2 } }} />
  )),
  layer('DevelopmentStageKeyModal', 375, () => <DevelopmentStageKeyModal scene={{ blocked: true }} />),
  layer('UnsyncedRecordsModal', 347, () => <UnsyncedRecordsModal scene={{ count: 12 }} />),
  layer('AccountDeletionPrompt', 330, () => <AccountDeletionPrompt scene={{ deletesAt: DELETES_AT }} />),
  layer('DeviceConversionFailed', 273, () => <DeviceConversionFailed />),
  layer('SignInScreen · FaqSheet', 800, () => <SignInFaq />),
  layer('FirstSyncLock · 받는 중', 313, () => <FirstSyncLock state={FIRST_SYNC_PULLING} />),
  layer('FirstSyncLock · 올리는 중', 313, () => <FirstSyncLock state={FIRST_SYNC_PUSHING} />),
  layer('FirstSyncLock · 차례 기다림', 313, () => <FirstSyncLock state={FIRST_SYNC_WAITING} />),
  layer('FirstSyncLock · 못 함', 270, () => <FirstSyncLock state={FIRST_SYNC_FAILED} />),
  layer('SignInPullLock · 로그인 확인 중', 268, () => <SignInPullLock scene={SIGN_IN_PULL_LOGIN} />),
  layer('SignInPullLock · 받는 중', 268, () => <SignInPullLock scene={SIGN_IN_PULL_PULLING} />),
  layer('SignInPullLock · 받지 못함', 270, () => <SignInPullLock scene={SIGN_IN_PULL_FAILED} />),
  layer('FirstSyncGuide · 기본', 402, () => <FirstSyncGuide scene={GUIDE} />),
  layer('FirstSyncGuide · 아직 없음', 472, () => <FirstSyncGuide scene={GUIDE_NOT_YET} />),
]

/** App/Modal 에 놓는 창 칸. 이 페이지의 창 · 시트 칸 그대로다 */
export const MODAL_ITEMS: readonly PartItem[] = LAYER_ITEMS

/** 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

export const page: CanvasPage = {
  name: 'App/진입',
  rows: [
    [
      { kind: 'parts', id: 'entry-parts', title: '진입 · 부품', width: 279, items: PARTS_ITEMS },
      { kind: 'parts', id: 'entry-layers', title: '진입 · 창 · 시트', width: 3910, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'entry-screen',
        title: '진입 · 화면',
        themes: ALL_THEMES,
        scenes: [
          signIn('로그인', {}),
          scene('캐릭터 설정', () => <CharacterSetupScreen scene={CHARACTER_SETUP} />),
          scene('MVP 등급 고르기', () => <MvpGradePickScreen scene={MVP_ONBOARDING} />),
          scene('MVP 등급 확인', () => <MvpGradeConfirmScreen scene={MVP_ONBOARDING} />),
          scene('기록 시작일', () => <DataStartDateScreen scene={DATA_START} />),
          scene('처음 동기화 · 받는 중', () => <FirstSyncLock state={FIRST_SYNC_PULLING} />),
          scene('처음 동기화 · 올리는 중', () => <FirstSyncLock state={FIRST_SYNC_PUSHING} />),
          scene('처음 동기화 · 차례 기다림', () => <FirstSyncLock state={FIRST_SYNC_WAITING} />),
          scene('처음 동기화 · 못 함', () => <FirstSyncLock state={FIRST_SYNC_FAILED} />),
          signInPull('로그인 뒤 기록 받기 · 로그인 확인 중', SIGN_IN_PULL_LOGIN),
          signInPull('로그인 뒤 기록 받기 · 받는 중', SIGN_IN_PULL_PULLING),
          signInPull('로그인 뒤 기록 받기 · 받지 못함', SIGN_IN_PULL_FAILED),
          signIn('이전 기기 기록 먼저 올리기 · 기본', { firstSyncGuide: GUIDE }),
          signIn('이전 기기 기록 먼저 올리기 · 아직 없음', { firstSyncGuide: GUIDE_NOT_YET }),
        ],
      },
      {
        kind: 'screens',
        id: 'entry-state',
        title: '진입 · 상태',
        themes: TWO_THEMES,
        scenes: [
          { name: '스플래시', render: () => <BootSplash /> },
          signIn('API 키 경고', { overlay: 'apiKeyWarning' }),
          signIn('API 키 시트', { overlay: 'apiKeySheet' }),
          scene('캐릭터 설정 · 불러오는 중', () => <CharacterSetupScreen scene={{ ...CHARACTER_SETUP, phase: 'seeding' }} />),
          scene('MVP 등급 확인 · 서버의 기록 시작일이 옴', () => <MvpGradeConfirmScreen scene={{ ...MVP_ONBOARDING, asksDataStartDate: false }} />),
          scene('기록 시작일 · 날짜 칸을 누름', () => (
            <WithDataStartCalendar scene={DATA_START}>
              <DataStartDateScreen scene={DATA_START} />
            </WithDataStartCalendar>
          )),
          scene('서버 점검', () => <ServerMaintenanceLock until={MAINTENANCE_UNTIL} />),
          scene('서버 대기실 · 앞에 12명', () => <WaitingRoomLock ahead={12} etaSeconds={20} />),
          scene('서버 대기실 · 앞에 1,284명', () => <WaitingRoomLock ahead={1284} etaSeconds={214} />),
          scene('게임 데이터 · 받기 전 확인', () => <GameDataLock status={GAME_DATA_CONFIRM} />),
          scene('게임 데이터 · 받는 중', () => <GameDataLock status={GAME_DATA_DOWNLOADING} />),
          scene('게임 데이터 · 받지 못함', () => <GameDataLock status={GAME_DATA_FAILED} />),
          scene('스토어 업데이트 필요', () => <UpdatePromptModal state={STORE_REQUIRED} actions={UPDATE_ACTIONS} onOpenReleaseNotes={noop} />),
        ],
      },
    ],
    [
      {
        kind: 'screens',
        id: 'entry-tablet',
        title: '진입 · 태블릿',
        themes: ALL_THEMES,
        scenes: [
          { ...signIn('세로 로그인', {}), device: 'tablet-port' },
          { ...scene('세로 캐릭터 설정', () => <CharacterSetupScreen scene={CHARACTER_SETUP} />), device: 'tablet-port' },
          { ...scene('세로 MVP 등급 고르기', () => <MvpGradePickScreen scene={MVP_ONBOARDING} />), device: 'tablet-port' },
          { ...scene('세로 기록 시작일', () => <DataStartDateScreen scene={DATA_START} />), device: 'tablet-port' },
          { ...signIn('가로 로그인', {}), device: 'tablet-land' },
          { ...scene('가로 캐릭터 설정', () => <CharacterSetupScreen scene={CHARACTER_SETUP} />), device: 'tablet-land' },
          { ...scene('가로 MVP 등급 확인', () => <MvpGradeConfirmScreen scene={MVP_ONBOARDING} />), device: 'tablet-land' },
        ],
      },
    ],
  ],
}
