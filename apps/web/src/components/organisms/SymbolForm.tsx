'use client'

import type { SpendDraft } from '@maple-routine/core/features/cashbook/records'
import { useSymbolSpendForm } from '@maple-routine/core/features/cashbook/symbol-spend-form'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import type { SpendRecord } from '@maple-routine/core/storage/spend'

import { AmountFigure } from '../molecules/AmountFigure'
import { LevelRangeGrid } from '../molecules/LevelRangeGrid'
import { CharacterSelectRow, FieldCard, SaveFooter, SelectRow, characterSelectOptions, type CashbookCharacter } from './CashbookFields'

/**
 * 지출 심볼 강화 폼. 앱 시트의 `SymbolForm` 이고, 캐릭터 · 심볼 · 레벨 차례다. 값과 저장할 기록은 앱과 같은 core `useSymbolSpendForm` 이
 * 낸다. 금액은 강화 전부터 강화 후 바로 앞까지 단계 비용의 합이라 치는 칸이 없다.
 *
 * 심볼은 캐릭터마다 레벨이 따로라 메이플 ID 보기를 두지 않는다. 심볼 목록은 고른 캐릭터의 레벨로 거르고 묶음(아케인 · 어센틱 · 만렙)마다
 * 머리가 선다. 심볼을 고르기 전에는 만렙을 몰라 격자가 흐리게 잠기고, 레벨 줄 머리가 심볼을 먼저 고르라고 말한다.
 *
 * @example <SymbolForm editing={record} dateKey={dateKey} characters={characters} loadRememberedLevels={loadRememberedLevels} onSave={save} onClose={close} />
 */
export function SymbolForm(props: {
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터의 기억한 심볼 레벨 조회. 강화 전이 그 레벨로 선다 */
  readonly loadRememberedLevels: (ocid: string, kind: 'symbol') => Promise<Readonly<Record<string, number>>>
  readonly onSave: (draft: SpendDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useSymbolSpendForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    loadRememberedLevels: props.loadRememberedLevels,
  })
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const { found } = form

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
        <FieldCard>
          <CharacterSelectRow
            optionCount={props.characters.length}
            options={characterSelectOptions(props.characters)}
            selected={form.ocid}
            onSelect={form.selectCharacter}
          />
          <SelectRow
            label="심볼"
            placeholder="심볼 선택"
            options={form.symbolOptions.map((each) => ({ value: each.value, label: each.label, group: each.group, icon: getAssetImage(each.iconAssetId) }))}
            selected={form.symbolKey}
            onSelect={form.selectSymbol}
          />
          <div className="flex flex-col gap-2 rounded-[10px] bg-field px-3 py-2.5">
            {found === null ? (
              <div className="flex h-7 items-center justify-between">
                <span className="text-xs text-text-muted">레벨</span>
                <span className="text-xs text-text-subtle">심볼을 먼저 고르세요</span>
              </div>
            ) : null}
            <LevelRangeGrid
              min={1}
              max={found?.group.maxLevel ?? 20}
              range={form.range}
              editing={form.editingEnd}
              disabled={found === null}
              onChange={form.changeRange}
            />
          </div>
        </FieldCard>
      </div>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => {
          if (form.draft !== null) void submit(form.draft)
        }}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.amount} unit="메소" />
      </SaveFooter>
    </>
  )
}
