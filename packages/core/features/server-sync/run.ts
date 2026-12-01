/**
 * 한 번의 동기화. 서버가 이 기기의 넥슨 계정을 알게 한 뒤 대기 표를 올리고 다른 기기가 올린 기록을 받는다.
 *
 * 1.0.15 로 올린 기기의 처음 동기화는 기기의 기록을 모두 대기 표에 넣고 받기를 먼저 끝낸다. 다른 기기가 먼저 올린 줄을 받아 유일
 * 기준이 같은 기기 줄을 서버 id 로 바꾼 뒤에 올려야, 그 줄이 `duplicate_record` 로 지워지며 드롭까지 사라지지 않는다.
 *
 * 처음 동기화를 마칠 때까지 앱을 잠근다(`first-sync-lock.ts`). 잠그는 동안에는 사용자가 기록을 고치지 못해, 처음 올리기가 서버의
 * 차례를 기다려도 사용자의 새 입력과 섞이지 않는다. 처음 동기화를 마친 기기의 동기화는 첫 화면을 막지 않는다.
 *
 * @see docs/foundation/server-sync.md `처음 동기화`
 */
import {
  enqueueAllServerSyncRecords,
  getFirstServerSync,
  markFirstServerSyncDone,
  markFirstServerSyncPulled,
  type FirstServerSync,
} from '../../storage/server-sync-first'
import { serverIdentityHeaders } from '../auth/server-identity'
import { checkServerMaintenance, useServerMaintenanceStore } from '../server-maintenance/store'
import { listServerSyncQueue } from '../../storage/server-sync-queue'
import { prepareServerAccounts } from './accounts'
import { firstSyncLockReporter, type FirstSyncReporter } from './first-sync-lock'
import { pullServerSync, type PullOptions, type PullSummary } from './pull'
import { pushServerSync, type PushOptions, type PushSummary } from './push'

/** 한 번의 동기화가 밖에 맡기는 일 전부. 테스트가 갈아 끼운다. */
export interface RunDeps {
  prepareAccounts(): Promise<void>
  push(options: PushOptions): Promise<PushSummary>
  pull(options: PullOptions): Promise<PullSummary>
  identity(): Promise<Record<string, string> | null>
  /** 지금 점검 중인가. 부팅의 점검 확인은 답을 기다리지 않아 다시 묻는다 */
  underMaintenance(): Promise<boolean>
  getFirstSync(): Promise<FirstServerSync | null>
  enqueueAll(): Promise<FirstServerSync>
  markPulled(first: FirstServerSync): Promise<void>
  markDone(first: FirstServerSync): Promise<void>
  /** 처음 올리기 줄 수. 넣기를 마친 시각까지 대기 표에 들어간 줄이다 */
  countFirstUploads(queuedAt: string): Promise<number>
  /** 처음 동기화의 잠금 패널에 알리는 곳 */
  lock: FirstSyncReporter
}

const DEFAULT_DEPS: RunDeps = {
  prepareAccounts: prepareServerAccounts,
  push: (options) => pushServerSync(options),
  pull: (options) => pullServerSync(options),
  identity: serverIdentityHeaders,
  underMaintenance: async () => {
    await checkServerMaintenance()
    return useServerMaintenanceStore.getState().locked
  },
  getFirstSync: getFirstServerSync,
  enqueueAll: enqueueAllServerSyncRecords,
  markPulled: markFirstServerSyncPulled,
  markDone: markFirstServerSyncDone,
  countFirstUploads: async (queuedAt) => (await listServerSyncQueue()).filter((entry) => entry.createdAt <= queuedAt).length,
  lock: firstSyncLockReporter,
}

/** 처음 동기화를 시작할 수 없는 까닭. 점검 중에는 새 서버가 아직 없고, 신원이 없으면 받기를 끝낼 수 없다. */
type NotStarted = 'maintenance' | 'anonymous'

/**
 * 처음 동기화의 표시. 없으면 기기의 기록을 모두 대기 표에 넣고 적는다. 마치지 않은 처음 동기화면 잠근다. 넣는 동안 앱이 열려 있지 않게
 * 넣기 전에 잠근다.
 */
async function firstSyncOf(deps: RunDeps): Promise<FirstServerSync | NotStarted> {
  const stored = await deps.getFirstSync()
  if (stored !== null) {
    if (!stored.done) deps.lock.lock()
    return stored
  }
  if ((await deps.identity()) === null) return 'anonymous'
  if (await deps.underMaintenance()) return 'maintenance'
  deps.lock.lock()
  return deps.enqueueAll()
}

/**
 * 받기를 마칠 때까지 받는다. 한 번의 받기는 쪽 수에 상한이 있어 이어 받는다. 그대로 두면 잠금이 다음 동기화가 깨울 때까지 풀리지
 * 않는다. 마치지 못하면 `null`, 마치면 받은 줄 수다. 받은 쪽이 없으면 신원이 없는 것이라 마치지 못한 것이다.
 */
async function pullToEnd(deps: RunDeps, options: PullOptions): Promise<number | null> {
  let applied = 0
  for (;;) {
    const summary = await deps.pull(options).catch(() => null)
    if (summary === null) return null
    applied += summary.applied
    if (summary.finished) return applied
    if (summary.stopped || summary.pages === 0) return null
  }
}

/**
 * 받기 · 처음 올리기 · 다시 받기. 하나라도 멈추면 `false` 다. 메이플 ID 를 몰라 둔 줄과 거절을 센 줄은 기다리지 않는다. 기다리면
 * 지운 캐릭터의 기록 때문에 잠금이 풀리지 않는다.
 */
async function finishFirstSync(deps: RunDeps, first: FirstServerSync): Promise<boolean> {
  // 받는 동안에도 올릴 건수를 보인다. 막대는 올리기부터 찬다.
  const total = await deps.countFirstUploads(first.queuedAt).catch(() => null)
  if (total !== null) deps.lock.uploading({ sent: 0, total })
  if (first.pulled) {
    deps.lock.pulled(null)
  } else {
    // 이 받기만 id 가 없는 Preferences 기록에서 먼저 올린 기기의 값, 곧 서버 값을 남긴다.
    const count = await pullToEnd(deps, { firstQueuedAt: first.queuedAt })
    if (count === null) return false
    await deps.markPulled(first).catch(() => undefined)
    deps.lock.pulled(count)
  }
  const pushed = await deps
    .push({ firstQueuedAt: first.queuedAt, onProgress: deps.lock.uploading, onWait: deps.lock.waiting })
    .catch(() => null)
  if (pushed === null || pushed.stopped) return false
  return (await pullToEnd(deps, {})) !== null
}

/**
 * 계정을 알리고 올린 뒤 받는다. 처음 동기화는 받기를 끝낸 뒤에 올리고, 마칠 때까지 잠금 패널에 알린다. **던지지 않는다.**
 *
 * 부팅 곁가지라 실패해도 앱은 떠야 한다. 저장소가 안 열리거나 서버가 답하지 않으면 그 단계를 건너뛰고 다음 동기화에 다시 한다.
 * 올리기를 먼저 해야 아직 못 올린 기기 값이 받은 값에 덮이지 않고, 올리기의 거절로 지운 줄의 서버 값이 같은 동기화에 들어온다.
 * 올리기가 멈춰도 받는다. 남은 대기 줄의 기록은 받기가 건너뛴다.
 */
export async function runServerSync(deps: RunDeps = DEFAULT_DEPS): Promise<void> {
  // 기록보다 먼저다. 서버는 기록의 메이플 ID 가 보낸 신원의 것이 아니면 거절한다. 알리기가 실패해도 기록은 보내고, 거절된 건은 대기
  // 표가 다시 보낸다.
  await deps.prepareAccounts().catch(() => undefined)
  const first = await firstSyncOf(deps).catch(() => null)
  if (first === null) {
    deps.lock.failed()
    return
  }
  // 점검 중에는 셸이 앱을 내리고 점검이 풀리면 다시 깨운다. 부팅이 건 잠금을 그대로 두어야 그사이 앱이 열렸다 다시 잠기지 않는다.
  if (first === 'maintenance') return
  if (first === 'anonymous') {
    deps.lock.release()
    return
  }
  if (first.done) {
    await deps.push({ firstQueuedAt: first.queuedAt }).catch(() => undefined)
    await deps.pull({}).catch(() => undefined)
    return
  }
  if (!(await finishFirstSync(deps, first))) {
    // 표시가 없으면 다음 실행이 다시 잠그고 남은 일을 잇는다.
    deps.lock.failed()
    return
  }
  await deps.markDone(first).catch(() => undefined)
  deps.lock.finished()
}
