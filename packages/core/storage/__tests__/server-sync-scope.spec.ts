/// <reference types="node" />
/**
 * 받은 범위의 저장. 깨진 칸을 이번 주만 받은 것으로 읽으면 기기에 있는 기록을 모두 다시 받고, 기록이 있는 기기에 범위를 적으면 이미 있는
 * 달까지 서버를 기다린다.
 */
import type { RecordScope } from '../../lib/record-scope'
import { __resetStoragePortsForTest, setSqlitePort } from '../ports'
import { getServerSyncScope, hasNoScopedRecords, setServerSyncScope } from '../server-sync-scope'
import { closeBossProfitDb, getBossProfitDb } from '../sqlite/db'
import { createRealSqlite, type RealSqlite } from '../sqlite/__tests__/node-sqlite-port'
import { installFakePreferences, type FakePreferences } from './fake-preferences'

const SCOPE: RecordScope = { from: '2026-12-24', weeks: ['2026-11-26'], whole: ['drops'] }

let preferences: FakePreferences
let real: RealSqlite

beforeEach(async () => {
  preferences = installFakePreferences()
  real = createRealSqlite()
  setSqlitePort(real.port)
  await getBossProfitDb()
})

afterEach(async () => {
  await closeBossProfitDb()
  __resetStoragePortsForTest()
  real.dispose()
})

it('적은 범위를 그대로 읽고, `null` 을 적으면 칸을 지운다', async () => {
  await setServerSyncScope(SCOPE)
  expect(await getServerSyncScope()).toEqual(SCOPE)

  await setServerSyncScope(null)
  expect(await getServerSyncScope()).toBeNull()
  expect(await preferences.keys()).toEqual([])
})

it.each(['{', '{}', '{"from":"어제","weeks":[],"whole":[]}', '{"from":"2026-12-24","weeks":[1],"whole":[]}'])(
  '깨진 값 %s 은 전부 받은 기기로 읽는다',
  async (raw) => {
    await preferences.set('serverSyncScope', raw)

    expect(await getServerSyncScope()).toBeNull()
  },
)

it('나눠 받는 기록이 한 줄이라도 있으면 빈 기기가 아니다', async () => {
  expect(await hasNoScopedRecords()).toBe(true)

  real.inspect((file) =>
    file.exec(`INSERT INTO enhancement_totals (id, ocid, history_date, category, item_name, attempt_count, attempt_cost_meso, destroy_defence_cost_meso, updated_at)
               VALUES ('t-1', 'ocid-1', '2026-12-01', 'cube', '모자', 1, 1, 0, '2026-12-01T00:00:00.000Z')`),
  )

  expect(await hasNoScopedRecords()).toBe(false)
})
