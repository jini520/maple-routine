/**
 * 펼친 월간 카드의 월간 보스 열람 줄의 브라우저 판. 잡았나 · 언제 · 몇 인 · 얼마만 말하고, 기록하는 버튼은 서지 않는다
 */
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { rowHasValuableDrop } from '@maple-routine/core/features/boss-profit/character-groups'
import { monthlyCompletionLabel } from '@maple-routine/core/features/boss-profit/profit-view'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { sortDropsForDisplay } from '@maple-routine/core/lib/drop/drop-order'
import { sumDropPayout } from '@maple-routine/core/lib/drop/drop-price'

import type { MonthlyBossViewRow as AppMonthlyBossViewRow } from '../../../src/app/boss-profit/MonthlyBossViewRow'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { AnimatedNumber } from '../../parts/atoms/AnimatedNumber'
import { Badge } from '../../parts/atoms/Badge'
import { Text } from '../../parts/atoms/Text'
import { BossPortrait } from '../../parts/molecules/BossPortrait'
import { BOSS_PORTRAIT_SIZE, DropIndicator } from './BossProfitBossRow'
import { InsetCell } from './InsetCell'
import { ItemRevenueTrigger } from './ItemRevenueTrigger'

function noop(): void {}

export function MonthlyBossViewRow(props: Parameters<typeof AppMonthlyBossViewRow>[0]): React.JSX.Element {
  const { row } = props
  const dropTotal = sumDropPayout(props.drops)
  const drops = sortDropsForDisplay(props.drops)
  const isPriceUnknown = row.priceMeso === null

  const amount = (
    <Text className={dropTotal > 0 ? 'text-sm font-bold text-primary-ink' : 'text-sm font-bold text-text'} style={TABULAR_NUMS}>
      <AnimatedNumber
        identity={`monthly-view|${row.ocid}|${row.bossKey}|${row.difficulty}|${row.periodKey}`}
        value={(row.payoutMeso ?? 0) + dropTotal}
      />
      {' 메소'}
    </Text>
  )

  return (
    <InsetCell testID="monthly-boss-view-row" className="flex-row items-center gap-3 px-3 py-2.5" sheen={rowHasValuableDrop(row, drops)}>
      <BossPortrait portraitAssetId={bossPortraitAssetIdOf(row.bossKey)} label={row.bossName} size={BOSS_PORTRAIT_SIZE} />

      <View className="min-w-0 flex-1">
        <View className="h-6 w-full flex-row items-center gap-1.5">
          <Badge variant={row.difficulty}>{DIFFICULTY_NAME[row.difficulty]}</Badge>
          <Text numberOfLines={1} className="shrink text-sm font-semibold text-text">
            {row.bossName}
          </Text>
          {drops.length > 0 && <DropIndicator drops={drops} />}
        </View>

        <View className="mt-2 flex-row items-center justify-between gap-2">
          {row.isComplete ? (
            <Text className="shrink-0 text-xs text-text-muted" style={TABULAR_NUMS}>
              {monthlyCompletionLabel(row)}
            </Text>
          ) : (
            <View />
          )}

          {!row.isComplete ? (
            <Badge variant="muted" className="shrink-0">
              미완료
            </Badge>
          ) : isPriceUnknown ? (
            <Badge variant="primary" className="shrink-0">
              가격 미확정
            </Badge>
          ) : dropTotal === 0 ? (
            amount
          ) : (
            <ItemRevenueTrigger label={`${row.bossName} 아이템 수입 확인`} isOpen={false} onPress={noop}>
              {amount}
            </ItemRevenueTrigger>
          )}
        </View>
      </View>
    </InsetCell>
  )
}
