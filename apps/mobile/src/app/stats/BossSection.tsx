/**
 * 보스별 수입 섹션. 파티 분배 뒤의 내 몫 결정석을 보스 초상 타일로 줄 세운다.
 *
 * 난이도별은 파티 스케줄과 같은 난이도 고리를 초상에 두르고 아래에 난이도 배지를 걸친다. 보스별은 난이도를 합쳐 고리와
 * 배지가 없지만 같은 크기의 자리를 둔다. 자리를 줄이면 두 보기를 오갈 때마다 카드 높이가 바뀐다.
 * 태블릿은 합계와 처치 횟수를 제목 줄의 세그먼트 옆에 둔다.
 */
import { memo } from 'react'
import { useRef } from 'react'
import { ScrollView, View } from 'react-native'

import { Text } from '../../components/atoms'
import { BossRingPortrait } from '../../components/organisms/BossRingPortrait/BossRingPortrait'
import { Segment } from '../../components/molecules/Segment/Segment'
import { usePageLeave, usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { bossTotalsBetween, type DaysByDate, type StatsRange } from '@maple-routine/core/features/stats/aggregate'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { StatsSection } from './StatsSection'

const MODES = ['난이도별', '보스별'] as const
type Mode = (typeof MODES)[number]

const TILE_WIDTH = 88
const PORTRAIT_SIZE = 48

export const BossSection = memo(function BossSection(props: {
  days: DaysByDate
  range: StatsRange
}): React.JSX.Element {
  const [mode, setMode] = usePageState<Mode>('난이도별')
  const tablet = isTabletLayout(useScreenLayout())
  const scroller = useRef<ScrollView>(null)
  usePageLeave(() => scroller.current?.scrollTo({ x: 0, animated: false }))
  const rows = bossTotalsBetween(props.days, props.range, mode === '보스별' ? 'boss' : 'difficulty')
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const count = rows.reduce((sum, row) => sum + row.count, 0)

  const headline = (
    <View className="flex-row items-baseline gap-1.5">
      <Text className="text-lg font-bold text-rise-ink" style={TABULAR_NUMS}>
        {formatMesoCompact(total)}
      </Text>
      <Text testID="stats-boss-headline" className="text-11 text-text-muted">
        {`처치 ${count}회`}
      </Text>
    </View>
  )
  const segment = <Segment size="sm" options={MODES} selected={mode} onSelect={setMode} />

  return (
    <StatsSection
      title="보스별 수입"
      testID="stats-bosses"
      trailing={
        tablet ? (
          <View className="flex-row items-center gap-4">
            {rows.length > 0 && headline}
            {segment}
          </View>
        ) : (
          segment
        )
      }
    >
      {rows.length === 0 ? (
        <Text className="py-6 text-center text-xs text-text-muted">이 기간에 결정석을 판 보스가 없어요</Text>
      ) : (
        <>
          {!tablet && headline}
          <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {rows.map((row) => (
              <View
                key={row.key}
                testID={`stats-boss-tile-${row.key}`}
                className="items-center gap-1.5 rounded-xl bg-card-inset p-2"
                style={{ width: TILE_WIDTH }}
              >
                <BossRingPortrait
                  testID="stats-boss-portrait-slot"
                  portraitAssetId={bossPortraitAssetIdOf(row.bossKey)}
                  label={row.difficulty === null ? row.name : `${DIFFICULTY_NAME[row.difficulty]} ${row.name}`}
                  difficulty={row.difficulty}
                  portraitSize={PORTRAIT_SIZE}
                />
                <View className="items-center">
                  <Text numberOfLines={2} className="text-center text-11 text-text">
                    {row.name}
                  </Text>
                  <Text className="text-10 text-text-muted" style={TABULAR_NUMS}>
                    {`${row.count}회 처치`}
                  </Text>
                </View>
                <Text className="mt-auto text-xs font-bold text-rise-ink" style={TABULAR_NUMS}>
                  {formatMesoCompact(row.meso)}
                </Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </StatsSection>
  )
})
