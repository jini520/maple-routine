import { imageOfPath } from '../../../../apps/mobile/src/assets/__tests__/asset-uri'
import { NEXT_CORE, NEXT_REGION, seedCoreRegions, ULTIMA_CORE, ULTIMA_POLIS } from '../../__fixtures__/game-data/core-regions'
import type { HuntingGround, HuntingRegion } from '../../types/hunting-grounds'
import { getHuntingRegionIconUrl } from '../assets/asset-lookup'
import { itemsTable } from '../item-catalog'
import {
  huntingRegions,
  findHuntCore,
  findHuntingGround,
  findHuntingGroundByName,
  findHuntingRegion,
  huntCoresForLevel,
  huntingGroundsFor,
  huntingRegionsForLevel,
  levelGapOf,
  monsterLevelRangeOf,
  huntingGroundsTable,
  parseHuntingGrounds,
} from '../cashbook/hunting-grounds'

describe('monsterLevelRangeOf', () => {
  /**
   * 지역의 범위는 사냥터에 등장하는 몬스터 레벨이 정한다. 옛 참조표가 적어 둔 추천 캐릭터 레벨은
   * 이것과 달랐고 서버 표에서 걷었다.
   */
  it('그 지역 사냥터의 몬스터 레벨을 훑어 낸다', () => {
    expect(monsterLevelRangeOf(findHuntingRegion('tallahart')!)).toEqual({ min: 290, max: 294 })
  })

  it('리버스 시티는 추천 레벨이 209 까지였지만 몬스터가 213 까지다', () => {
    expect(monsterLevelRangeOf(findHuntingRegion('reverse_city')!)).toEqual({ min: 205, max: 213 })
  })
})

describe('huntingRegionsForLevel', () => {
  /** 메소 페널티가 바뀐 게임 패치의 전날과 당일. 아래 끝이 이 날짜로 갈린다. */
  const BEFORE_PATCH = '2026-11-18'
  const PATCH_DAY = '2026-11-19'

  const 이름들 = (level: number | null, earnedOn: string = BEFORE_PATCH): string[] =>
    huntingRegionsForLevel(level, earnedOn).map((each) => each.name)

  it('캐릭터 레벨을 모르면 **전부** 선다. 고르개가 `선택 안함` 인 상태다', () => {
    expect(huntingRegionsForLevel(null, PATCH_DAY)).toHaveLength(huntingRegions().length)
  })

  /**
   * **캐릭터 레벨보다 높은 지역에는 못 간다**. 창이 위아래 ±20 이 아니라
   * 아래로 20 ~ 갈 수 있는 데까지 인 이유다. 갈 수 없는 자리를 목록에 세우면 고를 수 있는 것처럼
   * 보인다.
   */
  describe('위쪽. 갈 수 있는 데까지', () => {
    it('lv.277 은 도원경까지다. 아르테리아는 못 간다', () => {
      const names = 이름들(277)
      // 도원경 몬스터 275-279 → 275 ≤ 277 이라 들어갈 수 있다.
      expect(names).toContain('도원경')
      // 아르테리아 몬스터 280-284 → 280 > 277 이라 못 간다.
      expect(names).not.toContain('아르테리아')
      expect(names).not.toContain('탈라하트')
    })

    it('경계는 **포함**이다. 그 지역 최저 몬스터와 레벨이 같으면 간다', () => {
      expect(이름들(295)).toContain('기어드락') // 기어드락 최저 295
      expect(이름들(294)).not.toContain('기어드락')
    })
  })

  /**
   * 패치 전 날짜의 기록은 아래로 20 이다. 옛 표에서는 차이 20 이 -20% 라 거기까지 사냥할 만했고,
   * 그때 적은 기록의 지역이 목록에서 빠지면 수정으로 열 때 지역 칸이 비어 보인다.
   */
  describe('아래쪽. 패치 전 날짜는 20 까지', () => {
    it('lv.277 에게 고통의 미궁(255-259)은 서고 문브릿지(250-254)는 안 선다', () => {
      const names = 이름들(277)
      expect(names).toContain('고통의 미궁') // 최고 259 ≥ 257
      expect(names).not.toContain('문브릿지') // 최고 254 < 257
    })

    it('재는 것은 그 지역의 **가장 높은** 몬스터다. 한 맵이라도 걸리면 선다', () => {
      // 리버스 시티는 몬스터가 205-213 이다. lv.230 의 바닥은 210 이라 `숨겨진 M타워`(213)가
      // 걸려 지역이 선다. 추천 레벨(205-209)로 재면 통째로 빠지던 자리다.
      expect(이름들(230)).toContain('리버스 시티')
      expect(이름들(234)).not.toContain('리버스 시티') // 바닥 214 > 213
    })
  })

  /**
   * 새 표에서는 11 레벨 이상 낮은 몬스터의 메소가 0 이다. 그런 사냥터만 있는 지역은 고를 이유가 없다.
   */
  describe('아래쪽. 2026-11-19 부터는 10 까지', () => {
    it('lv.294 에게 아르테리아(280-284)는 서고 도원경(275-279)은 안 선다', () => {
      const names = 이름들(294, PATCH_DAY)
      expect(names).toContain('아르테리아') // 최고 284 ≥ 284. 경계는 포함이다
      expect(names).not.toContain('도원경') // 최고 279 < 284
    })

    it('같은 레벨이라도 전날의 기록에는 도원경과 오디움이 선다', () => {
      const names = 이름들(294, BEFORE_PATCH)
      expect(names).toContain('도원경')
      expect(names).toContain('오디움') // 최고 274 ≥ 274
    })
  })

  /** 게임이 그 날짜부터 305 레벨 이상의 레벨 차이를 304 레벨과 같은 기준으로 잰다. */
  describe('아래쪽. 305 레벨 이상은 2026-12-17 부터 304 로 잰다', () => {
    it('lv.315 에게도 메소가 나오는 지역이 선다. 전날의 기록에는 하나도 없다', () => {
      expect(이름들(315, '2026-12-17')).toEqual(['울티마 폴리스', '기어드락', '탈라하트']) // 최고 304 · 299 · 294 ≥ 294
      expect(이름들(315, '2026-12-16')).toEqual([])
    })

    it('위쪽은 실제 레벨로 잰다. 305 레벨부터 들어가는 지역은 lv.304 에게 안 선다', () => {
      const original = huntingGroundsTable.get()
      const region = original.huntingRegions[0]!
      huntingGroundsTable.set({
        ...original,
        huntingRegions: [{ ...region, id: 'r', key: 'r305', name: '305 지역' }],
        huntingGrounds: [{ ...original.huntingGrounds[0]!, id: 'g', key: 'g305', regionId: 'r' }],
        huntingGroundLevels: [{ groundId: 'g', mobLevel: 305 }],
      })
      try {
        expect(이름들(305, '2026-12-17')).toEqual(['305 지역'])
        expect(이름들(304, '2026-12-17')).toEqual([])
      } finally {
        huntingGroundsTable.set(original)
      }
    })
  })

  it('lv.213 은 리버스 시티에서 가장 잘 잡는다. 그 지역이 목록에 선다', () => {
    // 사용자가 든 예시다: 추천 레벨은 205-209 지만 몬스터가 213 까지라
    // 213 짜리 캐릭터에게 효율이 가장 좋다.
    expect(이름들(213)).toEqual(['츄츄 아일랜드', '리버스 시티', '소멸의 여로'])
  })

  /**
   * **높은 데가 먼저다**(2026-09-20 사용자 지시). 창의 천장이 갈 수 있는 데까지 라 목록 끝이
   * 곧 지금 캐릭터가 갈 만한 곳인데, 참조표 차례로 세우면 그것이 맨 아래에 묻힌다.
   */
  it('차례는 참조표의 **역순**이다. 이름순으로 정렬하지 않는다', () => {
    const 역순 = [...huntingRegions()].reverse().map((each) => each.name)
    const 골라낸것 = 이름들(260)
    expect(골라낸것).toEqual(역순.filter((name) => 골라낸것.includes(name)))
  })

  it('레벨이 아주 낮으면 갈 수 있는 데가 없어 빈 목록이다', () => {
    expect(huntingRegionsForLevel(10, PATCH_DAY)).toEqual([])
  })
})

/**
 * 사냥터 차례. **레벨 차이가 적은 순, 같으면 마릿수가 많은 순**.
 *
 * 참조표에 적힌 순서를 그대로 쓰면 지금 내가 갈 만한 곳 이 목록 한가운데 묻힌다. 고르는 사람이
 * 실제로 재는 두 값이 이 둘이라 그대로 차례로 삼는다.
 */
describe('huntingGroundsFor', () => {
  const 오디움 = findHuntingRegion('odium')!

  it('레벨 차이가 적은 것이 먼저, 같으면 마릿수가 많은 것이 먼저다', () => {
    expect(huntingGroundsFor(오디움, 274).map((each) => each.name)).toEqual([
      // 차이 0. 둘 다 39마리라 참조표 순서를 지킨다
      '잠긴 문 뒤 실험실 3',
      '잠긴 문 뒤 실험실 4',
      // 차이 0.5. 레벨이 둘인 맵(273·274)이라 차이도 둘의 평균이다
      '잠긴 문 뒤 실험실 2',
      '잠긴 문 뒤 실험실 1', // 차이 1
      // 차이 2. 39·39·34 순으로 마릿수가 가른다(참조표에서는 34 가 먼저였다)
      '볕 드는 실험실 2',
      '볕 드는 실험실 3',
      '볕 드는 실험실 1',
      // 차이 3
      '점령당한 골목 3',
      '점령당한 골목 4',
      '점령당한 골목 1',
      '점령당한 골목 2',
      // 차이 4. 39·39·37·34·34
      '성문으로 가는 길 4',
      '성문으로 가는 길 5',
      '성문으로 가는 길 3',
      '성문으로 가는 길 1',
      '성문으로 가는 길 2',
    ])
  })

  it('캐릭터를 안 고르면 **마릿수 많은 순**이다. 차이가 다 **모름** 이라 동률이다', () => {
    const 차례 = huntingGroundsFor(오디움, null)
    expect(차례.map((each) => each.mobs)).toEqual([...차례.map((each) => each.mobs)].sort((a, b) => b - a))
    // 동률(같은 마릿수)끼리는 참조표 순서를 지킨다. 39마리 일곱이 그 순서다.
    expect(차례.slice(0, 2).map((each) => each.name)).toEqual([
      '성문으로 가는 길 4',
      '성문으로 가는 길 5',
    ])
  })

  it('참조표를 **안 건드린다**. 정렬이 원본 배열을 뒤집으면 다음 호출이 달라진다', () => {
    const 원본 = 오디움.grounds.map((each) => each.name)
    huntingGroundsFor(오디움, 274)
    expect(오디움.grounds.map((each) => each.name)).toEqual(원본)
  })

  it('빠뜨리는 사냥터가 없다. 거르는 것이 아니라 **줄 세우는** 것이다', () => {
    for (const region of huntingRegions()) {
      expect(huntingGroundsFor(region, 260)).toHaveLength(region.grounds.length)
    }
  })

  /**
   * **인기 사냥터는 레벨 차이가 같은 사냥터 사이에서만 앞선다**(사용자 지정 2026-11-12). 레벨 차이보다
   * 앞에 두면 레벨이 먼 인기 사냥터가 가까운 사냥터 위로 올라간다.
   *
   * 참조표 순서는 일부러 거꾸로 적었다. 안정 정렬만으로는 기대한 차례가 나오지 않게 하려는 것이다.
   */
  describe('인기 사냥터', () => {
    const 사냥터 = (key: string, level: number, mobs: number, popular: boolean): HuntingGround => ({
      key,
      name: key,
      force: 0,
      mobs,
      levels: [level],
      popular,
    })
    const 지역: HuntingRegion = {
      key: 'region',
      name: '지역',
      forceType: 'arcane',
      iconAssetId: null,
      core: null,
      grounds: [
        사냥터('먼 곳', 270, 40, false),
        사냥터('먼 인기', 270, 40, true),
        사냥터('가까운 곳', 274, 39, false),
        사냥터('가까운 인기', 274, 34, true),
      ],
    }

    it('레벨 차이가 같으면 마릿수가 적어도 인기 사냥터가 먼저고, 레벨이 먼 인기 사냥터는 가까운 곳을 넘지 않는다', () => {
      expect(huntingGroundsFor(지역, 274).map((each) => each.key)).toEqual(['가까운 인기', '가까운 곳', '먼 인기', '먼 곳'])
    })

    it('캐릭터를 안 고르면 차이가 모두 같아 인기 사냥터가 먼저고, 그 안은 마릿수 순이다', () => {
      expect(huntingGroundsFor(지역, null).map((each) => each.key)).toEqual(['먼 인기', '가까운 인기', '먼 곳', '가까운 곳'])
    })
  })
})

describe('levelGapOf', () => {
  it('레벨이 하나면 그냥 차이다', () => {
    expect(levelGapOf({ key: '', name: '', force: 0, mobs: 0, levels: [270], popular: false }, 274)).toBe(4)
  })

  /**
   * 레벨이 둘이면 **레벨마다 재서 평균**낸다. 메소 계산이 쓰는 그 방식이다.
   * 평균 레벨로 접는 것과는 캐릭터가 두 레벨 **사이**에 있을 때 갈린다(217·219 와 218).
   */
  it('레벨이 둘이면 레벨마다 재서 평균낸다', () => {
    expect(levelGapOf({ key: '', name: '', force: 0, mobs: 0, levels: [273, 274], popular: false }, 274)).toBe(0.5)
    expect(levelGapOf({ key: '', name: '', force: 0, mobs: 0, levels: [217, 219], popular: false }, 218)).toBe(1)
  })
})

describe('findHuntingRegion', () => {
  it('없으면 `null` 이다. 던지지 않는다', () => {
    expect(findHuntingRegion('없는지역')).toBeNull()
  })
})

describe('findHuntingGround', () => {
  it('사냥터 key 하나로 **사냥터와 지역이 함께** 나온다. 기록이 지역을 안 적는 이유다', () => {
    const found = findHuntingGround('tallahart_road_of_night_3')
    expect(found?.region.name).toBe('탈라하트')
    expect(found?.ground).toEqual({ key: 'tallahart_road_of_night_3', name: '밤의 길 3', force: 700, mobs: 40, levels: [294], popular: false })
  })

  it('모르는 key 는 `null` 이다. 그때는 계산기가 안 선다', () => {
    expect(findHuntingGround('removed_ground')).toBeNull()
    expect(findHuntingGround('밤의 길 3')).toBeNull()
  })
})

// 이름만 저장된 옛 사냥 기록을 key 로 옮기는 이관이 쓴다.
describe('findHuntingGroundByName', () => {
  it('옛 기록의 자유 입력 글자는 안 잡힌다', () => {
    expect(findHuntingGroundByName('아무 데나 적은 글자')).toBeNull()
    expect(findHuntingGroundByName('')).toBeNull()
  })
})

describe('지역 아이콘', () => {
  it('지역은 서버가 정한 아이콘 그림 id 를 들고, 아이콘이 없는 지역은 null 이다', () => {
    expect(getHuntingRegionIconUrl(findHuntingRegion('arcs')?.iconAssetId ?? null)).toBe(imageOfPath('maps/icons/Arcs.webp'))

    const 표 = huntingGroundsTable.get()
    huntingGroundsTable.set({
      ...표,
      huntingRegions: 표.huntingRegions.map(({ iconAssetId, ...region }) =>
        region.key === 'burning_cernium' ? region : { ...region, iconAssetId },
      ),
    })
    expect(findHuntingRegion('burning_cernium')?.iconAssetId).toBeNull()
    huntingGroundsTable.set(표)
  })

  it('아이콘이 없는 지역도 지역으로 읽는다', () => {
    const table = parseHuntingGrounds({
      updatedAt: null,
      huntingRegions: [{ id: 'r1', key: 'arcs', name: '호텔 아르크스', forceType: 'authentic', iconAssetId: null }],
      huntingGrounds: [
        { id: 'g1', key: 'arcs_lobby', regionId: 'r1', name: '로비', requiredForce: 30, mobQuantity: 30, isPopular: false },
      ],
      huntingGroundLevels: [{ groundId: 'g1', mobLevel: 265 }],
    })
    expect(table?.huntingRegions).toEqual([{ id: 'r1', key: 'arcs', name: '호텔 아르크스', forceType: 'authentic' }])
  })
})

// 사냥터가 없는 지역을, 레벨 줄이 없는 사냥터를 가리키면 그 사냥터는 목록 어디에도 설 자리가 없다.
describe('다른 줄을 가리키는 칸', () => {
  const 표 = {
    updatedAt: null,
    huntingRegions: [{ id: 'r1', key: 'arcs', name: '호텔 아르크스', forceType: 'authentic' }],
    huntingGrounds: [
      { id: 'g1', key: 'arcs_lobby', regionId: 'r1', name: '로비', requiredForce: 30, mobQuantity: 30, isPopular: false },
    ],
    huntingGroundLevels: [{ groundId: 'g1', mobLevel: 265 }],
  }

  it('이 칸에 없는 지역 · 사냥터를 가리키면 표 전체를 버린다', () => {
    expect(parseHuntingGrounds(표)).not.toBeNull()
    expect(parseHuntingGrounds({ ...표, huntingGrounds: [{ ...표.huntingGrounds[0], regionId: 'nope' }] })).toBeNull()
    expect(parseHuntingGrounds({ ...표, huntingGroundLevels: [{ groundId: 'nope', mobLevel: 265 }] })).toBeNull()
  })
})

describe('지역의 코어', () => {
  let restore = (): void => {}
  afterEach(() => restore())

  const 코어들 = (level: number | null): string[] => huntCoresForLevel(level).map((core) => core.itemId)

  it('지역의 코어에 아이템 표의 key · 이름 · 그림이 붙는다. 새 지역도 표에 줄만 있으면 된다', () => {
    restore = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
    expect(findHuntingRegion('ultima_polis')?.core).toEqual({
      itemId: ULTIMA_CORE.id,
      key: ULTIMA_CORE.key,
      name: ULTIMA_CORE.name,
      iconAssetId: ULTIMA_CORE.iconAssetId,
    })
    expect(findHuntingGround('next_region_ground')?.region.core?.name).toBe(NEXT_CORE.name)
    expect(findHuntCore(NEXT_CORE.id)?.key).toBe(NEXT_CORE.key)
    expect(findHuntingRegion('geardrak')?.core).toBeNull()
  })

  // 아이템 표와 지역 표는 따로 갱신된다. 이름을 모르는 코어를 세우면 빈 칸이 선다.
  it('아이템 표에 없는 아이템을 가리키면 코어가 없는 지역이다', () => {
    restore = seedCoreRegions([ULTIMA_POLIS])
    itemsTable.set({ ...itemsTable.get(), items: itemsTable.get().items.filter((item) => item.id !== ULTIMA_CORE.id) })
    expect(findHuntingRegion('ultima_polis')?.core).toBeNull()
    expect(코어들(300)).toEqual([])
    expect(findHuntCore(ULTIMA_CORE.id)).toBeNull()
  })

  /** 직접 입력은 지역을 고르지 않는다. 지역에 들어갈 수 있는지는 목록의 위 끝과 같은 기준이다. */
  it('캐릭터가 들어갈 수 있는 지역의 코어만 낮은 지역부터 낸다. 표의 차례와 관계없다', () => {
    restore = seedCoreRegions([NEXT_REGION, ULTIMA_POLIS])
    expect(코어들(299)).toEqual([])
    expect(코어들(300)).toEqual([ULTIMA_CORE.id])
    expect(코어들(305)).toEqual([ULTIMA_CORE.id, NEXT_CORE.id])
    expect(코어들(null)).toEqual([])
  })

  it('두 지역이 같은 코어를 떨어뜨리면 한 번만 낸다', () => {
    restore = seedCoreRegions([ULTIMA_POLIS, { ...NEXT_REGION, core: ULTIMA_CORE }])
    expect(코어들(305)).toEqual([ULTIMA_CORE.id])
  })

  it('표는 `coreItemId` 가 비었거나 없는 지역도 받고, 글자가 아니면 버린다', () => {
    const { huntingRegions: rows, ...rest } = huntingGroundsTable.get()
    const withCore = (coreItemId: unknown) =>
      parseHuntingGrounds({ ...rest, huntingRegions: rows.map((row) => ({ ...row, coreItemId })) })
    expect(withCore(null)?.huntingRegions[0]).not.toHaveProperty('coreItemId')
    expect(withCore('i-core')?.huntingRegions[0]?.coreItemId).toBe('i-core')
    expect(withCore(3)).toBeNull()
  })
})
