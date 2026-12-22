import { huntHoldingsByOwner } from '../hunt-owners'
import type { OwnerCharacter } from '../owner-face'

const MAIN_SCANIA = { accountId: 'maple-a', worldKey: 'scania' }
const MAIN_LUNA = { accountId: 'maple-a', worldKey: 'luna' }
const SUB_SCANIA = { accountId: 'maple-b', worldKey: 'scania' }

function character(ocid: string, level: number, home: { accountId: string | null; worldKey: string | null }): OwnerCharacter {
  return { ocid, name: ocid, level, ...home, unavailable: false }
}

/** 캐릭터 관리 차례 */
const CHARACTERS = [
  character('rep', 290, MAIN_SCANIA),
  character('luna', 280, MAIN_LUNA),
  character('alt', 250, MAIN_SCANIA),
  character('sub', 270, SUB_SCANIA),
]

/** 캐릭터 관리에서 뺀 캐릭터의 메이플 ID · 월드도 본 기록과 캐릭터 기본 정보에 남아 있다 */
const HOMES: Record<string, { accountId: string | null; worldKey: string | null }> = {
  ...Object.fromEntries(CHARACTERS.map((each) => [each.ocid, { accountId: each.accountId, worldKey: each.worldKey }])),
  'gone-main': MAIN_SCANIA,
  'gone-other': { accountId: 'maple-c', worldKey: 'bera' },
  'no-world': { accountId: 'maple-a', worldKey: null },
  'no-id': { accountId: null, worldKey: 'scania' },
}

const homeOf = (ocid: string) => HOMES[ocid] ?? { accountId: null, worldKey: null }

const fragment = (ocid: string, quantity: number) => ({ ocid, itemKey: 'sol_erda_fragment', quantity })

function summary(holdings: ReturnType<typeof huntHoldingsByOwner>) {
  return holdings.map((each) => [each.itemKey, each.quantity, each.owner.faceOcid, each.owner.ocids])
}

describe('huntHoldingsByOwner', () => {
  it('같은 메이플 ID · 같은 월드의 보유를 한 주인으로 더하고, 월드나 메이플 ID 가 다르면 따로 선다', () => {
    const holdings = huntHoldingsByOwner([fragment('alt', 30), fragment('rep', 845), fragment('luna', 120), fragment('sub', 7)], CHARACTERS, homeOf, 'rep')

    expect(summary(holdings)).toEqual([
      ['sol_erda_fragment', 875, 'rep', ['rep', 'alt']],
      ['sol_erda_fragment', 120, 'luna', ['luna']],
      ['sol_erda_fragment', 7, 'sub', ['sub']],
    ])
    expect(new Set(holdings.map((each) => each.owner.key)).size).toBe(3)
  })

  // 인벤토리는 가진 것을 파는 화면이다. 마이너스를 더하면 같은 창고의 다른 캐릭터가 가진 조각이 줄어 보인다.
  it('보유가 0 이하인 캐릭터는 더하지 않고, 더할 보유가 없는 주인은 서지 않는다', () => {
    const holdings = huntHoldingsByOwner([fragment('rep', 40), fragment('alt', -15), fragment('sub', 0), fragment('luna', -3)], CHARACTERS, homeOf, 'rep')

    expect(summary(holdings)).toEqual([['sol_erda_fragment', 40, 'rep', ['rep', 'alt']]])
  })

  it('얼굴은 넣은 아이템 칸과 같이 대표 캐릭터를 먼저 고르고, 판매 시트의 캐릭터는 보유가 없는 캐릭터까지 그 메이플 ID · 월드의 캐릭터 관리 차례다', () => {
    const holdings = huntHoldingsByOwner([fragment('alt', 30)], CHARACTERS, homeOf, null)

    expect(summary(holdings)).toEqual([['sol_erda_fragment', 30, 'rep', ['rep', 'alt']]])
  })

  it('메이플 ID 나 월드를 모르는 캐릭터는 그 캐릭터 혼자의 주인이고 얼굴도 그 캐릭터다', () => {
    const holdings = huntHoldingsByOwner([fragment('no-world', 5), fragment('no-id', 9), fragment('rep', 1)], CHARACTERS, homeOf, 'rep')

    expect(summary(holdings)).toEqual([
      ['sol_erda_fragment', 1, 'rep', ['rep', 'alt']],
      ['sol_erda_fragment', 5, 'no-world', ['no-world']],
      ['sol_erda_fragment', 9, 'no-id', ['no-id']],
    ])
    expect(new Set(holdings.map((each) => each.owner.key)).size).toBe(3)
  })

  it('캐릭터 관리에서 뺀 캐릭터의 보유는 그 메이플 ID · 월드에 들고, 캐릭터 관리의 캐릭터가 없는 주인은 얼굴과 판매 캐릭터가 없다', () => {
    const holdings = huntHoldingsByOwner([fragment('gone-other', 11), fragment('gone-main', 20), fragment('rep', 5)], CHARACTERS, homeOf, 'rep')

    expect(summary(holdings)).toEqual([
      ['sol_erda_fragment', 25, 'rep', ['rep', 'alt']],
      ['sol_erda_fragment', 11, null, []],
    ])
  })

  it('아이템은 처음 나온 차례이고, 같은 아이템의 주인은 캐릭터 관리에서 가장 앞선 캐릭터의 차례다', () => {
    const holdings = huntHoldingsByOwner(
      [
        fragment('sub', 3),
        { ocid: 'luna', itemKey: 'core_a', quantity: 2 },
        { ocid: 'alt', itemKey: 'core_a', quantity: 4 },
        fragment('alt', 6),
        { ocid: 'sub', itemKey: 'core_b', quantity: 1 },
      ],
      CHARACTERS,
      homeOf,
      'rep',
    )

    expect(holdings.map((each) => [each.itemKey, each.owner.faceOcid])).toEqual([
      ['sol_erda_fragment', 'rep'],
      ['sol_erda_fragment', 'sub'],
      ['core_a', 'rep'],
      ['core_a', 'luna'],
      ['core_b', 'sub'],
    ])
  })
})
