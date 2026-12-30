/**
 * 기기 간 기록 동기화의 서버 경로. 올리기(`POST /v1/sync/push`) · 처음 올리기(`POST /v1/sync/import`) · 받기(`POST /v1/sync/pull`) ·
 * 데이터 삭제(`POST /v1/sync/clear`) · 기록의 요약(`GET /v1/sync/summary`)을 부른다.
 *
 * 올리기의 응답은 기록마다의 결과를 올린 차례대로 싣는다. 요청 전체를 거절하는 것은 신원(401 · 403)과 본문의 겉모양(400 · 413)과 서버
 * 오류뿐이다.
 */
import type { RecordGroup } from '../lib/record-scope'
import { jsonCall, writeCall, type SendResult } from './write'

/**
 * 올리기 · 처음 올리기 · 받기 · 요약을 기다리는 밀리초. 다른 쓰기(10초)보다 길다. 앱이 끊어도 서버는 끝까지 처리하고 자리도 쥐어서,
 * 짧게 끊으면 서버가 느린 때 다음 회차가 같은 일을 다시 시킨다. 앱 박스 nginx 의 `/v1/sync/`(25초)보다 짧아야 한다
 */
const SYNC_TIMEOUT_MS = 20_000

/** 올리는 기록 한 건. `table` 은 서버 표 이름을 낙타 표기로 쓴 것이고 `row` 는 그 표의 칸이다. */
export interface SyncPushRecord {
  table: string
  action: 'upsert' | 'delete'
  row: Record<string, unknown>
}

/** 한 건의 결과. 받았으면 서버에 남은 줄의 id, 거절이면 정해진 코드(없으면 `null`)와 이유다. */
export type SyncPushResult = { ok: true; id: string | null } | { ok: false; code: string | null; reason: string }

/**
 * 올려 본 결과. `refused` 는 응답이 왔지만 건마다의 결과가 없는 것이다. 요청 전체의 거절이거나 읽을 수 없는 본문이다.
 * `no-response` 와 합치지 않는다. 합치면 오프라인이 서버 거절과 같아진다.
 */
export type SyncPushOutcome =
  | { outcome: 'answered'; results: SyncPushResult[] }
  | { outcome: 'refused'; status: number }
  | { outcome: 'no-response' }

function resultOf(raw: unknown): SyncPushResult | null {
  if (typeof raw !== 'object' || raw === null) return null
  const one = raw as { ok?: unknown; id?: unknown; code?: unknown; reason?: unknown }
  if (one.ok === true) return { ok: true, id: typeof one.id === 'string' ? one.id : null }
  if (one.ok !== false) return null
  return { ok: false, code: typeof one.code === 'string' ? one.code : null, reason: typeof one.reason === 'string' ? one.reason : '' }
}

/**
 * 기록 묶음을 올린다. 결과는 보낸 기록과 같은 차례다.
 *
 * @param records 100건 · 본문 256KB 까지. 넘으면 서버가 요청 전체를 400 · 413 으로 거절한다
 */
export async function pushSyncRecords(
  headers: Record<string, string>,
  records: readonly SyncPushRecord[],
): Promise<SyncPushOutcome> {
  const response = await jsonCall('/sync/push', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ records }),
  }, SYNC_TIMEOUT_MS)
  if (response.outcome === 'no-response') return response
  const raw = (response.body as { results?: unknown } | null)?.results
  if (!response.ok || !Array.isArray(raw) || raw.length !== records.length) {
    return { outcome: 'refused', status: response.status }
  }
  const results = raw.map(resultOf)
  if (results.some((one) => one === null)) return { outcome: 'refused', status: response.status }
  return { outcome: 'answered', results: results as SyncPushResult[] }
}

/** 처음 올리기가 받는 표. 서버 `sync.dto.ts` 의 `SYNC_IMPORT_TABLES` 와 같다. */
export type SyncImportTable =
  | 'enhancementSettledDays'
  | 'enhancementTotals'
  | 'rememberedLevels'
  | 'bossProfitEntries'
  | 'cashbookEntries'

/**
 * 처음 올려 본 결과. `busy` 는 서버가 동시 상한에 걸려 차례를 미룬 것이고, `retryAfterSeconds` 는 서버가 적은 다시 보낼 초다.
 * 요청 전체의 거절(`refused`)과 합치지 않는다. 합치면 몰린 때마다 처음 동기화가 멈춘다.
 */
export type SyncImportOutcome =
  | { outcome: 'answered'; results: SyncPushResult[] }
  | { outcome: 'busy'; retryAfterSeconds: number | null }
  | { outcome: 'refused'; status: number }
  | { outcome: 'no-response' }

function retryAfterSecondsOf(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value.trim())) return null
  return Number(value.trim())
}

/**
 * 한 표의 기기 줄을 한 번에 올린다. 결과는 보낸 줄과 같은 차례다.
 *
 * @param rows 1,000줄 · 본문 256KB 까지. 넘으면 서버가 요청 전체를 400 · 413 으로 거절한다
 */
export async function importSyncRows(
  headers: Record<string, string>,
  table: SyncImportTable,
  rows: readonly Record<string, unknown>[],
): Promise<SyncImportOutcome> {
  const response = await jsonCall('/sync/import', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ table, rows }),
  }, SYNC_TIMEOUT_MS)
  if (response.outcome === 'no-response') return response
  if (response.status === 503) return { outcome: 'busy', retryAfterSeconds: retryAfterSecondsOf(response.headers.get('retry-after')) }
  const raw = (response.body as { results?: unknown } | null)?.results
  if (!response.ok || !Array.isArray(raw) || raw.length !== rows.length) {
    return { outcome: 'refused', status: response.status }
  }
  const results = raw.map(resultOf)
  if (results.some((one) => one === null)) return { outcome: 'refused', status: response.status }
  return { outcome: 'answered', results: results as SyncPushResult[] }
}

/** 받기에 보내는 번호. 사람의 번호는 그 번호를 받은 넥슨 계정 줄 id 와 함께 보낸다. 처음이면 `null` 이다. */
export interface SyncPullCursors {
  nexonAccount: { id: string; changeSeq: number } | null
  mapleIds: Record<string, number>
}

/** 받기의 응답. 표 이름은 서버 표 이름을 낙타 표기로 쓴 것이고, 지운 줄은 `deletedAt` 이 차 있다. */
export interface SyncPullResponse {
  /** 이 신원이 쓸 수 있는 메이플 ID 해시 전부 */
  mapleIds: string[]
  /** 다음 받기에 보낼 번호 */
  cursors: { nexonAccount: { id: string; changeSeq: number }; mapleIds: Record<string, number> }
  /** 서버가 180일 지난 표식의 줄을 지우며 지운 가장 큰 변경 번호. 지운 적이 없으면 `null` */
  purgedChangeSeq: number | null
  hasMore: boolean
  records: Record<string, Record<string, unknown>[]>
  /** `count` 를 준 받기에만 온다. 표마다 보낸 번호 뒤에 이 받기와 이어 받기가 실을 줄 수이고, 남은 줄이 있는 표만 싣는다 */
  remaining?: Record<string, number>
}

/** 받아 본 결과. `refused` 는 응답이 왔지만 읽을 수 있는 본문이 아닌 것이다. 번호를 잘못 읽어 적으면 다음 받기가 줄을 놓친다. */
export type SyncPullOutcome = { outcome: 'answered'; response: SyncPullResponse } | { outcome: 'refused'; status: number } | { outcome: 'no-response' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function pullResponseOf(raw: unknown): SyncPullResponse | null {
  if (!isRecord(raw) || !isRecord(raw.cursors) || !isRecord(raw.records)) return null
  const { mapleIds, cursors, purgedChangeSeq, hasMore, records, remaining } = raw
  const account = cursors.nexonAccount
  if (!Array.isArray(mapleIds) || !mapleIds.every((one) => typeof one === 'string')) return null
  if (!isRecord(account) || typeof account.id !== 'string' || !isSeq(account.changeSeq)) return null
  if (!isRecord(cursors.mapleIds) || !Object.values(cursors.mapleIds).every(isSeq)) return null
  if (purgedChangeSeq !== null && !isSeq(purgedChangeSeq)) return null
  if (typeof hasMore !== 'boolean') return null
  if (!Object.values(records).every((rows) => Array.isArray(rows) && rows.every(isRecord))) return null
  if (remaining !== undefined && (!isRecord(remaining) || !Object.values(remaining).every(isSeq))) return null
  return raw as unknown as SyncPullResponse
}

/**
 * 받을 기록의 범위. 서버가 범위 밖의 줄을 빼고 번호는 끝까지 올린다.
 *
 * `base` 는 나누지 않는 표(설정 · 추적 캐릭터 · 파티 · MVP 등급 이력 등)를 싣는지, `from` 은 이 목요일부터의 주를 모두 싣는 것, `weeks` 는
 * 그 앞에서 더 실을 주의 목요일들, `whole` 은 전부 실을 묶음이다.
 */
export interface SyncPullScope {
  base: boolean
  from: string | null
  weeks: readonly string[]
  whole: readonly RecordGroup[]
}

/**
 * 번호 뒤에 바뀐 줄을 받는다. 한 번에 500줄까지이고 더 있으면 `hasMore` 가 켜진다. `count` 를 주면 응답에 표마다 남은 줄 수가 온다.
 * 서버가 주인마다 표를 한 번 더 읽어 세므로 진행을 보이는 받기만 묻는다. `scope` 를 주지 않으면 전부 받는다.
 */
export async function pullSyncRecords(
  headers: Record<string, string>,
  cursors: SyncPullCursors,
  options: { count?: boolean; scope?: SyncPullScope } = {},
): Promise<SyncPullOutcome> {
  const response = await jsonCall('/sync/pull', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ cursors, count: options.count === true ? true : undefined, scope: options.scope }),
  }, SYNC_TIMEOUT_MS)
  if (response.outcome === 'no-response') return response
  const parsed = response.ok ? pullResponseOf(response.body) : null
  return parsed === null ? { outcome: 'refused', status: response.status } : { outcome: 'answered', response: parsed }
}

/**
 * `바뀐 것이 있나` 의 답. `missing` 은 이 경로가 없는 서버(404)이고, `refused` 는 응답이 왔지만 읽을 수 있는 답이 아닌 것이다.
 */
export type SyncChangedOutcome =
  | { outcome: 'answered'; changed: boolean; nextSeconds: number }
  | { outcome: 'missing' }
  | { outcome: 'refused'; status: number }
  | { outcome: 'no-response' }

/** 받기의 20초보다 짧다. 10초마다 묻는 요청이라 답이 늦으면 버리고 다음 차례에 다시 묻는다 */
const CHANGED_TIMEOUT_MS = 5_000

/**
 * 받은 번호 뒤에 서버에 바뀐 기록이 있는지 묻는다. 서버가 기록 표를 읽지 않고 답하고, 다시 물을 때까지 쉴 초를 함께 준다. 신원
 * 헤더를 싣지 않는다. 서버가 신원을 찾지 않고 보낸 주인 id 로 답한다.
 */
export async function askSyncChanged(cursors: SyncPullCursors): Promise<SyncChangedOutcome> {
  const response = await jsonCall('/sync/changed', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ cursors }),
  }, CHANGED_TIMEOUT_MS)
  if (response.outcome === 'no-response') return response
  if (response.status === 404) return { outcome: 'missing' }
  const body = response.body
  if (!response.ok || !isRecord(body) || typeof body.changed !== 'boolean' || !isSeq(body.nextSeconds) || body.nextSeconds < 1) {
    return { outcome: 'refused', status: response.status }
  }
  return { outcome: 'answered', changed: body.changed, nextSeconds: body.nextSeconds }
}

/** 데이터 삭제가 서버에서 지우는 기록 묶음. 서버 `sync.dto.ts` 의 `CLEAR_GROUPS` 와 같다. */
export type SyncClearGroup = 'manual' | 'boss' | 'cashbook' | 'enhancement'

/** 이 신원이 쓸 수 있는 메이플 ID 의 기록 가운데 고른 묶음에 삭제 표식을 적게 한다. 서버가 지웠으면 204 다. */
export function clearSyncRecords(headers: Record<string, string>, groups: readonly SyncClearGroup[]): Promise<SendResult> {
  return writeCall('/sync/clear', {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ groups }),
  })
}

/** 이 신원이 쓸 수 있는 메이플 ID 의 기록 요약. 일부만 받은 기기가 받지 않은 기록을 물을 때 쓴다. */
export interface SyncSummary {
  /** 메이플 ID 해시마다 처치 기록이 있는 기간의 코드와, 월간 보스를 잡은 날 */
  periods: Record<string, { codes: string[]; monthlyClearedDates: string[] }>
  /** 데이터 삭제 묶음마다의 건수. `cashbookEntries` 는 가계부 기록과 인벤토리 줄을 더한 값이다 */
  counts: { bossClears: number; bossDrops: number; cashbookEntries: number; enhancementDays: number }
  /** 가장 이른 가계부 기록의 날과, 손으로 적은 보스 기록(드롭 · 직접 완료)의 날. 없으면 `null` */
  earliestHandEntries: { cashbookDate: string | null; bossDate: string | null }
}

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((one) => typeof one === 'string')
const isDateOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string'

function summaryOf(raw: unknown): SyncSummary | null {
  if (!isRecord(raw) || !isRecord(raw.periods) || !isRecord(raw.counts) || !isRecord(raw.earliestHandEntries)) return null
  const { periods, counts, earliestHandEntries } = raw
  if (!Object.values(periods).every((one) => isRecord(one) && isStrings(one.codes) && isStrings(one.monthlyClearedDates))) return null
  if (![counts.bossClears, counts.bossDrops, counts.cashbookEntries, counts.enhancementDays].every(isSeq)) return null
  if (!isDateOrNull(earliestHandEntries.cashbookDate) || !isDateOrNull(earliestHandEntries.bossDate)) return null
  return raw as unknown as SyncSummary
}

/** 기록의 요약을 묻는다. 응답이 없거나 거절됐거나 읽을 수 없는 본문이면 `null` 이다. */
export async function fetchSyncSummary(headers: Record<string, string>): Promise<SyncSummary | null> {
  const response = await jsonCall('/sync/summary', { method: 'GET', headers }, SYNC_TIMEOUT_MS)
  return response.outcome === 'answered' && response.ok ? summaryOf(response.body) : null
}
