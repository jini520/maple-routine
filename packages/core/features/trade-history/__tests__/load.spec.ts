// 거래 내역이 읽는 기록의 범위.
jest.mock('../../../storage/income', () => ({ getIncomeRecordsBetween: jest.fn() }))
jest.mock('../../../storage/spend', () => ({ getSpendRecordsBetween: jest.fn() }))
jest.mock('../../../storage/character-selection', () => ({ getTrackedCharacterOcids: jest.fn(async () => ['ocid-1']) }))
jest.mock('../../../storage/data-start-date', () => ({ getDataStartDate: jest.fn(async () => null) }))
jest.mock('../../cashbook/account-names', () => ({
  loadAccountLabels: jest.fn(async () => new Map()),
  loadSheetAccounts: jest.fn(async () => []),
}))
jest.mock('../../cashbook/records', () => ({
  loadSoldDropsBetween: jest.fn(async () => []),
  namesByOcid: jest.fn(async () => new Map()),
}))
jest.mock('../rows', () => ({ tradeRowsOf: jest.fn(() => []), tradeOwnerOptionsOf: jest.fn(() => []) }))
jest.mock('../../maple-id/inactive', () => ({
  ...jest.requireActual('../../maple-id/inactive'),
  loadHiddenMapleIds: jest.fn(),
}))

import type { ManualDayRecord } from '../../cashbook/records'
import { loadTradeHistory } from '../load'

const { getIncomeRecordsBetween } = jest.requireMock('../../../storage/income') as Record<string, jest.Mock>
const { getSpendRecordsBetween } = jest.requireMock('../../../storage/spend') as Record<string, jest.Mock>
const { loadHiddenMapleIds } = jest.requireMock('../../maple-id/inactive') as Record<string, jest.Mock>
const { tradeRowsOf } = jest.requireMock('../rows') as Record<string, jest.Mock>

it('숨은 메이플 ID 의 판매와 구매는 줄이 되지 않는다', async () => {
  loadHiddenMapleIds.mockResolvedValue({ mapleIds: new Set(['maple-idle']), ocids: new Map([['ocid-idle', 'maple-idle']]) })
  getIncomeRecordsBetween.mockResolvedValue([
    { id: 'in-1', ocid: 'ocid-1' },
    { id: 'in-idle', ocid: 'ocid-idle' },
  ])
  getSpendRecordsBetween.mockResolvedValue([
    { id: 'out-unknown', ocid: null },
    { id: 'out-idle', ocid: null, accountId: 'maple-idle' },
  ])

  await loadTradeHistory('2026-12-22')

  const [entries] = tradeRowsOf.mock.calls[0] as [ManualDayRecord[]]
  expect(entries.map((entry) => entry.record.id)).toEqual(['in-1', 'out-unknown'])
})
