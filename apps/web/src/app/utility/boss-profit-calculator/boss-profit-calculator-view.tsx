import type { CalculatorBoard } from '@maple-routine/core/features/boss-profit-calculator/use-calculator-board'
import { bossPayoutMeso } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'

import { CalculatorBossCard, CalculatorCharacterCard, CalculatorSaveBar, CalculatorTotalCard } from '../../../components/organisms/CalculatorCards'
import { BossProfitCalculatorBody } from '../../../components/templates/BossProfitCalculatorBody'

export interface BossProfitCalculatorViewProps {
  readonly faq: FaqSheetContent | null
  readonly board: CalculatorBoard
  /** 고른 캐릭터 */
  readonly selected: NonNullable<CalculatorBoard['selected']>
  /** 좁은 폭의 보스 카드 메뉴를 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly menuOpened?: boolean
  readonly onOpenRecords: () => void
  readonly onSave: () => void
  /** `결과 저장` 이 서버 답을 기다리는 중인가 */
  readonly saving?: boolean
  readonly onOpenPicker: () => void
  readonly onImport: () => void
  readonly onReset: () => void
  readonly onChangeDifficulty: (bossKey: string, difficulty: BossDifficulty) => void
  readonly onChangePartySize: (bossKey: string, partySize: number) => void
  readonly onOpenParty: (bossKey: string) => void
}

/**
 * 주간 보스 수입 계산기의 그리는 부분. 셈판(`CalculatorBoard`)에서 합계 · 캐릭터 · 보스 카드를 채운다. 셈판은 배선이 스토어에서 읽고,
 * 튜토리얼의 데모 화면은 지어낸 셈판을 준다.
 *
 * @example <BossProfitCalculatorView faq={faq} board={board} selected={selected} … onSave={startSave} />
 */
export function BossProfitCalculatorView({ faq, board, selected, menuOpened, onOpenRecords, onSave, saving, ...edit }: BossProfitCalculatorViewProps) {
  const autoFeePercent = board.autoFeePercentOf(selected.ocid)
  const face = { name: selected.characterName, imageUrl: selected.imageUrl ?? null }
  return (
    <BossProfitCalculatorBody
      faq={faq}
      state="ready"
      onOpenRecords={onOpenRecords}
      onSave={onSave}
      saving={saving}
      saveBar={<CalculatorSaveBar character={face} total={board.selectedTotal} saving={saving} onSave={onSave} />}
      totalCard={<CalculatorTotalCard characters={board.characterTotals} bossCount={board.bossCount} selectedOcid={selected.ocid} />}
      characterCards={board.characters.map((character) => (
        <CalculatorCharacterCard
          key={character.ocid}
          character={{ name: character.characterName, level: character.level ?? null, imageUrl: character.imageUrl ?? null }}
          meso={board.characterTotals.find((total) => total.ocid === character.ocid)?.meso ?? 0}
          chosenBosses={board.countedBossesOf(character.ocid)}
          selected={character.ocid === selected.ocid}
          onSelect={() => void board.select(character.ocid)}
        />
      ))}
      bossCard={
        <CalculatorBossCard
          character={face}
          total={board.selectedTotal}
          bosses={board.selectedBosses}
          countedBosses={board.countedBosses}
          payoutOf={(boss) => bossPayoutMeso(boss, board.now, autoFeePercent)}
          menuOpened={menuOpened}
          {...edit}
        />
      }
    />
  )
}
