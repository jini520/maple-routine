/**
 * 지출 헥사 매트릭스 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다. `강화 종류` 로 헥사 스킬 · 헥사
 * 스탯을 오간다.
 *
 * 헥사 강화는 메소 대신 솔 에르다 조각을 쓴다. 필요 조각에서 교환 불가를 먼저 빼고, 보관 중인 조각 사용을 켜면 같은 메이플 ID 캐릭터의
 * 보관에서 최대한 가져온다. 지출은 개당 가격을 곱할 개수 × 개당 가격이고 저장할 때 굳힌다. 헥사 스킬은 그 캐릭터의 실제 코어를 고르고 필요
 * 조각을 비용 표에서 더한다. 헥사 스탯은 활성화 조각을 체크로 더하고 강화에 쓴 조각은 직접 친다. 강화마다 개수가 달라 미리 알 수 없기
 * 때문이다.
 */
import { useEffect, useState } from 'react'

import {
  allocateHexaStorage,
  findHexaCore,
  findHexaStat,
  hexaFragmentsBetween,
  hexaFragmentsLeft,
  hexaJobCores,
  hexaPricedFragments,
  hexaSkillRecordName,
  hexaSpendMeso,
  hexaStats,
  type HexaCore,
  type HexaStorages,
} from '../../lib/cashbook/hexa-matrix'
import { type LevelRange, type RangeEnd } from '../../lib/cashbook/level-range'
import { mesoTextOf, mesoValueOf, optionalMesoTextOf, optionalMesoValueOf } from '../../lib/meso-input/meso-pad'
import type { HexaStorageChecks } from '../../storage/hexa-storage-checks'
import type { SpendRecord } from '../../storage/spend'
import type { SpendDraft } from './records'

/** `강화 종류` 세그먼트의 칸 */
export const HEXA_MODES = ['헥사 스킬', '헥사 스탯'] as const
export type HexaMode = (typeof HEXA_MODES)[number]

/** 코어를 고르기 전의 자리. 격자만 흐리게 서므로 값은 뜻이 없다 */
const EMPTY: LevelRange = { from: 0, to: 1 }

/** 코어를 고른 순간의 범위. 기억한 레벨에서 한 칸 위까지다. 만렙을 기억한 코어는 마지막 한 단계로 연다 */
function rangeFor(core: HexaCore, remembered: number | undefined): LevelRange {
  const from = Math.min(Math.max(remembered ?? 0, 0), core.kind.maxLevel - 1)
  return { from, to: from + 1 }
}

/**
 * 헥사 매트릭스 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param loadHexaStorages 보관을 가져올 캐릭터와 그 보관을 읽는 콜백. 캐릭터나 날짜가 바뀌면 다시 부른다. 렌더마다 새 함수를 넘기면 조회가
 *   렌더마다 다시 돈다
 * @example const form = useHexaMatrixForm(props.editing, { dateKey, characters, hexaStorageChecks, loadRememberedLevels, loadHexaStorages })
 */
export function useHexaMatrixForm<Character extends { readonly ocid: string; readonly jobClass?: string | null }>(
  editing: SpendRecord | undefined,
  options: {
    readonly dateKey: string
    readonly characters: readonly Character[]
    /** 새 폼의 두 체크. 직전에 새 헥사 기록을 저장한 때의 상태다 */
    readonly hexaStorageChecks: HexaStorageChecks
    readonly loadRememberedLevels: (ocid: string, kind: 'hexa') => Promise<Readonly<Record<string, number>>>
    readonly loadHexaStorages: (ocid: string, dateKey: string, excludeRecordId: string | undefined) => Promise<HexaStorages | null>
  },
) {
  const isEditing = editing !== undefined
  const editedHexa = editing?.hexa ?? null
  const [mode, setMode] = useState<HexaMode>(editedHexa?.activation != null ? '헥사 스탯' : '헥사 스킬')
  const [ocid, setOcid] = useState<string | null>(editing?.ocid ?? null)
  /** 그 캐릭터의 기억한 코어 레벨. 다른 캐릭터의 것이 남지 않게 ocid 를 함께 든다 */
  const [hexaLevels, setHexaLevels] = useState<{ ocid: string; levels: Readonly<Record<string, number>> } | null>(null)
  const [coreName, setCoreName] = useState<string | null>(mode === '헥사 스킬' ? (editing?.itemKey ?? null) : null)
  const [range, setRange] = useState<LevelRange>(() => ({ from: editing?.levelFrom ?? EMPTY.from, to: editing?.levelTo ?? EMPTY.to }))
  const [editingEnd, setEditingEnd] = useState<RangeEnd>('from')
  const [statKey, setStatKey] = useState<string | null>(mode === '헥사 스탯' ? (editing?.itemKey ?? null) : null)
  const [activation, setActivation] = useState(editedHexa?.activation === true)
  /** 헥사 스탯의 강화에 쓴 조각. 수정으로 열면 필요 조각에서 활성화 몫을 뺀 값이다 */
  const [enhanceText, setEnhanceText] = useState(() => {
    if (editedHexa?.activation == null) return ''
    const stat = findHexaStat(editing?.itemKey ?? null)
    const activationPart = editedHexa.activation ? (stat?.activationFragmentQuantity ?? 0) : 0
    return mesoTextOf(Math.max(0, editedHexa.fragmentCount - activationPart))
  })
  // 개당 가격은 빈 칸으로 연다. 마지막으로 친 값을 채우지 않는다(사용자 지정).
  const [priceText, setPriceText] = useState(optionalMesoTextOf(editedHexa?.fragmentPrice ?? null))
  const [untradableText, setUntradableText] = useState(optionalMesoTextOf(editedHexa?.untradableFragmentCount ?? null))
  // 수정은 그 기록에 저장한 체크로, 새 기록은 직전에 새 기록을 저장한 때의 체크로 연다.
  const [useStorage, setUseStorage] = useState(editedHexa?.useStorage ?? options.hexaStorageChecks.useStorage)
  const [storageAsSpend, setStorageAsSpend] = useState(editedHexa?.storageAsSpend ?? options.hexaStorageChecks.storageAsSpend)
  /**
   * 보관을 가져올 캐릭터와 그 보관. 캐릭터나 날짜를 빠르게 바꾸면 먼저 부른 응답이 늦게 올 수 있어, 지금 고른 것과 열쇠가 다른 값은 안
   * 쓴다. `value` 가 `null` 이면 한 캐릭터라도 못 읽은 것이다.
   */
  const [storages, setStorages] = useState<{ key: string; value: HexaStorages | null } | null>(null)

  const { loadHexaStorages, dateKey } = options
  const editingId = editing?.id
  const storageKey = ocid === null ? null : `${ocid}:${dateKey}`
  useEffect(() => {
    if (ocid === null) return
    const key = `${ocid}:${dateKey}`
    let live = true
    void loadHexaStorages(ocid, dateKey, editingId).then((value) => {
      if (live) setStorages({ key, value })
    })
    return () => {
      live = false
    }
  }, [ocid, dateKey, editingId, loadHexaStorages])

  const character = ocid === null ? null : (options.characters.find((each) => each.ocid === ocid) ?? null)
  const remembered = hexaLevels !== null && hexaLevels.ocid === ocid ? hexaLevels.levels : null
  const cores = character?.jobClass == null ? [] : hexaJobCores(character.jobClass)
  // 수정은 기록의 코어를 지킨다. 직업 목록에서 못 찾아도 기록의 이름으로 되짚는다.
  const core = cores.find((each) => each.name === coreName) ?? findHexaCore(coreName)
  const stat = findHexaStat(statKey)

  const skillCost = core === null ? null : hexaFragmentsBetween(core.kind.key, range.from, range.to)
  const activationFragments = stat?.activationFragmentQuantity
  const enhanceFragments = mesoValueOf(enhanceText === '' ? '0' : enhanceText)
  const fragments =
    mode === '헥사 스킬'
      ? (skillCost?.fragments ?? null)
      : stat === null
        ? null
        : enhanceFragments + (activation ? (activationFragments ?? 0) : 0)
  const price = optionalMesoValueOf(priceText)
  const untradable = optionalMesoValueOf(untradableText) ?? 0
  /** 기타 조각과 캐릭터마다 센 보관. 안 골랐거나 읽는 중이면 `undefined`, 한 자리라도 못 읽었으면 `null` 이다 */
  const loaded = storages !== null && storages.key === storageKey ? storages.value : undefined
  // 꺼져 있어도 켜면 가져올 개수를 흐리게 보이려고 센다.
  const allocation =
    fragments !== null && loaded != null ? allocateHexaStorage({ fragments, untradable, other: loaded.other, storages: loaded.hunts }) : null
  const taken = useStorage ? (allocation?.taken ?? 0) : 0
  const asSpend = useStorage && storageAsSpend
  const left = fragments === null ? null : hexaFragmentsLeft({ fragments, untradable, taken })
  const priced = fragments === null ? 0 : hexaPricedFragments({ fragments, untradable, taken, takenAsSpend: asSpend })
  // 곱할 개수가 없으면 개당 가격을 받지 않는다. 받게 하면 저장하려고 아무 값이나 넣게 된다.
  const priceNeeded = priced > 0
  const amount =
    fragments === null || !priceNeeded || price === null ? 0 : hexaSpendMeso({ fragments, untradable, price, taken, takenAsSpend: asSpend })

  function selectCharacter(next: string | null): void {
    setOcid(next)
    // 다른 캐릭터의 코어를 고른 채 두면 기록과 캐릭터가 갈린다. 수정은 기록의 코어를 지킨다.
    if (!isEditing) setCoreName(null)
    if (next === null) return
    void options.loadRememberedLevels(next, 'hexa').then((levels) => setHexaLevels({ ocid: next, levels }))
  }

  function selectCore(name: string | null): void {
    setCoreName(name)
    const next = cores.find((each) => each.name === name)
    setRange(next === undefined ? EMPTY : rangeFor(next, remembered?.[next.name]))
    setEditingEnd('from')
  }

  const isSkill = mode === '헥사 스킬'
  const canSave =
    ocid !== null &&
    (!priceNeeded || price !== null) &&
    fragments !== null &&
    // 보관을 쓰면 배분을 굳혀야 저장할 수 있다. 못 읽은 채 저장하면 보관이 줄지 않는다.
    (!useStorage || allocation !== null) &&
    (isSkill ? core !== null && skillCost !== null : stat !== null && fragments > 0)
  /** 기록의 이름과 key. 헥사 스킬은 코어 이름과 레벨 범위, 헥사 스탯은 스탯이다 */
  const target = isSkill
    ? core === null
      ? null
      : { key: core.name, item: hexaSkillRecordName(core.name, range.from, range.to) }
    : stat === null
      ? null
      : { key: stat.key, item: stat.name }
  const draft: SpendDraft | null =
    !canSave || fragments === null || target === null
      ? null
      : {
          ocid,
          spentOn: options.dateKey,
          category: 'hexa_matrix',
          item: target.item,
          itemKey: target.key,
          formItemKeys: null,
          itemKind: null,
          levelFrom: isSkill ? range.from : null,
          levelTo: isSkill ? range.to : null,
          quantity: null,
          mesoAmount: amount,
          tariffMeso: null,
          pointAmount: null,
          pointPer100mMeso: null,
          cashAmount: null,
          hexa: {
            fragmentCount: fragments,
            untradableFragmentCount: untradable,
            fragmentPrice: priceNeeded ? price : null,
            activation: isSkill ? null : activation,
            useStorage,
            storageAsSpend,
            storageUses: useStorage ? (allocation?.uses ?? []) : [],
            ...(useStorage && allocation?.otherUse !== undefined ? { otherUse: allocation.otherUse } : {}),
          },
        }

  return {
    mode,
    /** 수정으로 열면 기록이 무엇이었는지가 정해져 있어 오가지 못한다. 화면이 세그먼트를 잠근다 */
    setMode,
    ocid,
    selectCharacter,
    /** 고른 캐릭터 직업의 코어. 캐릭터나 직업을 모르면 빈 목록이다 */
    cores,
    coreName,
    core,
    selectCore,
    range,
    editingEnd,
    /** 격자의 탭 · 칸이 낸 다음 범위와 고를 쪽 */
    changeRange: (next: { readonly range: LevelRange; readonly editing: RangeEnd }) => {
      setRange(next.range)
      setEditingEnd(next.editing)
    },
    stats: hexaStats(),
    statKey,
    setStatKey,
    stat,
    activation,
    /** 활성화 조각 수. 비용을 모르는 스탯은 `undefined` 이고 체크가 잠긴다 */
    activationFragments,
    toggleActivation: () => setActivation((current) => !current),
    enhanceText,
    setEnhanceText,
    /**
     * 필요 조각 줄의 둘째 줄. 헥사 스킬은 종류와 레벨이 바로 위 칸들에 이미 보여 `null` 이다. 헥사 스탯만 활성화 몫을 가른다
     * (`활성화 50 + 강화 290`).
     */
    fragmentDetail:
      isSkill || stat === null
        ? null
        : activation && activationFragments !== undefined
          ? `활성화 ${activationFragments.toLocaleString()} + 강화 ${enhanceFragments.toLocaleString()}`
          : `강화 ${enhanceFragments.toLocaleString()}`,
    /** 고른 것이 드는 조각. 고르기 전에는 `null` 이다 */
    fragments,
    /** 교환 불가와 보관 몫을 뺀 수. 원래 수(`fragments`)와 다르면 원래 수를 취소선으로 함께 보인다 */
    left,
    untradableText,
    setUntradableText,
    useStorage,
    toggleUseStorage: () => setUseStorage((current) => !current),
    storageAsSpend,
    toggleStorageAsSpend: () => setStorageAsSpend((current) => !current),
    /** 보관에서 가져올 몫. 꺼져 있어도 켜면 가져올 개수를 보이려고 센다. 못 읽었거나 고르기 전이면 `null` 이다 */
    allocation,
    priceText,
    setPriceText,
    /** 개당 가격을 곱할 개수가 있나. 없으면 가격 칸이 잠긴다 */
    priceNeeded,
    amount,
    canSave,
    /** 저장할 기록. 저장할 수 없으면 `null` 이다 */
    draft,
  }
}
