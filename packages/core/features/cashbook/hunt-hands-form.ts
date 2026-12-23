/**
 * 몬스터파크 핸즈 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 핸즈는 사냥터를 고르지 않고 쓴 시간만큼 사냥한다. 필드 레벨이 캐릭터 레벨을 따르므로 앱이 캐릭터 레벨 · 메소 획득량 · 시간으로 센다.
 * 그래서 지역 · 사냥터 · 사냥 효율 · 소비 줄이 없다. 소형 재물 획득의 비약과 유니온의 부는 핸즈에 걸리지 않는다.
 *
 * 지역을 모르므로 어느 코어를 얻었는지도 모른다. 그래서 코어 칸은 직접 입력처럼 캐릭터가 들어갈 수 있는 지역의 코어를 모두 세운다.
 */
import { useState } from 'react'

import { huntCoresForLevel } from '../../lib/cashbook/hunting-grounds'
import { HANDS_MESO_RATE_PERCENT, handsMesoOf, huntTotalOf } from '../../lib/cashbook/hunting-meso'
import { mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import { useHuntFragments, type HuntFloorLoaders } from './hunt-fragments'
import { useMesoRateField, type MesoRateSources } from './meso-rate-field'
import type { IncomeDraft } from './records'
import { useCountField } from './use-count-field'

/**
 * 몬스터파크 핸즈 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @example const form = useHuntHandsForm(props.editing, { dateKey, characters, loadMesoRate, typedMesoRates, loadHuntFragmentFloor, loadHuntCoreFloors })
 */
export function useHuntHandsForm(
  editing: IncomeRecord | undefined,
  options: HuntFloorLoaders &
    MesoRateSources & {
      readonly dateKey: string
      /** 고를 수 있는 캐릭터. 고르면 그 캐릭터의 지금 레벨로 세고 코어 칸을 정한다 */
      readonly characters: readonly { readonly ocid: string; readonly level?: number | null }[]
    },
) {
  const { dateKey, characters } = options
  /** 되살릴 입력. 핸즈로 적힌 행일 때만 값이 있다 */
  const detail = editing?.hunt?.mode === 'hands' ? editing.hunt : null
  const [ocid, setOcid] = useState<string | null>(editing?.ocid ?? null)
  /** 그때의 레벨. 지금 레벨을 다시 읽으면 옛 기록의 금액이 열 때마다 달라진다. 캐릭터를 바꾸면 그 캐릭터의 지금 레벨로 갈아 끼운다 */
  const [level, setLevel] = useState<number | null>(
    detail?.characterLevel ?? characters.find((each) => each.ocid === editing?.ocid)?.level ?? null,
  )
  const hoursField = useCountField(detail?.hours)
  /** 캐릭터의 메소 획득량. 핸즈 혜택은 들지 않는다. 고쳐 열면 그때의 값이 선다 */
  const mesoRate = useMesoRateField(ocid, editing !== undefined, detail?.mesoRate ?? null, options)

  const coresOf = (each: string | null) => huntCoresForLevel(characters.find((character) => character.ocid === each)?.level ?? null)
  const fragment = useHuntFragments(editing, detail, { ocid, dateKey, cores: coresOf(ocid) }, options)

  const hours = mesoValueOf(hoursField.text)
  const huntMeso = handsMesoOf({ characterLevel: level, hours, mesoRatePercent: mesoRate.percent, earnedOn: dateKey })
  const total = huntTotalOf(huntMeso, fragment.amounts) - fragment.saleFee
  // 본체는 앱이 센 메소다. 조각만 적힌 행은 사냥 기록이 아니다. 캐릭터는 조각 보관이 캐릭터별이라 필요하다.
  // 메획을 읽는 동안에는 메획 0 으로 센 금액이라 저장하지 않는다.
  const canSave = huntMeso > 0 && ocid !== null && !mesoRate.field.loading && fragment.ready

  const draft: IncomeDraft = {
    ocid,
    earnedOn: dateKey,
    category: 'hunting',
    item: null,
    itemKey: null,
    mesoAmount: total,
    ...fragment.saleFields,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 핸즈는 소재로 세지 않는다. 시간은 사냥 입력에 든다.
    quantity: null,
    hunt: { mode: 'hands', characterLevel: level, hours, mesoRate: mesoRate.percent, ...fragment.amounts },
    itemKind: null,
  }

  /** 캐릭터를 고르면 레벨 · 메획이 그 캐릭터의 지금 값으로 바뀐다. 새 캐릭터가 들어갈 수 없는 지역의 코어는 칸이 사라지므로 값도 비운다 */
  function selectCharacter(next: string | null): void {
    if (next === ocid) return
    setOcid(next)
    setLevel(next === null ? null : (characters.find((each) => each.ocid === next)?.level ?? null))
    fragment.keepCores(coresOf(next))
    mesoRate.loadFor(next)
  }

  return {
    ocid,
    selectCharacter,
    hours: hoursField,
    mesoRate: mesoRate.field,
    /** 줄에 적히는 메획. 핸즈 혜택까지 더한 값이고, 핸즈로 사냥하는 동안 캐릭터 정보에 나오는 값과 같다 */
    appliedRate: mesoRate.percent + HANDS_MESO_RATE_PERCENT,
    fragment,
    huntMeso,
    total,
    canSave,
    draft,
    /** 저장할 때 초안과 함께 넘기는 시트의 상태. 친 메소 획득량에 할 일이 든다 */
    sheet: mesoRate.sheet,
  }
}
