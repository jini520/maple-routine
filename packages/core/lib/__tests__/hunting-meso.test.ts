import {
  MESO_BOOSTS,
  appliedMesoRatePercent,
  boostMultiplierOf,
  MINUTES_PER_SOJAE,
  MISSED_MOB_OPTIONS,
  boostPercentOf,
  efficiencyPercentOf,
  huntingMesoOf,
  fragmentSaleFeeOf,
  huntTotalOf,
  huntingTotalOf,
  levelPenaltyPercent,
  handsMesoOf,
} from '../cashbook/hunting-meso'
import { mesoBoostIconOf } from '../assets/asset-lookup'

/** 사용자가 준 예시의 맵. 밤의 길 3(탈라하트, 40마리, lv.294). */
const NIGHT_ROAD_3 = { key: 'tallahart_road_of_night_3', name: '밤의 길 3', force: 700, mobs: 40, levels: [294], popular: false } as const
/** 레벨이 둘인 맵. 풍화된 기쁨과 분노의 땅(소멸의 여로). */
const TWO_LEVEL_MAP = { key: 'road_of_vanishing_weathered_land_of_joy_and_anger', name: '풍화된 기쁨과 분노의 땅', force: 30, mobs: 29, levels: [200, 201], popular: false } as const

/** 34마리 맵. 반올림이 실제로 일어나는 자리다(33/34 = 97.06%). */
const ODIUM_1 = { key: 'odium_road_to_castle_gate_1', name: '성문으로 가는 길 1', force: 130, mobs: 34, levels: [270], popular: false } as const

/** 몬스터가 낮은 쪽 표가 바뀐 게임 패치의 전날과 당일. */
const BEFORE_PATCH = '2026-11-18'
const PATCH_DAY = '2026-11-19'

const BASE = {
  characterLevel: null,
  missedMobs: 0,
  boostPercent: 0,
  boostMultiplier: 1,
  sojae: 2,
  earnedOn: BEFORE_PATCH,
} as const

describe('levelPenaltyPercent', () => {
  it('패치 전에는 레벨 차이가 10 이하면 페널티가 없다. 방향 무관', () => {
    expect(levelPenaltyPercent(200, 200, BEFORE_PATCH)).toBe(0)
    expect(levelPenaltyPercent(200, 210, BEFORE_PATCH)).toBe(0)
    expect(levelPenaltyPercent(210, 200, BEFORE_PATCH)).toBe(0)
  })

  describe('몬스터가 높을 때. 11부터 -3%씩, 21부터 -5%씩', () => {
    it.each([
      [11, 3],
      [15, 15],
      [20, 30],
      [21, 35],
      [34, 100],
    ])('차이 %i → -%i%%', (diff, percent) => {
      expect(levelPenaltyPercent(200, 200 + diff, BEFORE_PATCH)).toBe(percent)
    })

    it('34 를 넘으면 -100% 에 머문다. 표 밖으로 안 넘어간다', () => {
      expect(levelPenaltyPercent(200, 235, BEFORE_PATCH)).toBe(100)
      expect(levelPenaltyPercent(200, 300, BEFORE_PATCH)).toBe(100)
    })

    it('패치는 이 표를 바꾸지 않았다. 어느 날짜든 값이 같다', () => {
      for (let diff = 0; diff <= 40; diff += 1) {
        expect(levelPenaltyPercent(200, 200 + diff, PATCH_DAY)).toBe(levelPenaltyPercent(200, 200 + diff, BEFORE_PATCH))
      }
    })
  })

  describe('몬스터가 낮을 때, 패치 전 날짜. 11부터 -2%씩, 21부터 고르지 않은 표', () => {
    it.each([
      [11, 2],
      [20, 20],
      [21, 25],
      [22, 31],
      [23, 38],
      [24, 46],
      [25, 55],
      [26, 65],
      [27, 76],
      // 여기서 감소폭이 -11 → -8 로 **내려간다**. 규칙이 아니라 게임의 표가 그렇다.
      [28, 84],
      [29, 97],
      [30, 100],
    ])('차이 %i → -%i%%', (diff, percent) => {
      expect(levelPenaltyPercent(200 + diff, 200, BEFORE_PATCH)).toBe(percent)
    })

    it('30 을 넘으면 -100% 에 머문다', () => {
      expect(levelPenaltyPercent(240, 200, BEFORE_PATCH)).toBe(100)
    })
  })

  describe('몬스터가 낮을 때, 2026-11-19 부터. 6에서 -50%, 그 뒤 1마다 -10%씩', () => {
    it.each([
      [5, 0],
      [6, 50],
      [7, 60],
      [8, 70],
      [9, 80],
      [10, 90],
      [11, 100],
    ])('차이 %i → -%i%%', (diff, percent) => {
      expect(levelPenaltyPercent(200 + diff, 200, PATCH_DAY)).toBe(percent)
    })

    it('11 을 넘으면 -100% 에 머문다', () => {
      expect(levelPenaltyPercent(230, 200, PATCH_DAY)).toBe(100)
      expect(levelPenaltyPercent(300, 200, PATCH_DAY)).toBe(100)
    })
  })

  /**
   * 기록 날짜로 표를 고른다. 패치 전의 사냥은 옛 표대로 메소를 받았으므로 옛 기록을 다시 열어도
   * 그때의 표로 세야 한다.
   */
  it('패치 당일부터 새 표다. 전날의 기록은 옛 표로 센다', () => {
    expect(levelPenaltyPercent(208, 200, BEFORE_PATCH)).toBe(0)
    expect(levelPenaltyPercent(208, 200, PATCH_DAY)).toBe(70)
    expect(levelPenaltyPercent(208, 200, '2027-01-01')).toBe(70)
  })

  describe('305 레벨 이상은 2026-12-17 부터 304 로 잰다', () => {
    it('304 레벨 몬스터의 메소가 깎이지 않는다', () => {
      expect(levelPenaltyPercent(310, 304, '2026-12-17')).toBe(0)
      // 304 와의 차이 9. 새 표의 -80% 다
      expect(levelPenaltyPercent(310, 295, '2026-12-17')).toBe(80)
    })

    it('그 앞 날짜의 기록은 실제 레벨로 잰다', () => {
      expect(levelPenaltyPercent(310, 304, '2026-12-16')).toBe(50)
    })
  })

  it('세 표 모두 **정확히 -100% 에서 끝난다**. 옮겨 적다 틀리면 여기서 잡힌다', () => {
    expect(levelPenaltyPercent(200, 234, BEFORE_PATCH)).toBe(100)
    expect(levelPenaltyPercent(200, 233, BEFORE_PATCH)).toBe(95)
    expect(levelPenaltyPercent(230, 200, BEFORE_PATCH)).toBe(100)
    expect(levelPenaltyPercent(229, 200, BEFORE_PATCH)).toBe(97)
    expect(levelPenaltyPercent(211, 200, PATCH_DAY)).toBe(100)
    expect(levelPenaltyPercent(210, 200, PATCH_DAY)).toBe(90)
  })
})

describe('huntingMesoOf', () => {
  it('사용자가 준 예시를 그대로 낸다. 290레벨 40마리 1시간 = 41,760,000', () => {
    const meso = huntingMesoOf({
      ...BASE,
      ground: { key: 'fake', name: '가상', force: 0, mobs: 40, levels: [290], popular: false },
    })
    expect(meso).toBe(41_760_000)
  })

  it('소재는 30분이다. 하나면 절반이고 넷이면 두 배다', () => {
    const one = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, sojae: 1 })
    const two = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, sojae: 2 })
    const four = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, sojae: 4 })
    expect(MINUTES_PER_SOJAE).toBe(30)
    expect(two).toBe(one * 2)
    expect(four).toBe(two * 2)
  })

  it('놓친 마릿수만큼 덜 잡는다. 40마리에서 둘을 놓치면 38/40 이다', () => {
    const full = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    const missedTwo = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, missedMobs: 2 })
    expect(missedTwo).toBe(Math.floor((full * 38) / 40))
  })

  /**
   * **반올림은 라벨에만** 한다. 34마리에서 하나를 놓치면 세그먼트는 97%로
   * 적히지만 곱하는 것은 33/34(=97.06%)다. 33마리를 잡았다 가 실제로 일어난 일이라, 표시하려고
   * 자른 값으로 돈을 세면 세그먼트 글자가 계산을 끌고 다니게 된다.
   */
  it('반올림한 퍼센트가 아니라 **실제 분수**로 곱한다', () => {
    const meso = huntingMesoOf({ ...BASE, ground: ODIUM_1, missedMobs: 1, sojae: 1 })
    const base = 270 * 7.5 * 34 * 8 * 30

    expect(efficiencyPercentOf(34, 1)).toBe(97) // 라벨은 97%
    expect(meso).toBe((base * 33) / 34) // 셈은 33/34
    expect(meso).not.toBe(Math.floor(base * 0.97))
  })

  /**
   * **재획비만 통 밖이다**.
   *
   *   (기본 100% + 템메획 + 유니온의 부 + 어빌/유니온/스킬) × 재획비(1.2배)
   *
   * 둘을 한 통에 넣으면 ×1.7 이 되는데, 재획비는 **합산 결과 전체에** 곱하는
   * 것이라 유니온의 부만 켠 150% 에 1.2 가 걸려 **×1.8** 이 된다.
   */
  it('유니온의 부는 통 안, 재획비는 통 밖이다. 둘 다 켜면 ×1.8', () => {
    const base = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    const both = huntingMesoOf({
      ...BASE,
      ground: NIGHT_ROAD_3,
      boostPercent: 50,
      boostMultiplier: 1.2,
    })
    expect(both).toBe(Math.floor(base * 1.5 * 1.2))
    // 둘을 한 통에 넣었을 때의 값이다. 정정으로 갈렸다.
    expect(both).not.toBe(Math.floor(base * 1.7))
  })

  it('가산끼리는 여전히 합연산이다. 메획과 유니온의 부가 한 통이다', () => {
    const base = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    // 메획 149 + 유니온의 부 50 = 199 → (1 + 1.99) = ×2.99
    const additive = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, boostPercent: 199 })
    expect(additive).toBe(Math.floor(base * 2.99))
  })

  it('재획비는 **합산 결과 전체에** 곱한다. 메획 149 + 유니온의 부 50 이면 ×3.588', () => {
    const base = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    const all = huntingMesoOf({
      ...BASE,
      ground: NIGHT_ROAD_3,
      boostPercent: 199,
      boostMultiplier: 1.2,
    })
    expect(all).toBe(Math.floor(base * 2.99 * 1.2))
    // 재획비를 통에 넣었을 때의 값(×3.19) 과 다르다.
    expect(all).not.toBe(Math.floor(base * 3.19))
  })

  it('캐릭터 레벨을 모르면 페널티가 없다. 고르개가 `선택 안함` 인 상태다', () => {
    const unknown = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: null })
    const same = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 294 })
    expect(unknown).toBe(same)
  })

  it('레벨 차이가 벌어지면 그만큼 깎인다', () => {
    const even = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 294 })
    // 캐릭터 274· 몬스터 294 → 몬스터가 20 높다 → -30%
    const under = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 274 })
    expect(under).toBe(Math.floor(even * 0.7))
  })

  it('페널티가 -100% 면 0 이다', () => {
    expect(
      huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 260 }),
    ).toBe(0)
  })

  it('레벨이 둘인 맵은 **레벨마다 재서 평균**낸다. 페널티가 레벨마다 다르기 때문이다', () => {
    // 캐릭터 221· 몬스터 200/201 → 차이 21(-25%) 과 20(-20%). 평균 레벨 200.5 로 접으면
    // 차이가 20.5 가 되어 정수 표에 안 들어간다.
    const characterLevel = 221
    const perMinute = TWO_LEVEL_MAP.mobs * 8
    const minutes = 2 * 30
    const at200 = 200 * 7.5 * perMinute * minutes * 0.75
    const at201 = 201 * 7.5 * perMinute * minutes * 0.8
    expect(
      huntingMesoOf({ ...BASE, ground: TWO_LEVEL_MAP, characterLevel }),
    ).toBe(Math.floor((at200 + at201) / 2))
  })

  it('기록 날짜의 표로 센다. 패치 뒤 날짜에 캐릭터가 6 높으면 절반이다', () => {
    const even = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 294 })
    // 캐릭터 300· 몬스터 294 → 몬스터가 6 낮다. 옛 표는 0%, 새 표는 -50%.
    const before = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 300 })
    const after = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3, characterLevel: 300, earnedOn: PATCH_DAY })
    expect(before).toBe(even)
    expect(after).toBe(Math.floor(even * 0.5))
  })

  it('레벨이 둘인 맵도 레벨마다 기록 날짜의 표로 잰다', () => {
    // 캐릭터 206· 몬스터 200/201 → 차이 6(-50%) 과 5(0%).
    const perMinute = TWO_LEVEL_MAP.mobs * 8
    const minutes = 2 * 30
    const at200 = 200 * 7.5 * perMinute * minutes * 0.5
    const at201 = 201 * 7.5 * perMinute * minutes
    expect(
      huntingMesoOf({ ...BASE, ground: TWO_LEVEL_MAP, characterLevel: 206, earnedOn: PATCH_DAY }),
    ).toBe(Math.floor((at200 + at201) / 2))
  })

  it('레벨이 하나인 맵은 평균을 내도 곱셈 그대로다', () => {
    const perMinute = NIGHT_ROAD_3.mobs * 8
    expect(huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })).toBe(
      Math.floor(294 * 7.5 * perMinute * 60),
    )
  })

  it('**언제나 정수**를 낸다. 메소에 소수점은 없다', () => {
    // 레벨 계수 7.5 와 레벨별 평균이 소수를 만들 수 있는 자리다. 실제 값으로는 8젠·30분이 늘
    // 걷어 가지만(그래서 이 단언이 통과한다) 내림은 그 사실에 기대지 않는다.
    for (const missedMobs of MISSED_MOB_OPTIONS) {
      // 메획이 든 통도 훑는다. 149 처럼 큰 값이 실제로 들어온다.
      for (const boostPercent of [0, 20, 50, 70, 149, 199]) {
        // 통 밖의 배율 축. 1.2 가 소수를 새로 만든다.
        for (const boostMultiplier of [1, 1.2]) {
          for (const characterLevel of [null, 200, 207, 221, 294]) {
            for (const ground of [NIGHT_ROAD_3, TWO_LEVEL_MAP, ODIUM_1]) {
              // 두 표가 깎는 몫이 달라 소수가 생기는 자리가 다르다.
              for (const earnedOn of [BEFORE_PATCH, PATCH_DAY]) {
                const meso = huntingMesoOf({
                  ground,
                  characterLevel,
                  missedMobs,
                  boostPercent,
                  boostMultiplier,
                  sojae: 3,
                  earnedOn,
                })
                expect(Number.isInteger(meso)).toBe(true)
                expect(meso).toBeGreaterThanOrEqual(0)
              }
            }
          }
        }
      }
    }
  })
})

describe('huntingTotalOf', () => {
  it('합계는 **메소 + 조각 × 개당 가격**이다', () => {
    const meso = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    expect(
      huntingTotalOf({ ...BASE, ground: NIGHT_ROAD_3, fragments: 12, fragmentPrice: 8_000_000 }),
    ).toBe(meso + 96_000_000)
  })

  it('조각을 안 넣으면 메소뿐이다', () => {
    const meso = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    expect(
      huntingTotalOf({ ...BASE, ground: NIGHT_ROAD_3, fragments: 0, fragmentPrice: 8_000_000 }),
    ).toBe(meso)
  })

  it('사냥터를 아직 안 골랐으면 조각 값만 선다. 계산기가 반쯤 찬 상태다', () => {
    expect(
      huntingTotalOf({ ...BASE, ground: null, fragments: 3, fragmentPrice: 1_000_000 }),
    ).toBe(3_000_000)
  })

  it('조각 가격을 안 적었으면(null) 조각 값이 빠지고 메소뿐이다', () => {
    const meso = huntingMesoOf({ ...BASE, ground: NIGHT_ROAD_3 })
    expect(huntingTotalOf({ ...BASE, ground: NIGHT_ROAD_3, fragments: 12, fragmentPrice: null })).toBe(meso)
  })
})

/** 수동 폼은 획득 메소를 사람이 친다. 메소의 출처만 다르고 조각을 더하는 식은 계산기와 같다. */
describe('huntTotalOf: 두 사냥 폼이 같은 식을 쓴다', () => {

  it('가격을 안 적었으면 친 메소뿐이다. 조각 개수는 합계에 안 든다', () => {
    expect(huntTotalOf(500_000_000, { fragments: 10, fragmentPrice: null })).toBe(500_000_000)
  })

  it('가격 0 은 적은 값이다. 조각 값이 0 이라 친 메소와 같다', () => {
    expect(huntTotalOf(500_000_000, { fragments: 10, fragmentPrice: 0 })).toBe(500_000_000)
  })
})

// 조각을 그 자리에서 판 것이라 조각 몫에만 경매장 수수료가 붙는다.
describe('fragmentSaleFeeOf: 조각 몫의 판매 수수료', () => {
  it('조각 × 개당 가격에서 뗀 몫이다. 수수료 쪽을 내림한다', () => {
    expect(fragmentSaleFeeOf({ fragments: 10, fragmentPrice: 7_000_000 }, 3)).toBe(2_100_000)
    expect(fragmentSaleFeeOf({ fragments: 3, fragmentPrice: 333 }, 3)).toBe(29)
  })

  it('가격을 안 적었거나 요율이 없으면 0 이다', () => {
    expect(fragmentSaleFeeOf({ fragments: 10, fragmentPrice: null }, 3)).toBe(0)
    expect(fragmentSaleFeeOf({ fragments: 10, fragmentPrice: 7_000_000 }, null)).toBe(0)
  })
})

describe('boostPercentOf: 통 **안**의 것만 더한다', () => {
  it('가산 아이템의 %를 더한다', () => {
    expect(boostPercentOf([], 3)).toBe(0)
    expect(boostPercentOf(['union'], 3)).toBe(50)
    expect(boostPercentOf(['union', 'potion'], 3)).toBe(50)
  })

  it('재획비는 여기 안 든다. 통 밖에서 곱한다', () => {
    expect(boostPercentOf(['potion'], 3)).toBe(0)
  })

  it('모르는 id 는 0 으로 친다. 옛 기록이 지운 아이템을 들고 있을 수 있다', () => {
    expect(boostPercentOf(['union', 'gone'], 3)).toBe(50)
  })
})

/**
 * 유니온의 부는 1 · 2 · 3단계가 10 · 20 · 30분 간다(사용자 제공). 1소재(30분)마다 하나를 쓰므로 사냥 전체로
 * 보면 +50% × (단계 분 ÷ 30) 이 통 안에 든다.
 */
describe('boostPercentOf: 유니온의 부 단계', () => {
  it('단계 분 ÷ 30 만큼 +50% 가 든다', () => {
    expect(boostPercentOf(['union'], 3)).toBe(50)
    expect(boostPercentOf(['union'], 2)).toBeCloseTo(100 / 3)
    expect(boostPercentOf(['union'], 1)).toBeCloseTo(50 / 3)
  })

  it('유니온의 부를 안 켰으면 단계는 아무 일도 안 한다', () => {
    expect(boostPercentOf(['potion'], 1)).toBe(0)
  })
})

describe('boostMultiplierOf: 통 **밖**의 것만 곱한다', () => {
  it('아무것도 안 켜면 1 이다. 곱해도 값이 안 변한다', () => {
    expect(boostMultiplierOf([])).toBe(1)
    expect(boostMultiplierOf(['union'])).toBe(1)
  })

  it('모르는 id 는 1 로 친다', () => {
    expect(boostMultiplierOf(['gone'])).toBe(1)
  })
})

describe('appliedMesoRatePercent: 화면에 적히는 증가량', () => {

  it('곱셈은 **기본 100% 를 포함해** 걸린다. 재획비만 켜면 198%', () => {
    // (100 + 149) × 1.2 = 298.8 → 298 − 100
    expect(appliedMesoRatePercent(149, 1.2)).toBe(198)
  })

  it('둘 다 켜면 258% 다. (100+149+50)×1.2 = 358.8', () => {
    expect(appliedMesoRatePercent(199, 1.2)).toBe(258)
  })

  it('**소수점은 버린다**. 반올림이 아니다', () => {
    // 358.8 은 259 로 오르지 않는다.
    expect(appliedMesoRatePercent(199, 1.2)).toBe(258)
    // (100+0)×1.2 = 120 → 20 (딱 떨어지는 자리)
    expect(appliedMesoRatePercent(0, 1.2)).toBe(20)
  })

  it('부동소수가 1 을 깎지 않는다. 가산 전 구간을 훑는다', () => {
    for (let boostPercent = 0; boostPercent <= 400; boostPercent += 1) {
      // 정수 연산으로 낸 참값과 같아야 한다.
      const exact = Math.floor(((100 + boostPercent) * 12) / 10) - 100
      expect(appliedMesoRatePercent(boostPercent, 1.2)).toBe(exact)
    }
  })
})

describe('efficiencyPercentOf', () => {

  /**
   * 효율은 **맵마다 다르다**. 40마리에서 하나를
   * 놓치는 것과 22마리에서 하나를 놓치는 것은 같은 손해가 아니다.
   */
  it.each([
    [40, [100, 98, 95, 93, 90]],
    [34, [100, 97, 94, 91, 88]],
    [22, [100, 95, 91, 86, 82]],
    [22, [100, 95, 91, 86, 82]],
  ])('%i마리 맵의 조각 다섯', (mobs, expected) => {
    expect(MISSED_MOB_OPTIONS.map((missed) => efficiencyPercentOf(mobs, missed))).toEqual(expected)
  })

  it('**소수 첫째자리에서 반올림**한다. 라벨은 언제나 정수다', () => {
    expect(efficiencyPercentOf(40, 1)).toBe(98) // 97.5 → 98
    expect(efficiencyPercentOf(34, 2)).toBe(94) // 94.12 → 94
    expect(efficiencyPercentOf(22, 2)).toBe(91) // 90.91 → 91
  })
})

describe('표', () => {

  // 칩이 **글자가 아니라 그림**이라 그림을 못 찾으면 칩이 빈 채로 뜬다.
  it('버프마다 그림을 찾는다. 못 찾으면 칩이 조용히 빈다', () => {
    for (const boost of MESO_BOOSTS) {
      expect([boost.id, mesoBoostIconOf(boost.id)]).not.toContain(null)
    }
  })

})

describe('handsMesoOf: 몬스터파크 핸즈', () => {
  // 사용자가 준 값이다. 1분에 310마리, 핸즈 혜택 50% 는 캐릭터 메획에 더한다. 280 × 7.5 × 310 × 60 × 4 × 2.76.
  // 2.76 을 소수로 곱하면 431,222,399 로 떨어진다. 정수로 세어야 손으로 센 값과 맞는다.
  it('레벨 × 7.5 × 310마리 × 분 × (1 + (메획 + 50) ÷ 100) 이고 내림은 맨 끝에 한 번이다', () => {
    expect(handsMesoOf({ characterLevel: 280, hours: 4, mesoRatePercent: 126, earnedOn: '2026-12-21' })).toBe(431_222_400)
  })

  it('필드 레벨이 캐릭터 레벨을 따라 레벨 차이 페널티가 없다', () => {
    const at = (characterLevel: number) => handsMesoOf({ characterLevel, hours: 1, mesoRatePercent: 0, earnedOn: '2026-12-21' })
    expect(at(260)).toBe(260 * 7.5 * 310 * 60 * 1.5)
    expect(at(200)).toBe(200 * 7.5 * 310 * 60 * 1.5)
  })

  it('305 레벨 이상은 2026-12-17 부터 304 로 재고, 그 앞 날짜는 실제 레벨로 잰다', () => {
    const at = (characterLevel: number, earnedOn: string) => handsMesoOf({ characterLevel, hours: 1, mesoRatePercent: 0, earnedOn })
    expect(at(310, '2026-12-17')).toBe(at(304, '2026-12-17'))
    expect(at(310, '2026-12-16')).toBe(310 * 7.5 * 310 * 60 * 1.5)
  })

  it('캐릭터를 안 골라 레벨을 모르면 0 이다', () => {
    expect(handsMesoOf({ characterLevel: null, hours: 3, mesoRatePercent: 200, earnedOn: '2026-12-21' })).toBe(0)
  })

  it('언제나 정수다', () => {
    for (const level of [201, 255, 283, 299, 304]) {
      for (const mesoRatePercent of [0, 33, 149, 187, 261]) {
        expect(Number.isInteger(handsMesoOf({ characterLevel: level, hours: 7, mesoRatePercent, earnedOn: '2026-12-21' }))).toBe(true)
      }
    }
  })
})
