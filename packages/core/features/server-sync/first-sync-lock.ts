/**
 * 처음 동기화를 마칠 때까지 앱을 가리는 잠금 패널의 상태. 동기화(`run.ts`)가 알리고 앱 셸이 그린다.
 *
 * 부팅은 처음 동기화의 표시를 읽어 미리 잠근다. 동기화가 깨운 뒤에야 잠그면 게임 데이터 잠금 화면이 끝난 자리에서 앱이 잠깐 열렸다가
 * 다시 잠긴다. 웹은 잠그지 않아 이 상태를 그리지 않는다.
 *
 * @see docs/foundation/server-sync.md `처음 동기화`
 */
import { create } from 'zustand'

import { getFirstServerSync, type FirstServerSync } from '../../storage/server-sync-first'
import { serverIdentityHeaders } from '../auth/server-identity'
import type { PushProgress } from './push'

export interface FirstSyncLockState {
  /** `idle` 이면 잠그지 않는다 */
  phase: 'idle' | 'running' | 'failed'
  step: 'pull' | 'push'
  /** 받은 줄 수. 받는 중이거나 앞 실행에서 받기를 마쳤으면 `null` */
  pulled: number | null
  /** 처음 올리기 줄 가운데 다룬 수 */
  sent: number
  /** 처음 올리기 줄 수. 올리기가 세기 전이면 `null` */
  total: number | null
  /** 처음 올리기 경로가 다시 보낼 시각(ms). 기다리지 않으면 `null` */
  retryAt: number | null
  /** 사용자가 닫았다. 그 실행에서는 다시 잠그지 않는다 */
  dismissed: boolean
}

const IDLE: FirstSyncLockState = {
  phase: 'idle',
  step: 'pull',
  pulled: null,
  sent: 0,
  total: null,
  retryAt: null,
  dismissed: false,
}

export const useFirstSyncLockStore = create<FirstSyncLockState>()(() => IDLE)

/**
 * 앱을 가릴지.
 *
 * @example const locked = useFirstSyncLockStore(isFirstSyncLocked)
 */
export function isFirstSyncLocked(state: FirstSyncLockState): boolean {
  return state.phase !== 'idle' && !state.dismissed
}

/** 동기화가 알린 횟수. 부팅의 복원이 읽는 사이에 동기화가 알렸는지 가린다. */
let reports = 0

function report(patch: Partial<FirstSyncLockState>): void {
  reports += 1
  useFirstSyncLockStore.setState(patch)
}

const STARTED: Partial<FirstSyncLockState> = { phase: 'running', step: 'pull', pulled: null, sent: 0, total: null, retryAt: null }

/** 처음 동기화가 잠금 패널에 알리는 곳. 동기화가 부른다. */
export interface FirstSyncReporter {
  /** 처음 동기화를 시작한다. 받기부터 그린다 */
  lock(): void
  /** 받기를 마쳤다. 받은 줄 수, 앞 실행에서 마쳤으면 `null` */
  pulled(count: number | null): void
  uploading(progress: PushProgress): void
  /** 처음 올리기 경로가 다시 보낼 시각(ms). 다시 보내 차례를 얻으면 `null` */
  waiting(retryAt: number | null): void
  /** 받기나 올리기가 멈췄다. 잠그지 않은 동안이면 그리지 않는다 */
  failed(): void
  /** 처음 동기화를 마쳤다 */
  finished(): void
  /** 신원이 없어 시작하지 못했다. 부팅이 건 잠금을 푼다 */
  release(): void
}

export const firstSyncLockReporter: FirstSyncReporter = {
  lock: () => report(STARTED),
  pulled: (count) => report({ step: 'push', pulled: count }),
  uploading: ({ sent, total }) => report({ sent, total }),
  waiting: (retryAt) => report({ retryAt }),
  failed: () => {
    if (useFirstSyncLockStore.getState().phase === 'idle') return
    report({ phase: 'failed', retryAt: null })
  },
  finished: () => report({ phase: 'idle', retryAt: null }),
  release: () => report({ phase: 'idle', retryAt: null }),
}

/** 다시 시도를 누른 때. 동기화가 다시 시작하기 전에 못 함을 걷는다. 단계는 둔다. 동기화가 곧 다시 그린다. */
export function resumeFirstSyncLock(): void {
  if (useFirstSyncLockStore.getState().phase !== 'failed') return
  report({ phase: 'running' })
}

/**
 * 닫기. 그 실행에서는 잠금을 풀고 앱을 연다. 남은 일은 평소 동기화가 뒤에서 잇는다. 표시는 그대로 두어 다음 실행에서 다시 잠근다.
 * 한 번 닫았다고 영영 풀면 처음 올리기가 끝나지 않은 채 사용자의 새 입력과 섞인다.
 */
export function dismissFirstSyncLock(): void {
  useFirstSyncLockStore.setState({ dismissed: true })
}

export interface RestoreDeps {
  getFirstSync(): Promise<FirstServerSync | null>
  hasIdentity(): Promise<boolean>
}

const RESTORE_DEPS: RestoreDeps = {
  getFirstSync: getFirstServerSync,
  hasIdentity: async () => (await serverIdentityHeaders()) !== null,
}

/**
 * 부팅의 복원. 마치지 않은 처음 동기화면 잠근다. 표시가 없어도 신원이 있으면 곧 처음 동기화를 시작하므로 잠근다. 못 읽으면 잠그지
 * 않는다. 잠근 채 동기화가 시작하지 못하면 앱이 영영 열리지 않는다.
 */
export async function restoreFirstSyncLock(deps: RestoreDeps = RESTORE_DEPS): Promise<void> {
  const before = reports
  try {
    const first = await deps.getFirstSync()
    const pending = first === null ? await deps.hasIdentity() : !first.done
    if (!pending || reports !== before) return
    useFirstSyncLockStore.setState(STARTED)
  } catch {
    // 표시를 못 읽었다. 동기화가 시작하면 그때 잠근다.
  }
}
