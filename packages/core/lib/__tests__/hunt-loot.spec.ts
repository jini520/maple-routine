import { NEXT_CORE, NEXT_REGION, seedCoreRegions } from '../../__fixtures__/game-data/core-regions'
import fixture from '../../__fixtures__/game-data/hunt-loot.json'
import { findHuntLoot, huntLootOn, parseHuntLoot } from '../cashbook/hunt-loot'

const 우유 = { itemId: 'i-milk', type: 'consumable', npcPriceMeso: 2750, validFrom: null, validUntil: null }
const 돋보기 = { itemId: 'i-magnifier', type: 'event', npcPriceMeso: null, validFrom: '2026-10-22', validUntil: '2026-11-19' }

describe('parseHuntLoot', () => {
  /** 앱이 소비 아이템의 단가를 이 값으로 채운다. 없는 줄을 받으면 금액이 0 으로 적힌다. */
  it('NPC 가격이 소비에만 있고 소비에는 반드시 있어야 표를 받는다', () => {
    expect(parseHuntLoot({ updatedAt: null, huntLootItems: [우유, 돋보기] })).not.toBeNull()
    expect(parseHuntLoot({ updatedAt: null, huntLootItems: [{ ...우유, npcPriceMeso: null }] })).toBeNull()
    expect(parseHuntLoot({ updatedAt: null, huntLootItems: [{ ...돋보기, npcPriceMeso: 100 }] })).toBeNull()
    expect(parseHuntLoot(fixture)).not.toBeNull()
  })
})

describe('huntLootOn', () => {
  const 키들 = (dateKey: string): string[] => huntLootOn(dateKey).map((each) => each.key)

  /** 서버 관리 화면의 끝 날짜는 그날부터 아님이다. 11-18 까지 판 돋보기가 11-19 에는 안 선다. */
  it('이벤트 아이템은 시작 날부터 끝 날 전날까지만 서고 상시 아이템은 늘 선다', () => {
    expect(키들('2026-10-21')).not.toContain('suspicious_magnifier')
    expect(키들('2026-10-22')).toContain('suspicious_magnifier')
    expect(키들('2026-11-18')).toContain('suspicious_magnifier')
    expect(키들('2026-11-19')).not.toContain('suspicious_magnifier')
    expect(키들('2026-11-19')).toEqual(['sol_erda_fragment', 'reindeer_milk', 'sunset_dew', 'authentic_core_ultima_polis'])
  })

  it('기간이 끝난 이벤트 아이템도 key 로는 찾는다. 옛 기록의 이름과 그림이 그 줄에서 온다', () => {
    expect(findHuntLoot('suspicious_magnifier')?.name).toBe('수상한 돋보기')
    expect(findHuntLoot('nobody')).toBeNull()
  })
})

describe('지역의 코어', () => {
  /** 코어는 전리품 표가 아니라 사냥 지역 줄에서 온다. 기록의 이름 · 그림은 다른 전리품과 같은 함수로 찾는다. */
  it('지역에 붙은 코어를 key 로 찾고, 날짜와 관계없이 전리품 목록에 선다', () => {
    const restore = seedCoreRegions([NEXT_REGION])
    expect(findHuntLoot(NEXT_CORE.key)).toEqual({
      key: NEXT_CORE.key,
      type: 'core',
      name: NEXT_CORE.name,
      iconAssetId: NEXT_CORE.iconAssetId,
      npcPriceMeso: null,
    })
    expect(huntLootOn('2026-11-19').map((each) => each.key)).toContain(NEXT_CORE.key)
    restore()
    expect(findHuntLoot(NEXT_CORE.key)).toBeNull()
  })

  // 1.1.0 앱은 모르는 분류가 든 전리품 표를 버리고, 그러면 게임 데이터 전체를 받지 못한다. 서버가 이 분류를 싣지 않는 이유다.
  it('전리품 표에는 `core` 분류를 받지 않는다', () => {
    const row = { itemId: 'i-core', type: 'core', npcPriceMeso: null, validFrom: null, validUntil: null }
    expect(parseHuntLoot({ updatedAt: null, huntLootItems: [row] })).toBeNull()
  })
})
