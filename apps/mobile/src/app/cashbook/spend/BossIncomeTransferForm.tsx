/**
 * 주간 보스 수입 이전 폼. 다른 계정 캐릭터의 메소를 경매장으로 옮길 때 빠진 수수료를 보내는 캐릭터의 `기타` 지출로 적는다.
 *
 * 수수료율은 메소를 받는 캐릭터의 MVP 등급이다. 금액은 사용자가 치고, 체크 박스는 그 주 결정석 몫을 채울 뿐이다. 값과 저장할
 * 기록은 웹 창과 같은 core `useBossIncomeTransferForm` 이 낸다.
 */
import { Pressable } from 'react-native'

import { Text } from '../../../components/atoms'
import { CheckBox } from '../../../components/atoms/CheckBox/CheckBox'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { useBossIncomeTransferForm } from '@maple-routine/core/features/cashbook/boss-income-transfer-form'
import { spendCategoryNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { characterDecorOf, requiredCharacterOptions } from '../character-options'
import { AmountInput, FieldCard, FieldRow, SelectRow } from '../sheet-fields'
import { type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'

export function BossIncomeTransferForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useBossIncomeTransferForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    lastBossIncomeTransfers: props.lastBossIncomeTransfers,
    loadWeekCrystalMeso: props.loadWeekCrystalMeso,
  })
  const { sender, fillsWeek, fee } = form
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => {
      // 체크는 기록에 저장하지 않는 시트의 상태라 기억에 적도록 따로 넘긴다.
      if (form.draft !== null) void submit(form.draft, form.sheet)
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  useHeaderSlot(props.setHeader, {
    title: spendCategoryNameOf(props.category),
    dateKey: props.dateKey,
    todayDateKey: props.todayDateKey,
    earliestDateKey: props.earliestDateKey,
    onDateChange: props.onDateChange,
    onBack: editing ? undefined : props.onBack,
  })

  return (
    <>
      <FieldCard>
        <SelectRow
          testID="spend-sheet-transfer-sender"
          label="보내는 캐릭터"
          placeholder={characterPlaceholder}
          options={requiredCharacterOptions(props.characters)}
          selected={sender}
          onSelect={form.selectSender}
          decorOf={characterDecorOf(props.characters)}
        />
        <SelectRow
          testID="spend-sheet-transfer-receiver"
          label="받는 캐릭터"
          placeholder={characterPlaceholder}
          options={requiredCharacterOptions(form.receivers)}
          selected={form.receiver}
          onSelect={form.setReceiver}
          decorOf={characterDecorOf(props.characters)}
        />
        <FieldRow label="옮길 메소">
          {/* 헥사 매트릭스의 `보관 중인 조각도 지출로 기록하기` 와 같은 모양이다. 칸 이름 바로 옆에 작은 두 줄로 선다. */}
          <Pressable
            role="checkbox"
            aria-label="이번주 보스 수입 옮기기"
            aria-checked={fillsWeek}
            testID="spend-sheet-transfer-week"
            disabled={sender === null}
            onPress={form.toggleFillsWeek}
            hitSlop={8}
            className={`flex-row items-center gap-2${sender === null ? ' opacity-40' : ''}`}
          >
            <CheckBox checked={fillsWeek} />
            <Text className="text-11 text-text-muted">{'이번주 보스\n수입 옮기기'}</Text>
          </Pressable>
          <AmountInput
            testID="spend-sheet-transfer-amount"
            label="옮길 메소"
            icon="meso"
            unit="메소"
            reading
            unitKey="bossIncomeTransfer"
            value={form.amountText}
            onChange={form.typeAmount}
          />
          <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
        </FieldRow>
        <FeeRow testID="spend-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <AmountFigure value={form.feeMeso} unit="메소" testID="spend-sheet-amount" />
    </>
  )
}
