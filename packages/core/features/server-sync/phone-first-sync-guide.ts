/**
 * 휴대폰이 아직 처음 동기화를 하지 않은 기존 사용자의 안내. 캐릭터 설정을 세우기 전에 서버에 묻고, 기다리면 캐릭터 설정 대신 그
 * 휴대폰(이전 기기)에서 먼저 올리라는 안내를 세운다. 웹은 온보딩 창(`OnboardingHost`)이, 앱은 로그인 화면(`SignInScreen`)이 그린다.
 *
 * 1.0.14 까지의 기록은 그 앱을 쓰던 휴대폰에만 있고 1.0.15 앱의 처음 동기화가 올린다. 그 전에 웹이나 새로 깐 앱이 캐릭터 설정을 세우면
 * 기존 사용자가 새 사용자처럼 캐릭터를 다시 고른다.
 *
 * @see docs/features/app-entry.md `휴대폰 기록 먼저 올리기` · `이전 기기 기록 먼저 올리기`
 */
import { create } from 'zustand'

import { credentialOf } from '../../lib/nexon-credential'
import { fetchFirstSyncWaiting } from '../../server/first-sync'
import { getAuthConfig } from '../../storage/api-key'
import { hasFirstUploadRows } from '../../storage/server-sync-first'
import { useAppEntryStore } from '../app-entry/store'
import { serverIdentityHeaders } from '../auth/server-identity'
import { pullAfterSignIn } from './sign-in-pull'
import { beginSignInPull, endSignInPull } from './sign-in-pull-progress'

export interface PhoneFirstSyncGuideState {
  /**
   * 캐릭터 설정 앞의 자리. `idle` 은 묻지 않았고, `asking` 은 묻는 중이라 아무 창도 세우지 않는다. `guide` 는 안내 창, `pulling` 은
   * 올라온 기록을 받는 중이라 받기 창만 선다. `characterSetup` 은 캐릭터 설정이다.
   */
  view: 'idle' | 'asking' | 'guide' | 'pulling' | 'characterSetup'
  /** 안내 창에서 다시 묻는 중. `다시 확인` 이 대기한다 */
  checking: boolean
  /** `다시 확인` 을 눌렀는데 아직이거나 묻지 못했다. 단추 위에 안쪽 안내를 띄운다 */
  notYet: boolean
}

const IDLE: PhoneFirstSyncGuideState = { view: 'idle', checking: false, notYet: false }

export const usePhoneFirstSyncGuideStore = create<PhoneFirstSyncGuideState>()(() => IDLE)

/** 안내가 밖에 맡기는 일 전부. 테스트가 갈아 끼운다. */
export interface PhoneFirstSyncGuideDeps {
  /** 이 기기에 처음 올리기 줄이 남았나. 앱만 본다 */
  hasFirstUploads(): Promise<boolean>
  /** 메인 신원의 헤더. 없으면 `null` */
  identity(): Promise<Record<string, string> | null>
  /** 기다리는지. 못 받으면 던진다 */
  ask(headers: Record<string, string>): Promise<boolean>
  /** 받기 창 첫 줄의 로그인 */
  method(): Promise<'nexon' | 'key'>
  beginPull(method: 'nexon' | 'key'): void
  /** 로그인 뒤 받기. 던지지 않는다 */
  pull(): Promise<void>
  endPull(): void
  /** 진입 단계를 저장된 값에서 다시 정한다 */
  resolveStage(): Promise<void>
}

const DEFAULT_DEPS: PhoneFirstSyncGuideDeps = {
  hasFirstUploads: hasFirstUploadRows,
  identity: serverIdentityHeaders,
  ask: fetchFirstSyncWaiting,
  method: async () => (credentialOf(await getAuthConfig())?.type === 'key' ? 'key' : 'nexon'),
  beginPull: (method) => beginSignInPull(method, { signedIn: true }),
  pull: pullAfterSignIn,
  endPull: endSignInPull,
  resolveStage: () => useAppEntryStore.getState().resolveFromStorage(),
}

/** 창을 내리면 하나 오른다. 내린 뒤에 온 답이 다음에 세울 창을 정하지 않게 한다. */
let round = 0

/** 묻지 못하면 `null` */
async function askWaiting(deps: PhoneFirstSyncGuideDeps): Promise<boolean | null> {
  const headers = await deps.identity().catch(() => null)
  if (headers === null) return null
  return deps.ask(headers).catch(() => null)
}

async function askBeforeCharacterSetup(deps: PhoneFirstSyncGuideDeps, checksDevice: boolean): Promise<void> {
  const mine = round
  usePhoneFirstSyncGuideStore.setState({ ...IDLE, view: 'asking' })
  // 기기를 읽지 못하면 올릴 기록이 있는 것으로 본다. 안내를 못 해도 캐릭터 설정으로 가면 지금처럼 쓸 수 있다.
  const deviceHasRecords = checksDevice && (await deps.hasFirstUploads().catch(() => true))
  const waiting = deviceHasRecords ? null : await askWaiting(deps)
  if (mine !== round) return
  usePhoneFirstSyncGuideStore.setState({ view: waiting === true ? 'guide' : 'characterSetup' })
}

/**
 * 웹이 캐릭터 설정을 세우기 전에 묻는다. 기다리면 안내 창을, 아니거나 묻지 못하면 캐릭터 설정을 세운다. 안내를 못 해도 지금처럼 쓸
 * 수 있게 하려는 것이다.
 *
 * @example useEffect(() => { void askPhoneFirstSync() }, [])
 */
export async function askPhoneFirstSync(deps: PhoneFirstSyncGuideDeps = DEFAULT_DEPS): Promise<void> {
  await askBeforeCharacterSetup(deps, false)
}

/**
 * 앱이 캐릭터 설정을 밀기 전에 묻는다. 웹과 같되, 이 기기에 처음 올리기 줄이 있으면 묻지 않고 캐릭터 설정으로 간다. 로그아웃한 채
 * 1.0.15 로 올린 이전 기기다. 로그인 화면의 로그인이 추적 목록을 비워, 서버의 답만 보면 기록을 가진 기기에게 다른 기기에서 올리라고
 * 한다.
 *
 * @example if (stage === 'characterSetup') void askPhoneFirstSyncInApp()
 */
export async function askPhoneFirstSyncInApp(deps: PhoneFirstSyncGuideDeps = DEFAULT_DEPS): Promise<void> {
  await askBeforeCharacterSetup(deps, true)
}

/**
 * 안내 창에서 다시 묻는다. `button` 은 `다시 확인`, `return` 은 웹의 탭이나 앱으로 돌아온 때다. 아직이면 누른 때만 안쪽 안내를
 * 띄운다. 누르지 않은 사용자에게 아직이라는 안내가 뜨면 실패처럼 보인다. 올라왔으면 받기 창을 띄워 받고 진입 단계를 다시 정한다.
 *
 * @example onRecheck={() => void recheckPhoneFirstSync('button')}
 */
export async function recheckPhoneFirstSync(
  by: 'button' | 'return',
  deps: PhoneFirstSyncGuideDeps = DEFAULT_DEPS,
): Promise<void> {
  const state = usePhoneFirstSyncGuideStore.getState()
  // 웹은 탭이 보이게 되는 것과 창이 포커스를 받는 것이 함께 온다.
  if (state.view !== 'guide' || state.checking) return
  const mine = round
  usePhoneFirstSyncGuideStore.setState({ checking: true })
  const waiting = await askWaiting(deps)
  if (mine !== round) return
  if (waiting !== false) {
    usePhoneFirstSyncGuideStore.setState((now) => ({ checking: false, notYet: by === 'button' ? true : now.notYet }))
    return
  }

  // 두 창을 겹치면 막이 두 겹이 된다. 받는 동안은 받기 창만 세운다.
  usePhoneFirstSyncGuideStore.setState({ view: 'pulling', checking: false, notYet: false })
  deps.beginPull(await deps.method())
  try {
    await deps.pull()
    await deps.resolveStage()
    // 앱이 열리면 웹은 셸이 온보딩 창을 내리고 앱은 로그인 화면이 내려간다. 아직 서 있으면 받지 못하고 닫았거나 받은 목록이 빈
    // 것이라 다시 묻지 않는다.
    if (mine === round) usePhoneFirstSyncGuideStore.setState({ view: 'characterSetup' })
  } finally {
    deps.endPull()
  }
}

/** 웹의 `휴대폰 없이 웹에서 시작하기` · 앱의 `이전 기기 없이 시작하기`. 저장하지 않아 캐릭터 설정을 저장하기 전에 다시 열면 다시 묻는다. */
export function startWithoutPhone(): void {
  usePhoneFirstSyncGuideStore.setState({ view: 'characterSetup', checking: false, notYet: false })
}

/** 웹의 온보딩 창을 내렸거나 앱이 캐릭터 설정을 밀었다. 다음에 세울 때 다시 묻는다. */
export function resetPhoneFirstSyncGuide(): void {
  round += 1
  usePhoneFirstSyncGuideStore.setState(IDLE)
}
