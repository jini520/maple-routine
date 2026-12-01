/**
 * 고르는 지출 분류(컨텐츠 · 이벤트·BM · 버프 · 주문서)의 폼 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 항목에는 대개 가격이 붙어 있어 금액 칸이 없고, 고르면 단가가 그대로 금액이 되며 수량만 조절한다. 가격이 없는 항목(경매장 값인
 * 버프)만 개당 가격을 친다. 곱셈은 앱이 한다. 사용자가 대신하면 몇 포인트 썼는지를 나중에 되물을 수 없다.
 *
 * 두 단계다. ① 묶음별 대표를 고른다(하이마운틴 · 몬스터 파크 …). ② 대표가 여럿을 품으면 그 안에서 고른다. 형태가 있는 대표(에픽던전)는
 * 형태마다 단계를 따로 고르고 금액이 그 값들의 합이다. 축 값을 든 대표(매지컬 · 귀 장식 주문서)는 축마다 값을 골라 항목 하나를 정한다.
 */
import { useState } from 'react'

import { COUNT_QUICK_ADDS } from '../../constants/domain/quick-adds'
import { spendCategoryNameOf, type SpendCategoryKey } from '../../lib/cashbook/categories'
import { formatMesoCompact } from '../../lib/cashbook/meso-compact'
import {
  BASE_TIER,
  buildSpendRewardName,
  findSpendChoice,
  findSpendRewardChoice,
  formsOf,
  isOptionAxisOpen,
  mesoMarketFeeOf,
  optionAxesOf,
  optionItemOf,
  pickSpendOption,
  rewardCoinMeso,
  spendGroupsOf,
  spendRewardCoins,
  spendRewardItemKeys,
  spendRewardPrice,
  spendRewardTiersOf,
  spentPointToMeso,
  tierNameOf,
  type SpendCatalogChoice,
  type SpendCatalogItem,
} from '../../lib/cashbook/spend-catalog'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { LastEpicDungeonRewards } from '../../storage/last-epic-dungeon-rewards'
import type { SpendRecord } from '../../storage/spend'
import { ownerFieldsOf, ownerValueOf } from './owner-value'
import type { SpendDraft } from './records'
import { useCountField } from './use-count-field'

/**
 * 항목 격자의 타일에 적는 값. 단위를 붙이고, 단계가 여럿이면 나란히 적는다(`7,500 | 30,000 메포`). 값이 모두 같으면 하나만 적는다. 같은
 * 값을 셋 적으면 좁은 타일에서 잘리고 항목마다 값이 다르다고 읽힌다.
 *
 * 분류 하나 안에서도 통화가 갈려(버프의 영약은 메소, 보약은 메포) 단위를 붙인다. 메소만 줄여 적는다. 메포는 그대로 읽히지만 메소는 백만
 * 단위라 반폭 타일에서 잘린다. 적을 때 가격을 치는 항목은 적을 값이 없어 `null` 이다.
 */
export function catalogTilePrice(items: readonly SpendCatalogItem[]): string | null {
  const first = items[0]
  if (first === undefined) return ''
  if (items.some((item) => item.unitPrice === null)) return null
  const shown = items.every((item) => item.unitPrice === first.unitPrice) ? [first] : items
  const numbers = shown.map((item) => (item.currency === 'maple_point' ? item.unitPrice!.toLocaleString() : formatMesoCompact(item.unitPrice!)))
  return `${numbers.join(' | ')} ${first.currency === 'maple_point' ? '메포' : '메소'}`
}

/** 상한을 넘겨 친 수량을 상한으로 줄인다. 상한은 사용자가 준 한도에서 온다. 없는 항목은 안 막는다 */
function capQuantityText(text: string, max: number | undefined): string {
  return max !== undefined && mesoValueOf(text) > max ? mesoTextOf(max) : text
}

/**
 * 고쳐 열 때 고르던 자리를 되짚는다. 항목 key 가 있으면 그 항목의 단계와 축 값으로, 에픽던전 리워드는 형태별 항목 key 로 형태마다 단계를
 * 되살린다. 둘 다 못 찾으면 `null` 이고 그때도 칸 줄로 연다. 창이 안 열리는 것보다 낫다.
 */
function restoreChoice(record: SpendRecord): {
  readonly choice: SpendCatalogChoice
  readonly item: SpendCatalogItem | null
  readonly tierByForm: Record<string, string>
  readonly optionByAxis: Record<string, string>
} | null {
  const exact = findSpendChoice(record.category, record.itemKey)
  if (exact !== null) return { choice: exact.choice, item: exact.item, tierByForm: {}, optionByAxis: { ...exact.item.options } }
  const reward = findSpendRewardChoice(record.category, record.formItemKeys)
  if (reward === null) return null
  return { choice: reward.choice, item: null, tierByForm: reward.tierByForm, optionByAxis: {} }
}

/**
 * 고르는 지출 분류 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param category 컨텐츠 · 이벤트·BM · 버프 · 주문서 가운데 하나
 * @example const form = useCatalogSpendForm('content', props.editing, { dateKey, lastPointRate, lastEpicDungeonRewards, characters, accounts })
 */
export function useCatalogSpendForm(
  category: SpendCategoryKey,
  editing: SpendRecord | undefined,
  options: {
    readonly dateKey: string
    /** 마지막으로 쓴 메소마켓 시세. 메포 항목의 기본값이고, 고칠 때는 그 기록의 시세가 먼저다 */
    readonly lastPointRate: number | null
    /** 던전마다 마지막 에픽던전 리워드. 새 기록이 던전을 고르면 그 주인과 단계로 연다 */
    readonly lastEpicDungeonRewards: LastEpicDungeonRewards
    readonly characters: readonly { readonly ocid: string }[]
    /** 캐릭터 칸에 서는 메이플 ID. 메이플 ID 에 붙일 수 없는 분류는 빈 목록이다 */
    readonly accounts: readonly { readonly accountId: string }[]
  },
) {
  const [found] = useState(() => (editing === undefined ? null : restoreChoice(editing)))
  const [choice, setChoice] = useState<SpendCatalogChoice | null>(found?.choice ?? null)
  const [item, setItem] = useState<SpendCatalogItem | null>(found?.item ?? null)
  /** 형태마다 고른 단계. 없는 형태는 0단계다. 한 기록이 형태 둘을 함께 지므로 형태마다 몇 단계인지를 든다 */
  const [tierByForm, setTierByForm] = useState<Record<string, string>>(found?.tierByForm ?? {})
  /** 축마다 고른 값. 축 값을 든 대표만 쓴다 */
  const [optionByAxis, setOptionByAxis] = useState<Record<string, string>>(found?.optionByAxis ?? {})
  const quantityField = useCountField(editing?.quantity)
  /** 가격이 없는 항목의 개당 가격. 고쳐 열면 `총액 ÷ 수량` 으로 되짚는다. 저장된 총액이 `개당 가격 × 수량` 이라 나누어떨어진다 */
  const [priceText, setPriceText] = useState(() =>
    editing === undefined || found?.item?.unitPrice !== null ? '' : mesoTextOf(Math.round((editing.mesoAmount ?? 0) / (editing.quantity ?? 1))),
  )
  /** 고른 캐릭터나 메이플 ID(`ownerValueOf`). 새 기록은 빈 채로 열린다 */
  const [owner, setOwner] = useState<string | null>(ownerValueOf(editing))
  const [rateText, setRateText] = useState((editing?.pointPer100mMeso ?? options.lastPointRate)?.toString() ?? '')

  const forms = formsOf(choice)
  const axes = optionAxesOf(choice)
  /** 형태 없는 대표의 단계. 형태나 축이 있으면 그 줄들로 고르고, 단계가 하나뿐인 대표는 고를 것이 없어 빈 배열이다 */
  const tiers = choice !== null && forms.length === 0 && axes.length === 0 && choice.items.length > 1 ? choice.items : []
  const rewardName = choice === null ? null : buildSpendRewardName(choice, tierByForm)
  /** 단계를 고르기 전에도 대표가 아는 것. 한 대표 안의 단계들은 단위도 통화도 같다 */
  const scope = item ?? choice?.items[0] ?? null
  const currency = scope?.currency ?? 'meso'
  /** 적을 때 개당 가격을 치는 항목인가 */
  const typesPrice = scope !== null && scope.unitPrice === null
  const usesPoint = currency === 'maple_point'
  const typedRate = Number(rateText)
  const rate = usesPoint && rateText !== '' && Number.isFinite(typedRate) ? typedRate : null
  const unitPrice =
    choice !== null && forms.length > 0 ? spendRewardPrice(choice, tierByForm) : typesPrice ? mesoValueOf(priceText) : (item?.unitPrice ?? 0)
  const quantity = mesoValueOf(quantityField.text)
  const amount = unitPrice * quantity
  // 메소로 셀 수 없는 상태. 시세 줄의 `*` 와 꺼진 저장 버튼이 그 사실을 말한다.
  const blocked = usesPoint && (rate === null || rate <= 0)
  /** 고른 단계가 주는 세라자르 주화. 팔면 메소가 되므로 그만큼 덜 나간 것이다 */
  const coins = choice === null ? 0 : spendRewardCoins(choice, tierByForm)
  // 주화는 시세를 칠 때까지 안 뺀다. 그 전의 합계는 메포를 환산하지 않은 0 이라 주화만 빼면 음수로 선다.
  const pointMeso = spentPointToMeso(amount, rate ?? 0, mesoMarketFeeOf(editing?.mesoMarketFeePercent))
  const totalMeso = usesPoint ? pointMeso - (blocked ? 0 : rewardCoinMeso(coins)) : amount
  const picked = forms.length > 0 ? rewardName !== null : item !== null
  const canSave = owner !== null && picked && !blocked && quantity > 0 && (!typesPrice || unitPrice > 0)

  /** 고를 수 있는 캐릭터나 메이플 ID 인가. 목록에 없는 값이 칸에 남지 않게 한다 */
  function isOwnerOption(value: string): boolean {
    const { ocid, accountId } = ownerFieldsOf(value)
    if (accountId !== undefined) return options.accounts.some((account) => account.accountId === accountId)
    return options.characters.some((character) => character.ocid === ocid)
  }

  /** 에픽던전 기억에서 그 주인이 그 던전에서 고른 단계. 기억이 없으면 `null` 이다 */
  function rememberedTiersOf(next: SpendCatalogChoice, nextOwner: string | null): Record<string, string> | null {
    const remembered = options.lastEpicDungeonRewards[next.key]
    if (remembered === undefined || nextOwner === null) return null
    const { ocid, accountId } = ownerFieldsOf(nextOwner)
    const keys = accountId !== undefined ? remembered.accounts[accountId] : ocid === null ? undefined : remembered.characters[ocid]
    return keys === undefined ? null : spendRewardTiersOf(next, keys)
  }

  /** ① 대표 고르기. 품은 항목이 하나뿐이면 그 자리에서 항목까지 정해진다. 에픽던전은 그 던전을 마지막에 적은 주인과 그 단계로 연다 */
  function selectChoice(next: SpendCatalogChoice): void {
    setChoice(next)
    setItem(next.items.length === 1 ? next.items[0]! : null)
    setTierByForm({})
    setOptionByAxis({})
    quantityField.reset()
    setPriceText('')
    if (formsOf(next).length > 0) {
      const last = options.lastEpicDungeonRewards[next.key]?.last
      const lastValue = last === undefined ? null : ownerValueOf('ocid' in last ? { ocid: last.ocid } : { ocid: null, accountId: last.accountId })
      // 기억이 없으면 앞 타일에서 고른 주인도 비운다.
      const nextOwner = lastValue !== null && isOwnerOption(lastValue) ? lastValue : null
      setOwner(nextOwner)
      setTierByForm(rememberedTiersOf(next, nextOwner) ?? {})
    }
  }

  /** 항목 격자로 돌아가는 초기화 */
  function clearChoice(): void {
    setChoice(null)
    setItem(null)
    setTierByForm({})
    setOptionByAxis({})
    quantityField.reset()
    setPriceText('')
  }

  /**
   * 캐릭터 칸 고르기. 새 에픽던전 리워드는 단계가 바꾼 주인의 기억으로 바뀌고, 기억이 없으면 0단계다. 빈 칸에서 처음 고른 주인의 기억이
   * 없으면 먼저 고른 단계를 그대로 둔다.
   */
  function selectOwner(next: string | null): void {
    setOwner(next)
    if (editing !== undefined || choice === null || forms.length === 0 || next === owner) return
    const remembered = rememberedTiersOf(choice, next)
    if (remembered === null && owner === null) return
    setTierByForm(remembered ?? {})
  }

  const draft: SpendDraft = {
    ...ownerFieldsOf(owner),
    spentOn: options.dateKey,
    category,
    // 그때 이름. 형태가 있으면 고른 단계들이 이름에 든다(`하이마운틴 EXP 1단계, 솔 2단계`).
    item: forms.length > 0 ? rewardName : (item?.name ?? null),
    // 한 기록이 형태 둘을 함께 지므로 형태가 있으면 항목 key 하나가 아니라 형태별 항목 key 다.
    itemKey: forms.length > 0 ? null : (item?.key ?? null),
    formItemKeys: forms.length > 0 && choice !== null ? spendRewardItemKeys(choice, tierByForm) : null,
    // 종류는 아이템 구매의 것이다. 장비를 산 컨텐츠 지출 같은 행이 생기지 않게 비운다.
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity,
    mesoAmount: currency === 'meso' ? amount : null,
    tariffMeso: null,
    pointAmount: usesPoint ? amount : null,
    pointPer100mMeso: usesPoint ? rate : null,
    cashAmount: null,
    hexa: null,
  }
  const categoryName = spendCategoryNameOf(category)

  return {
    /** 항목 격자의 묶음. 적는 날의 기간에 열린 것만 선다 */
    groups: spendGroupsOf(category, options.dateKey),
    choice,
    selectChoice,
    clearChoice,
    /** 창 머리의 이름. 대표를 고르면 그 이름이고, 고쳐 연 기록을 카탈로그가 못 찾으면 기록에 적힌 이름이다 */
    title: choice?.label ?? editing?.item ?? categoryName,
    owner,
    selectOwner,
    /** 형태 줄. 형태마다 0단계부터 대표의 단계까지 고른다 */
    forms,
    tierOptions: choice === null ? [] : [BASE_TIER, ...choice.items.map(tierNameOf)],
    tierOf: (form: string) => tierByForm[form] ?? BASE_TIER,
    setTier: (form: string, tier: string) => setTierByForm((current) => ({ ...current, [form]: tier })),
    /** 주화 줄이 서는가. 단계를 고르기 전에도 줄을 세울지 정하므로 고른 것을 안 본다 */
    givesCoins: choice !== null && choice.items.some((each) => (each.rewardCoinQuantity ?? 0) > 0),
    coins,
    coinMeso: rewardCoinMeso(coins),
    /** 축 줄. 남은 항목이 그 축을 안 가지면 잠긴다 */
    axes,
    optionOf: (axis: string) => optionByAxis[axis] ?? null,
    /** 축 줄을 누를 수 있는가. 앞서 고른 값과 맞는 항목이 그 축을 안 가지면 잠긴다 */
    isAxisOpen: (axis: string) => choice !== null && isOptionAxisOpen(choice, optionByAxis, axis),
    /** 축 하나의 값 고르기. 고른 값들이 한 항목과 꼭 맞으면 그 항목이 정해진다 */
    selectOption: (axis: string, value: string) => {
      if (choice === null) return
      const next = pickSpendOption(choice, optionByAxis, axis, value)
      setOptionByAxis(next)
      setItem(optionItemOf(choice, next))
    },
    /** 형태 없는 대표의 단계 이름들 */
    tierNames: tiers.map(tierNameOf),
    tierName: item === null ? null : tierNameOf(item),
    /** 단계 고르기. 수량은 1 로 돌아간다 */
    selectTier: (name: string) => {
      const next = tiers.find((each) => tierNameOf(each) === name)
      if (next === undefined) return
      setItem(next)
      quantityField.reset()
    },
    /** 칸 줄 아래 판의 맥락. 고른 항목이나 대표의 이름이다 */
    context: item?.name ?? choice?.label,
    /** 대표를 고르기 전에는 없다. 칸 줄의 수량 · 시세와 큰 숫자가 이것을 본다 */
    scope,
    typesPrice,
    priceText,
    setPriceText,
    /** 수량 줄이 서는가. 상한이 1 이면 1 밖에 못 치는 칸이라 안 세운다 */
    showsQuantity: scope !== null && scope.maxQuantity !== 1,
    /** 수량 상한. 있으면 스테퍼, 없으면 치는 칸이다 */
    maxQuantity: scope?.maxQuantity,
    quantity: { ...quantityField, set: (next: string) => quantityField.set(capQuantityText(next, scope?.maxQuantity)) },
    /** 수량 칸의 칩. 버프 · 주문서만 개수가 정해져 있고 자릿수가 커 칩을 받는다 */
    quantityChips: category === 'buff' || category === 'scroll' ? COUNT_QUICK_ADDS : [],
    usesPoint,
    rateText,
    setRateText,
    rate,
    /** 큰 숫자. 언제나 메소이고 메포 항목은 시세로 옮기고 주화 판매가를 뺀 값이다 */
    totalMeso,
    canSave,
    draft,
  }
}
