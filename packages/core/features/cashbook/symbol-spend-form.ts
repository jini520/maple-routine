/**
 * 지출 심볼 강화 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다. 캐릭터 · 심볼 · 레벨 차례다.
 *
 * 레벨마다 비용이 달라 `unitPrice` × 수량으로 못 낸다. 금액은 강화 전부터 강화 후 바로 앞까지 단계 비용의 합이고, 저장할 때 계산해 굳힌다.
 * 강화 전은 캐릭터의 기억한 레벨로 선다.
 */
import { useRef, useState } from 'react'

import { type LevelRange, type RangeEnd } from '../../lib/cashbook/level-range'
import { findSymbol, symbolCostsFrom, symbolMenu, symbolRecordName, symbolUpgradeCost } from '../../lib/cashbook/symbol-costs'
import type { SpendRecord } from '../../storage/spend'
import type { SpendDraft } from './records'

/** 심볼을 고르기 전의 자리. 격자만 흐리게 서므로 값은 뜻이 없다 */
const EMPTY: LevelRange = { from: 1, to: 1 }

/**
 * 심볼 강화 폼이 고를 수 있는 가장 이른 날. 비용 표가 서는 첫날 전으로는 날짜를 못 고른다. 앱 머리와 웹 창의 달력이 같은 값을 쓴다.
 *
 * @param floorDateKey 가계부가 갈 수 있는 가장 이른 날
 */
export function symbolEarliestDateKey(floorDateKey: string): string {
  const tableFrom = symbolCostsFrom()
  return tableFrom !== null && tableFrom > floorDateKey ? tableFrom : floorDateKey
}

/**
 * 심볼을 고른 순간의 범위. 기억한 레벨이 있으면 그 레벨에서 한 칸 위까지이고, 없으면 묶음의 기본 범위다.
 * 만렙을 기억한 심볼은 마지막 한 단계로 연다. 올릴 단계가 없는 범위는 저장할 수 없다.
 */
function rangeFor(found: NonNullable<ReturnType<typeof findSymbol>>, remembered: number | undefined): LevelRange {
  if (remembered === undefined) return { from: found.group.defaultRange[0], to: found.group.defaultRange[1] }
  const from = Math.min(Math.max(remembered, 1), found.group.maxLevel - 1)
  return { from, to: from + 1 }
}

/** 심볼 고르개의 보기 하나. 묶음(아케인 · 어센틱 · 만렙) 머리 아래에 그림과 이름이 선다 */
export interface SymbolOption {
  readonly value: string
  readonly label: string
  /** 묶음 이름. 앞 보기와 다르면 그 앞에 묶음 머리가 선다 */
  readonly group: string
  readonly iconAssetId: string
}

/**
 * 심볼 강화 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param loadRememberedLevels 캐릭터의 기억한 심볼 레벨을 읽는 콜백. 캐릭터를 고를 때마다 부른다
 * @example const form = useSymbolSpendForm(props.editing, { dateKey, characters, loadRememberedLevels })
 */
export function useSymbolSpendForm<Character extends { readonly ocid: string; readonly level?: number | null }>(
  editing: SpendRecord | undefined,
  options: {
    readonly dateKey: string
    readonly characters: readonly Character[]
    readonly loadRememberedLevels: (ocid: string, kind: 'symbol') => Promise<Readonly<Record<string, number>>>
  },
) {
  const isEditing = editing !== undefined
  const [symbolKey, setSymbolKey] = useState<string | null>(editing?.itemKey ?? null)
  const [range, setRange] = useState<LevelRange>(() => ({ from: editing?.levelFrom ?? EMPTY.from, to: editing?.levelTo ?? EMPTY.to }))
  /** 격자에서 지금 고르는 쪽. 강화 전부터 고른다. 기억한 레벨이 맞으면 그 칸을 한 번 눌러 강화 후로 넘어간다 */
  const [editingEnd, setEditingEnd] = useState<RangeEnd>('from')
  const [ocid, setOcid] = useState<string | null>(editing?.ocid ?? null)
  /** 그 캐릭터의 기억한 심볼 레벨. 강화 전과 만렙 묶음을 가른다. 다른 캐릭터의 것이 남지 않게 ocid 를 함께 든다 */
  const [symbolLevels, setSymbolLevels] = useState<{ ocid: string; levels: Readonly<Record<string, number>> } | null>(null)
  /**
   * 지금 고른 심볼. 기억이 늦게 오는 사이 심볼이 바뀌거나 지워질 수 있어 응답이 렌더 때의 값이 아니라 이것을 본다.
   * 심볼은 `selectSymbol` 로만 바뀌고 거기서 함께 맞춘다.
   */
  const symbolKeyRef = useRef(symbolKey)

  const found = findSymbol(symbolKey)
  const remembered = symbolLevels !== null && symbolLevels.ocid === ocid ? symbolLevels.levels : null
  const character = ocid === null ? null : (options.characters.find((each) => each.ocid === ocid) ?? null)
  const menu = symbolMenu(character === null ? null : { level: character.level ?? null, symbolLevels: remembered })
  const symbolOptions: SymbolOption[] = menu.flatMap((section) =>
    section.symbols.map((symbol) => ({ value: symbol.key, label: symbol.name, group: section.name, iconAssetId: symbol.iconAssetId })),
  )
  // 단계마다 적는 날짜의 주간 기간에 유효한 줄을 더한다. 표가 서기 전 날짜거나 비용이 없는 레벨이면 null 이라 저장을 막는다.
  const cost = found === null ? null : symbolUpgradeCost(found.symbol, range.from, range.to, options.dateKey)
  const amount = cost ?? 0
  // 표가 서는 첫날 전으로는 날짜를 못 고른다. 그 전 날짜로 열린 폼은 저장을 막는다. 안내는 없다(사용자 지정).
  const tableFrom = symbolCostsFrom()
  const beforeTable = !isEditing && tableFrom !== null && options.dateKey < tableFrom

  function selectSymbol(key: string | null, levels: Readonly<Record<string, number>> | null = remembered): void {
    const next = findSymbol(key)
    symbolKeyRef.current = next === null ? null : next.symbol.key
    setSymbolKey(symbolKeyRef.current)
    setRange(next === null ? EMPTY : rangeFor(next, levels?.[next.symbol.key]))
    setEditingEnd('from')
  }

  function selectCharacter(next: string | null): void {
    setOcid(next)
    const nextCharacter = next === null ? null : (options.characters.find((each) => each.ocid === next) ?? null)
    // 새 캐릭터가 못 쓰는 심볼을 고른 채 두면 화면과 기록이 갈린다. 수정에서는 기록의 심볼을 지키고 만렙 여부는 거르지 않으므로(만렙
    // 묶음에 남는다) 레벨로만 본다.
    if (!isEditing && found !== null && nextCharacter?.level != null && found.symbol.requiredLevel > nextCharacter.level) {
      selectSymbol(null)
    }
    if (next === null) return
    void options.loadRememberedLevels(next, 'symbol').then((levels) => {
      setSymbolLevels({ ocid: next, levels })
      // 기억이 늦게 와도 고른 심볼의 강화 전을 그 값으로 맞춘다. 수정은 기록의 레벨을 지킨다.
      if (!isEditing && symbolKeyRef.current !== null) selectSymbol(symbolKeyRef.current, levels)
    })
  }

  const canSave = ocid !== null && found !== null && cost !== null && range.to > range.from && !beforeTable
  const draft: SpendDraft | null =
    !canSave || found === null
      ? null
      : {
          ocid,
          spentOn: options.dateKey,
          category: 'symbol',
          item: symbolRecordName(found.symbol.name, range.from, range.to),
          itemKey: found.symbol.key,
          formItemKeys: null,
          itemKind: null,
          levelFrom: range.from,
          levelTo: range.to,
          // 수량 칸의 뜻은 `unitPrice` × 수량이라 여기서 안 쓴다.
          quantity: null,
          mesoAmount: amount,
          tariffMeso: null,
          pointAmount: null,
          pointPer100mMeso: null,
          cashAmount: null,
          hexa: null,
        }

  return {
    ocid,
    selectCharacter,
    symbolKey,
    /** 고른 심볼과 그 묶음. 격자의 만렙(`group.maxLevel`)과 그림이 여기서 온다 */
    found,
    selectSymbol: (key: string | null) => selectSymbol(key),
    symbolOptions,
    range,
    editingEnd,
    /** 격자의 탭 · 칸이 낸 다음 범위와 고를 쪽 */
    changeRange: (next: { readonly range: LevelRange; readonly editing: RangeEnd }) => {
      setRange(next.range)
      setEditingEnd(next.editing)
    },
    amount,
    canSave,
    /** 저장할 기록. 저장할 수 없으면 `null` 이다 */
    draft,
  }
}
