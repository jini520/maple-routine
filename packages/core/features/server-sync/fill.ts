/**
 * 페이지를 열 때 받지 않은 주와 묶음을 서버에서 받는 채우기. 새로 로그인한 기기에만 받을 것이 있다.
 *
 * ```
 * 받지 않은 것을 고른다. 없으면 끝낸다
 * 동기화를 멈춘다
 * 번호 0 과 받지 않은 것만 든 범위로 `hasMore` 가 꺼질 때까지 받는다
 *   응답 없음 · 거절 · 번호가 그대로 → 아무것도 넣지 않고 던진다
 * 그 사이에 로그인한 사람이 바뀌었으면 아무것도 넣지 않고 던진다
 * 모은 줄을 한 번에 넣고, 리프 전 캐릭터의 기록을 지금 캐릭터로 옮기고, 넣은 주의 결정석 한도를 다시 판정한 뒤 받은 범위를 적는다
 *   그 사이에 브라우저의 다른 탭이 번호를 올렸으면 처음부터 다시 받는다
 * 넣은 표의 화면을 다시 읽게 하고 동기화를 푼다
 * ```
 *
 * 받은 번호는 적지 않는다. 적으면 평소의 받기가 그 사이에 바뀐 다른 줄을 건너뛴다. 평소의 받기와 겹치면 채우기가 읽은 뒤에 바뀐 줄을
 * 평소의 받기가 범위 밖이라고 거를 수 있어, 동기화를 멈춘 채 받는다. 브라우저의 다른 탭은 멈추지 못해 번호로 알아챈다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { missingRecords, RECORD_GROUPS, withReceived, type RecordNeed, type RecordScope } from '../../lib/record-scope'
import { pullSyncRecords, type SyncPullCursors, type SyncPullResponse, type SyncPullScope } from '../../server/sync'
import { whenRecordsReleased } from '../../storage/record-hold'
import { applyPulledRecords, loadNexonIdLookup } from '../../storage/server-sync-pull'
import { applyPulledPreferenceRecords } from '../../storage/server-sync-pull-preferences'
import { getServerSyncCursors } from '../../storage/server-sync-cursors'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import type { ServerSyncTable } from '../../storage/server-sync-queue'
import { getServerSyncSkippedMapleIds, setServerSyncSkippedMapleIds } from '../../storage/server-sync-skipped'
import { replaceMatchedNexonIds } from '../../storage/server-sync-unmatched'
import { serverIdentityHeaders } from '../auth/server-identity'
import { judgeCrystalLimit } from '../boss-profit/crystal-limit-judge'
import { moveWorldLeapRecords } from '../boss-profit/world-leap-moves'
import { cleanUpWorldLeapDuplicates } from '../boss-profit/world-leap-records'
import { holdServerSync } from './kick'
import { ownerTurn, writeForOwner } from './owner-turn'
import { applyPage, resolverOf, type PullDeps } from './pull'
import { refreshAfterServerSync } from './refresh'
import { restoreRecordScope, saveRecordScope } from './scope'

/** 채우기가 밖에 맡기는 일 전부. 테스트가 갈아 끼운다. */
export interface FillDeps
  extends Pick<
    PullDeps,
    'identity' | 'getCursors' | 'getScope' | 'lookup' | 'replaceMatched' | 'applyRecords' | 'applyPreferences' | 'getSkipped' | 'setSkipped' | 'afterRecordsChanged'
  > {
  hold(): Promise<() => void>
  setScope(scope: RecordScope | null): Promise<void>
  /** 저장된 범위를 화면의 스토어에 싣는다 */
  restoreScope(): Promise<void>
  pull: typeof pullSyncRecords
  /** 리프한 캐릭터의 받은 기록을 지금 캐릭터로 옮긴다. 옮기거나 지운 처치가 있으면 참 */
  settleWorldLeaps(): Promise<boolean>
  judgeCrystalLimit(weekKeys: readonly string[] | 'all'): Promise<void>
}

const DEFAULT_DEPS: FillDeps = {
  hold: holdServerSync,
  identity: serverIdentityHeaders,
  getCursors: getServerSyncCursors,
  getScope: getServerSyncScope,
  setScope: saveRecordScope,
  restoreScope: restoreRecordScope,
  pull: pullSyncRecords,
  lookup: loadNexonIdLookup,
  replaceMatched: replaceMatchedNexonIds,
  applyRecords: applyPulledRecords,
  applyPreferences: applyPulledPreferenceRecords,
  getSkipped: getServerSyncSkippedMapleIds,
  setSkipped: setServerSyncSkippedMapleIds,
  settleWorldLeaps,
  judgeCrystalLimit,
  afterRecordsChanged: refreshAfterServerSync,
}

/** 중복 정리가 옮기기보다 먼저다. 옮긴 뒤에는 같은 처치의 짝을 찾지 못한다. */
async function settleWorldLeaps(): Promise<boolean> {
  const removed = await cleanUpWorldLeapDuplicates(new Date()).catch(() => 0)
  return removed + (await moveWorldLeapRecords().catch(() => 0)) > 0
}

/** 받은 줄 수와 전체 줄 수 */
export type FillProgress = (received: number, total: number) => void

/** 서버의 기록이 시작한 날보다 이른 목요일. 남은 기록을 모두 받을 때 `from` 에 싣는다. */
const BEFORE_ALL_RECORDS = '2000-01-06'

/** 앞의 채우기. 겹쳐 부르면 차례로 돌아, 뒤의 것은 앞의 것이 받은 주를 다시 받지 않는다. */
let last: Promise<void> = Promise.resolve()

/**
 * 받지 않은 주와 묶음을 받아 넣는다. 다 받지 못하면 아무것도 넣지 않고 **던진다**. 화면은 그때 받지 못함을 보인다.
 *
 * @param need 페이지가 읽을 주와 묶음. `'all'` 이면 남은 기록 전부를 받고 전부 받은 기기로 적는다
 * @param onProgress 주면 서버에 줄 수를 물어 받은 만큼 알린다
 * @example await fillRecords({ weeks: weeksOfMonth('2026-11'), whole: ['cashbook'] })
 */
export function fillRecords(need: RecordNeed | 'all', onProgress?: FillProgress, deps: FillDeps = DEFAULT_DEPS): Promise<void> {
  const run = last.then(() => fill(need, onProgress, deps))
  last = run.catch(() => undefined)
  return run
}

/** 채우기의 결과를 참 · 거짓으로만 쓰는 곳의 문. 기록을 쓰기 전에 부르고, 거짓이면 쓰지 않는다. */
export function tryFillRecords(need: RecordNeed): Promise<boolean> {
  return fillRecords(need).then(
    () => true,
    () => false,
  )
}

async function fill(need: RecordNeed | 'all', onProgress: FillProgress | undefined, deps: FillDeps): Promise<void> {
  // 브라우저의 다른 탭이 먼저 받았으면 이 탭의 스토어만 옛 범위다.
  if (requestOf(await deps.getScope(), need) === null) return deps.restoreScope()
  const release = await deps.hold()
  try {
    const owner = ownerTurn()
    // 멈추기를 기다리는 사이에 다른 사람으로 로그인했을 수 있다.
    const scope = await deps.getScope()
    const request = requestOf(scope, need)
    if (scope === null || request === null) return await deps.restoreScope()
    const headers = await deps.identity()
    if (headers === null) throw new Error('기록을 받을 신원이 없다')

    await whenRecordsReleased()
    let received = false
    while (!received) {
      const cursors = JSON.stringify(await deps.getCursors())
      const records = await pullToEnd(headers, request, onProgress, deps)
      received = await writeForOwner(owner, async () => {
        const changed = await write(records, request, deps)
        const complete = JSON.stringify(await deps.getCursors()) === cursors
        if (complete) await deps.setScope(need === 'all' ? null : withReceived(scope, request))
        if (changed.size > 0) deps.afterRecordsChanged(changed)
        return complete
      })
    }
  } finally {
    release()
  }
}

/** 모은 줄을 넣고 바꾼 표를 돌려준다. */
async function write(records: SyncPullResponse['records'], request: SyncPullScope, deps: FillDeps): Promise<Set<ServerSyncTable>> {
  const lookup = await deps.lookup()
  const changed = await deps.replaceMatched(lookup)
  const skipped = await deps.getSkipped()
  const before = JSON.stringify(skipped)
  await applyPage(deps, {}, records, resolverOf(lookup), skipped, { applied: 0, skipped: 0 }, changed)
  if (JSON.stringify(skipped) !== before) await deps.setSkipped(skipped)
  // 옮긴 처치는 어느 주인지 모르므로 그때는 모든 주를 판정한다.
  await deps.judgeCrystalLimit((await deps.settleWorldLeaps()) ? 'all' : request.weeks)
  return changed
}

/** 받지 않은 것만 든 범위. 받을 것이 없으면 `null` */
function requestOf(scope: RecordScope | null, need: RecordNeed | 'all'): SyncPullScope | null {
  if (scope === null) return null
  if (need === 'all') return { base: false, from: BEFORE_ALL_RECORDS, weeks: [], whole: RECORD_GROUPS }
  const missing = missingRecords(scope, need)
  return missing === null ? null : { base: false, from: null, ...missing }
}

/** 끝까지 받아 표마다 모은다. 드롭이 가리키는 수익 건이 뒤 쪽에 올 수 있어 모은 뒤에 넣는다. */
async function pullToEnd(
  headers: Record<string, string>,
  scope: SyncPullScope,
  onProgress: FillProgress | undefined,
  deps: FillDeps,
): Promise<SyncPullResponse['records']> {
  const records: SyncPullResponse['records'] = {}
  let cursors: SyncPullCursors = { nexonAccount: null, mapleIds: {} }
  let received = 0
  let total: number | null = null
  for (;;) {
    const outcome = await deps.pull(headers, cursors, { count: onProgress !== undefined && total === null, scope })
    if (outcome.outcome !== 'answered') throw new Error('기록을 받지 못했다')
    const { response } = outcome
    for (const [table, rows] of Object.entries(response.records)) {
      records[table] = [...(records[table] ?? []), ...rows]
      received += rows.length
    }
    total ??= Object.values(response.remaining ?? {}).reduce((sum, count) => sum + count, 0)
    // 함께 싣는 줄은 두 번 온다.
    onProgress?.(Math.min(received, total), total)
    if (!response.hasMore) return records
    if (JSON.stringify(cursors) === JSON.stringify(response.cursors)) throw new Error('서버가 같은 쪽을 다시 주었다')
    cursors = response.cursors
  }
}
