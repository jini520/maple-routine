/**
 * 계산기 맨 위의 합계 카드. 도넛은 캐릭터별 금액의 비중이고, 옆에 캐릭터별 이름 · 비율 · 금액, 아래 면에 합계가 있다.
 *
 * 조각 색은 테마 `primary` 한 색의 다섯 단계라 테마를 바꾸면 함께 바뀐다. 범례 줄은 웹과 같은 core `totalLegendRows` 가 세우고,
 * `그 외 n캐릭터` 줄을 누르면 묶인 캐릭터가 팝오버로 보인다.
 */
import { useRef, useState } from 'react'
import { Pressable, View } from 'react-native'

import { ChevronRightIcon, Text } from '../../../components/atoms'
import { DonutRing } from '../../../components/molecules/DonutRing/DonutRing'
import { donutStepColors } from '../../../components/molecules/DonutRing/donut-steps'
import { AnchoredPopover } from '../../../components/molecules/Popover/Popover'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import type { PopoverAnchorRect } from '../../../hooks/useAnchoredPopover'
import { legendPercent, totalLegendRows, type TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { formatEok } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { useThemeAppearance } from '../../../theme/context'

export type TotalCardCharacter = TotalCharacter

export function TotalCard(props: {
  /** 레일 순서. 범례는 금액 순서로 다시 늘어놓는다 */
  characters: readonly TotalCardCharacter[]
  bossCount: number
  /** 레일에서 고른 캐릭터. 범례에서 그 줄만 굵다 */
  selectedOcid: string
  style?: { boxShadow: string }
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const colors = donutStepColors(definition.primary, definition.surface, definition.mode)
  const rows = totalLegendRows(props.characters).map((row) => ({ ...row, color: colors[row.step]! }))
  const otherRef = useRef<View>(null)
  const [otherAnchor, setOtherAnchor] = useState<PopoverAnchorRect | null>(null)
  const [otherOpen, setOtherOpen] = useState(false)
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const empty = total === 0
  const earningCount = props.characters.filter((character) => character.meso > 0).length

  return (
    <View testID="calculator-total-card" className="mx-4 gap-3.5 rounded-[22px] bg-surface px-[18px] pb-3.5 pt-4" style={props.style}>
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
          {/* 금액이 있는 캐릭터만 센다. 범례가 그리는 캐릭터 · 아래 면의 캐릭터 수와 같은 수다. */}
          <Text testID="calculator-donut-count" className="text-lg font-bold text-text" style={TABULAR_NUMS}>
            {earningCount}
          </Text>
        </DonutRing>
        <View className="flex-1 gap-0.5">
          {rows.map((row) => {
            const strong = row.key === props.selectedOcid
            const label = (
              <>
                <View
                  testID={`calculator-swatch-${row.key}`}
                  className="h-2 w-2 rounded-[2px]"
                  style={{ backgroundColor: empty ? definition.surface2 : row.color }}
                />
                <Text className={`text-10 text-text ${strong ? 'font-semibold' : ''}`}>{row.name}</Text>
                {row.grouped !== undefined && <ChevronRightIcon className="h-3 w-3 text-text-muted" strokeWidth={2.5} aria-hidden />}
                {!empty && (
                  <Text className="text-10 text-text-muted" style={TABULAR_NUMS}>
                    {legendPercent(row.meso, total)}
                  </Text>
                )}
                {/* 금액은 이름보다 한 단계만 굵다. 크게 강조할 값이 아니다. */}
                <Text
                  className={`ml-auto text-10 ${strong ? 'font-bold' : 'font-semibold'} ${empty ? 'text-text-disabled' : 'text-text'}`}
                  style={TABULAR_NUMS}
                >
                  {formatEok(row.meso)}
                </Text>
              </>
            )
            return row.grouped === undefined ? (
              <View key={row.key} testID={`calculator-legend-${row.key}`} className="h-[18px] flex-row items-center gap-1.5">
                {label}
              </View>
            ) : (
              <Pressable
                key={row.key}
                ref={otherRef}
                testID={`calculator-legend-${row.key}`}
                role="button"
                aria-label={`${row.name} 자세히`}
                onPress={() => {
                  setOtherOpen(true)
                  otherRef.current?.measureInWindow((left, top, width, height) => setOtherAnchor({ left, top, width, height }))
                }}
                className="h-[18px] flex-row items-center gap-1.5"
              >
                {label}
              </Pressable>
            )
          })}
        </View>
      </View>
      <View className="-mx-1.5 gap-0.5 rounded-2xl bg-bg px-3 pb-3 pt-2.5">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="text-xs font-bold text-text">주간 보스 예상 수입</Text>
          <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
            {earningCount}캐릭터 · 보스 {props.bossCount}
          </Text>
        </View>
        <Text
          testID="calculator-total"
          className={`text-2xl font-bold ${empty ? 'text-text-disabled' : 'text-text'}`}
          style={TABULAR_NUMS}
        >
          {formatMesoUnits(total)}
        </Text>
      </View>
      {otherOpen && (
        <AnchoredPopover
          testID="calculator-legend-other-popover"
          ariaLabel="그 외 캐릭터"
          closeLabel="그 외 캐릭터 닫기"
          anchor={otherAnchor}
          onClose={() => {
            setOtherOpen(false)
            setOtherAnchor(null)
          }}
          className="gap-1.5 px-3 py-2.5"
        >
          {(rows.find((row) => row.grouped !== undefined)?.grouped ?? []).map((character) => (
            <View key={character.ocid} className="flex-row items-center gap-2">
              <Text className="text-xs font-semibold text-text">{character.name}</Text>
              {!empty && (
                <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
                  {legendPercent(character.meso, total)}
                </Text>
              )}
              <Text className="ml-auto pl-3 text-xs font-bold text-text" style={TABULAR_NUMS}>
                {formatEok(character.meso)}
              </Text>
            </View>
          ))}
        </AnchoredPopover>
      )}
    </View>
  )
}
