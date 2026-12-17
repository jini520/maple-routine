/**
 * 거래 내역 상세 시트의 브라우저 판. 아이템 블록 · 금액 칸 · 큰 금액 · 메모를 담은 읽기 전용 시트이고, 앱처럼 화면 상자 바닥에 열린 모양.
 * 아이템 블록은 앱처럼 인벤토리 판매 시트의 것이다
 */
import { tradeDetailOf } from '@maple-routine/core/features/trade-history/detail'
import { tradeDateLabel, type TradeRow } from '@maple-routine/core/features/trade-history/rows'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { AmountFigure } from '../../parts/molecules/AmountFigure'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { MemoField } from '../../parts/molecules/MemoField'
import { BottomSheet, SheetActionButton } from '../../parts/organisms/BottomSheet'
import { FieldCard, FieldRow } from '../cashbook/sheet-fields'
import { ItemBlock } from '../inventory/InventorySaleSheet'

/**
 * 거래 한 줄의 상세. 칸 · 금액은 앱과 같은 `tradeDetailOf` 로 센다
 * @example <TradeDetailSheet row={row} todayDateKey="2026-11-26" onGoToTrade={noop} onClose={noop} />
 */
export function TradeDetailSheet(props: {
  row: TradeRow
  todayDateKey: string
  onGoToTrade: () => void
  onClose: () => void
}): React.JSX.Element {
  const { row } = props
  const detail = tradeDetailOf(row)
  return (
    <BottomSheet
      testId="trade-detail-sheet"
      label={detail.title}
      onClose={props.onClose}
      header={
        <View className="flex-row items-center justify-between gap-2">
          <Text testID="trade-detail-title" className="shrink text-base font-bold text-text">
            {detail.title}
          </Text>
          <DateSelect
            readOnly
            dateKey={row.dateKey}
            label="거래한 날"
            text={tradeDateLabel(row.dateKey, props.todayDateKey, true)}
            testID="trade-detail-date"
          />
        </View>
      }
      footer={<SheetActionButton testID="trade-detail-go" label="거래로 이동" onPress={props.onGoToTrade} />}
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <ItemBlock
            icon={row.icon}
            name={row.name}
            ownerLabel="캐릭터"
            owner={row.ownerName}
            right={
              row.quantity === null ? undefined : (
                <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
                  {row.quantity}
                </Text>
              )
            }
          />
          {detail.cells.map((cell) => (
            <FieldRow key={cell.label} label={cell.label} testID={`trade-detail-cell-${cell.label}`}>
              <Text className="text-right text-sm font-semibold text-text" style={TABULAR_NUMS}>
                {cell.value}
              </Text>
              {cell.unit !== null && <Text className="ml-1.5 shrink-0 text-xs text-text-muted">{cell.unit}</Text>}
            </FieldRow>
          ))}
        </FieldCard>
        <AmountFigure value={detail.amount.value} unit={detail.amount.unit} testID="trade-detail-amount" />
        {row.memo !== null && <MemoField testID="trade-detail-memo" memo={row.memo} />}
      </View>
    </BottomSheet>
  )
}
