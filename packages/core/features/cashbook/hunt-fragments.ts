/**
 * 사냥 폼 둘(계산기 · 직접 입력)이 함께 쓰는 솔 에르다 조각 줄의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 조각은 개수와 개당 가격을 한 줄에서 받는다. 가격 칸은 빈 칸과 0 이 뜻이 다르다. 빈 칸은 안 판 조각이라 그 캐릭터의 보관에 들고, 0 은 0 메소에
 * 판 것이다. 가격을 적었을 때만 판매 수수료를 뗀다.
 */
import { useEffect, useState } from 'react'

import { fragmentSaleFeeOf } from '../../lib/cashbook/hunting-meso'
import { mesoTextOf, mesoValueOf, optionalMesoTextOf, optionalMesoValueOf, settleMesoText } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import type { IncomeDraft } from './records'
import { useSaleFeeChoice } from './sale-fee-choice'

/** 고쳐 연 사냥 기록의 조각을 이보다 적게 저장할 수 없는 개수를 읽는 콜백. 화면이 넘긴다 */
export type LoadHuntFragmentFloor = (record: IncomeRecord) => Promise<number>

/**
 * 조각 개수 칸이 막을 최소 개수. 고쳐 연 사냥 기록에서 0 보다 클 때만 낸다. 정산 · 헥사 강화가 가져간 몫이다.
 *
 * 조각 가격을 채웠거나 캐릭터 · 날짜를 바꾸면 내지 않는다. 연 기록으로 센 경계가 맞지 않기 때문이고, 그때 막히는지는 저장이 본다.
 *
 * @param now 폼에 지금 든 캐릭터 · 날짜 · 조각 가격
 */
export function useHuntFragmentFloor(
  editing: IncomeRecord | undefined,
  load: LoadHuntFragmentFloor,
  now: { ocid: string | null; dateKey: string; fragmentPrice: number | null },
): number | undefined {
  const [floor, setFloor] = useState(0)
  useEffect(() => {
    if (editing === undefined) return
    let alive = true
    void load(editing).then((value) => {
      if (alive) setFloor(value)
    })
    return () => {
      alive = false
    }
  }, [editing, load])
  if (editing === undefined || floor <= 0) return undefined
  if (now.fragmentPrice !== null || now.ocid !== editing.ocid || now.dateKey !== editing.earnedOn) return undefined
  return floor
}

/** 조각 개수 칸의 설명 줄. 최소 개수가 있으면 뒤에 붙인다 */
export function fragmentCountContextOf(floor: number | undefined): string {
  return floor === undefined ? '솔 에르다 조각' : `솔 에르다 조각 · 최소 ${floor.toLocaleString()}개`
}

/**
 * 조각 줄의 값 · 바꾸는 손잡이 · 판매 수수료.
 *
 * @param stored 고쳐 연 기록에 든 조각 개수 · 가격. 새 기록이면 `null`
 * @param now 폼에 지금 든 캐릭터와 날짜. 수수료 요율과 최소 개수가 이것으로 정해진다
 * @example const fragment = useHuntFragments(props.editing, detail, { ocid, dateKey: props.dateKey }, props.loadHuntFragmentFloor)
 */
export function useHuntFragments(
  editing: IncomeRecord | undefined,
  stored: { fragments: number; fragmentPrice: number | null } | null,
  now: { ocid: string | null; dateKey: string },
  loadFloor: LoadHuntFragmentFloor,
) {
  const [fragmentsText, setFragmentsText] = useState(mesoTextOf(stored?.fragments ?? 0))
  const [fragmentPriceText, setFragmentPriceText] = useState(optionalMesoTextOf(stored?.fragmentPrice ?? null))
  const fragments = mesoValueOf(fragmentsText)
  const fragmentPrice = optionalMesoValueOf(fragmentPriceText)
  const floor = useHuntFragmentFloor(editing, loadFloor, { ...now, fragmentPrice })
  const fee = useSaleFeeChoice(editing, now.ocid, now.dateKey)
  /** 조각을 그 자리에서 판 몫에만 붙는 판매 수수료. 가격을 안 적었으면 0 이다 */
  const saleFee = fragmentSaleFeeOf({ fragments, fragmentPrice }, fee.percent)
  /** 저장할 기록의 수수료 칸. 가격을 안 적었으면 판 것이 없어 비운다 */
  const saleFields: Pick<IncomeDraft, 'saleFeePercent' | 'saleFeeMeso' | 'saleFeeAuto'> = {
    saleFeePercent: fragmentPrice === null ? null : fee.percent,
    saleFeeMeso: fragmentPrice === null || fee.percent === null ? null : saleFee,
    saleFeeAuto: fee.auto,
  }
  return {
    fragmentsText,
    fragmentPriceText,
    /** 친 개수. 앞자리 0 을 걷고 0 이면 빈 칸이다 */
    setFragments: (next: string) => setFragmentsText(settleMesoText(next)),
    /** 친 가격. 앞자리 0 만 걷는다. 0 을 빈 칸으로 접으면 판 조각이 보관으로 바뀐다 */
    setFragmentPrice: (next: string) => setFragmentPriceText(optionalMesoTextOf(optionalMesoValueOf(next))),
    fragments,
    fragmentPrice,
    floor,
    fee,
    saleFee,
    saleFields,
    /** 가격을 적었으면 수수료 요율을 알아야 저장된다 */
    ready: fragmentPrice === null || fee.ready,
  }
}
