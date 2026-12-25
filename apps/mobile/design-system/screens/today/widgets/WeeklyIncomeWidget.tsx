/**
 * 이번 주 수익 위젯의 브라우저 판. 통계 화면의 이번 주를 한 장으로 줄인 타일.
 *
 * 제목 줄의 세그먼트(`순수익` · `수입` · `지출`)가 큰 숫자 · 반원 도넛 · 캐릭터 순위를 함께 바꾼다. 처음 고른 세그먼트는
 * `initialMode` 가 정한다. 캔버스는 한 장면이라 캐릭터 줄을 눌러도 분류 팝오버가 뜨지 않는다.
 *
 * 색은 통계와 같이 수익은 `rise-ink`, 지출은 `fall-ink` 한 색이고 분류는 명도 단계로 가른다.
 *
 * 폰은 도넛 줄 아래에 순위가 오고, 태블릿은 폭이 남아 도넛 줄 오른쪽에 순위가 선다.
 */

import { useState } from 'react'
import { Path } from 'react-native-svg'

import type { CategoryTotal } from '@maple-routine/core/features/stats/aggregate'
import { categorySlices } from '@maple-routine/core/features/stats/slices'
import type { WeeklyIncomeCharacterView, WeeklyIncomeView } from '@maple-routine/core/features/today/view-model'
import {
  WEEKLY_INCOME_MODES,
  WEEKLY_INCOME_RANK_LABELS,
  weeklyIncomeRanks,
  weeklyIncomeValue,
  type WeeklyIncomeMode,
} from '@maple-routine/core/features/today/weekly-income'
import { formatMesoCompact, formatMesoNet, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { restSliceColor, sliceColor } from '@maple-routine/core/lib/stats/slice-steps'
import { semiDonutGeometry } from '@maple-routine/core/lib/today/semi-donut'

import { ranksBesideDonut } from '../../../../src/app/today/widgets/layout'
import type { WidgetProps } from '../../../../src/app/today/widgets/types'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { Svg } from '../../../../src/lib/nativewind-interop'
import { useDesignLayout } from '../../../device'
import { Pressable, View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { CharacterAvatar, UnknownCharacterFace } from '../../../parts/molecules/CharacterAvatar'
import { Segment } from '../../../parts/molecules/Segment'
import { useThemeAppearance } from '../../../theme'

const FACE_PX = 32

const DONUT = { width: 168, thickness: 30 } as const
/** 조각 모서리의 둥근 정도. 조각을 이만큼 안으로 줄이고 같은 색 선으로 두르면 모서리가 둥글어진다 */
const CORNER = 4
/** 조각 사이 틈(px) */
const SLICE_GAP = 3

interface Slice {
  key: string
  name: string
  meso: number
  color: string
}

type Sign = '+' | '−' | null

function signedMeso(meso: number, sign: Sign): string {
  if (sign === null) return formatMesoCompact(meso)
  return formatMesoSigned(meso, sign)
}

/** 분류를 조각으로. 묶는 규칙은 통계 도넛과 같은 `categorySlices` 다 */
function slicesOf(items: readonly CategoryTotal[], color: string): Slice[] {
  return categorySlices(items).map((slice) => ({
    key: slice.key,
    name: slice.name,
    meso: slice.meso,
    color: slice.rest ? restSliceColor(color) : sliceColor(color, slice.step),
  }))
}

/**
 * 모서리가 둥근 반원 도넛. 경로는 `semiDonutGeometry` 가 만든다. 같은 색의 `CORNER × 2` 굵기 선을 둘러 모서리를 둥글게 한다.
 */
function SemiDonut(props: { slices: readonly Slice[]; trackColor: string; children: React.ReactNode }): React.JSX.Element {
  const shape = semiDonutGeometry(
    props.slices.map((slice) => slice.meso),
    { width: DONUT.width, thickness: DONUT.thickness, corner: CORNER, gap: SLICE_GAP },
  )
  const drawn = props.slices.flatMap((slice, index) =>
    shape.paths[index] ? [{ slice, d: shape.paths[index], strokeWidth: shape.strokeWidths[index] }] : [],
  )

  return (
    <View style={{ width: DONUT.width, height: shape.height }}>
      <Svg width={DONUT.width} height={shape.height} viewBox={`0 0 ${DONUT.width} ${shape.height}`}>
        {drawn.length === 0 ? (
          <Path d={shape.track} fill={props.trackColor} stroke={props.trackColor} strokeWidth={CORNER * 2} strokeLinejoin="round" />
        ) : (
          drawn.map(({ slice, d, strokeWidth }) => (
            <Path
              key={slice.key}
              testID={`weekly-income-slice-${slice.key}`}
              d={d}
              fill={slice.color}
              stroke={slice.color}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
          ))
        )}
      </Svg>
      <View pointerEvents="none" className="absolute inset-x-0 bottom-0 items-center">
        {props.children}
      </View>
    </View>
  )
}

function LegendRow(props: { slice: Slice; amount: string; ink?: string }): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: props.slice.color }} />
      <Text className="text-11 text-text-muted">{props.slice.name}</Text>
      <Text style={[TABULAR_NUMS, props.ink === undefined ? undefined : { color: props.ink }]} className="ml-auto text-xs font-bold text-text">
        {props.amount}
      </Text>
    </View>
  )
}

function RankRow(props: {
  rank: string
  first: boolean
  character: WeeklyIncomeCharacterView
  amount: string
  ink: string
}): React.JSX.Element {
  return (
    <Pressable
      testID="weekly-income-rank"
      role="button"
      aria-label={`${props.character.name} 항목 보기`}
      className="flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-3 py-2"
    >
      <Text style={TABULAR_NUMS} className={`min-w-[26px] text-xs font-bold ${props.first ? 'text-text' : 'text-text-muted'}`}>
        {props.rank}
      </Text>
      <CharacterAvatar
        overFrame
        mirrored
        imageUrl={props.character.imageUrl}
        name={props.character.name}
        size={FACE_PX}
        className="shrink-0"
        fallback={<UnknownCharacterFace size={FACE_PX} mirrored />}
      />
      <Text testID="weekly-income-rank-name" numberOfLines={1} className="min-w-0 flex-1 text-xs font-semibold text-text">
        {props.character.name}
      </Text>
      <View>
        <Text style={[TABULAR_NUMS, { color: props.ink }]} className="text-xs font-bold">
          {props.amount}
        </Text>
      </View>
    </Pressable>
  )
}

export function WeeklyIncomeWidget({
  data,
  initialMode = '순수익',
}: WidgetProps & {
  /** 처음 고른 세그먼트. 수입 · 지출 장면을 그릴 때 준다 */
  initialMode?: WeeklyIncomeMode
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const [mode, setMode] = useState<WeeklyIncomeMode>(initialMode)
  const view: WeeklyIncomeView = data.weeklyIncome
  const rise = definition.riseInk
  const fall = definition.fallInk

  const { totals } = view
  const empty = view.income.length === 0 && view.expense.length === 0
  const netColor = totals.netMeso > 0 ? rise : totals.netMeso < 0 ? fall : definition.text

  let slices: Slice[]
  let legend: { slice: Slice; amount: string; ink?: string }[]
  let centerText: string
  let centerColor: string
  if (mode === '순수익') {
    slices = [
      { key: 'income', name: '수입', meso: totals.incomeMeso, color: rise },
      { key: 'expense', name: '지출', meso: totals.expenseMeso, color: fall },
    ]
    legend = [
      { slice: slices[0], amount: formatMesoSigned(totals.incomeMeso, '+'), ink: rise },
      { slice: slices[1], amount: formatMesoSigned(totals.expenseMeso, '−'), ink: fall },
    ]
    centerText = formatMesoNet(totals.netMeso)
    centerColor = netColor
  } else {
    const income = mode === '수입'
    slices = slicesOf(income ? view.income : view.expense, income ? rise : fall)
    legend = slices.map((slice) => ({ slice, amount: signedMeso(slice.meso, null) }))
    centerText = signedMeso(income ? totals.incomeMeso : totals.expenseMeso, income ? '+' : '−')
    centerColor = income ? rise : fall
  }

  const ranks = weeklyIncomeRanks(view.characters, mode)
  const sideBySide = ranksBesideDonut(useDesignLayout())
  // 폰 폭 390 에서 도넛 줄이 갖는 폭. 이보다 좁으면 긴 분류 이름에서 금액이 줄 밖으로 밀린다. 순위가 없으면 폭을 다 쓴다.
  const donutLineClass = !sideBySide ? '' : ranks.length > 0 ? 'w-[330px] shrink-0' : 'min-w-0 flex-1'

  const body = (
    <>
      <View className={`flex-row items-center gap-3.5 ${donutLineClass}`}>
        <SemiDonut slices={view.loading ? [] : slices} trackColor={definition.track}>
          <Text className="text-10 text-text-muted">{mode}</Text>
          {!view.loading && (
            <Text testID="weekly-income-total" style={[TABULAR_NUMS, { color: centerColor }]} className="text-base font-bold">
              {centerText}
            </Text>
          )}
        </SemiDonut>
        {!view.loading && (
          <View className="min-w-0 flex-1 gap-1.5">
            {empty ? (
              <Text testID="weekly-income-empty" className="text-11 text-text-muted">
                아직 이번 주 기록이 없습니다
              </Text>
            ) : (
              legend
                .filter((entry) => entry.slice.meso > 0)
                .map((entry) => <LegendRow key={entry.slice.key} {...entry} />)
            )}
          </View>
        )}
      </View>

      {ranks.length > 0 && (
        <View className={sideBySide ? 'min-w-0 flex-1 gap-1.5' : 'gap-1.5'}>
          {ranks.map((character, index) => (
            <RankRow
              key={character.key}
              rank={WEEKLY_INCOME_RANK_LABELS[index]}
              first={index === 0}
              character={character}
              amount={
                mode === '순수익'
                  ? formatMesoNet(character.netMeso)
                  : signedMeso(weeklyIncomeValue(character, mode), mode === '수입' ? '+' : '−')
              }
              ink={mode === '지출' ? fall : mode === '수입' ? rise : character.netMeso >= 0 ? rise : fall}
            />
          ))}
        </View>
      )}
    </>
  )

  return (
    <View testID="widget-weekly-income" className="gap-3 p-3.5">
      <View className="flex-row items-center justify-between">
        <Text className="text-11 font-bold text-text-muted">이번 주 수입</Text>
        <Segment size="sm" options={WEEKLY_INCOME_MODES} selected={mode} onSelect={setMode} />
      </View>

      {sideBySide ? (
        <View testID="weekly-income-side-by-side" className="flex-row items-start gap-5">
          {body}
        </View>
      ) : (
        body
      )}
    </View>
  )
}
