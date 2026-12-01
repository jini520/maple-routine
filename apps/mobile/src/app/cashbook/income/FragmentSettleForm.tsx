/**
 * 솔 에르다 조각 정산 칸. 사냥 전리품 판매의 `조각` 칸이고, 사냥에서 가격을 나중에 입력으로 보관한 조각을 판 날에 적는다.
 *
 * 보관은 캐릭터별이고, 시트 머리에서 고른 날과 그 뒤 모든 날의 남은 개수 가운데 가장 작은 값이다. 그래서 캐릭터가
 * 필수이고, 날짜나 캐릭터를 바꾸면 다시 센다. 보관 개수는 저장하지 않고 기록에서 세며 그 조회는 화면이 넘긴다.
 *
 * 캐릭터에 `모든 캐릭터` 를 고르면 개수를 못 치고, 보관이 있는 캐릭터마다 그 보관을 한 줄씩 저장한다.
 * 한 줄로 묶으면 캐릭터별로 세는 보관이 어느 캐릭터에서도 줄지 않는다.
 *
 * 금액은 `개수 × 개당 가격` 에서 판매 수수료를 뗀 값이다. 개수는 `quantity` 칸에 담아 수정으로 열 때
 * 단가를 `(받은 돈 + 뗀 몫) ÷ 개수` 로 되짚는다. 기록의 분류는 `sol_erda_fragment` 그대로라 이미 적힌 정산 기록과 같다.
 */
import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { AmountInput, FieldCard } from '../sheet-fields'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { type IncomeDraft, type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { useFragmentSettleForm, type LoadFragmentStorage } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import { LootBlock, LootLine } from './loot-block'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'

export function FragmentSettleForm(
  props: IncomeFormProps & {
    /** 고른 캐릭터. 캐릭터 줄은 분류를 바꿔도 남게 사냥 전리품 판매 폼이 든다. */
    ocid: string | null
    /** 카드 맨 위에 서는 캐릭터 · 분류 줄. */
    head: React.ReactNode
    /** 블록 머리의 그림 · 이름. 사냥 전리품 표의 조각 줄이다. */
    iconAssetId: string
    name: string
    /** 보관 개수 조회. 폼은 `storage/` 를 모른다. */
    loadFragmentStorage: LoadFragmentStorage
    onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  // 보유 개수 · 금액 · 저장할 기록은 웹의 창과 같은 core 훅이 낸다.
  const form = useFragmentSettleForm(props.editing, {
    ocid: props.ocid,
    dateKey: props.dateKey,
    characters: props.characters,
    loadFragmentStorage: props.loadFragmentStorage,
  })
  const { all, countText, setCountText, priceText, setPriceText, storage, count, countChips, fee } = form
  const { saving, submit, submitMany, remove } = useSheetSubmit(props)

  useSaveSlot(props.setSave, {
    editing,
    canSave: form.canSave,
    saving,
    onSave: () => {
      if (all) {
        void submitMany(form.drafts)
        return
      }
      if (form.drafts[0] !== undefined) void submit(form.drafts[0])
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  return (
    <>
      <FieldCard>
        {props.head}

        {/* 개수를 치면서 상한인 보유 개수를 같은 블록 머리에서 본다(사용자 지정 2026-10-29). */}
        <LootBlock
          iconAssetId={props.iconAssetId}
          name={props.name}
          right={
            <>
              <Text className="text-11 text-text-muted">보유</Text>
              <Text
                testID="income-sheet-fragment-storage"
                className="text-xs font-bold text-text"
                style={TABULAR_NUMS}
              >
                {storage === null ? '-' : `${storage}개`}
              </Text>
            </>
          }
        >
          <LootLine label="개당 가격" unit="메소">
            <AmountInput
              testID="income-sheet-settle-price"
              label="개당 가격"
              context={props.name}
              icon="meso"
              unit="메소"
              reading
              chips={FRAGMENT_PRICE_QUICK_ADDS}
              value={priceText}
              onChange={setPriceText}
            />
          </LootLine>
          <LootLine label="개수" unit="개">
            {all ? (
              // 모든 캐릭터는 보관을 전부 판다. 칠 값이 없어 누르개가 아니다.
              <Text
                testID="income-sheet-settle-count"
                className="h-5 flex-1 text-right text-sm font-semibold text-text"
                style={TABULAR_NUMS}
              >
                {count.toLocaleString()}
              </Text>
            ) : (
              <AmountInput
                testID="income-sheet-settle-count"
                label="개수"
                context={props.name}
                icon="fragment"
                unit="개"
                chips={countChips}
                value={countText}
                onChange={setCountText}
              />
            )}
          </LootLine>
        </LootBlock>

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <AmountFigure value={form.amount} unit="메소" testID="income-sheet-amount" />
    </>
  )
}
