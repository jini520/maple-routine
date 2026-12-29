/**
 * 손으로 적는 저장 한 번. 저장소 함수가 쓴 기록을 그 저장의 서버 경로로 보내고, 서버가 받은 뒤에 기기에 남긴다.
 *
 * ```
 * 신원이 없다             → 서버를 부르지 않고 기기에 적어 대기 표에 넣는다. 그 기기는 동기화를 하지 않고 서버에 받을 계정이 없다
 * 서버에 계정을 알린다
 * 저장소 함수가 쓴다(`storage/manual-save.ts`). 확정하지 않는다
 *   쓴 기록을 서버 칸으로 바꾼다. 그 기록이 가리키는 대기 중 기록을 함께 싣는다
 *   메이플 ID 를 모르는 기록은 싣지 않고 대기 줄을 남긴다. 올리기가 그 캐릭터가 나타나면 보낸다
 *   서버 표 차례로 한 요청에 실어 보내고 기다린다
 *     받았다              → 확정한다. 서버가 다른 id 로 남긴 기록은 기기 줄의 id 를 바꾼다
 *     두 거절             → 되돌리고, 거절 문구를 알리고, 받기를 깨운다. `rejected` 를 던진다
 *     그 밖               → 되돌리고 `failed` 를 던진다. 부르는 화면이 자기 문구로 알린다
 * ```
 *
 * 판 알림은 저장이 끝난 뒤에 한 번 낸다. 되돌려도 낸다. 저장이 트랜잭션을 열어 둔 사이에 화면이 확정되지 않은 줄을 읽었을 수 있다.
 *
 * @see docs/foundation/server-sync.md `손으로 적는 저장`
 */
import { whenAdmitted } from '../../server/admission'
import { sendManualSave, type ManualSaveOutcome } from '../../server/manual-save'
import type { SyncPushRecord } from '../../server/sync'
import { isRecordTable, saveRecords, type SaveDraft, type SavedRecordRef, type SaveSettlement } from '../../storage/manual-save'
import { batchRecordWrites } from '../../storage/record-revision-batch'
import type { SaveSession } from '../../storage/save-session'
import { SERVER_SYNC_TABLES, type ServerSyncTable } from '../../storage/server-sync-queue'
import {
  characterNameOf,
  mapleIdOfNexonAccount,
  mapleIdOfOcid,
  mapleIdOfProfitEntry,
  type ServerSyncSource,
} from '../../storage/server-sync-records'
import { serverIdentityHeaders } from '../auth/server-identity'
import { prepareServerAccounts } from '../server-sync/accounts'
import { pushRecordOf, type RecordOwners } from '../server-sync/push-records'
import { isRejectionCode, recordNameOf, rejectionMessagesOf } from '../server-sync/rejection-notice'
import { withoutWakingServerSync } from '../server-sync/wake-guard'
import { useToastStore } from '../toast/store'
import { manualSaveSync } from './sync-slot'

/** 저장 동작 하나의 서버 경로 */
export interface SaveRoute {
  /** `/cashbook/income` 처럼 `/v1` 뒤의 경로 */
  path: string
  /** 그 경로가 받는 서버 표. 서버의 그 경로와 같다 */
  tables: readonly ServerSyncTable[]
}

/**
 * 서버가 받지 않아 되돌린 저장.
 *
 * `rejected` 는 다른 기기가 먼저 적었거나 지운 기록이라 거절된 것이다. 문구는 이미 알렸고 받기가 그 기록을 가져오므로, 부르는 화면은
 * 시트를 닫는다. `failed` 는 그 밖의 실패이고 부르는 화면이 자기 문구로 알린다.
 */
export class ManualSaveError extends Error {
  readonly kind: 'rejected' | 'failed'
  /** 서버가 준 거절 코드. 답을 못 받았거나 코드가 없으면 `null` */
  readonly code: string | null

  constructor(kind: 'rejected' | 'failed', code: string | null = null) {
    super(`서버가 저장을 받지 않았다: ${code ?? kind}`)
    this.name = 'ManualSaveError'
    this.kind = kind
    this.code = code
  }
}

/**
 * 다른 기기 때문에 거절되어 되돌린 저장인가. 문구는 실행기가 이미 알렸다. 화면은 자기 실패 문구를 띄우지 않고 시트 · 창을 닫는다.
 *
 * @example catch (error) { if (isSaveRejected(error)) close(); else showError('저장하지 못했습니다') }
 */
export function isSaveRejected(error: unknown): boolean {
  return error instanceof ManualSaveError && error.kind === 'rejected'
}

/** 저장이 밖에 맡기는 일 전부. 테스트가 갈아 끼운다. */
export interface ManualSaveDeps {
  identity(): Promise<Record<string, string> | null>
  prepareAccounts(): Promise<void>
  owners: RecordOwners
  send(path: string, headers: Record<string, string>, records: readonly SyncPushRecord[]): Promise<ManualSaveOutcome>
  nameOf(table: string, source: ServerSyncSource | null): Promise<string | null | 'silent'>
  notify(message: string): void
  /** 서버 id 로 바꾼 표. 그 표를 읽는 화면이 다시 읽게 한다 */
  afterRecordsChanged(tables: ReadonlySet<ServerSyncTable>): void
  syncActivity(): { busy: boolean; starts: number }
  kickSync(): void
}

// 동기화의 함수 셋은 가져오지 않고 부팅이 꽂은 것을 부른다. 화면 스토어가 이 파일을 가져오고 동기화가 그 스토어들을 가져온다.
const DEFAULT_DEPS: ManualSaveDeps = {
  identity: () => serverIdentityHeaders(),
  prepareAccounts: () => prepareServerAccounts(),
  owners: { mapleIdOfOcid, mapleIdOfNexonAccount, mapleIdOfProfitEntry },
  send: (path, headers, records) => sendManualSave(path, headers, records),
  nameOf: (table, source) => recordNameOf(table, source, { characterNameOf }),
  notify: (message) => useToastStore.getState().showError(message),
  afterRecordsChanged: (tables) => manualSaveSync().afterRecordsChanged(tables),
  syncActivity: () => manualSaveSync().syncActivity(),
  kickSync: () => manualSaveSync().kickSync(),
}

let depsForTest: Partial<ManualSaveDeps> | null = null

/**
 * 기능의 저장 함수를 서버 없이 돌리는 테스트가 저장의 바깥을 갈아 끼우는 함수. `null` 을 주면 되돌린다.
 *
 * @example __setManualSaveDepsForTest({ identity: async () => ({ 'x-maple-id-hash': 'h' }), send: async () => answer })
 */
export function __setManualSaveDepsForTest(deps: Partial<ManualSaveDeps> | null): void {
  depsForTest = deps
}

/** 서버에 보낼 기록 하나와 그 원본 */
interface Item {
  ref: SavedRecordRef
  source: ServerSyncSource | null
  record: SyncPushRecord
}

function tableOrder(item: Item): number {
  return (SERVER_SYNC_TABLES as readonly string[]).indexOf(item.ref.table)
}

/** 값 안의 글자 전부. 기록이 다른 기록을 가리키는 칸은 그 기록의 id 다 */
function textsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value !== 'object' || value === null) return []
  return Object.values(value).flatMap(textsIn)
}

/**
 * 저장 한 번을 돌리는 실행기. 서버가 받지 않으면 `ManualSaveError` 를, 저장소 함수가 던지면 그 오류를 던지고 어느 쪽이든 쓴 것은 남지 않음
 *
 * @param work 저장소 함수를 부르는 일. 받은 `session` 을 저장소 함수마다 넘김. 신원이 없는 기기에서는 `undefined` 를 받음. 넥슨을
 *   부르는 일은 넣지 않음. 그동안 기기의 다른 쓰기가 기다림
 * @example await runManualSave(SAVE_ROUTES.inventoryAdd, (session) => addInventoryItem(item, now, session))
 */
export async function runManualSave<T>(
  route: SaveRoute,
  work: (session: SaveSession | undefined) => Promise<T>,
  deps: ManualSaveDeps = depsForTest === null ? DEFAULT_DEPS : { ...DEFAULT_DEPS, ...depsForTest },
): Promise<T> {
  const headers = await deps.identity()
  // 신원이 없는 기기는 기기에만 적는다. 쓰기 알림은 서버로 가는 저장과 같이 끝날 때 한 번이다.
  if (headers === null) return batchRecordWrites(() => work(undefined))
  try {
    await deps.prepareAccounts()
  } catch {
    throw new ManualSaveError('failed')
  }
  // 대기실에서 기다리는 동안 트랜잭션을 열어 두지 않는다.
  await whenAdmitted()
  const before = deps.syncActivity()
  const changed = new Set<ServerSyncTable>()
  /** 서버가 받았고 대기 줄을 남기지 않았다. 올릴 것이 없어 동기화를 깨우지 않는다 */
  let settled = false

  const settle = async (draft: SaveDraft): Promise<SaveSettlement> => {
    const items: Item[] = []
    const held: SavedRecordRef[] = []
    const dropped: SavedRecordRef[] = []
    const planned = new Set<string>()
    const plan = async (ref: SavedRecordRef, mine: boolean): Promise<void> => {
      planned.add(ref.recordId)
      const source = await draft.read(ref.table, ref.recordId)
      const one = await pushRecordOf(ref.table, ref.recordId, source, deps.owners)
      if (one.kind === 'send') items.push({ ref, source, record: one.record })
      else if (mine) (one.kind === 'hold' ? held : dropped).push(ref)
    }
    for (const ref of draft.records) await plan(ref, true)
    // 서버에 없는 기록을 가리키면 서버가 거절한다. 실으면서 늘어난 기록이 가리키는 것도 싣는다.
    for (let index = 0; index < items.length; index += 1) {
      for (const text of textsIn(items[index]!.record.row)) {
        const table = draft.pending.get(text)
        if (table !== undefined && !planned.has(text)) await plan({ table, recordId: text }, false)
      }
    }
    const refused = items.find((item) => !route.tables.includes(item.ref.table))
    if (refused !== undefined) throw new Error(`${route.path} 가 받지 않는 표의 기록이다: ${refused.ref.table}`)
    const ordered = items.map((item, index) => ({ item, index })).sort((a, b) => tableOrder(a.item) - tableOrder(b.item) || a.index - b.index)
    const sent = ordered.map(({ item }) => item)
    const replaced: SaveSettlement['replaced'][number][] = []
    if (sent.length > 0) {
      const outcome = await deps.send(
        route.path,
        headers,
        sent.map((item) => item.record),
      )
      if (outcome.outcome === 'rejected' && isRejectionCode(outcome.code)) {
        const rejected = sent.find((item) => item.record.row.id === outcome.recordId)
        const name = rejected === undefined ? null : await deps.nameOf(rejected.ref.table, rejected.source)
        for (const message of rejectionMessagesOf([{ code: outcome.code, name: name === 'silent' ? null : name }])) deps.notify(message)
        deps.kickSync()
        throw new ManualSaveError('rejected', outcome.code)
      }
      if (outcome.outcome !== 'saved') throw new ManualSaveError('failed', outcome.outcome === 'rejected' ? outcome.code : null)
      for (const [index, item] of sent.entries()) {
        const serverId = outcome.ids[index] ?? null
        const deviceId = item.record.action === 'upsert' ? item.record.row.id : null
        if (serverId === null || typeof deviceId !== 'string' || serverId === deviceId || !isRecordTable(item.ref.table)) continue
        replaced.push({ table: item.ref.table, fromId: item.ref.recordId, toId: serverId })
        changed.add(item.ref.table)
      }
    }
    const now = deps.syncActivity()
    const keepQueued = sent.length > 0 && (before.busy || now.busy || now.starts !== before.starts)
    settled = !keepQueued && held.length === 0
    return { sent: sent.map((item) => item.ref), dropped, held, replaced, keepQueued }
  }

  const result = await batchRecordWrites(
    () => saveRecords(route.tables.some(isRecordTable), work, settle),
    // 다른 반복이 함께 돌았으면 그 반복의 알림도 섞여 있다. 그 반복의 대기 줄이 올라가게 깨운다.
    (notifyAll, overlapped) => (settled && !overlapped ? withoutWakingServerSync(notifyAll) : notifyAll()),
  )
  if (changed.size > 0) deps.afterRecordsChanged(changed)
  return result
}
