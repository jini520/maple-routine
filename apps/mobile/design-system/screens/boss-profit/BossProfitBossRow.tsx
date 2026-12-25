/**
 * 펼친 주간 카드의 보스 한 줄과 그 줄의 드롭 표시의 브라우저 판. 이름 줄 오른쪽이 `＋ 드롭 추가` 나 먹은 아이템 그림이고, 아래 줄이 파티 요약과
 * 금액이다. 금액을 모르는 줄은 금액 대신 `미완료` · `가격 미확정` 배지가 선다
 *
 * 앱은 파티 · 드롭 · 직접 완료를 고치는 창을 이 줄에서 띄운다. 브라우저 판은 멈춘 장면이라 줄이 창을 띄우지 않고, 파티 인원 창은 창 칸이
 * 그리게 따로 내보낸다. 직접 완료를 적는 버튼은 서버가 연 보스에만 서서 장면에는 서지 않는다
 */
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { rowHasValuableDrop } from '@maple-routine/core/features/boss-profit/character-groups'
import { bossRowParty } from '@maple-routine/core/features/boss-profit/profit-view'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import type { AutoFee } from '@maple-routine/core/features/mvp-grade/store'
import { activeDifficultiesOf, bossPortraitAssetIdOf, withOwnDifficulty } from '@maple-routine/core/lib/boss/bosses'
import { sortDropsForDisplay } from '@maple-routine/core/lib/drop/drop-order'
import { sumDropPayout } from '@maple-routine/core/lib/drop/drop-price'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'

import { useBossProfitContext } from '../../../src/app/boss-profit/boss-profit-context'
import type {
  BossProfitBossRow as AppBossProfitBossRow,
  DropIndicator as AppDropIndicator,
} from '../../../src/app/boss-profit/BossProfitBossRow'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { AnimatedNumber } from '../../parts/atoms/AnimatedNumber'
import { Badge } from '../../parts/atoms/Badge'
import { AlertCircleIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BossPortrait } from '../../parts/molecules/BossPortrait'
import { PartyShareSummary } from '../../parts/molecules/PartyShareSummary'
import { PartySizeModal } from '../../parts/organisms/PartySizeModal'
import { TutorialAnchor } from '../../tutorial-anchor'
import { InsetCell } from './InsetCell'
import { ItemRevenueTrigger } from './ItemRevenueTrigger'

export const BOSS_PORTRAIT_SIZE = 40

function noop(): void {}

export function DropIndicator(props: Parameters<typeof AppDropIndicator>[0]): React.JSX.Element {
  if (props.drops.length === 0) {
    return (
      <View className="ml-auto h-6 shrink-0 flex-row items-center rounded-full bg-primary-tint px-2.5">
        <Text className="text-xs font-semibold text-primary-ink">＋ 드롭 추가</Text>
      </View>
    )
  }

  const shown = props.drops.slice(0, 3)
  const extra = props.drops.length - shown.length

  return (
    <View className="ml-auto shrink-0 flex-row items-center gap-[3px]">
      {shown.map((drop, index) => {
        const url = dropItemIconOf(drop.itemKey)
        return (
          <View key={`${drop.itemKey ?? drop.itemName}-${index}`} className="h-6 w-6 shrink-0">
            {url !== null ? (
              <img src={imageUri(url)} alt="" className="h-6 w-6" style={{ objectFit: 'contain' }} />
            ) : (
              <View className="h-6 w-6 rounded-md bg-surface-2" />
            )}
            {drop.ringLevel !== undefined && (
              <View className="absolute -bottom-1 -right-0.5 rounded-full bg-primary px-0.5 py-px">
                <Text className="text-9 font-bold leading-none text-on-primary">lv{drop.ringLevel}</Text>
              </View>
            )}
          </View>
        )
      })}
      {extra > 0 && (
        <View testID="drop-stack-more" className="h-6 min-w-6 items-center justify-center rounded-md bg-control-track px-1">
          <Text className="text-xs font-bold text-text-muted">+{extra}</Text>
        </View>
      )}
    </View>
  )
}

/** 직접 완료로 적은 줄의 이름 옆 표식. 누르면 앱은 설명 팝오버를 띄운다 */
function ManualCompletionMark(props: { readonly row: BossProfitRow }): React.JSX.Element {
  return (
    <Pressable role="button" aria-label={`${props.row.bossName} 직접 기록 설명`} className="shrink-0">
      <AlertCircleIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden />
    </Pressable>
  )
}

export function BossProfitBossRow(props: Parameters<typeof AppBossProfitBossRow>[0]): React.JSX.Element {
  const { row } = props
  const { partyPlans } = useBossProfitContext()
  const dropTotal = sumDropPayout(props.drops)
  const drops = sortDropsForDisplay(props.drops)
  const isPriceUnknown = row.priceMeso === null
  const { partySize, shares: rowShares, editable: isEditable } = bossRowParty(row, partyPlans)

  const amount = (
    <Text className={dropTotal > 0 ? 'text-sm font-bold text-primary-ink' : 'text-sm font-bold text-text'} style={TABULAR_NUMS}>
      <AnimatedNumber
        identity={`boss|${row.ocid}|${row.bossKey}|${row.difficulty}|${row.periodKey}`}
        value={(row.payoutMeso ?? 0) + dropTotal}
      />
      {' 메소'}
    </Text>
  )

  return (
    <InsetCell testID="boss-profit-boss-row" className="flex-row items-center gap-3 px-3 py-2.5" sheen={rowHasValuableDrop(row, props.drops)}>
      <BossPortrait portraitAssetId={bossPortraitAssetIdOf(row.bossKey)} label={row.bossName} size={BOSS_PORTRAIT_SIZE} />

      <View className="min-w-0 flex-1">
        <Pressable
          role="button"
          aria-label={`${row.bossName} ${DIFFICULTY_NAME[row.difficulty]} 드롭 아이템 관리`}
          className="h-6 w-full flex-row items-center gap-1.5"
        >
          <TutorialAnchor name="boss-profit-difficulty">
            <Badge variant={row.difficulty}>{DIFFICULTY_NAME[row.difficulty]}</Badge>
          </TutorialAnchor>
          <Text numberOfLines={1} className="shrink text-sm font-semibold text-text">
            {row.bossName}
          </Text>
          {row.source === 'manual' && <ManualCompletionMark row={row} />}
          <DropIndicator drops={drops} />
        </Pressable>

        <View className="mt-1 flex-row items-center justify-between gap-2">
          <TutorialAnchor name="boss-profit-change">
            <PartyShareSummary
              label={`${row.characterName} ${row.bossName} ${DIFFICULTY_NAME[row.difficulty]}`}
              partySize={partySize}
              size="sm"
              crystal={rowShares}
              overCrystalLimit={row.overCrystalLimit === true}
              disabled={!isEditable}
              onPress={noop}
            />
          </TutorialAnchor>

          {!row.isComplete ? (
            <Badge variant="muted" className="shrink-0">
              미완료
            </Badge>
          ) : isPriceUnknown ? (
            <Badge variant="primary" className="shrink-0">
              가격 미확정
            </Badge>
          ) : dropTotal === 0 ? (
            <View className="flex-row items-center gap-3.5">
              {row.source === 'manual' && (
                <Pressable role="button" aria-label={`${row.bossName} 기록 수정`} className="shrink-0">
                  <Text className="text-xs font-semibold text-primary-ink">수정</Text>
                </Pressable>
              )}
              {amount}
            </View>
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

/**
 * 보스 줄의 파티 요약을 누르면 뜨는 파티 인원 모달. 그 줄의 가격 · 인원 · 몫으로 그리고, 받는 금액이 그 줄에 적힐 값과 같다. `autoFee` 는 그 기록
 * 날짜의 등급 요율이다
 * @example <BossProfitPartyModal row={PARTY_ROW} autoFee={DEMO_AUTO_FEE} />
 */
export function BossProfitPartyModal(props: { readonly row: BossProfitRow; readonly autoFee: AutoFee | null }): React.JSX.Element {
  const { row } = props
  const { partyPlans } = useBossProfitContext()
  const now = new Date(useSceneNow())
  const { partySize, shares } = bossRowParty(row, partyPlans)

  return (
    <PartySizeModal
      bossName={row.bossName}
      crystalPriceMeso={row.priceMeso}
      portraitAssetId={bossPortraitAssetIdOf(row.bossKey)}
      difficulties={withOwnDifficulty(activeDifficultiesOf(row.bossKey, row.periodKey, now), row.difficulty)}
      difficulty={row.difficulty}
      partySize={partySize}
      maxPartySize={row.maxPartySize}
      shares={{
        crystalMyShare: shares.myShare,
        crystalSharesTotal: shares.sharesTotal,
        splitFeePercent: shares.splitFeePercent,
        splitFeeAuto: shares.splitFeeAuto,
        crystalExcluded: shares.excluded,
      }}
      autoFee={props.autoFee}
      onApply={noop}
      onClose={noop}
    />
  )
}
