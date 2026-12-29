/**
 * 드롭 하나의 가격 카드. 보스 수익의 `아이템 가격 입력` 화면 · 인벤토리 · 가계부가 같은 카드를 연다. 입구에 따라 같은 드롭의 카드가
 * 갈리면 안 된다. 앱과 웹이 함께 쓴다.
 */
import { MESO_QUICK_ADDS } from '../../constants/domain/meso-quick-adds'
import { mesoTextOf } from '../../lib/meso-input/meso-pad'
import type { RecordedDrop } from '../../types/drops'
import type { FeesValue, ShareValue } from '../../types/input-card'
import type { DropPriceEntry } from './drop-price-store'
import { dropFeeFields, dropFeeSeeds } from './drop-fees'
import type { InputCardRequest } from '../input-card/store'
import type { LoadedFeeContext } from '../mvp-grade/fee-context'
import { autoFeeFrom } from '../mvp-grade/store'
import { dropItemIconOf } from '../../lib/assets/asset-lookup'
import { periodStartDateKey } from '../../lib/boss/boss-profit-period'
import { getMaxPartySize } from '../../lib/boss/bosses'
import { dropItemNameOf } from '../../lib/drop/drop-items'
import { cardPayoutMeso, dropShareFieldsOf } from '../../lib/drop/drop-price'
import { confirmLabels, type PriceCardLabels } from '../../lib/drop/price-card-labels'

/** 한 연쇄 안에서 매긴 값. 스토어를 다시 읽어도 이전으로 돌아가면 이 값이 보인다. */
export interface PriceEdit {
  meso: number
  share: ShareValue
  fees?: FeesValue
}

/**
 * 값을 매길 드롭과 그 드롭이 나온 자리. 가격 입력 목록의 한 줄(`DropPriceEntry`)이 그대로 들어맞고, 드롭 기록 시트는 고르는 중인 드롭으로
 * 같은 모양을 만든다.
 */
export type DropPriceTarget = Pick<DropPriceEntry, 'ocid' | 'bossKey' | 'bossName' | 'difficulty' | 'periodKey' | 'drop' | 'defaultShare'>

/**
 * @param input.labels 확인 버튼 글자. 연쇄의 자리에 따라 `다음` · `완료` 로 갈린다
 * @param input.onExclude `기록 안함` 을 눌렀을 때
 */
export function dropPriceCardRequest(input: {
  target: DropPriceTarget
  characterName: string
  edit: PriceEdit | undefined
  gradeContext: LoadedFeeContext | null
  labels: PriceCardLabels
  onExclude: () => void | Promise<void>
  prev?: InputCardRequest['prev']
  onConfirm: InputCardRequest['onConfirm']
}): InputCardRequest {
  const { target, edit, gradeContext } = input
  const [saleSeed, splitSeed] = dropFeeSeeds(target.drop, edit?.fees)
  return {
    // 머리가 그 아이템을 말한다. `판매 가격` 이라는 말은 이미 누른 행이 했다.
    label: dropItemNameOf(target.drop.itemKey, target.drop.itemName),
    context: `${input.characterName} · ${target.bossName}`,
    icon: dropItemIconOf(target.drop.itemKey) ?? 'meso',
    unit: '메소',
    reading: true,
    unitKey: 'dropPrice',
    chips: MESO_QUICK_ADDS,
    value: mesoTextOf(edit?.meso ?? target.drop.priceMeso ?? 0),
    share: {
      label: '분배 비율',
      // 열 때의 자리는 **적힌 방식**이 정한다. 숫자로 되짚으면 비율 33.3% 가 기본 3인으로 열린다.
      mode: edit?.share.mode ?? target.drop.priceSplitMode ?? target.defaultShare.mode,
      // 인원과 비율은 **칸이 다르다**. 한 칸에서 둘을 뿌리면 비율에서 고친 합이 인원을 덮는다.
      partySize: edit?.share.partySize ?? target.drop.pricePartySize ?? target.defaultShare.partySize,
      myShare: edit?.share.myShare ?? target.drop.priceMyShare ?? target.defaultShare.myShare,
      sharesTotal: edit?.share.sharesTotal ?? target.drop.priceShare ?? target.defaultShare.sharesTotal,
      maxPartySize: getMaxPartySize(target.bossKey, target.difficulty),
    },
    fees: {
      // 드롭에는 날짜 칸이 없어 기간 첫날의 등급으로 센다(다시 계산도 같은 날을 본다).
      autoFee: gradeContext === null ? null : autoFeeFrom(gradeContext, target.ocid, periodStartDateKey(target.periodKey)),
      sale: saleSeed,
      split: splitSeed,
    },
    // 저장 뒤 목록 알약에 적힐 값과 같은 셈이다.
    payout: { label: '받는 금액', of: cardPayoutMeso },
    ...input.labels,
    exclude: { label: '기록 안함', onPress: input.onExclude },
    prev: input.prev,
    onConfirm: input.onConfirm,
  }
}

/**
 * 가격 연쇄의 그 자리 확인 버튼 글자. 연쇄는 앞뒤로 오가므로 남은 것을 잘라 나가지 않고 자리 번호로 돈다. 값이 매겨진 수는 **지금 자리를 빼고**
 * 이 연쇄에서 매긴 것(`edits`)과 열 때 이미 매겨진 것을 함께 센다.
 *
 * @example chainConfirmLabels(items, index, edits, (entry) => entry.drop.priceState === 'entered')
 */
export function chainConfirmLabels<T>(
  items: readonly T[],
  index: number,
  edits: ReadonlyMap<number, PriceEdit>,
  isEntered: (item: T) => boolean,
): PriceCardLabels {
  const current = items[index]
  return confirmLabels({
    하나: items.length === 1,
    마지막: index === items.length - 1,
    자리: index,
    전체: items.length,
    매긴것: items.filter((item, at) => at !== index && (edits.has(at) || isEntered(item))).length,
    지금매김: edits.has(index) || (current !== undefined && isEntered(current)),
  })
}

/** 드롭 한 건만 여는 카드의 확인 버튼 글자. 인벤토리 · 가계부(거래 내역의 `거래로 이동`)가 연쇄 없이 그 한 건을 연다 */
export const SINGLE_DROP_LABELS: PriceCardLabels = confirmLabels({ 하나: true, 마지막: true, 자리: 0, 전체: 1, 매긴것: 0, 지금매김: false })

/** 그 자리만 바꾼 새 목록. 연쇄가 든 목록도 갈아 끼운 기록으로 바꿔야 그 자리로 돌아와 다시 고친 값이 기록을 찾는다 */
export function replaceAt<T>(items: readonly T[], index: number, item: T): T[] {
  return items.map((each, at) => (at === index ? item : each))
}

/** 값을 매긴 기록에 덮는 칸. 저장하면 그 뒤 파티 설정을 고쳐도 매긴 금액이 흔들리지 않게 분배와 수수료를 함께 적는다 */
export function enteredPriceFields(meso: number, share: ShareValue, fees: FeesValue | undefined): Partial<RecordedDrop> {
  return { priceState: 'entered', priceMeso: meso, ...dropShareFieldsOf(share), ...dropFeeFields(fees) }
}

/** `기록 안함` 으로 덮는 칸. 매겼던 값 · 분배 · 수수료를 모두 지운다. 남기면 기록 안함인데 금액이 셈에 든다 */
export const EXCLUDED_PRICE_FIELDS: Partial<RecordedDrop> = {
  priceState: 'excluded',
  priceMeso: undefined,
  priceSplitMode: undefined,
  pricePartySize: undefined,
  priceShare: undefined,
  priceMyShare: undefined,
  ...dropFeeFields(undefined),
}
