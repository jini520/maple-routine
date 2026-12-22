/// <reference types="node" />
/**
 * 사냥 입력 표에 핸즈 시간 칸(`hands_hours`)을 더하고 서버의 기록을 처음부터 다시 받게 하는 버전 25 를 진짜 SQLite 로 본다.
 *
 * 핸즈를 모르는 앱은 웹이나 다른 기기에서 적은 핸즈 기록을 시간 없이 저장하고 받기 번호를 올려 두었다. 번호를 되돌리지 않으면 그 기기에서는
 * 계산기 전 기록으로 남고, 고쳐 저장할 때 서버의 시간까지 지운다.
 */
import { installFakePreferences, type FakePreferences } from '../../__tests__/fake-preferences'
import { __resetStoragePortsForTest, setSqlitePort } from '../../ports'
import { getServerSyncCursors, setServerSyncCursors, type ServerSyncCursors } from '../../server-sync-cursors'
import { closeBossProfitDb, getBossProfitDbUngated } from '../db'
import { createRealSqlite, type RealSqlite } from './node-sqlite-port'

let real: RealSqlite
let prefs: FakePreferences

beforeEach(() => {
  real = createRealSqlite()
  setSqlitePort(real.port)
  prefs = installFakePreferences()
})

afterEach(async () => {
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

const CURSORS: ServerSyncCursors = { nexonAccount: { id: 'account-1', changeSeq: 40 }, mapleIds: { aaa: 120, bbb: 7 }, purgedChangeSeq: 3 }

function huntInputColumns(): string[] {
  return real.inspect((db) =>
    (db.prepare('PRAGMA table_info(cashbook_entry_hunt_inputs)').all() as { name: string }[]).map((row) => row.name),
  )
}

async function reopen(): Promise<void> {
  await closeBossProfitDb()
  await getBossProfitDbUngated()
}

/** 핸즈를 모르는 앱의 기기. 사냥 입력 표에 시간 칸이 없고 버전이 24 다. */
async function openBeforeHandsDevice(): Promise<void> {
  await getBossProfitDbUngated()
  await closeBossProfitDb()
  real.inspect((db) => {
    // 그 앱의 트리거는 이 칸을 몰랐다. 칸을 지우기 전에 걷고, 다시 열 때 지금 정의로 걸린다.
    const triggers = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'cashbook_entry_hunt_inputs'`).all() as { name: string }[]
    for (const trigger of triggers) db.exec(`DROP TRIGGER ${trigger.name}`)
    db.exec('ALTER TABLE cashbook_entry_hunt_inputs DROP COLUMN hands_hours')
    db.exec('PRAGMA user_version = 24')
  })
}

describe('버전 25: 핸즈 시간 칸이 없던 기기', () => {
  it('칸을 더하고 메이플 ID 의 받기 번호만 한 번 0 으로 되돌린다', async () => {
    await openBeforeHandsDevice()
    await setServerSyncCursors(CURSORS)

    await reopen()
    expect(huntInputColumns()).toContain('hands_hours')
    await expect(getServerSyncCursors()).resolves.toEqual({ ...CURSORS, mapleIds: { aaa: 0, bbb: 0 } })

    await setServerSyncCursors(CURSORS)
    await reopen()
    await expect(getServerSyncCursors()).resolves.toEqual(CURSORS)
  })

  it('받은 적이 없는 기기는 번호를 적지 않는다', async () => {
    await openBeforeHandsDevice()
    await reopen()
    expect(huntInputColumns()).toContain('hands_hours')
    expect(prefs.set).not.toHaveBeenCalled()
  })
})
