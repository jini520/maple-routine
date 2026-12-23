/**
 * 로그인 화면의 로그인 뒤 받기를 마칠 때까지 띄우는 진행 모달의 상태. 로그인(`features/auth`)과 받기(`sign-in-pull.ts`)가 알리고,
 * 앱 `SignInPullLock` 과 웹 `SignInPullWindow` 가 그린다.
 *
 * 첫 줄은 로그인 확인이고, 그 뒤로 받는 기록을 묶음 넷으로 보인다. 표마다 전체 줄은 그때까지 받은 줄에 받기 응답의 남은 줄을 더한 값이다.
 *
 * @see docs/foundation/server-sync.md `로그인 뒤 받기`
 */
import { create } from 'zustand'

import type { PulledPage } from './pull'

export type SignInPullGroupId = 'schedule' | 'boss' | 'cashbook' | 'enhancement'

/** 기록 묶음과 그 묶음에 드는 표. 표 이름은 받기 응답의 표 이름이다. 없는 표의 줄은 어느 묶음에도 세지 않는다. */
export const SIGN_IN_PULL_GROUPS: readonly { id: SignInPullGroupId; label: string; tables: readonly string[] }[] = [
  {
    id: 'schedule',
    label: '설정 · 캐릭터 · 스케줄',
    tables: [
      'accountSettings',
      'bottomBarSubPageOrders',
      'trackedCharacters',
      'mapleIdNames',
      'representativeCharacterMotions',
      'mvpGradeHistory',
      'characterWorldLeaps',
      'parties',
      'partyAppointments',
      'manualTrackedItems',
      'sharedContentProgress',
    ],
  },
  { id: 'boss', label: '보스 수익', tables: ['bossProfitEntries', 'bossDrops', 'bossSplitSettings', 'bossProfitCalculatorRecords'] },
  { id: 'cashbook', label: '가계부 · 인벤토리', tables: ['cashbookEntries', 'inventoryItems', 'rememberedLevels'] },
  { id: 'enhancement', label: '강화 기록', tables: ['enhancementTotals', 'enhancementSettledDays'] },
]

export interface SignInPullState {
  /** `idle` 이면 그리지 않는다. `login` 은 첫 줄을 확인하는 중, `failed` 는 받다가 멈춰 사용자를 기다리는 중이다 */
  phase: 'idle' | 'login' | 'pulling' | 'failed'
  /** 첫 줄의 로그인 */
  method: 'nexon' | 'key'
  /** 표마다 받은 줄. 전체 줄을 넘지 않는다 */
  received: Record<string, number>
  /** 표마다 전체 줄. 받기 응답의 남은 줄을 받기 전이면 `null` */
  total: Record<string, number> | null
}

const IDLE: SignInPullState = { phase: 'idle', method: 'nexon', received: {}, total: null }

export const useSignInPullStore = create<SignInPullState>()(() => IDLE)

/** 받다가 멈춘 뒤 사용자의 고름을 기다리는 쪽. 고를 때 한 번 부르고 비운다. */
let decide: ((choice: 'retry' | 'close') => void) | null = null

/**
 * 모달을 띄운다. 넥슨 로그인은 넥슨에서 돌아와 세션을 받기 시작할 때 첫 줄을 확인하는 중으로, API 키 로그인은 받기를 시작할 때
 * 첫 줄을 다 된 채로 띄운다. 이미 로그인한 채 받으면(`signedIn`, 휴대폰의 처음 올리기를 기다린 웹) 넥슨 로그인도 첫 줄을 다 된
 * 채로 띄운다.
 *
 * @example beginSignInPull('key')
 */
export function beginSignInPull(method: 'nexon' | 'key', options?: { signedIn?: boolean }): void {
  decide = null
  const confirming = method === 'nexon' && options?.signedIn !== true
  useSignInPullStore.setState({ ...IDLE, method, phase: confirming ? 'login' : 'pulling' })
}

/** 모달을 내린다. 로그인이 끝나 앱을 열었거나, 로그인이 실패하거나 취소됐다. */
export function endSignInPull(): void {
  decide?.('close')
  decide = null
  useSignInPullStore.setState(IDLE)
}

/** 받기가 모달에 알리는 곳. 띄우지 않은 동안(로그인 화면 밖의 받기)에는 그리지 않는다. */
export interface SignInPullReporter {
  /** 받기를 시작한다. 첫 줄을 다 된 채로 둔다 */
  pulling(): void
  /** 쪽 하나를 넣었다 */
  page(page: PulledPage): void
  /** 받다가 멈췄다. 사용자가 고를 때까지 기다린다 */
  failed(): Promise<'retry' | 'close'>
}

export const signInPullReporter: SignInPullReporter = {
  pulling() {
    if (useSignInPullStore.getState().phase === 'idle') return
    useSignInPullStore.setState({ phase: 'pulling' })
  },
  page({ delivered, remaining }) {
    const state = useSignInPullStore.getState()
    if (state.phase === 'idle' || remaining === null) return
    const tables = new Set([...Object.keys(state.received), ...Object.keys(remaining)])
    const total: Record<string, number> = {}
    for (const table of tables) total[table] = (state.received[table] ?? 0) + (remaining[table] ?? 0)
    const received: Record<string, number> = {}
    for (const table of tables) {
      // 함께 싣는 줄과 다시 묶어 싣는 굳은 날은 두 번 온다.
      received[table] = Math.min((state.received[table] ?? 0) + (delivered[table] ?? 0), total[table] ?? 0)
    }
    useSignInPullStore.setState({ received, total })
  },
  failed() {
    if (useSignInPullStore.getState().phase === 'idle') return Promise.resolve('close')
    useSignInPullStore.setState({ phase: 'failed' })
    return new Promise((resolve) => {
      decide = resolve
    })
  },
}

/** 실패 패널의 `다시 시도`. 받기가 적은 번호에서 이어 받는다. */
export function retrySignInPull(): void {
  const resolve = decide
  decide = null
  resolve?.('retry')
}

/** 실패 패널의 X. 받기를 그만두고 앱을 연다. 남은 기록은 평소의 동기화가 받는다. */
export function closeSignInPull(): void {
  const resolve = decide
  decide = null
  resolve?.('close')
}

export interface SignInPullRow {
  label: string
  status: 'wait' | 'run' | 'done'
  /** 줄 오른쪽 글자. 첫 줄은 `null` */
  detail: string | null
}

function sumOf(values: Record<string, number>, tables: readonly string[]): number {
  return tables.reduce((sum, table) => sum + (values[table] ?? 0), 0)
}

/**
 * 모달의 줄. 첫 줄이 로그인이고 묶음 넷이 따른다. 묶음은 받는 중이면 `받은 / 전체건`, 다 받으면 `전체건`, 아직 한 줄도 받지 않았으면 `대기` 다.
 *
 * @example const rows = useSignInPullStore(signInPullRowsOf)
 */
export function signInPullRowsOf(state: SignInPullState): SignInPullRow[] {
  const login: SignInPullRow = {
    label: state.method === 'nexon' ? '넥슨 로그인 확인' : 'API 키 확인',
    status: state.phase === 'login' ? 'run' : 'done',
    detail: null,
  }
  const { total } = state
  const groups = SIGN_IN_PULL_GROUPS.map((group): SignInPullRow => {
    if (total === null) return { label: group.label, status: 'wait', detail: '대기' }
    const all = sumOf(total, group.tables)
    const received = sumOf(state.received, group.tables)
    if (received >= all) return { label: group.label, status: 'done', detail: `${all.toLocaleString()}건` }
    if (received === 0) return { label: group.label, status: 'wait', detail: '대기' }
    return { label: group.label, status: 'run', detail: `${received.toLocaleString()} / ${all.toLocaleString()}건` }
  })
  return [login, ...groups]
}

/** 네 묶음을 더한 받은 줄과 전체 줄. 막대 아래 건수가 쓴다. 전체를 알기 전이면 `null` 이다. */
export function signInPullCountOf(state: SignInPullState): { received: number; total: number } | null {
  if (state.total === null) return null
  const tables = SIGN_IN_PULL_GROUPS.flatMap((group) => group.tables)
  return { received: sumOf(state.received, tables), total: sumOf(state.total, tables) }
}

/** 막대의 퍼센트. 전체를 알기 전에는 0 이고, 받을 줄이 없으면 100 이다. 다 받기 전에 100 이 되지 않게 내린다. */
export function signInPullPercentOf(state: SignInPullState): number {
  const count = signInPullCountOf(state)
  if (count === null) return 0
  return count.total === 0 ? 100 : Math.floor((count.received * 100) / count.total)
}
