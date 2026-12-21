/**
 * 사냥 계산기 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 나머지 분류는 얼마 벌었나를 사람이 알지만 사냥 메소는 맵이 정해지면 셀 수 있는 값이라 앱이 낸다. 그래서 이 폼에만 줄이 여럿 서고(지역 ·
 * 사냥터 · 효율 · 메획 · 소재 · 조각과 코어) 큰 숫자가 못 치는 합계가 된다. 계산은 `lib/cashbook/hunting-meso` 한 자리에 있고, 캐릭터의 메소
 * 획득량은 `meso-rate` 가 읽는다.
 */
import { useRef, useState } from 'react'

import { findHuntingGround, findHuntingRegion, huntingGroundsFor, huntingRegionsForLevel } from '../../lib/cashbook/hunting-grounds'
import {
  MESO_BOOSTS,
  appliedMesoRatePercent,
  boostMultiplierOf,
  boostPercentOf,
  huntingMesoOf,
  huntingTotalOf,
  killedMobsOf,
  type UnionTier,
} from '../../lib/cashbook/hunting-meso'
import { mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import type { LastHunt, LastHunts } from '../../storage/last-hunts'
import type { HuntCore, HuntingGround, HuntingRegion } from '../../types/hunting-grounds'
import { useHuntFragments, type HuntFloorLoaders } from './hunt-fragments'
import type { MesoRateLoad } from './meso-rate'
import type { IncomeDraft } from './records'
import { useCountField } from './use-count-field'

/** 사냥터를 고르기 전 효율 줄의 글자를 셀 마릿수(사용자 지정) */
export const EFFICIENCY_PLACEHOLDER_MOBS = 40

/** 메소 획득량 칸의 상태. 읽는 중이면 `loading` 이다 */
export type MesoRateState = MesoRateLoad | { kind: 'loading' }

/** 참조표에 있는 아이템 id 만. 지우거나 바꾼 id 를 세우면 화면에 없는 체크가 기록에 박힌다 */
function knownBoostsOf(ids: readonly string[]): string[] {
  return ids.filter((id) => MESO_BOOSTS.some((each) => each.id === id))
}

/** 그 지역이 떨어뜨리는 코어. 코어가 안 나오거나 지역을 안 골랐으면 빈 목록이다 */
function coresOf(region: HuntingRegion | null): readonly HuntCore[] {
  return region === null || region.core === null ? [] : [region.core]
}

/**
 * 그 캐릭터의 기억을 되살릴 수 있으면 그 사냥터. 없으면 `null` 이다.
 *
 * 참조표에서 사라진 사냥터와 그 레벨로 못 가는 지역은 되살리지 않는다. 목록에 없는 값을 고르개에 세우면 알약도 자리표시자도 안 서는 줄이 된다.
 */
function restorableGroundOf(
  remembered: LastHunt | undefined,
  level: number | null,
  dateKey: string,
): { region: HuntingRegion; ground: HuntingGround } | null {
  if (remembered === undefined) return null
  const found = findHuntingGround(remembered.groundKey)
  if (found === null) return null
  return huntingRegionsForLevel(level, dateKey).some((each) => each.key === found.region.key) ? found : null
}

/**
 * 사냥 계산기 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @example const form = useHuntCalculatorForm(props.editing, { dateKey, characters, lastHunts, loadMesoRate, loadHuntFragmentFloor, loadHuntCoreFloors })
 */
export function useHuntCalculatorForm(
  editing: IncomeRecord | undefined,
  options: HuntFloorLoaders & {
    readonly dateKey: string
    /** 고를 수 있는 캐릭터. 고르면 그 캐릭터의 지금 레벨로 지역을 거른다 */
    readonly characters: readonly { readonly ocid: string; readonly level?: number | null }[]
    /** 캐릭터별 마지막 사냥. 캐릭터를 고르면 그 몫이 선다 */
    readonly lastHunts: LastHunts
    /** 캐릭터의 메소 획득량을 읽는 함수. 폼은 `nexon/` 도 `storage/` 도 모른다 */
    readonly loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
  },
) {
  const { dateKey, characters } = options
  /** 되살릴 입력. 계산기로 적힌 행일 때만 값이 있다. 직접 입력으로 적힌 행은 이 폼으로 안 열리지만 타입이 그 사실을 모른다 */
  const detail = editing?.hunt?.mode === 'calculator' ? editing.hunt : null
  const [ocid, setOcid] = useState<string | null>(editing?.ocid ?? null)
  /**
   * 캐릭터 레벨을 상태로 드는 것은 그때의 값이어야 하기 때문이다. 캐릭터는 레벨업하므로 지금 레벨을 다시 읽으면 옛 기록의 금액이 열 때마다
   * 달라진다. 사용자가 캐릭터를 바꾸면 그 캐릭터의 지금 레벨로 갈아 끼운다.
   */
  const [huntLevel, setHuntLevel] = useState<number | null>(
    detail?.characterLevel ?? characters.find((each) => each.ocid === editing?.ocid)?.level ?? null,
  )
  /** 고른 사냥터 key. 지역은 여기서 따라온다 */
  const [groundKey, setGroundKey] = useState<string | null>(detail === null ? null : (editing?.itemKey ?? null))
  /** 고른 지역 key. 사냥터를 아직 안 골랐어도 지역만 골라 둔 상태가 있다 */
  const [regionKey, setRegionKey] = useState<string | null>(() => {
    const key = detail === null ? null : (editing?.itemKey ?? null)
    return key === null ? null : (findHuntingGround(key)?.region.key ?? null)
  })
  /** 고르는 것은 놓치는 마릿수(0~4)이지 퍼센트가 아니다. 효율 % 는 맵이 정하는 글자라 맵을 바꾸면 같은 조각의 글자가 달라진다 */
  const [missedMobs, setMissedMobs] = useState(detail?.missedMobs ?? 0)
  /** 켠 메소 획득률 아이템. 고쳐 열면 기록이 정하고, 캐릭터를 고르면 그 캐릭터의 기억이 선다 */
  const [boosts, setBoosts] = useState<readonly string[]>(detail?.boosts ?? [])
  /** 유니온의 부 단계. 안 켰어도 고른 단계를 들고 있다가 켜면 그대로 선다 */
  const [unionTier, setUnionTier] = useState<UnionTier>(detail?.unionTier ?? 3)
  const sojaeField = useCountField(detail?.sojae)
  const sojae = mesoValueOf(sojaeField.text)
  /** 캐릭터의 메소 획득량. 읽었으면 못 치고, 못 읽었으면 치는 칸이 된다. 고쳐 열면 그때의 값이 자동값으로 선다. 레벨과 같은 이유다 */
  const [mesoRate, setMesoRate] = useState<MesoRateState>(
    detail === null ? { kind: 'fallback', percent: null } : { kind: 'read', percent: detail.mesoRate },
  )
  /** 못 읽었을 때 친 캐릭터 메획. 지우는 중간 상태가 있어 숫자가 아니라 글자로 든다 */
  const [mesoRateText, setMesoRateText] = useState('')
  /** 마지막으로 요청한 캐릭터. 캐릭터를 빠르게 두 번 바꾸면 먼저 부른 응답이 늦게 와 남의 메획이 박힐 수 있다. 그 값은 곧 금액이다 */
  const mesoRateRequest = useRef<string | null>(editing?.ocid ?? null)

  const regions = huntingRegionsForLevel(huntLevel, dateKey)
  const region = regionKey === null ? null : findHuntingRegion(regionKey)
  /** 목록에 서는 차례. 레벨 차이가 적은 순, 같으면 마릿수가 많은 순이다. 거르는 것이 아니라 줄 세우는 것이라 지역 안의 맵은 전부 든다 */
  const grounds = region === null ? [] : huntingGroundsFor(region, huntLevel)
  const ground = groundKey === null || region === null ? null : (region.grounds.find((each) => each.key === groundKey) ?? null)
  /** 효율 글자를 셀 마릿수. 사냥터 전에는 40마리 기준으로 흐리게 적는다 */
  const efficiencyMobs = ground?.mobs ?? EFFICIENCY_PLACEHOLDER_MOBS

  /** 친 메획. 비어 있으면 0 이고 그때 곱은 ×1 이다 */
  const typedMesoRate = /^\d+$/.test(mesoRateText) ? Number(mesoRateText) : 0
  /** 계산에 드는 메획(%). 읽은 값이면 그것, 못 읽었으면 친 값이다. 읽는 중에는 0 이라 없는 숫자를 미리 확신 있게 적지 않는다 */
  const mesoRatePercent = mesoRate.kind === 'read' ? mesoRate.percent : mesoRate.kind === 'fallback' ? typedMesoRate : 0
  /** 캐릭터 메획과 가산 아이템이 한 통이다. 더해서 한 번 곱한다 */
  const boostPercent = boostPercentOf(boosts, unionTier) + mesoRatePercent
  /** 통 밖에서 곱하는 배율. 재획비다. 합산이 끝난 값 전체에 걸린다 */
  const boostMultiplier = boostMultiplierOf(boosts)

  const fragment = useHuntFragments(editing, detail, { ocid, dateKey, cores: coresOf(region) }, options)
  const huntInput = { characterLevel: huntLevel, missedMobs, boostPercent, boostMultiplier, sojae, earnedOn: dateKey }
  /** 사냥터를 안 골랐으면 0 이다. 계산기가 반쯤 찬 상태이고, 그때도 조각 값은 선다 */
  const huntMeso = ground === null ? 0 : huntingMesoOf({ ...huntInput, ground })
  const total = huntingTotalOf({ ...huntInput, ground, ...fragment.amounts }) - fragment.saleFee
  /**
   * 사냥터가 세는 메소와 캐릭터가 있어야 저장된다. 이 기록의 본체는 획득 메소이고 계산기에서 그것은 사냥터가 정한다. 조각은 곁다리라 그것만
   * 적힌 행은 사냥 기록이 아니다(사용자 지시). 캐릭터는 조각 보관이 캐릭터별이라 필요하다. 메획을 읽는 동안에는 메획 0 으로 센 금액이라
   * 저장하지 않는다.
   */
  const canSave = huntMeso > 0 && ocid !== null && mesoRate.kind !== 'loading' && fragment.ready

  const draft: IncomeDraft = {
    ocid,
    earnedOn: dateKey,
    category: 'hunting',
    // 고른 사냥터의 key 가 그 자리다(지역이 따라온다). 이름 칸에는 그때 이름을 함께 남긴다.
    item: ground?.name ?? null,
    itemKey: ground?.key ?? null,
    // 합계다(메소 + 조각 · 코어 × 가격 − 그 수수료). 큰 숫자에 서는 그 값이다.
    mesoAmount: total,
    ...fragment.saleFields,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 수량은 기타만 쓴다. 소재 수는 사냥 입력에 든다.
    quantity: null,
    // 계산 입력을 함께 남긴다. 없으면 고치기가 빈 계산기로 열려 만지는 순간 금액이 덮인다.
    hunt: {
      mode: 'calculator',
      characterLevel: huntLevel,
      missedMobs,
      boosts: [...boosts],
      sojae,
      ...fragment.amounts,
      // 그때의 메획이다. 장비를 갈아입어도 이 기록은 안 흔들린다.
      mesoRate: mesoRatePercent,
      unionTier,
    },
    itemKind: null,
  }

  /** 캐릭터의 메획을 읽는 조회. 고르는 그 순간이 계기다. 캐릭터가 없으면 읽을 대상이 없어 곱이 ×1 로 돌아간다 */
  function loadMesoRateFor(next: string | null): void {
    mesoRateRequest.current = next
    setMesoRateText('')
    if (next === null) {
      setMesoRate({ kind: 'fallback', percent: null })
      return
    }
    setMesoRate({ kind: 'loading' })
    void options.loadMesoRate(next).then(
      (loaded) => {
        // 늦게 온 남의 응답은 버린다. 그 값은 곧 금액이다.
        if (mesoRateRequest.current !== next) return
        setMesoRate(loaded)
        if (loaded.kind === 'fallback') setMesoRateText(loaded.percent === null ? '' : String(loaded.percent))
      },
      () => {
        if (mesoRateRequest.current !== next) return
        setMesoRate({ kind: 'fallback', percent: null })
      },
    )
  }

  /**
   * 캐릭터를 고르면 레벨이 따라 바뀌고 그 캐릭터의 마지막 사냥이 선다. 기억이 있으면 지역 · 사냥터 · 아이템을 덮어쓰고, 없거나 되살릴 수
   * 없으면 셋을 비운다(사용자 결정). 같은 캐릭터를 다시 고르면 손으로 고친 것이 덮이지 않게 아무것도 안 한다.
   */
  function selectCharacter(next: string | null): void {
    if (next === ocid) return
    setOcid(next)
    const level = next === null ? null : (characters.find((each) => each.ocid === next)?.level ?? null)
    setHuntLevel(level)
    const remembered = next === null ? undefined : options.lastHunts[next]
    const restored = restorableGroundOf(remembered, level, dateKey)
    setRegionKey(restored?.region.key ?? null)
    setGroundKey(restored?.ground.key ?? null)
    fragment.keepCores(coresOf(restored?.region ?? null))
    setBoosts(restored === null || remembered === undefined ? [] : knownBoostsOf(remembered.boosts))
    setUnionTier(restored === null || remembered === undefined ? 3 : remembered.unionTier)
    loadMesoRateFor(next)
  }

  /**
   * 지역을 옮기면 사냥터가 풀린다. 그 지역에 없는 맵이 남으면 계산이 남의 맵으로 돈다. 코어가 다른 지역이면 코어의 개수와 가격도 비운다.
   * 다른 물건의 개수다.
   */
  function selectRegion(next: string | null): void {
    setRegionKey(next)
    setGroundKey(null)
    fragment.keepCores(coresOf(next === null ? null : findHuntingRegion(next)))
  }

  function toggleBoost(id: string): void {
    setBoosts((current) => (current.includes(id) ? current.filter((each) => each !== id) : [...current, id]))
  }

  return {
    ocid,
    selectCharacter,
    regions,
    regionKey,
    region,
    selectRegion,
    grounds,
    groundKey,
    ground,
    setGroundKey,
    /** 고른 사냥터에서 잡는 마릿수. 사냥 효율에서 놓친 만큼 준다. 사냥터 전에는 `null` */
    killedMobs: ground === null ? null : killedMobsOf(ground.mobs, missedMobs),
    missedMobs,
    setMissedMobs,
    efficiencyMobs,
    boosts,
    toggleBoost,
    unionTier,
    setUnionTier,
    sojae: sojaeField,
    mesoRate,
    mesoRateText,
    setMesoRateText,
    /** 줄에 적히는 메획. 켠 아이템까지 반영한 증가량이고 소수점은 버린다. 셈은 내림 전의 값으로 돈다 */
    appliedRate: appliedMesoRatePercent(boostPercent, boostMultiplier),
    fragment,
    huntMeso,
    total,
    canSave,
    draft,
  }
}
