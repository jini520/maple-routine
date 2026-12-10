/**
 * 계산기 보스 줄의 브라우저 판. 첫 줄은 초상 · 별칭 · 내 몫, 둘째 줄은 난이도 · `변경` · 인원이다. 비율로 나누는 보스는 스테퍼 자리에 비율이 선다
 */
import { activeDifficultiesNow, bossNameOf, bossPortraitAssetIdOf, bossShortNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { formatShareRatio } from '@maple-routine/core/lib/boss/party-shares'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import type { BossRow as AppBossRow } from '../../../../src/app/utility/boss-profit-calculator/BossRow'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { Pressable, View } from '../../../native'
import { Badge } from '../../../parts/atoms/Badge'
import { Text } from '../../../parts/atoms/Text'
import { BossPortrait } from '../../../parts/molecules/BossPortrait'
import { DifficultyExpander } from '../../../parts/molecules/DifficultyExpander'
import { Stepper } from '../../../parts/molecules/Stepper'

/**
 * 계산기의 보스 줄
 * @example <BossRow boss={boss} payoutMeso={payout} onChangeDifficulty={noop} onChangePartySize={noop} onOpenParty={noop} />
 */
export function BossRow(props: Parameters<typeof AppBossRow>[0]): React.JSX.Element {
  const { boss } = props
  const name = bossShortNameOf(boss.bossKey, bossNameOf(boss.bossKey, boss.bossKey))
  const ratio = formatShareRatio(boss.shares)

  return (
    <View testID={`calculator-boss-${boss.bossKey}`} className="flex-row gap-3 px-3.5 py-2.5">
      <View aria-hidden>
        <BossPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={name} size={40} />
      </View>
      <View className="flex-1 gap-1.5">
        <View className="flex-row items-baseline justify-between gap-2">
          <Text className="text-sm font-semibold text-text">{name}</Text>
          <Text testID={`calculator-boss-payout-${boss.bossKey}`} className="text-sm font-bold text-text" style={TABULAR_NUMS}>
            {formatMesoUnits(props.payoutMeso)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between gap-2">
          <DifficultyExpander label={name} difficulties={activeDifficultiesNow(boss.bossKey)} value={boss.difficulty} onChange={props.onChangeDifficulty} />
          <View className="flex-row items-center gap-0.5">
            <Pressable role="button" aria-label={`${name} 파티 인원과 비율 변경`} onPress={props.onOpenParty} className="h-8 justify-center px-1.5">
              <Text className="text-xs font-semibold text-text-muted">변경</Text>
            </Pressable>
            {ratio === null ? (
              <Stepper
                label={`${name} 파티 인원`}
                size="sm"
                value={boss.partySize}
                max={getMaxPartySize(boss.bossKey, boss.difficulty)}
                onChange={props.onChangePartySize}
              />
            ) : (
              <Badge variant="primary" style={TABULAR_NUMS}>
                {ratio}
              </Badge>
            )}
          </View>
        </View>
      </View>
    </View>
  )
}
