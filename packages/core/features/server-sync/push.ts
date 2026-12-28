/**
 * 대기 표를 묶어 `POST /v1/sync/push` · `POST /v1/sync/import` 로 올리고, 결과마다 대기 줄과 기기 줄을 다루는 동기화의 한 부분.
 *
 * ```
 * 대기 줄을 서버 표 차례 · 넣은 차례로 늘어놓는다
 *   원본을 읽어 서버 칸으로 바꾼다. 메이플 ID 를 모르면 두고, 보낼 것이 없으면 대기 줄만 지운다
 *   처음 올리기 경로의 표의 처음 올리기 줄 → 한 표의 줄만 1,000줄 · 256KB 까지 묶어 처음 올리기 경로로
 *   그 밖의 줄 → 100건 · 256KB 까지, 가리키는 표와 가리켜지는 표는 따로 묶어 올리기로
 * 보낸다. 처음 올리기의 줄을 실은 올리기 요청은 앞 요청과 1초 띄운다
 *   처음 올리기 경로가 503 → Retry-After 만큼, 없으면 늘려 가는 폭에서 무작위로 기다려 같은 줄을 다시 보낸다
 *   받았다              → 대기 줄을 지운다. 보낸 뒤 원본이 바뀌었으면 남긴다. id 가 다르면 기기 줄을 서버 id 로 바꾼다
 *   두 거절             → 대기 줄과 기기 줄을 지우고 끝날 때 알린다. 처음 올리기의 줄은 알리지 않는다
 *   다른 거절           → 횟수를 센다. 다섯 번째면 대기 줄을 뺀다
 *   응답 없음 · 요청 전체의 거절 → 아무것도 세지 않고 멈춘다
 * ```
 *
 * @see docs/foundation/server-sync.md `올리기`
 */
import { utf8Bytes } from '../../lib/text-bytes'
import {
  importSyncRows,
  pushSyncRecords,
  type SyncImportOutcome,
  type SyncImportTable,
  type SyncPushOutcome,
  type SyncPushRecord,
} from '../../server/sync'
import {
  countServerSyncAttempt,
  listServerSyncQueue,
  MAX_SYNC_ATTEMPTS,
  removeUntouchedServerSync,
  SERVER_SYNC_TABLES,
  type ServerSyncTable,
  type SyncQueueEntry,
} from '../../storage/server-sync-queue'
import {
  characterNameOf,
  deleteServerSyncRecord,
  mapleIdOfNexonAccount,
  mapleIdOfOcid,
  mapleIdOfProfitEntry,
  readServerSyncSource,
  replaceServerSyncRecordId,
} from '../../storage/server-sync-records'
import { serverIdentityHeaders } from '../auth/server-identity'
import { useToastStore } from '../toast/store'
import { pushRecordOf, type RecordOwners } from './push-records'
import { refreshAfterServerSync } from './refresh'
import { isRejectionCode, recordNameOf, rejectionMessagesOf, type Rejection } from './rejection-notice'

/** 한 요청에 싣는 기록 수. 서버 `PUSH_RECORD_LIMIT` 과 같다. */
const PUSH_RECORD_LIMIT = 100

/** 한 요청의 본문 바이트. 서버 `BODY_LIMIT_BYTES` 와 같다. 넘으면 요청 전체가 413 이다. */
const PUSH_BODY_LIMIT_BYTES = 256 * 1024

/** 처음 올리기의 줄을 실은 올리기 요청이 앞 요청과 띄우는 시간. 출시 직후 모든 기기가 한꺼번에 올리는 부하를 나눈다. */
const FIRST_UPLOAD_GAP_MS = 1_000

/**
 * 처음 올리기 경로로 보내는 표. 서버 `SYNC_IMPORT_TABLES` 와 같다. 처음 올리기 줄의 대부분이라 서버가 한 문장으로 여러 줄을 넣는다.
 */
const IMPORT_TABLES: readonly SyncImportTable[] = [
  'enhancementTotals',
  'enhancementSettledDays',
  'rememberedLevels',
  'bossProfitEntries',
  'cashbookEntries',
]

/** 처음 올리기 경로의 한 요청에 싣는 줄 수. 서버 `IMPORT_ROW_LIMIT` 과 같다. 넘으면 요청 전체가 400 이다. */
const IMPORT_ROW_LIMIT = 1_000

/** 서버가 다시 보낼 초를 안 적은 503 에 기다리는 폭의 처음과 끝. 폭은 처음부터 두 배씩 늘어 끝에서 멈춘다. */
const BUSY_WAIT_FIRST_S = 5
const BUSY_WAIT_MAX_S = 60

/**
 * 같은 요청에 싣지 않는 표의 짝. 서버가 앞의 표의 줄을 유일 기준이 같은 다른 줄로 합치면 받은 id 의 줄을 지워서, 같은 요청의 뒤의
 * 표 줄이 그 id 를 가리키면 지운 기록의 수정으로 거절되고 기기가 그 줄을 지운다.
 */
const SEPARATE_REQUESTS: readonly (readonly [ServerSyncTable, ServerSyncTable])[] = [
  ['inventoryItems', 'cashbookEntries'],
  ['bossProfitEntries', 'bossDrops'],
]

/** 올리기가 밖에 맡기는 일 전부. 테스트가 갈아 끼운다. */
export interface PushDeps {
  identity(): Promise<Record<string, string> | null>
  list(): Promise<SyncQueueEntry[]>
  read(table: ServerSyncTable, recordId: string): Promise<Record<string, unknown> | null>
  owners: RecordOwners
  send(headers: Record<string, string>, records: SyncPushRecord[]): Promise<SyncPushOutcome>
  sendImport(headers: Record<string, string>, table: SyncImportTable, rows: Record<string, unknown>[]): Promise<SyncImportOutcome>
  /** 넣은 시각이 `createdAt` 그대로인 대기 줄만 지우는 쓰기. 목록을 읽은 뒤에 바뀐 기록의 줄은 남음 */
  remove(recordId: string, createdAt: string): Promise<void>
  countAttempt(recordId: string, error: string): Promise<void>
  replaceId(table: ServerSyncTable, fromId: string, toId: string): Promise<void>
  deleteRecord(table: ServerSyncTable, recordId: string): Promise<void>
  nameOf(table: string, source: Record<string, unknown> | null): Promise<string | null | 'silent'>
  notify(message: string): void
  /** 기기 줄을 고치거나 지운 표. 그 표를 읽는 화면이 다시 읽게 한다 */
  afterRecordsChanged(tables: ReadonlySet<ServerSyncTable>): void
  wait(ms: number): Promise<void>
  now(): number
}

const DEFAULT_DEPS: PushDeps = {
  identity: serverIdentityHeaders,
  list: listServerSyncQueue,
  read: readServerSyncSource,
  owners: { mapleIdOfOcid, mapleIdOfNexonAccount, mapleIdOfProfitEntry },
  send: pushSyncRecords,
  sendImport: importSyncRows,
  remove: removeUntouchedServerSync,
  countAttempt: countServerSyncAttempt,
  replaceId: replaceServerSyncRecordId,
  deleteRecord: deleteServerSyncRecord,
  nameOf: (table, source) => recordNameOf(table, source, { characterNameOf }),
  // 입력이 저장되지 않았다는 알림이라 다른 저장 실패처럼 사용자가 닫을 때까지 둔다.
  notify: (message) => useToastStore.getState().showError(message),
  afterRecordsChanged: refreshAfterServerSync,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: Date.now,
}

/** 한 번의 올리기가 한 일. 화면에 안 쓰고 테스트가 본다. */
export interface PushSummary {
  sent: number
  /** 메이플 ID 를 몰라 둔 기록 */
  held: number
  /** 횟수를 센 거절 */
  rejected: number
  /** 다섯 번째 거절이라 대기 줄을 뺀 기록 */
  dropped: number
  /** 두 거절로 기기 줄을 지운 기록 */
  conflicts: number
  /** 응답이 없거나 요청 전체가 거절돼 멈췄다 */
  stopped: boolean
}

/** 처음 올리기 줄 가운데 다룬 수. 메이플 ID 를 몰라 둔 줄도 다룬 것으로 센다. 이 올리기에서 다시 보내지 않기 때문이다. */
export interface PushProgress {
  sent: number
  total: number
}

export interface PushOptions {
  /**
   * 처음 동기화가 대기 표에 넣기를 마친 시각. 이 시각까지 들어간 줄이 처음 올리기다. 그 줄의 거절은 알리지 않고, 처음 올리기 경로의 표의 줄은 처음
   * 올리기 경로로 보내며, 그 밖의 줄을 실은 요청은 앞 요청과 띄운다. 없으면 모든 줄이 평소의 올리기다
   */
  firstQueuedAt?: string
  /** 처음 올리기 줄을 다룬 수. 시작할 때와 응답을 받을 때마다 부른다 */
  onProgress?(progress: PushProgress): void
  /** 처음 올리기 경로가 차례를 미뤄 다시 보낼 시각(ms). 다시 보내 차례를 얻으면 `null` 로 부른다 */
  onWait?(retryAt: number | null): void
}

/** 한 요청에 실은 기록과 그 원본. 결과를 차례로 짝짓는다. */
interface Batched {
  entry: SyncQueueEntry
  table: ServerSyncTable
  source: Record<string, unknown> | null
  record: SyncPushRecord
}

function tableOrder(entry: SyncQueueEntry): number {
  return (SERVER_SYNC_TABLES as readonly string[]).indexOf(entry.recordType)
}

function separatedFrom(batch: readonly Batched[], table: string): boolean {
  return SEPARATE_REQUESTS.some(([first, second]) => table === second && batch.some((one) => one.table === first))
}

/** 한 요청. 처음 올리기 경로의 요청은 한 표의 줄만 싣는다. `bytes` 는 지금 실은 줄까지의 본문 바이트다. */
type Batch = { items: Batched[]; bytes: number } & ({ kind: 'push' } | { kind: 'import'; table: SyncImportTable })

function emptyPush(): Batch {
  return { kind: 'push', items: [], bytes: utf8Bytes(JSON.stringify({ records: [] })) }
}

function emptyImport(table: SyncImportTable): Batch {
  return { kind: 'import', table, items: [], bytes: utf8Bytes(JSON.stringify({ table, rows: [] })) }
}

/**
 * 처음 올리기 경로로 보낼 줄인가. 그 경로는 넣기만 하므로 지우기는 올리기로 보낸다. 처음 동기화 뒤에 넣은 줄은 사용자가 고친 값이라
 * 서버의 같은 줄을 덮어야 하는데, 그 경로는 유일 기준이 같은 살아 있는 줄을 덮지 않는다.
 */
function isImport(options: PushOptions, entry: SyncQueueEntry, record: SyncPushRecord): boolean {
  return isFirstUpload(options, entry) && record.action === 'upsert' && (IMPORT_TABLES as readonly string[]).includes(record.table)
}

function isFull(batch: Batch, entry: SyncQueueEntry): boolean {
  if (batch.kind === 'import') return batch.items.length >= IMPORT_ROW_LIMIT || entry.recordType !== batch.table
  return batch.items.length >= PUSH_RECORD_LIMIT || separatedFrom(batch.items, entry.recordType)
}

/** 이 줄을 실으면 늘어나는 본문 바이트. 요청 전체를 다시 만들어 세면 1,000줄에서 몇 초가 걸린다. */
function addedBytes(batch: Batch, record: SyncPushRecord): number {
  const comma = batch.items.length > 0 ? 1 : 0
  return utf8Bytes(JSON.stringify(batch.kind === 'import' ? record.row : record)) + comma
}

/**
 * 다음 요청. 이 올리기에서 다룬 줄(`done`)은 빼고, 두거나 대기 줄만 지운 줄은 `done` 에 적는다. 보낼 줄이 없으면 `null` 이다.
 * 처음 올리기 경로의 줄과 그 밖의 줄을 한 요청에 섞지 않고, 표 차례에서 바뀌는 자리마다 요청을 끊는다. 표 차례를 지켜야 리프가 옛
 * ocid 의 줄을 먼저 옮긴다.
 */
async function nextBatch(deps: PushDeps, options: PushOptions, done: Set<string>, summary: PushSummary): Promise<Batch | null> {
  const entries = (await deps.list())
    .filter((entry) => !done.has(entry.recordId))
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => tableOrder(a.entry) - tableOrder(b.entry) || a.index - b.index)
    .map(({ entry }) => entry)
  let batch: Batch | null = null
  for (const entry of entries) {
    if (batch !== null && isFull(batch, entry)) break
    const table = entry.recordType as ServerSyncTable
    const source = tableOrder(entry) < 0 ? null : await deps.read(table, entry.recordId)
    const plan = await pushRecordOf(entry.recordType, entry.recordId, source, deps.owners)
    if (plan.kind === 'hold') {
      done.add(entry.recordId)
      summary.held += 1
      continue
    }
    if (plan.kind === 'drop') {
      done.add(entry.recordId)
      await deps.remove(entry.recordId, entry.createdAt)
      continue
    }
    const importing = isImport(options, entry, plan.record)
    batch ??= importing ? emptyImport(plan.record.table as SyncImportTable) : emptyPush()
    if (importing !== (batch.kind === 'import')) break
    // 한 건만으로 넘치면 혼자 보낸다. 서버가 413 으로 답하면 그 올리기가 멈춘다.
    const added = addedBytes(batch, plan.record)
    if (batch.items.length > 0 && batch.bytes + added > PUSH_BODY_LIMIT_BYTES) break
    batch.bytes += added
    done.add(entry.recordId)
    batch.items.push({ entry, table, source, record: plan.record })
  }
  return batch
}

/**
 * 서버가 다시 보낼 초를 안 적은 503 에 기다리는 시간. 폭 안에서 무작위로 고른다. 함께 밀린 기기가 같은 때 다시 몰리지 않게 하려는 것이다.
 *
 * @param tries 이 요청에서 초가 없는 503 을 받은 횟수. 0 부터
 */
function busyWaitMs(retryAfterSeconds: number | null, tries: number): number {
  if (retryAfterSeconds !== null) return Math.min(Math.max(retryAfterSeconds, 1), BUSY_WAIT_MAX_S) * 1000
  const window = Math.min(BUSY_WAIT_FIRST_S * 2 ** tries, BUSY_WAIT_MAX_S)
  return Math.max(Math.ceil(Math.random() * window), 1) * 1000
}

/** 처음 올리기 경로로 보낸다. 서버가 차례를 미루면 기다려 같은 줄을 다시 보낸다. 사용자는 잠금 패널을 닫고 앱을 쓸 수 있다. */
async function sendImport(
  deps: PushDeps,
  options: PushOptions,
  headers: Record<string, string>,
  table: SyncImportTable,
  rows: Record<string, unknown>[],
): Promise<SyncPushOutcome> {
  let waited = false
  let tries = 0
  for (;;) {
    const outcome = await deps.sendImport(headers, table, rows)
    if (outcome.outcome !== 'busy') {
      if (waited) options.onWait?.(null)
      return outcome
    }
    const ms = busyWaitMs(outcome.retryAfterSeconds, tries)
    if (outcome.retryAfterSeconds === null) tries += 1
    waited = true
    options.onWait?.(deps.now() + ms)
    await deps.wait(ms)
  }
}

/**
 * 받았다는 결과. 보낸 뒤 원본이 바뀌었으면 대기 줄을 남긴다. 트리거는 대기 줄이 있으면 넣지 않아 지우면 그 사이의 수정을 잃는다.
 * 원본을 다시 읽은 뒤에 바뀐 기록은 넣은 시각이 달라져 `remove` 가 남긴다.
 */
async function accept(deps: PushDeps, one: Batched, serverId: string | null, changed: Set<ServerSyncTable>): Promise<void> {
  const now = await pushRecordOf(one.table, one.entry.recordId, await deps.read(one.table, one.entry.recordId), deps.owners)
  if (now.kind === 'send' && JSON.stringify(now.record) === JSON.stringify(one.record)) {
    await deps.remove(one.entry.recordId, one.entry.createdAt)
  }
  // 기기에 id 가 없는 표(설정 · 목록에서 풀어 낸 줄 · 굳은 날)는 서버가 id 를 만들어 돌려준다. 기기 줄에 바꿀 id 가 없다.
  if (serverId === null || one.record.action !== 'upsert' || typeof one.record.row.id !== 'string') return
  if (serverId === one.record.row.id) return
  try {
    await deps.replaceId(one.table, one.entry.recordId, serverId)
    changed.add(one.table)
  } catch {
    // 서버 id 의 줄이 기기에 따로 있다. 받기가 서버의 줄로 맞춘다.
  }
}

/**
 * 처음 올리기의 줄인가. 메이플 ID 를 몰라 남은 줄은 캐릭터가 나타날 때까지 남아서, 처음 동기화가 끝나는 때가 아니라 줄마다 가른다.
 * 처음 동기화가 넣은 줄의 넣은 시각은 넣기를 마친 시각과 같다.
 */
function isFirstUpload(options: PushOptions, entry: SyncQueueEntry): boolean {
  return options.firstQueuedAt !== undefined && entry.createdAt <= options.firstQueuedAt
}

/**
 * 대기 표를 올린다. **던지지 않는 쪽은 부르는 쪽이다.** 저장소나 서버 경로가 던지면 그대로 올라간다.
 *
 * 신원이 없으면 아무것도 안 한다. 키를 지웠거나 로그인 전인 상태이고, 그것은 기록의 잘못이 아니다.
 */
export async function pushServerSync(options: PushOptions = {}, deps: PushDeps = DEFAULT_DEPS): Promise<PushSummary> {
  const summary: PushSummary = { sent: 0, held: 0, rejected: 0, dropped: 0, conflicts: 0, stopped: false }
  const headers = await deps.identity()
  if (headers === null) return summary

  const done = new Set<string>()
  const rejections: Rejection[] = []
  const changed = new Set<ServerSyncTable>()
  const firstIds =
    options.onProgress === undefined
      ? new Set<string>()
      : new Set((await deps.list()).filter((entry) => isFirstUpload(options, entry)).map((entry) => entry.recordId))
  const report = () => {
    const sent = [...firstIds].filter((recordId) => done.has(recordId)).length
    options.onProgress?.({ sent, total: firstIds.size })
    return sent
  }
  let reported = report()
  let requests = 0
  for (;;) {
    const batch = await nextBatch(deps, options, done, summary)
    if (batch === null) break
    const { items } = batch
    if (batch.kind === 'push' && requests > 0 && items.some((one) => isFirstUpload(options, one.entry))) {
      await deps.wait(FIRST_UPLOAD_GAP_MS)
    }
    requests += 1
    const outcome =
      batch.kind === 'import'
        ? await sendImport(
            deps,
            options,
            headers,
            batch.table,
            items.map((one) => one.record.row),
          )
        : await deps.send(
            headers,
            items.map((one) => one.record),
          )
    // 응답이 없거나 요청 전체가 거절됐다. 횟수를 세면 한 건 때문에 같은 요청의 다른 건까지 버려지고, 오프라인이 시도를 태운다.
    if (outcome.outcome !== 'answered') {
      summary.stopped = true
      break
    }
    for (const [index, result] of outcome.results.entries()) {
      const one = items[index]!
      if (result.ok) {
        await accept(deps, one, result.id, changed)
        summary.sent += 1
        continue
      }
      if (isRejectionCode(result.code)) {
        const name = await deps.nameOf(one.table, one.source)
        await deps.deleteRecord(one.table, one.entry.recordId)
        changed.add(one.table)
        if (name !== 'silent' && !isFirstUpload(options, one.entry)) rejections.push({ code: result.code, name })
        summary.conflicts += 1
        continue
      }
      // 마지막 기회를 썼다. 안 버리면 못 보내는 건이 영원히 다시 나간다. 기기의 기록은 그대로 남는다.
      if (one.entry.attempts + 1 >= MAX_SYNC_ATTEMPTS) {
        await deps.remove(one.entry.recordId, one.entry.createdAt)
        summary.dropped += 1
        continue
      }
      await deps.countAttempt(one.entry.recordId, `${result.code ?? 'rejected'}: ${result.reason}`)
      summary.rejected += 1
    }
    reported = report()
  }
  // 마지막 요청 뒤에 메이플 ID 를 몰라 둔 줄만 남았으면 막대가 끝에 닿지 않는다.
  if (!summary.stopped && [...firstIds].filter((recordId) => done.has(recordId)).length !== reported) report()

  if (changed.size > 0) deps.afterRecordsChanged(changed)
  for (const message of rejectionMessagesOf(rejections)) deps.notify(message)
  return summary
}
