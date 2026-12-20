/**
 * 사냥 직접 입력 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 계산기는 사냥터 하나에 머무는 것을 전제하고 그 사냥터가 참조표 안에 있어야 한다. 그 밖의 사냥은 앱이 셀 근거가 없어 획득 메소를 사람이
 * 친다. 그래서 지역 · 사냥터 · 사냥 효율 · 메소 획득량 네 줄이 없다. 소재는 계산기와 같은 수로 받는다. 하루 목록과 통계가 계산기 기록과 같은
 * 소재로 센다.
 *
 * 지역을 모르므로 어느 코어를 얻었는지도 모른다. 그래서 코어 칸은 캐릭터가 들어갈 수 있는 지역의 코어를 모두 세운다.
 *
 * 계산기 도입 전에 적힌 사냥 행도 이 폼으로 연다. 그 행은 조각이 없어 합계가 곧 획득 메소이므로 지어내는 값이 하나도 없다.
 */
import { useState } from 'react'

import { huntCoresForLevel } from '../../lib/cashbook/hunting-grounds'
import { huntTotalOf } from '../../lib/cashbook/hunting-meso'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import { useHuntFragments, type HuntFloorLoaders } from './hunt-fragments'
import type { IncomeDraft } from './records'
import { useCountField } from './use-count-field'

/**
 * 사냥 직접 입력 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @example const form = useHuntManualForm(props.editing, { dateKey, characters, loadHuntFragmentFloor, loadHuntCoreFloors })
 */
export function useHuntManualForm(
  editing: IncomeRecord | undefined,
  options: HuntFloorLoaders & {
    readonly dateKey: string
    /** 고를 수 있는 캐릭터. 고르면 그 캐릭터의 지금 레벨로 코어 칸을 정한다 */
    readonly characters: readonly { readonly ocid: string; readonly level?: number | null }[]
  },
) {
  const { dateKey, characters } = options
  /** 되살릴 입력. 직접 입력으로 적힌 행일 때만 값이 있다. 계산기로 적힌 행은 이 폼으로 안 열리지만 타입이 그 사실을 모른다 */
  const detail = editing?.hunt?.mode === 'manual' ? editing.hunt : null
  const [ocid, setOcid] = useState<string | null>(editing?.ocid ?? null)
  /**
   * 친 획득 메소. 옛 행에서는 합계가 곧 이 값이다. 그 행은 조각이 없어 더한 것이 없고, 그러므로 되짚는 것이지 지어내는 것이 아니다.
   * `??` 라 `0` 은 안 흘러간다. 조각만 먹은 사냥은 친 메소가 0 이면서 직접 입력으로 적힌 행이다.
   */
  const [typedMesoText, setTypedMesoText] = useState(mesoTextOf(detail?.typedMeso ?? editing?.mesoAmount ?? 0))
  const sojaeField = useCountField(detail?.sojae)
  const coresOf = (each: string | null) => huntCoresForLevel(characters.find((character) => character.ocid === each)?.level ?? null)
  const fragment = useHuntFragments(editing, detail, { ocid, dateKey, cores: coresOf(ocid) }, options)

  const typedMeso = mesoValueOf(typedMesoText)
  const sojae = mesoValueOf(sojaeField.text)
  /** 계산기와 같은 식이고 메소의 출처만 다르다(거기서는 앱이 센다) */
  const total = huntTotalOf(typedMeso, fragment.amounts) - fragment.saleFee
  // 본체는 사람이 치는 획득 메소다. 조각은 곁다리라 그것만으로는 못 적는다(사용자 지시). 캐릭터도 있어야 한다. 조각 보관이 캐릭터별이다.
  // 0 소재를 돌았다는 말은 성립하지 않는다. 계산기에서는 메소가 0 이 되어 저장이 꺼지는 자리다.
  const canSave = typedMeso > 0 && sojae > 0 && ocid !== null && fragment.ready

  const draft: IncomeDraft = {
    ocid,
    earnedOn: dateKey,
    category: 'hunting',
    // 사냥터 칸이 없다. 새 기록은 비고, 옛 행의 이름과 사냥터는 그대로 들고 간다. 칸이 없다는 것과 값을 지운다는 것은 다르다.
    item: editing?.item ?? null,
    itemKey: editing?.itemKey ?? null,
    mesoAmount: total,
    ...fragment.saleFields,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 소재 수는 사냥 입력에 든다. 계산기와 같다.
    quantity: null,
    hunt: { mode: 'manual', typedMeso, sojae, ...fragment.amounts },
    itemKind: null,
  }

  /** 새 캐릭터가 들어갈 수 없는 지역의 코어는 칸이 사라지므로 값도 비운다 */
  function selectCharacter(next: string | null): void {
    if (next === ocid) return
    setOcid(next)
    fragment.keepCores(coresOf(next))
  }

  return {
    ocid,
    selectCharacter,
    typedMesoText,
    setTypedMesoText,
    sojae: sojaeField,
    fragment,
    total,
    canSave,
    draft,
  }
}
