/// <reference types="node" />
/**
 * 기능의 저장 함수를 진짜 SQLite 와 가짜 서버로 돌리는 테스트의 틀.
 *
 * 저장소 함수가 저장의 쓰는 곳(`session`)을 받지 않고 자기 트랜잭션을 열면 저장의 트랜잭션을 기다리며 멈춘다. 그 멈춤은 목으로 보이지
 * 않아, 저장 동작마다 이 틀로 끝까지 도는지 본다. 그 저장이 쓴 표를 경로가 받지 않으면 저장이 던진다.
 */
import type { ManualSaveOutcome } from '../../../server/manual-save'
import type { SyncPushRecord } from '../../../server/sync'
import { installFakePreferences, type FakePreferences } from '../../../storage/__tests__/fake-preferences'
import { __resetStoragePortsForTest, setSqlitePort } from '../../../storage/ports'
import { closeBossProfitDb, getBossProfitDb } from '../../../storage/sqlite/db'
import { createRealSqlite, type RealSqlite } from '../../../storage/sqlite/__tests__/node-sqlite-port'
import { __setManualSaveDepsForTest } from '../run'

export interface SentSave {
  path: string
  records: SyncPushRecord[]
}

export interface SaveHarness {
  /** 서버에 보낸 요청. 테스트마다 비운다 */
  readonly sent: SentSave[]
  /** 저장 실행기가 띄운 알림 */
  readonly notices: string[]
  readonly prefs: FakePreferences
  /** 다음 요청부터의 서버 답. 주지 않으면 보낸 id 그대로 받는다. 약속을 주면 테스트가 풀 때까지 저장이 답을 기다린다 */
  answer(next: (sent: SentSave) => ManualSaveOutcome | Promise<ManualSaveOutcome>): void
  /** 보낸 요청마다의 서버 표 */
  sentTables(): string[][]
  /** 확정된 대기 줄. 저장의 트랜잭션 밖에서 파일을 따로 열어 읽는다 */
  queued(): { table: string; recordId: string }[]
  /** 확정된 줄 수 */
  committedCount(table: string): number
}

/** 보낸 id 그대로 받는 답 */
export const accepts = (sent: SentSave): ManualSaveOutcome => ({
  outcome: 'saved',
  ids: sent.records.map((record) => (typeof record.row.id === 'string' ? record.row.id : null)),
})

/** 서버가 받지 않고 답한 것 */
export const REFUSED: ManualSaveOutcome = { outcome: 'refused', status: 500 }

/**
 * 테스트마다 빈 DB 와 빈 Preferences, 모든 기록의 메이플 ID 를 아는 가짜 서버를 세운다.
 *
 * @example const save = installSaveHarness()
 */
export function installSaveHarness(): SaveHarness {
  let real: RealSqlite
  let prefs: FakePreferences
  let answer: (sent: SentSave) => ManualSaveOutcome | Promise<ManualSaveOutcome> = accepts
  const sent: SentSave[] = []
  const notices: string[] = []

  beforeEach(async () => {
    real = createRealSqlite()
    setSqlitePort(real.port)
    prefs = installFakePreferences()
    await getBossProfitDb()
    sent.length = 0
    notices.length = 0
    answer = accepts
    __setManualSaveDepsForTest({
      identity: async () => ({ 'x-maple-id-hash': 'h' }),
      prepareAccounts: async () => undefined,
      owners: {
        mapleIdOfOcid: async () => 'maple-a',
        mapleIdOfNexonAccount: async () => 'maple-a',
        mapleIdOfProfitEntry: async () => 'maple-a',
      },
      send: async (path, _headers, records) => {
        const one = { path, records: [...records] }
        sent.push(one)
        return answer(one)
      },
      nameOf: async () => null,
      notify: (message) => notices.push(message),
      afterRecordsChanged: () => undefined,
      syncActivity: () => ({ busy: false, starts: 0 }),
      kickSync: () => undefined,
    })
  })

  afterEach(async () => {
    __setManualSaveDepsForTest(null)
    await closeBossProfitDb()
    __resetStoragePortsForTest()
    real.dispose()
  })

  return {
    sent,
    notices,
    get prefs() {
      return prefs
    },
    answer: (next) => {
      answer = next
    },
    sentTables: () => sent.map((one) => one.records.map((record) => record.table)),
    queued: () =>
      real.inspect((file) =>
        (
          file.prepare('SELECT record_type, record_id FROM server_sync_queue ORDER BY rowid').all() as {
            record_type: string
            record_id: string
          }[]
        ).map((row) => ({ table: row.record_type, recordId: row.record_id })),
      ),
    committedCount: (table) => real.inspect((file) => Number((file.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n)),
  }
}
