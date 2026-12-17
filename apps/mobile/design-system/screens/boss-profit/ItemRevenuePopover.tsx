/**
 * 아이템 수입 내역 상자의 브라우저 판. 값을 매긴 기록 한 건이 한 줄이고, 아래 칸이 결정석 · 아이템 몫과 합계를 적는다. 보스 행 · 캐릭터 카드 ·
 * 총 수입이 같은 상자를 쓴다. 앱의 목록 `ScrollView` 자리는 높이 상한을 넘으면 안에서 넘기는 상자다
 */
import { formatMesoShort } from '@maple-routine/core/lib/boss/boss-profit-delta'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { sortDropsForDisplay, takeTopDropsByPayout } from '@maple-routine/core/lib/drop/drop-order'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { dropPayoutMeso, dropSplitLabel } from '@maple-routine/core/lib/drop/drop-price'

import type { ItemRevenuePopover as AppItemRevenuePopover } from '../../../src/app/boss-profit/ItemRevenuePopover'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { AnchoredPopover } from '../../parts/molecules/Popover'

export const ITEM_POPOVER_WIDTH = 248
/** 목록 상자의 높이 상한. 넘치면 안에서 넘긴다 */
const ITEM_LIST_MAX_HEIGHT = 260

export function ItemRevenuePopover(props: Parameters<typeof AppItemRevenuePopover>[0]): React.JSX.Element {
  const top =
    props.limit === undefined
      ? { shown: sortDropsForDisplay(props.drops.filter((drop) => drop.priceState === 'entered')), restCount: 0, restMeso: 0 }
      : takeTopDropsByPayout(props.drops, props.limit)
  const listed = top.shown
  const monthlyCrystal = props.monthlyCrystalMeso ?? 0
  const crystalLines =
    monthlyCrystal > 0
      ? [
          { label: '주간 결정석', meso: props.crystalMeso - monthlyCrystal },
          { label: '월간 결정석', meso: monthlyCrystal },
        ]
      : [{ label: '결정석', meso: props.crystalMeso }]

  return (
    <AnchoredPopover
      testID="item-revenue-popover"
      ariaLabel="아이템 수입"
      closeLabel="아이템 수입 닫기"
      anchor={props.anchor}
      width={ITEM_POPOVER_WIDTH}
      onClose={props.onClose}
      className="p-3"
    >
      {listed.length === 0 ? (
        <Text className="py-1.5 text-center text-11 text-text-disabled">가격을 입력한 아이템이 없어요</Text>
      ) : (
        <View testID="item-revenue-list" className="gap-1.5" style={{ maxHeight: ITEM_LIST_MAX_HEIGHT, overflowY: 'auto' }}>
          {listed.map((drop, index) => {
            const iconUrl = dropItemIconOf(drop.itemKey)
            const split = dropSplitLabel(drop)
            return (
              <View key={`${drop.itemKey ?? drop.itemName}|${drop.ringLevel ?? ''}|${index}`} className="flex-row items-center gap-2">
                {iconUrl !== null ? (
                  <img src={imageUri(iconUrl)} alt="" className="h-5 w-5 shrink-0" style={{ objectFit: 'contain' }} />
                ) : (
                  <View className="h-5 w-5 shrink-0 rounded bg-surface-2" />
                )}
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="text-11 font-semibold text-text">
                    {dropItemNameOf(drop.itemKey, drop.itemName)}
                    {drop.ringLevel !== undefined && ` ${drop.ringLevel}레벨`}
                  </Text>
                  {split !== null && (
                    <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
                      {formatMesoShort(drop.priceMeso ?? 0)} {split.endsWith('인') ? '÷' : '중'} {split}
                    </Text>
                  )}
                </View>
                <Text className="shrink-0 text-xs font-bold text-text" style={TABULAR_NUMS}>
                  {formatMesoShort(dropPayoutMeso(drop))}
                </Text>
              </View>
            )
          })}
          {top.restCount > 0 && (
            <View className="flex-row items-center justify-between">
              <Text className="text-11 text-text-muted">외 {top.restCount}건</Text>
              <Text className="shrink-0 text-xs font-bold text-text" style={TABULAR_NUMS}>
                {formatMesoShort(top.restMeso)}
              </Text>
            </View>
          )}
        </View>
      )}
      {props.weeklyLines !== undefined && props.weeklyLines.length > 0 && (
        <View className="mt-2 gap-1 rounded-[10px] bg-card-inset px-2.5 py-2">
          <Text className="text-11 font-bold tracking-wide text-text-muted">주차별</Text>
          {props.weeklyLines.map((line) => (
            <View key={line.periodKey} className="flex-row items-center justify-between">
              <Text className="text-11 text-text-muted">{line.label}</Text>
              <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
                {line.meso.toLocaleString()} 메소
              </Text>
            </View>
          ))}
        </View>
      )}
      <View className="mt-1.5 gap-1 rounded-[10px] bg-card-inset px-2.5 py-2">
        {crystalLines.map((line) => (
          <View key={line.label} className="flex-row items-center justify-between">
            <Text className="text-11 text-text-muted">{line.label}</Text>
            <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
              {line.meso.toLocaleString()}
            </Text>
          </View>
        ))}
        <View className="flex-row items-center justify-between">
          <Text className="text-11 text-text-muted">아이템</Text>
          <Text className="text-xs font-bold text-primary-ink" style={TABULAR_NUMS}>
            {props.itemMeso.toLocaleString()}
          </Text>
        </View>
      </View>
      <View className="mt-1.5 flex-row items-center justify-between px-2.5">
        <Text className="text-11 font-bold text-text-muted">합계</Text>
        <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
          {(props.crystalMeso + props.itemMeso).toLocaleString()}
        </Text>
      </View>
    </AnchoredPopover>
  )
}
