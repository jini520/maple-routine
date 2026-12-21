/**
 * 사냥 메소 계산. 어디서·얼마나·무슨 버프로를 주면 메소를 내는 순수 함수 둘.
 *
 * ⚠️ **수치는 전부 사용자가 준 것이다.** 젠 주기(분당 8회) · 메소 계수(몬스터 레벨 × 7.5) · 레벨
 * 차이 페널티 표 셋 · 아이템 증가율 둘. 하나도 추정하지 않았다. 맵마다 다른 값은
 * `hunting-grounds.json` 이고 여기 있는 것은 게임 전체의 규칙이라 코드에 산다.
 *
 * ```
 * 잡는 마릿수    = 맵 마릿수 − 놓친 마릿수
 * 분당 기본 메소 = 몬스터 레벨 × 7.5 × (잡는 마릿수 × 8)
 * 메소 = floor( 분당 기본 메소 × (소재 × 30) × 레벨 페널티 × (1 + 가산 %합) × 곱셈 배율 )
 * ```
 *
 * 지키는 것 셋.
 *
 * ① **효율은 곱하는 값이 아니라 마릿수에 들어간다.** 고르는 것이 퍼센트가 아니라 몇 마리를 놓치나다.
 * ② **아이템 둘이 거는 자리가 다르다.** 유니온의 부(+50%)는 합산 통 안이고 재물 획득의 비약(1.2배)은
 *    그 결과 전체에 곱한다. 둘 다 켜면 ×1.8 이지 ×1.7 이 아니다.
 * ③ **내림은 맨 끝에 한 번**이다. 단계마다 자르면 어느 단계에서 잘랐느냐로 값이 갈리고, 그 차이를
 *    사용자가 되짚을 방법이 없다.
 */
import type { HuntingGround } from '../../types/hunting-grounds'
import { netProceedsMeso, type FeePercent } from './item-split'

/** 젠 주기. 분당 8회(사용자 제공). 40마리 맵의 1분은 320마리다. */
export const SPAWNS_PER_MINUTE = 8

/** 통상 획득 메소 = 몬스터 레벨 × 7.5(사용자 제공). */
export const MESO_PER_MONSTER_LEVEL = 7.5

/**
 * 소재 한 개가 도는 시간.
 *
 * 소형 재물 획득의 비약을 줄인 메이플 용어이고 30분이다. 사용자가 실제로 세는 단위가 그것이라
 * 분이나 시간으로 묻지 않는다.
 */
export const MINUTES_PER_SOJAE = 30

/**
 * 사냥 효율 조각 다섯. 고르는 것은 몇 마리를 놓치는지다.
 *
 * 고정 퍼센트(100·95·90·85·80)는 맵을 모르는 값이다. 40마리에서 하나를 놓치는 것(97.5%)과
 * 22마리에서 하나를 놓치는 것(95.5%)은 같은 손해가 아니다. 그래서 고르는 축을 마릿수로 내리고
 * 퍼센트는 맵이 정하는 라벨로 만들었다(`efficiencyPercentOf`).
 *
 * 0 이 첫 조각이고 기본값이다. 다 잡는 것이 기준이다.
 */
export const MISSED_MOB_OPTIONS = [0, 1, 2, 3, 4] as const

export type MissedMobs = (typeof MISSED_MOB_OPTIONS)[number]

/**
 * 세그먼트에 적히는 라벨(%). `(마릿수 − 놓침) / 마릿수` 를 소수 첫째자리에서 반올림한다.
 * 언제나 정수다.
 *
 * 셈에는 이 값을 안 쓴다. 곱하는 것은 반올림 전의 분수이고 여기서 자른 값은 화면에만 산다.
 * 표시하려고 자른 숫자가 돈을 세면 라벨이 계산을 끌고 다니게 된다.
 *
 * 이 데이터의 마릿수는 22~40 이라 조각 다섯이 어느 맵에서도 안 겹친다. 겹치면
 * 세그먼트가 어느 조각을 고른 것인지 못 가린다. 그 사실은 `data/__tests__` 가 지킨다.
 */
export function efficiencyPercentOf(mobs: number, missedMobs: number): number {
  return Math.round((killedMobsOf(mobs, missedMobs) / mobs) * 100)
}

/** 실제로 잡는 마릿수. 사냥터 요약 줄이 이 숫자를 적는다. */
export function killedMobsOf(mobs: number, missedMobs: number): number {
  return Math.max(0, mobs - missedMobs)
}

/**
 * 메소 획득률 증가 아이템.
 *
 * `kind` 가 곧 계산식에서의 자리다.
 *
 * - `additive`. 합산 통 안. 캐릭터 메획과 같은 자리라 더해서 한 번 곱한다.
 * - `multiplier`. 통 밖. 합산이 끝난 값 전체에 곱한다(재획비 1.2배).
 *
 * 재획비는 합산 결과에 곱하는 것이라 둘 다 합연산으로 두면 안 된다. 유니온의 부만 켠 150% 에
 * 1.2 가 걸려 ×1.8 이 된다.
 *
 * `id` 는 기록에 글자로 박히므로(`hunt_boosts`) 이름을 바꿔도 id 는 안 바꾼다. 바꾸면 그전
 * 기록이 어느 아이템도 안 가리키게 된다. `kind` 를 바꾸는 것은 값을 바꾸는 일이라 그전 기록의
 * 금액과 갈린다.
 *
 * 배열 차례가 사냥 시트 소비 줄의 체크박스 차례다(비약 먼저, 사용자 지정 2026-09-29).
 */
export const MESO_BOOSTS = [
  {
    id: 'potion',
    label: '소형 재물 획득의 비약',
    percent: 20,
    kind: 'multiplier',
  },
  { id: 'union', label: '유니온의 부', percent: 50, kind: 'additive' },
] as const

export type MesoBoostId = (typeof MESO_BOOSTS)[number]['id']

/** 유니온의 부 단계별 지속시간(분). 증가율은 세 단계 모두 +50% 다(사용자 제공). */
export const UNION_TIER_MINUTES = { 1: 10, 2: 20, 3: 30 } as const

export type UnionTier = keyof typeof UNION_TIER_MINUTES

export const UNION_TIERS: readonly UnionTier[] = [1, 2, 3]

/**
 * 몬스터가 낮은 쪽 페널티 표가 바뀐 게임 패치 날짜(사용자 제공). 이 날짜와 그 뒤의 기록이 새 표다.
 *
 * 패치 전의 사냥은 옛 표대로 메소를 받았다. 날짜로 가르지 않으면 옛 기록을 수정으로 열어 저장할 때 새 표로
 * 다시 세어져 금액이 줄어든다.
 */
export const LEVEL_PENALTY_PATCHED_ON = '2026-11-19'

/** 게임이 305 레벨 이상의 레벨 차이를 304 레벨로 재기 시작한 패치 날짜. 이 날짜와 그 뒤의 기록에만 쓴다. */
const LEVEL_CAPPED_ON = '2026-12-17'
const LEVEL_CAP = 304

/**
 * 몬스터와의 레벨 차이를 잴 때 쓰는 캐릭터 레벨. 사냥터에 들어갈 수 있는지는 실제 레벨로 본다.
 *
 * @param earnedOn 기록 날짜(KST `YYYY-MM-DD`)
 * @example penaltyLevelOn(310, '2026-12-17') // 304
 */
export function penaltyLevelOn(characterLevel: number, earnedOn: string): number {
  return earnedOn < LEVEL_CAPPED_ON ? characterLevel : Math.min(characterLevel, LEVEL_CAP)
}

/**
 * 레벨 차이 페널티 표 하나. `freeDiff` 까지는 0% 이고 그 뒤의 감소폭이 `steps` 다.
 * 배열 자리가 곧 차이다(`[0]` = 차이 `freeDiff + 1`).
 *
 * 세 표 모두 **정확히 -100% 에서 끝난다**. 옮겨 적다 틀리면 테스트가 거기서 잡는다.
 */
interface PenaltyTable {
  freeDiff: number
  steps: readonly number[]
}

/** 몬스터가 높을 때. 패치가 바꾸지 않았다. */
const PENALTY_MONSTER_HIGHER: PenaltyTable = {
  freeDiff: 10,
  steps: [
    // 차이 11~20. -3%씩
    3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
    // 차이 21~34. -5%씩
    5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
  ],
}

/**
 * 몬스터가 낮을 때, 패치 전 날짜. **규칙으로 접히지 않는다**. …-11 다음이 -8, 그다음이 -13, -3 이다.
 * 게임의 표가 그런 것이라 배열이 곧 사실이다.
 */
const PENALTY_MONSTER_LOWER_BEFORE_PATCH: PenaltyTable = {
  freeDiff: 10,
  steps: [
    // 차이 11~20. -2%씩
    2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
    // 차이 21~30. 고르지 않다. 규칙이 아니라 표다.
    5, 6, 7, 8, 9, 10, 11, 8, 13, 3,
  ],
}

/** 몬스터가 낮을 때, 패치 날짜부터. 차이 6 에서 -50%, 그 뒤 1 마다 -10%씩. */
const PENALTY_MONSTER_LOWER: PenaltyTable = {
  freeDiff: 5,
  steps: [50, 10, 10, 10, 10, 10],
}

/**
 * 레벨 차이가 깎는 몫(%). 0 이면 안 깎이고 100 이면 아무것도 안 나온다.
 *
 * 표 밖은 **-100% 에 머문다**. 배열을 넘어가면 `undefined` 가 더해져 `NaN` 이 되므로 길이로 먼저 자른다.
 *
 * @param earnedOn 기록 날짜(KST `YYYY-MM-DD`). 몬스터가 낮은 쪽의 표와 캐릭터 레벨의 상한을 고른다
 */
export function levelPenaltyPercent(characterLevel: number, monsterLevel: number, earnedOn: string): number {
  const level = penaltyLevelOn(characterLevel, earnedOn)
  const diff = Math.abs(monsterLevel - level)
  const table =
    monsterLevel > level
      ? PENALTY_MONSTER_HIGHER
      : earnedOn < LEVEL_PENALTY_PATCHED_ON
        ? PENALTY_MONSTER_LOWER_BEFORE_PATCH
        : PENALTY_MONSTER_LOWER
  if (diff <= table.freeDiff) return 0

  const taken = diff - table.freeDiff
  if (taken >= table.steps.length) return 100

  let percent = 0
  for (let index = 0; index < taken; index += 1) percent += table.steps[index]
  return percent
}

/**
 * 화면에 적히는 메소 획득량(%). 켠 아이템까지 반영한 증가량이다.
 *
 * 게임 스탯창과 같은 뜻이라 기본 100% 를 뺀 값이고 소수점은 버린다.
 *
 *     floor( (100 + 가산 %합) × 곱셈 배율 ) − 100
 *
 * 메획 149 캐릭터가 유니온의 부와 재획비를 둘 다 켜면 `(100+149+50) × 1.2 = 358.8` → 258% 다.
 *
 * 셈에는 이 값을 안 쓴다. 돈을 세는 것은 내림 전의 값이고 여기서 자른 값은 화면에만 산다.
 */
export function appliedMesoRatePercent(boostPercent: number, boostMultiplier: number): number {
  return Math.floor((100 + boostPercent) * boostMultiplier) - 100
}

/**
 * 통 **안**에 드는 것들의 증가율 합(%). 모르는 id 는 0 으로 친다(지운 아이템을 든 옛 기록).
 *
 * **재획비는 여기 안 든다**. `boostMultiplierOf` 가 통 밖에서 곱한다.
 *
 * 유니온의 부는 1소재(30분)마다 하나를 써서 단계의 분만큼만 걸린다. 분당 메소가 고르므로 사냥 전체로는
 * `+50% × (단계 분 ÷ 30)` 이다.
 *
 * @param unionTier 유니온의 부 단계. 유니온의 부를 안 켰으면 아무 일도 안 한다
 */
export function boostPercentOf(ids: readonly string[], unionTier: UnionTier): number {
  return ids.reduce((sum, id) => {
    const boost = MESO_BOOSTS.find((each) => each.id === id && each.kind === 'additive')
    if (boost === undefined) return sum
    // 곱한 뒤 나눈다. `50 × (10 / 30)` 은 2진 소수 오차로 끝의 내림에서 1 메소가 빠진다.
    const percent =
      boost.id === 'union' ? (boost.percent * UNION_TIER_MINUTES[unionTier]) / MINUTES_PER_SOJAE : boost.percent
    return sum + percent
  }, 0)
}

/**
 * 통 **밖**에서 곱하는 배율. 아무것도 안 켜면 **1** 이다(곱해도 값이 안 변한다).
 *
 * 여럿이 되면 서로 곱한다. 지금은 재획비 하나뿐이라 1 아니면 1.2 다.
 */
export function boostMultiplierOf(ids: readonly string[]): number {
  return ids.reduce((product, id) => {
    const boost = MESO_BOOSTS.find((each) => each.id === id && each.kind === 'multiplier')
    return boost === undefined ? product : product * (1 + boost.percent / 100)
  }, 1)
}

export interface HuntingMesoInput {
  ground: HuntingGround
  /** `null` = 캐릭터를 안 골랐다 → **페널티 없음**. */
  characterLevel: number | null
  /** 젠 한 번에 **놓치는 마릿수**(0~4). 퍼센트가 아니라 이것이 고르는 축이다. */
  missedMobs: number
  /**
   * 합산 통에 드는 %의 합. **캐릭터 메획 + 가산 아이템**이다.
   * 화면이 이미 더해서 넘긴다(`boostPercentOf` + 읽어 온 메획).
   */
  boostPercent: number
  /** 통 밖에서 곱하는 배율(`boostMultiplierOf`). 안 켰으면 **1** 이다. */
  boostMultiplier: number
  /** 소재 수. 하나가 30분이다. */
  sojae: number
  /** 기록 날짜(KST `YYYY-MM-DD`). 레벨 차이 페널티 표를 고른다. */
  earnedOn: string
}

/**
 * 사냥터 하나에서 나오는 메소.
 *
 * **몬스터 레벨이 둘이면 레벨마다 재서 평균**낸다. 평균 레벨 하나로 접으면
 * 레벨 차이가 소수(20.5)가 되어 정수 표에 못 넣고, 내리든 올리든 임의의 선택이 하나 생긴다.
 * 레벨이 하나인 맵에서는 평균(`perLevelMean`)이 그 레벨 하나의 값 그대로다.
 */
export function huntingMesoOf(input: HuntingMesoInput): number {
  const minutes = input.sojae * MINUTES_PER_SOJAE
  // **놓친 만큼 덜 잡는다**. 젠은 그대로 돌고 잡는 마릿수만 준다.
  const mobsPerMinute = killedMobsOf(input.ground.mobs, input.missedMobs) * SPAWNS_PER_MINUTE

  const sum = input.ground.levels.reduce((total, level) => {
    const penalty =
      input.characterLevel === null ? 0 : levelPenaltyPercent(input.characterLevel, level, input.earnedOn)
    const base = level * MESO_PER_MONSTER_LEVEL * mobsPerMinute * minutes
    return total + base * (1 - penalty / 100)
  }, 0)

  const perLevelMean = sum / input.ground.levels.length
  // **합산이 끝난 값 전체에** 곱셈 배율이 걸린다. 재획비는 통 안이 아니다.
  return Math.floor(perLevelMean * (1 + input.boostPercent / 100) * input.boostMultiplier)
}

/** 몬스터파크 핸즈가 1분에 잡는 마릿수. 사용자의 2시간 실측(분당 310.3마리)에 가장 가까운 정수다(사용자 지정) */
export const HANDS_KILLS_PER_MINUTE = 310

/** 몬스터파크 핸즈의 메소 획득량 혜택(%). 캐릭터 메소 획득량에 더한다(사용자 확인) */
export const HANDS_MESO_RATE_PERCENT = 50

/** 핸즈 메소를 세는 입력 */
export interface HandsMesoInput {
  /** `null` 이면 캐릭터를 안 골라 필드 레벨을 몰라 0 이다 */
  characterLevel: number | null
  /** 핸즈를 쓴 시간 */
  hours: number
  /** 캐릭터 메소 획득량(%). 핸즈 혜택은 이 함수가 더한다 */
  mesoRatePercent: number
  /** 기록 날짜(KST `YYYY-MM-DD`). 305레벨 이상을 304 로 재는 날짜를 가른다 */
  earnedOn: string
}

/**
 * 몬스터파크 핸즈에서 나오는 메소. 필드 레벨은 캐릭터 레벨을 따르므로 레벨 차이 페널티가 없다. 내림은 맨 끝에 한 번이다.
 * 배율을 소수로 곱하지 않고 정수로 곱한 뒤 100 으로 나눈다. `1 + 184 / 100` 을 곱하면 436,564,800 이 436,564,799 로 떨어진다
 * @example handsMesoOf({ characterLevel: 280, hours: 4, mesoRatePercent: 134, earnedOn: '2026-12-21' })
 */
export function handsMesoOf(input: HandsMesoInput): number {
  if (input.characterLevel === null) return 0
  const fieldLevel = penaltyLevelOn(input.characterLevel, input.earnedOn)
  const base = fieldLevel * MESO_PER_MONSTER_LEVEL * HANDS_KILLS_PER_MINUTE * input.hours * 60
  return Math.floor((base * (100 + input.mesoRatePercent + HANDS_MESO_RATE_PERCENT)) / 100)
}

/** 사냥에서 얻은 어센틱코어 하나의 개수와 개당 가격. 가격은 조각과 같아 `null` 이면 안 팔고 보관한 것이다. */
export interface HuntCoreAmount {
  /** 코어의 아이템 줄 id */
  itemId: string
  quantity: number
  price: number | null
}

/** 조각 · 코어 칸의 입력. 사냥 폼 둘이 같은 모양으로 넘긴다. */
export interface HuntFragmentsInput {
  /** 솔 에르다 조각 **획득 개수**. 앱이 추정하지 않는다. */
  fragments: number
  /** 조각 개당 메소. `null` 이면 가격을 안 적었고, 조각을 판 날에 정산하므로 조각 값이 합계에서 빠진다. */
  fragmentPrice: number | null
  /** 얻은 코어. 안 넘기면 코어가 없다. */
  cores?: readonly HuntCoreAmount[]
}

/** 코어 하나를 판 돈. 수수료를 떼기 전이고 보관한 코어는 0 이다. */
function coreGrossOf(core: HuntCoreAmount): number {
  return core.price === null ? 0 : core.quantity * core.price
}

/**
 * 사냥 기록의 합계. **획득 메소 + 조각 × 개당 가격 + 코어 × 개당 가격**이고, 가격을 안 적은 조각 · 코어는 더하지 않는다.
 *
 * 계산기와 수동 입력이 이 함수 하나를 부른다. 폼마다 따로 세면 한쪽만 고쳐져 두 폼의 합계가 갈린다.
 */
export function huntTotalOf(meso: number, input: HuntFragmentsInput): number {
  const fragments = input.fragmentPrice === null ? 0 : input.fragments * input.fragmentPrice
  return meso + fragments + (input.cores ?? []).reduce((sum, core) => sum + coreGrossOf(core), 0)
}

/** 코어 하나의 몫에 붙는 판매 수수료. 가격을 안 적었거나 요율이 없으면 0 이다. */
export function coreSaleFeeOf(core: HuntCoreAmount, percent: FeePercent | null): number {
  const gross = coreGrossOf(core)
  return percent === null ? 0 : gross - netProceedsMeso(gross, percent)
}

/**
 * 사냥 기록의 판매 수수료. 조각 몫과 코어마다의 몫에서 따로 떼어 더한다. 합쳐서 한 번에 떼면 내림 때문에 아이템마다 나눌 때 1 메소가 남는다.
 *
 * @param percent 수수료율. `null` 은 없음
 */
export function huntSaleFeeOf(input: HuntFragmentsInput, percent: FeePercent | null): number {
  return fragmentSaleFeeOf(input, percent) + (input.cores ?? []).reduce((sum, core) => sum + coreSaleFeeOf(core, percent), 0)
}

/** 사냥 기록에서 판 것이 있는가. 조각이나 코어 하나라도 가격을 적었으면 판 것이다. */
export function hasHuntSale(input: Pick<HuntFragmentsInput, 'fragmentPrice' | 'cores'>): boolean {
  return input.fragmentPrice !== null || (input.cores ?? []).some((core) => core.price !== null)
}

/**
 * 조각 몫에 붙는 판매 수수료. 가격을 안 적었거나 요율이 없으면 0 이다.
 *
 * @param percent 수수료율. `null` 은 없음
 */
export function fragmentSaleFeeOf(input: HuntFragmentsInput, percent: FeePercent | null): number {
  if (input.fragmentPrice === null || percent === null) return 0
  const gross = input.fragments * input.fragmentPrice
  return gross - netProceedsMeso(gross, percent)
}

export interface HuntingTotalInput extends Omit<HuntingMesoInput, 'ground'>, HuntFragmentsInput {
  /** `null` = 아직 안 골랐다. 그때도 조각 값은 선다. 계산기가 반쯤 찬 상태다. */
  ground: HuntingGround | null
}

/** 계산기의 큰 숫자에 서는 값. 사냥터가 세는 메소에 `huntTotalOf` 를 건다. */
export function huntingTotalOf(input: HuntingTotalInput): number {
  const meso = input.ground === null ? 0 : huntingMesoOf({ ...input, ground: input.ground })
  return huntTotalOf(meso, input)
}
