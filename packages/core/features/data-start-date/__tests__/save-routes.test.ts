/// <reference types="node" />
/**
 * 기록 시작일의 저장이 서버가 받은 뒤에 기기에 남는지 진짜 SQLite 로 본다.
 */
import { installSaveHarness, REFUSED } from '../../manual-save/__tests__/save-harness'
import { getBossProfitRecords, setBossProfitDefeatedOn, upsertBossProfitRecord } from '../../../storage/boss-profit'
import { getDataStartDate, setDataStartDate } from '../../../storage/data-start-date'
import { useDataStartDateStore } from '../store'

jest.mock('../../maple-id/owners', () => ({ loadMapleIdOwners: jest.fn(async () => ({ ofOcid: { o: 'maple-a' }, order: ['maple-a'] })) }))

const save = installSaveHarness()

// 2026-12-22(화) 는 12/17 주다
const NOW = new Date('2026-12-22T03:00:00.000Z')
const WEEK = '2026-12-17'
const KEY = { ocid: 'o', bossKey: 'lucid', difficulty: 'hard', cycle: 'weekly', periodKey: WEEK } as const
const store = () => useDataStartDateStore.getState()

/** 옛 시작 주 목요일로 적힌 자동 처치 하나. 앞당기면 그 날짜가 비워져 다시 캐인다 */
async function seedAutoRecordOnOldFloor(): Promise<void> {
  await setDataStartDate(WEEK)
  await upsertBossProfitRecord({
    ...KEY,
    boss: '루시드',
    partySize: 1,
    priceMeso: 504_000_000,
    payoutMeso: 504_000_000,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    recordedAt: '2026-12-18T00:00:00.000Z',
    world: null,
    worldKey: null,
    source: 'auto',
  })
  await setBossProfitDefeatedOn(KEY, WEEK)
  save.sent.length = 0
}

const defeatedOn = async (): Promise<(string | null | undefined)[]> => (await getBossProfitRecords(['o'], [WEEK])).map((one) => one.defeatedOn)

beforeEach(() => {
  useDataStartDateStore.setState({ startDateKey: null, asking: true })
})

it('고른 날을 자기 경로로 보내고 받은 뒤에 창을 닫는다', async () => {
  await store().apply('2026-11-24', NOW)

  expect(save.sent.map((one) => one.path)).toEqual(['/settings/data-start-date'])
  expect(save.sentTables()).toEqual([['accountSettings']])
  expect(await getDataStartDate()).toBe('2026-11-24')
  expect(store()).toMatchObject({ startDateKey: '2026-11-24', asking: false })
})

it('서버가 받지 않으면 시작일이 남지 않고 창이 그대로다', async () => {
  save.answer(() => REFUSED)

  await expect(store().apply('2026-11-24', NOW)).rejects.toMatchObject({ kind: 'failed' })

  expect(await getDataStartDate()).toBeNull()
  expect(store()).toMatchObject({ startDateKey: null, asking: true })
})

it('앞당기면 옛 시작 주 목요일로 적힌 자동 처치의 날짜 비우기를 같은 요청에 싣는다', async () => {
  await seedAutoRecordOnOldFloor()

  await store().apply('2026-12-10', NOW)

  expect(save.sent.map((one) => one.path)).toEqual(['/settings/data-start-date'])
  expect(new Set(save.sentTables()[0])).toEqual(new Set(['accountSettings', 'bossProfitEntries']))
  expect(await getDataStartDate()).toBe('2026-12-10')
  expect(await defeatedOn()).toEqual([null])
})

// 시작일만 남으면 옛 목요일로 적힌 처치일이 다시 캐이지 않는다.
it('앞당긴 저장을 서버가 받지 않으면 시작일도 처치일도 그대로다', async () => {
  await seedAutoRecordOnOldFloor()
  save.answer(() => REFUSED)

  await expect(store().apply('2026-12-10', NOW)).rejects.toMatchObject({ kind: 'failed' })

  expect(await getDataStartDate()).toBe(WEEK)
  expect(await defeatedOn()).toEqual([WEEK])
})

// 다시 눌러도 같은 답이라 묻는 창을 열어 두어도 저장할 수 없다.
it('다른 기기 때문에 거절되면 묻는 창을 닫고 던진다', async () => {
  save.answer((sent) => ({ outcome: 'rejected', code: 'duplicate_record', recordId: String(sent.records[0]!.row.id), reason: '' }))

  await expect(store().apply('2026-11-24', NOW)).rejects.toMatchObject({ kind: 'rejected' })

  expect(await getDataStartDate()).toBeNull()
  expect(store()).toMatchObject({ startDateKey: null, asking: false })
})
