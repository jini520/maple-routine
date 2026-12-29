/**
 * 보유를 세어 파는 칸. 사냥 전리품 판매의 `조각` · `코어` 칸이고, 사냥에서 가격을 비워 보관한 것을 판 날에 적는다.
 *
 * 보유는 캐릭터별이고, 시트 머리에서 고른 날과 그 뒤 모든 날의 남은 개수 가운데 가장 작은 값이다. 그래서 캐릭터가
 * 필수이고, 날짜나 캐릭터를 바꾸면 다시 센다. 보유 개수는 저장하지 않고 기록에서 센다.
 *
 * 캐릭터에 `모든 캐릭터` 를 고르면 개수를 못 치고, 보유가 있는 캐릭터와 아이템마다 그 보유를 한 줄씩 저장한다.
 * 한 줄로 묶으면 캐릭터별로 세는 보유가 어느 캐릭터에서도 줄지 않는다.
 *
 * 금액은 `개수 × 개당 가격` 에서 판매 수수료를 뗀 값이다. 조각 기록의 분류는 `sol_erda_fragment` 그대로라 이미 적힌 정산
 * 기록과 같고, 코어는 소비 · 이벤트와 같은 `hunt_loot_sale` 이다.
 */
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { useSettleForm, type HeldLoot, type HeldStandIn, type SettleItem } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { TutorialAnchor } from '../../../lib/tutorial-anchor'
import { AmountInput, FieldCard } from '../sheet-fields'
import { type IncomeDraft, type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { LootBlock, LootLine } from './loot-block'

export function SettleForm(
  props: IncomeFormProps & {
    /** 고른 캐릭터. 캐릭터 줄은 분류를 바꿔도 남게 사냥 전리품 판매 폼이 든다. */
    ocid: string | null
    /** 카드 맨 위에 서는 캐릭터 · 분류 줄. */
    head: React.ReactNode
    /** 블록으로 서는 아이템. 조각 칸은 조각 하나, 코어 칸은 보유한 코어이고 아무도 없으면 코어 전부다. */
    items: readonly SettleItem[]
    held: HeldLoot | null
    /** 대표 캐릭터 줄이 함께 세는 뺀 캐릭터. 인벤토리의 사냥 칸에서 열면 있다. */
    standIn?: HeldStandIn
    onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  },
): React.JSX.Element {
  // 보유 개수 · 금액 · 저장할 기록은 웹의 창과 같은 core 훅이 낸다.
  const form = useSettleForm(props.editing ?? props.seed, props)
  const { all, drafts, fee } = form
  const { saving, removing, submit, submitMany, remove } = useSheetSubmit(props)

  useSaveSlot(props.setSave, {
    editing: props.editing !== undefined,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => {
      if (all || drafts.length > 1) {
        void submitMany(drafts)
        return
      }
      if (drafts[0] !== undefined) void submit(drafts[0])
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  return (
    <>
      <FieldCard>
        {props.head}

        {form.lines.map((line) => {
          const id = (name: string) => `income-sheet-${name}${line.itemKey === null ? '' : `-${line.itemKey}`}`
          return (
            // 개수를 치면서 상한인 보유 개수를 같은 블록 머리에서 본다(사용자 지정 2026-10-29).
            <LootBlock
              key={line.id}
              iconAssetId={line.iconAssetId}
              name={line.name}
              right={
                <>
                  <Text className="text-11 text-text-muted">보유</Text>
                  <Text
                    testID={line.itemKey === null ? 'income-sheet-fragment-storage' : `income-sheet-core-storage-${line.itemKey}`}
                    className="text-xs font-bold text-text"
                    style={TABULAR_NUMS}
                  >
                    {line.storage === null ? '-' : `${line.storage.toLocaleString()}개`}
                  </Text>
                </>
              }
            >
              <TutorialAnchor name="loot-price">
                <LootLine label="개당 가격" unit="메소">
                  <AmountInput
                    testID={id('settle-price')}
                    label="개당 가격"
                    context={line.name}
                    icon="meso"
                    unit="메소"
                    reading
                    chips={FRAGMENT_PRICE_QUICK_ADDS}
                    value={line.priceText}
                    onChange={(next) => form.type(line.id, 'price', next)}
                  />
                </LootLine>
              </TutorialAnchor>
              <LootLine label="개수" unit="개">
                {all ? (
                  // 모든 캐릭터는 보유를 전부 판다. 칠 값이 없어 누르개가 아니다.
                  <Text
                    testID={id('settle-count')}
                    className="h-5 flex-1 text-right text-sm font-semibold text-text"
                    style={TABULAR_NUMS}
                  >
                    {line.count.toLocaleString()}
                  </Text>
                ) : (
                  <AmountInput
                    testID={id('settle-count')}
                    label="개수"
                    context={line.name}
                    icon={getAssetImage(line.iconAssetId) ?? undefined}
                    unit="개"
                    chips={line.countChips}
                    value={line.countText}
                    onChange={(next) => form.type(line.id, 'count', next)}
                  />
                )}
              </LootLine>
            </LootBlock>
          )
        })}

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <AmountFigure value={form.amount} unit="메소" testID="income-sheet-amount" />
    </>
  )
}
