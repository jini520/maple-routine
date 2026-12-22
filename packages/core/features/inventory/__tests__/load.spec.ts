// 인벤토리 격자가 읽는 기록의 범위.
jest.mock('../../../storage/boss-drops', () => ({ getAllBossDropRecords: jest.fn(async () => []) }))
jest.mock('../../../storage/boss-profit', () => ({ getRecordedCharacterOcids: jest.fn(async () => ['ocid-1', 'ocid-removed', 'ocid-idle']) }))
jest.mock('../../../storage/character-accounts', () => ({ getCharacterAccountSightings: jest.fn(async () => []) }))
jest.mock('../../../storage/character-selection', () => ({
  getRepresentativeCharacter: jest.fn(async () => null),
  getTrackedCharacterOcids: jest.fn(async () => ['ocid-1']),
}))
jest.mock('../../../storage/income', () => ({ getHuntCoreHoldings: jest.fn(async () => []), getHuntFragmentHoldings: jest.fn() }))
jest.mock('../../../storage/inventory', () => ({
  getInventoryItems: jest.fn(),
  SOL_ERDA_FRAGMENT_ITEM_KEY: 'sol_erda_fragment',
}))
jest.mock('../../../storage/maple-id-names', () => ({ getMapleIdNames: jest.fn(async () => ({})) }))
jest.mock('../../../storage/schedule-probe-ledger', () => ({ getScheduleProbeLedger: jest.fn(async () => ({ unavailable: false, dates: {} })) }))
jest.mock('../../character-profile/resolve', () => ({ resolveDisplayProfiles: jest.fn(async () => new Map()) }))
jest.mock('../../schedule-sync/read-schedule', () => ({ readCharacterBasic: jest.fn(() => undefined) }))
jest.mock('../cells', () => ({ buildInventoryCells: jest.fn(() => []) }))
jest.mock('../hunt-owners', () => ({ huntHoldingsByOwner: jest.fn(() => []) }))
jest.mock('../../maple-id/inactive', () => ({
  ...jest.requireActual('../../maple-id/inactive'),
  loadHiddenMapleIds: jest.fn(),
}))

import { loadInventory } from '../load'

const { getAllBossDropRecords } = jest.requireMock('../../../storage/boss-drops') as Record<string, jest.Mock>
const { getCharacterAccountSightings } = jest.requireMock('../../../storage/character-accounts') as Record<string, jest.Mock>
const { readCharacterBasic } = jest.requireMock('../../schedule-sync/read-schedule') as Record<string, jest.Mock>
const { getHuntFragmentHoldings } = jest.requireMock('../../../storage/income') as Record<string, jest.Mock>
const { getInventoryItems } = jest.requireMock('../../../storage/inventory') as Record<string, jest.Mock>
const { loadHiddenMapleIds } = jest.requireMock('../../maple-id/inactive') as Record<string, jest.Mock>
const { buildInventoryCells } = jest.requireMock('../cells') as Record<string, jest.Mock>
const { huntHoldingsByOwner } = jest.requireMock('../hunt-owners') as Record<string, jest.Mock>

it('숨은 메이플 ID 의 드롭 · 사냥 조각 · 넣은 아이템은 칸이 되지 않고, 뺀 캐릭터의 드롭은 남는다', async () => {
  loadHiddenMapleIds.mockResolvedValue({ mapleIds: new Set(['maple-idle']), ocids: new Map([['ocid-idle', 'maple-idle']]) })
  getHuntFragmentHoldings.mockResolvedValue([
    { ocid: 'ocid-1', quantity: 10 },
    { ocid: 'ocid-idle', quantity: 20 },
  ])
  getInventoryItems.mockResolvedValue([
    { id: 'item-1', accountId: 'maple-main', worldKey: 'scania' },
    { id: 'item-idle', accountId: 'maple-idle', worldKey: 'scania' },
  ])

  await loadInventory('2026-12-22', new Date('2026-12-22T03:00:00Z'))

  expect(getAllBossDropRecords).toHaveBeenCalledWith(['ocid-1', 'ocid-removed'])
  expect((huntHoldingsByOwner.mock.calls[0]![0] as { ocid: string }[]).map((one) => one.ocid)).toEqual(['ocid-1'])
  expect((buildInventoryCells.mock.calls[0]![0] as { items: { id: string }[] }).items.map((item) => item.id)).toEqual(['item-1'])
})

// 인벤토리에서 캐릭터는 어느 창고의 아이템인지 보이는 표시다. 관리하지 않는 캐릭터의 얼굴은 세우지 않는다.
it('뺀 캐릭터의 드롭 얼굴은 그 메이플 ID · 월드의 대표 캐릭터이고, 캐릭터 관리의 캐릭터가 없는 월드의 드롭과 넣은 아이템은 얼굴이 없다', async () => {
  loadHiddenMapleIds.mockResolvedValue({ mapleIds: new Set(), ocids: new Map() })
  getHuntFragmentHoldings.mockResolvedValue([])
  getInventoryItems.mockResolvedValue([])
  const homes: Record<string, { name: string; worldKey: string }> = {
    'ocid-1': { name: '대표', worldKey: 'scania' },
    'ocid-removed': { name: '뺀', worldKey: 'scania' },
    'ocid-luna': { name: '루나', worldKey: 'luna' },
  }
  readCharacterBasic.mockImplementation((ocid: string) => (homes[ocid] === undefined ? undefined : { profile: { ...homes[ocid], level: 280 } }))
  getCharacterAccountSightings.mockResolvedValue(
    Object.keys(homes).map((ocid) => ({ ocid, name: ocid, accountId: 'maple-main', firstSeenOn: '2026-12-01', lastSeenOn: '2026-12-22' })),
  )

  await loadInventory('2026-12-22', new Date('2026-12-22T03:00:00Z'))

  const { dropFaceOf, faceOf } = buildInventoryCells.mock.calls.at(-1)![0] as {
    dropFaceOf: (ocid: string) => string | null
    faceOf: (accountId: string, worldKey: string) => string | null
  }
  expect(['ocid-1', 'ocid-removed', 'ocid-luna', 'ocid-unknown'].map(dropFaceOf)).toEqual(['ocid-1', 'ocid-1', null, null])
  expect([faceOf('maple-main', 'scania'), faceOf('maple-main', 'luna')]).toEqual(['ocid-1', null])
  const nameOf = huntHoldingsByOwner.mock.calls.at(-1)![4] as (ocid: string) => string
  expect(nameOf('ocid-removed')).toBe('뺀')
})
