/**
 * 보스별 수입 섹션의 브라우저 판. 파티 분배 뒤의 내 몫 결정석을 보스 초상 타일로 줄 세운다.
 *
 * 난이도별은 파티 스케줄과 같은 난이도 고리를 초상에 두르고 아래에 난이도 배지를 걸친다. 보스별은 난이도를 합쳐 고리와 배지가 없지만 같은
 * 크기의 자리를 둔다. 앱의 가로 `ScrollView` 자리는 가로로 넘기는 상자다
 */
import { useState } from 'react'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { bossTotalsBetween, type BossTotal } from '@maple-routine/core/features/stats/aggregate'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'

import type { BossSection as AppBossSection } from '../../../src/app/stats/BossSection'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { Segment } from '../../parts/molecules/Segment'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'
import { StatsSection } from './StatsSection'

const MODES = ['난이도별', '보스별'] as const
type Mode = (typeof MODES)[number]

const TILE_WIDTH = 88
const PORTRAIT_SIZE = 48

/**
 * 보스 타일 하나. 초상 아래에 이름 · 처치 횟수 · 내 몫 결정석이 선다. 보스별로 합친 줄은 고리와 배지 없이 같은 자리를 둔다
 * @example <StatsBossTile row={row} />
 */
export function StatsBossTile(props: { readonly row: BossTotal }): React.JSX.Element {
  const { row } = props
  return (
    <View testID={`stats-boss-tile-${row.key}`} className="items-center gap-1.5 rounded-xl bg-card-inset p-2" style={{ width: TILE_WIDTH }}>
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
  )
}

export function BossSection(props: Parameters<typeof AppBossSection>[0]): React.JSX.Element {
  const [mode, setMode] = useState<Mode>('난이도별')
  const tablet = isTabletLayout(useDesignLayout())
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
          <div className="rn-view" style={{ overflowX: 'auto' }}>
            <View className="flex-row gap-2 self-start">
              {rows.map((row) => (
                <StatsBossTile key={row.key} row={row} />
              ))}
            </View>
          </div>
        </>
      )}
    </StatsSection>
  )
}
