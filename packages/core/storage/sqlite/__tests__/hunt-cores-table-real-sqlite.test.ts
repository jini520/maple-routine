/// <reference types="node" />
/**
 * 코어 줄 표가 생기는 때와, 그 표가 없던 기기가 서버의 기록을 처음부터 다시 받게 하는 버전 24 를 진짜 SQLite 로 본다.
 *
 * 1.1.0 앱은 코어를 모르고 기록을 받아, 코어가 빠진 채 저장하고 받기 번호를 올려 두었다. 번호를 되돌리지 않으면 그 기기에는 코어가
 * 계속 없고, 그 기록을 고쳐 저장할 때 서버의 코어까지 지운다.
 */
import { installFakePreferences, type FakePreferences } from '../../__tests__/fake-preferences'
import { __resetStoragePortsForTest, setSqlitePort } from '../../ports'
import { getServerSyncCursors, setServerSyncCursors, type ServerSyncCursors } from '../../server-sync-cursors'
import { closeBossProfitDb, getBossProfitDbUngated } from '../db'
import { runDeviceConversion } from '../device-conversion'
import { __setMigrationCeilingForTest, DB_VERSION } from '../migrations'
import { createRealSqlite, type RealSqlite } from './node-sqlite-port'

let real: RealSqlite
let prefs: FakePreferences

beforeEach(() => {
  real = createRealSqlite()
  setSqlitePort(real.port)
  prefs = installFakePreferences()
})

afterEach(async () => {
  __setMigrationCeilingForTest(null)
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

const CURSORS: ServerSyncCursors = { nexonAccount: { id: 'account-1', changeSeq: 40 }, mapleIds: { aaa: 120, bbb: 7 }, purgedChangeSeq: 3 }

function tables(): string[] {
  return real.inspect((db) =>
    (db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as { name: string }[]).map((row) => row.name),
  )
}

async function reopen(): Promise<void> {
  await closeBossProfitDb()
  await getBossProfitDbUngated()
}

/** 기기 변환까지 마친 1.1.0 기기. 코어 줄 표가 없고 버전이 23 이다. */
async function open110Device(): Promise<void> {
  await getBossProfitDbUngated()
  await closeBossProfitDb()
  real.inspect((db) => {
    db.exec('DROP TABLE cashbook_entry_hunt_cores')
    db.exec('PRAGMA user_version = 23')
  })
}

describe('버전 24: 코어 줄 표가 없던 기기', () => {
  it('표를 만들고 메이플 ID 의 받기 번호만 한 번 0 으로 되돌린다', async () => {
    await open110Device()
    await setServerSyncCursors(CURSORS)

    await reopen()
    expect(tables()).toContain('cashbook_entry_hunt_cores')
    await expect(getServerSyncCursors()).resolves.toEqual({ ...CURSORS, mapleIds: { aaa: 0, bbb: 0 } })

    await setServerSyncCursors(CURSORS)
    await reopen()
    await expect(getServerSyncCursors()).resolves.toEqual(CURSORS)
  })

  it('받은 적이 없는 기기는 번호를 적지 않는다', async () => {
    await open110Device()
    await reopen()
    expect(prefs.set).not.toHaveBeenCalled()
  })
})

describe('코어 줄 표는 기기 변환을 마친 DB 에만 있다', () => {
  // 변환은 기록 표의 이름을 바꿨다가 지운다. 먼저 만들어 두면 이 표의 외래키가 지운 표를 가리킨 채 남는다.
  it('변환 전 DB 에는 없고, 변환이 만든 표의 외래키는 지금 기록 표를 가리킨다', async () => {
    __setMigrationCeilingForTest(DB_VERSION)
    const db = await getBossProfitDbUngated()
    expect(tables()).not.toContain('cashbook_entry_hunt_cores')

    await runDeviceConversion(db, { backup: false, context: {} })
    const keys = real.inspect((file) => file.prepare('PRAGMA foreign_key_list(cashbook_entry_hunt_cores)').all() as { table: string; on_delete: string }[])
    expect(keys.map((key) => [key.table, key.on_delete])).toEqual([['cashbook_entries', 'CASCADE']])
  })
})
