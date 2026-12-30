/**
 * 심볼 강화의 폼. 분류를 고르면 곧바로 선다. 캐릭터 · 심볼 · 레벨 · 금액 차례이고, 값과 저장할 기록은 웹 창과 같은 core
 * `useSymbolSpendForm` 이 낸다.
 */
import { Image, View } from 'react-native'

import { CellButton, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { SelectChevron, SelectField, type SelectOption } from '../../../components/organisms/SelectField/SelectField'
import { symbolEarliestDateKey, useSymbolSpendForm } from '@maple-routine/core/features/cashbook/symbol-spend-form'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { spendCategoryNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { findSymbol } from '@maple-routine/core/lib/cashbook/symbol-costs'
import { FIELD_CELL_CLASS, FieldCard, OwnerField } from '../sheet-fields'
import { type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { LevelRangeGrid } from './LevelRangeGrid'

export function SymbolForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useSymbolSpendForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    loadRememberedLevels: props.loadRememberedLevels,
  })
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const { found, range } = form
  const options: SelectOption[] = form.symbolOptions.map((each) => ({ value: each.value, label: each.label, group: each.group }))

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => {
      if (form.draft !== null) void submit(form.draft)
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  const icon = found === null ? null : getAssetImage(found.symbol.iconAssetId)

  useHeaderSlot(props.setHeader, {
    title: spendCategoryNameOf(props.category),
    dateKey: props.dateKey,
    todayDateKey: props.todayDateKey,
    // 표가 서는 첫날 전으로는 날짜를 못 고른다.
    earliestDateKey: symbolEarliestDateKey(props.earliestDateKey),
    onDateChange: props.onDateChange,
    onBack: editing ? undefined : props.onBack,
  })

  return (
    <>
      <FieldCard>
        {/* 심볼은 캐릭터마다 레벨이 따로라 메이플 ID 를 두지 않는다. 고른 캐릭터의 레벨로 목록을 거른다. */}
        <OwnerField characters={props.characters} accounts={[]} selected={form.ocid} onSelect={form.selectCharacter} testID="spend-sheet-chain" />

        <SelectField
          label="심볼"
          options={options}
          selected={form.symbolKey}
          onSelect={form.selectSymbol}
          testID="spend-sheet-symbol"
          boxClassName={FIELD_CELL_CLASS}
          renderTrigger={(open, isOpen) => (
            <CellButton
              role="button"
              aria-label="심볼"
              testID="spend-sheet-symbol"
              onPress={open}
              className="min-h-6 flex-1 flex-row items-center gap-3"
            >
              <Text className="shrink-0 text-xs text-text-muted">심볼</Text>
              <View className="ml-auto shrink flex-row items-center gap-1.5">
                {icon !== null && (
                  <Image
                    testID="spend-sheet-symbol-icon"
                    source={icon}
                    resizeMode="contain"
                    style={{ width: 22, height: 22 }}
                  />
                )}
                <Text numberOfLines={1} className={`shrink text-sm ${found === null ? 'text-text-disabled' : 'font-semibold text-text'}`}>
                  {found === null ? '심볼 선택' : found.symbol.name}
                </Text>
              </View>
              <SelectChevron open={isOpen} />
            </CellButton>
          )}
          renderOption={(option, isSelected) => {
            const symbol = findSymbol(option.value)?.symbol
            const optionIcon = symbol === undefined ? null : getAssetImage(symbol.iconAssetId)
            return (
              <View className="flex-row items-center gap-2.5">
                {optionIcon !== null && (
                  <Image source={optionIcon} resizeMode="contain" style={{ width: 26, height: 26 }} />
                )}
                <Text numberOfLines={1} className={`text-sm ${isSelected ? 'font-semibold text-primary-ink' : 'text-text'}`}>
                  {option.label}
                </Text>
              </View>
            )
          }}
        />

        <View className={`${FIELD_CELL_CLASS} flex-col items-stretch gap-2`}>
          {found === null && (
            <View className="min-h-7 flex-row items-center justify-between">
              <Text className="text-xs text-text-muted">레벨</Text>
              <Text className="text-xs text-text-disabled">심볼을 먼저 고르세요</Text>
            </View>
          )}
          <LevelRangeGrid
            min={1}
            max={found?.group.maxLevel ?? 20}
            range={range}
            editing={form.editingEnd}
            disabled={found === null}
            onChange={form.changeRange}
            testID="spend-sheet-symbol-level"
          />
        </View>
      </FieldCard>

      <AmountFigure value={form.amount} unit="메소" testID="spend-sheet-amount" />
    </>
  )
}
