'use client'

import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { useBossIncomeTransferForm, type LoadWeekCrystal } from '@maple-routine/core/features/cashbook/boss-income-transfer-form'
import type { SpendDraft, SpendSheetState } from '@maple-routine/core/features/cashbook/records'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import type { LastBossIncomeTransfers } from '@maple-routine/core/storage/last-boss-income-transfers'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { useRef } from 'react'

import { AmountFigure } from '../molecules/AmountFigure'
import {
  AmountInput,
  CharacterSelectRow,
  CheckLine,
  FeeFieldRow,
  FieldCard,
  INPUT_ROW_CLASS,
  RowLabel,
  SaveFooter,
  characterSelectOptions,
  focusRowInput,
  type CashbookCharacter,
} from './CashbookFields'

/**
 * 지출 주간 보스 수입 이전 폼. 다른 계정 캐릭터의 메소를 경매장으로 옮길 때 빠진 수수료를 보내는 캐릭터의 `기타` 지출로 적는다. 앱 시트의
 * 같은 폼과 줄 차례가 같고, 값과 저장할 기록은 core `useBossIncomeTransferForm` 이 낸다.
 *
 * 수수료율은 메소를 받는 캐릭터의 MVP 등급이다. `옮길 메소` 줄의 체크를 켜면 보내는 캐릭터의 그 주 결정석 몫이 금액에 찬다.
 *
 * @example <BossIncomeTransferForm editing={record} dateKey={dateKey} characters={characters} lastBossIncomeTransfers={last} loadWeekCrystalMeso={load} onSave={save} onClose={close} />
 */
export function BossIncomeTransferForm(props: {
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 보내는 캐릭터마다 마지막 수입 이전 */
  readonly lastBossIncomeTransfers: LastBossIncomeTransfers
  /** 한 캐릭터의 그 주 결정석 몫 조회. 렌더마다 새 함수를 넘기면 체크가 켜진 동안 조회가 렌더마다 다시 돈다 */
  readonly loadWeekCrystalMeso?: LoadWeekCrystal
  readonly onSave: (draft: SpendDraft, sheet?: SpendSheetState) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useBossIncomeTransferForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    lastBossIncomeTransfers: props.lastBossIncomeTransfers,
    loadWeekCrystalMeso: props.loadWeekCrystalMeso,
  })
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const amountRow = useRef<HTMLDivElement>(null)

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
        <FieldCard>
          <CharacterSelectRow
            label="보내는 캐릭터"
            optionCount={props.characters.length}
            options={characterSelectOptions(props.characters)}
            selected={form.sender}
            onSelect={form.selectSender}
          />
          <CharacterSelectRow
            label="받는 캐릭터"
            optionCount={props.characters.length}
            options={characterSelectOptions(form.receivers)}
            selected={form.receiver}
            onSelect={form.setReceiver}
          />
          {/* 체크는 칸 이름 바로 옆에 작은 두 줄로 선다. 보내는 캐릭터를 고르기 전에는 채울 몫이 없어 흐리다 */}
          <div ref={amountRow} onClick={focusRowInput} className={`${INPUT_ROW_CLASS} min-h-9 cursor-maple-text py-2`}>
            <RowLabel label="옮길 메소" />
            <CheckLine label={'이번주 보스\n수입 옮기기'} checked={form.fillsWeek} disabled={form.sender === null} small onToggle={form.toggleFillsWeek} />
            <AmountInput
              anchor={amountRow}
              label="옮길 메소"
              value={form.amountText}
              onChange={form.typeAmount}
              reading
              unitWord="메소"
              unitKey="bossIncomeTransfer"
              chips={MESO_QUICK_ADDS}
            />
            <span className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</span>
          </div>
          <FeeFieldRow {...form.fee.row} />
        </FieldCard>
      </div>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        removing={removing}
        onSave={() => {
          // 체크는 기록에 저장하지 않는 창의 상태라 기억에 적도록 따로 넘긴다.
          if (form.draft !== null) void submit(form.draft, form.sheet)
        }}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.feeMeso} unit="메소" />
      </SaveFooter>
    </>
  )
}
