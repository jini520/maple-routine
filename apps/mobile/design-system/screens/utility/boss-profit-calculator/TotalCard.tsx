/**
 * 계산기 맨 위 합계 카드의 브라우저 판. 도넛은 캐릭터별 금액의 비중이고, 옆에 캐릭터별 이름 · 비율 · 금액, 아래 면에 합계가 있다.
 *
 * 조각 색은 앱처럼 테마 `primary` 한 색의 다섯 단계다. Figma 가 범례 줄 하나를 따로 그려 그 조각을 `TotalLegendRow` 로도 내보낸다
 */
import { legendPercent, totalLegendRows, type TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { formatEok } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import type { TotalCard as AppTotalCard } from '../../../../src/app/utility/boss-profit-calculator/TotalCard'
import { donutStepColors } from '../../../../src/components/molecules/DonutRing/donut-steps'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { View } from '../../../native'
import { Card } from '../../../parts/atoms/Card'
import { ChevronRightIcon } from '../../../parts/atoms/Icon'
import { Text } from '../../../parts/atoms/Text'
import { DonutRing } from '../../../parts/molecules/DonutRing'
import { useThemeAppearance } from '../../../theme'

export type TotalCardCharacter = TotalCharacter

/**
 * 범례 줄 하나. 고른 캐릭터의 줄만 이름과 금액이 굵다. `그 외 n캐릭터` 줄은 이름 뒤에 꺾쇠가 선다
 * @example <TotalLegendRow name="강은호" meso={39_041_433_333} total={180_790_266_665} color={color} strong grouped={false} />
 */
export function TotalLegendRow(props: {
  name: string
  meso: number
  /** 비율을 세는 합계. 0 이면 고른 보스가 없어 비율을 적지 않고 회색으로 그린다 */
  total: number
  color: string
  strong: boolean
  grouped: boolean
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const empty = props.total === 0
  return (
    <View className="h-[18px] flex-row items-center gap-1.5">
      <View className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: empty ? definition.surface2 : props.color }} />
      <Text className={`text-10 text-text ${props.strong ? 'font-semibold' : ''}`}>{props.name}</Text>
      {props.grouped && <ChevronRightIcon className="h-3 w-3 text-text-muted" strokeWidth={2.5} aria-hidden />}
      {!empty && (
        <Text className="text-10 text-text-muted" style={TABULAR_NUMS}>
          {legendPercent(props.meso, props.total)}
        </Text>
      )}
      {/* 금액은 이름보다 한 단계만 굵다. 크게 강조할 값이 아니다 */}
      <Text className={`ml-auto text-10 ${props.strong ? 'font-bold' : 'font-semibold'} ${empty ? 'text-text-disabled' : 'text-text'}`} style={TABULAR_NUMS}>
        {formatEok(props.meso)}
      </Text>
    </View>
  )
}

/**
 * 계산기의 합계 카드
 * @example <TotalCard characters={totals} bossCount={60} selectedOcid={ocid} />
 */
export function TotalCard(props: Parameters<typeof AppTotalCard>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const colors = donutStepColors(definition.primary, definition.surface, definition.mode)
  const rows = totalLegendRows(props.characters).map((row) => ({ ...row, color: colors[row.step]! }))
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const empty = total === 0
  const earningCount = props.characters.filter((character) => character.meso > 0).length

  return (
    <Card testID="calculator-total-card" className="mx-4 gap-3.5 px-[18px] pb-3.5 pt-4">
      <View className="flex-row items-center gap-[18px]">
        <DonutRing
          size={112}
          thickness={14}
          emptyColor={definition.surface2}
          slices={rows.map((row) => ({ key: row.key, value: row.meso, color: row.color }))}
          label={
            empty
              ? '캐릭터별 수입 분포. 고른 보스가 없습니다'
              : `캐릭터별 수입 분포. ${rows.map((row) => `${row.name} ${legendPercent(row.meso, total)}`).join(', ')}`
          }
        >
          <Text className="text-11 font-bold text-text-muted">캐릭터</Text>
          {/* 금액이 있는 캐릭터만 센다. 범례가 그리는 캐릭터 · 아래 면의 캐릭터 수와 같은 수다 */}
          <Text testID="calculator-donut-count" className="text-lg font-bold text-text" style={TABULAR_NUMS}>
            {earningCount}
          </Text>
        </DonutRing>
        <View className="flex-1 gap-0.5">
          {rows.map((row) => (
            <View key={row.key} testID={`calculator-legend-${row.key}`}>
              <TotalLegendRow
                name={row.name}
                meso={row.meso}
                total={total}
                color={row.color}
                strong={row.key === props.selectedOcid}
                grouped={row.grouped !== undefined}
              />
            </View>
          ))}
        </View>
      </View>
      <View className="-mx-1.5 gap-0.5 rounded-2xl bg-bg px-3 pb-3 pt-2.5">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="text-xs font-bold text-text">주간 보스 예상 수입</Text>
          <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
            {earningCount}캐릭터 · 보스 {props.bossCount}
          </Text>
        </View>
        <Text testID="calculator-total" className={`text-2xl font-bold ${empty ? 'text-text-disabled' : 'text-text'}`} style={TABULAR_NUMS}>
          {formatMesoUnits(total)}
        </Text>
      </View>
    </Card>
  )
}
