/**
 * 아이템 가격 입력의 브라우저 판. 한 기간의 드롭 기록을 캐릭터마다 묶어 가격 상태와 함께 세운 멈춘 장면이다.
 *
 * 앱은 기간의 드롭 기록을 기기 저장소에서 읽고 누르면 가격 카드를 연다. 브라우저 판은 읽은 결과를 장면 값(`DropPriceScene`)으로 받고 카드를
 * 열지 않는다. 금액 · 건수 · 상태 알약을 가르는 것은 앱과 같은 core 함수다. 하위 페이지 셸(배경 그림)과 스크롤 자리는 부르는 쪽이 감싼다
 */
import type { DropPriceEntry, DropPriceGroup } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { appImage, dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoShort } from '@maple-routine/core/lib/boss/boss-profit-delta'
import {
  formatBossProfitPeriodLabel,
  isEarliestNavigablePeriod,
  isLatestPeriod,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { dropPayoutMeso, dropSplitLabel } from '@maple-routine/core/lib/drop/drop-price'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import type { BossCycle } from '@maple-routine/core/types/scheduler'

import { SUMMARY_CLASS, SUMMARY_COUNTS_STYLE } from '../../../src/app/boss-profit/drop-price-summary'
import { PORTRAIT_COMPACT } from '../../../src/components/organisms/CharacterPortrait/portrait-metrics'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { PackageOpenIcon, PlusIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'

/** 아이템 가격 입력이 읽는 장면 값. 앱은 이 값을 가격 입력 스토어에서 읽는다 */
export interface DropPriceScene {
  /** 읽은 상태. `loading` 은 이 기간을 아직 못 읽은 것이다 */
  readonly status: 'loading' | 'ready' | 'failed'
  /** 보스 수입에서 이어받은 주기 */
  readonly cycle: BossCycle
  /** 보는 기간 key. 주간이면 그 주 목요일, 월간이면 `YYYY-MM` 이다 */
  readonly periodKey: string
  /** 캐릭터마다 묶은 기록 */
  readonly groups: readonly DropPriceGroup[]
}

function noop(): void {}

function characterTotal(group: DropPriceGroup): number {
  return group.entries.reduce((sum, entry) => sum + dropPayoutMeso(entry.drop), 0)
}

/** 상태 알약. 입력은 tint 알약에 내 몫, 기록 안함은 surface 알약, 미입력은 바탕 없는 `입력` 글자다 */
function PriceStatePill(props: { drop: RecordedDrop }): React.JSX.Element {
  const { drop } = props
  if (drop.priceState === 'entered') {
    return (
      <View className="h-[26px] shrink-0 justify-center rounded-full bg-primary-tint px-2.5">
        <Text className="text-xs font-bold text-primary-ink" style={TABULAR_NUMS}>
          {formatMesoShort(dropPayoutMeso(drop))}
        </Text>
      </View>
    )
  }
  if (drop.priceState === 'excluded') {
    return (
      <View className="h-[26px] shrink-0 justify-center rounded-full bg-surface px-2.5">
        <Text className="text-xs text-text-disabled">기록 안함</Text>
      </View>
    )
  }
  return (
    <View className="h-[26px] shrink-0 flex-row items-center gap-0.5 pl-2 pr-1">
      <PlusIcon className="h-[13px] w-[13px] text-primary-ink" strokeWidth={2.5} aria-hidden />
      <Text className="text-xs font-semibold text-primary-ink">입력</Text>
    </View>
  )
}

/** 요약 카드의 건수 칸. 수가 위, 상태 이름이 아래 */
function SummaryCount(props: { testID: string; label: string; count: number; tone: string }): React.JSX.Element {
  return (
    <View testID={props.testID} className="flex-1 rounded-[10px] bg-card-inset px-2.5 py-1.5">
      <Text className={`text-sm font-bold ${props.tone}`} style={TABULAR_NUMS}>
        {props.count}건
      </Text>
      <Text className="text-11 text-text-muted">{props.label}</Text>
    </View>
  )
}

/**
 * 한 기간의 아이템 수입 요약 카드. 내 몫의 합과 입력 · 미입력 · 기록 안함 건수다. 앱은 이 카드를 화면 안에 그려서, 부품 섹션이 그리게 따로
 * 내보낸다
 * @example <DropPriceSummary cycle="weekly" total={4_017_740_000} entered={2} unpriced={0} excluded={0} />
 */
export function DropPriceSummary(props: {
  cycle: BossCycle
  /** 값을 매긴 기록의 내 몫 합 */
  total: number
  entered: number
  unpriced: number
  excluded: number
}): React.JSX.Element {
  const mesoPouchIcon = appImage('meso_pouch')
  const tablet = isTabletLayout(useDesignLayout())
  return (
    <View testID="drop-price-summary" className={tablet ? SUMMARY_CLASS.tablet : SUMMARY_CLASS.phone}>
      <Text className="text-11 font-bold text-text-muted">{props.cycle === 'weekly' ? '이 주' : '이 달'} 아이템 수입</Text>
      <View className="flex-row items-center gap-2.5">
        {mesoPouchIcon !== null && (
          <img src={imageUri(mesoPouchIcon)} alt="" aria-hidden className="shrink-0" style={{ width: 28, height: 28, objectFit: 'contain' }} />
        )}
        <Text className="text-2xl font-bold text-primary-ink" style={TABULAR_NUMS}>
          {props.total.toLocaleString()} <Text className="text-xs font-normal text-text-muted">메소</Text>
        </Text>
      </View>
      <View className="flex-row gap-1.5" style={tablet ? SUMMARY_COUNTS_STYLE : undefined}>
        <SummaryCount testID="drop-price-count-entered" label="입력" count={props.entered} tone="text-text" />
        <SummaryCount testID="drop-price-count-unpriced" label="미입력" count={props.unpriced} tone="text-primary-ink" />
        <SummaryCount testID="drop-price-count-excluded" label="기록 안함" count={props.excluded} tone="text-text-disabled" />
      </View>
    </View>
  )
}

/**
 * 기록 한 건의 줄. 아이템 그림 · 이름 · 난이도 배지 · 보스 이름과 가격 상태 알약이다. 앱은 이 줄을 화면 안에 그려서, 부품 섹션이 그리게 따로
 * 내보낸다
 * @example <EntryRow entry={entry} />
 */
export function EntryRow(props: { entry: DropPriceEntry }): React.JSX.Element {
  const { drop } = props.entry
  const iconUrl = dropItemIconOf(drop.itemKey)
  const itemName = dropItemNameOf(drop.itemKey, drop.itemName)
  // 나눈 몫은 값을 매긴 기록에만 붙는다. 비율로 나눈 드롭은 인원이 아니라 내 몫을 적는다
  const split = dropSplitLabel(drop)
  const shareLabel = split === null ? '' : ` · ${split}`

  return (
    <Pressable
      role="button"
      onPress={noop}
      aria-label={`${itemName} 가격 입력`}
      className="flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-3 py-2.5"
    >
      {iconUrl !== null ? (
        <img src={imageUri(iconUrl)} alt="" className="shrink-0" style={{ width: 32, height: 32, objectFit: 'contain' }} />
      ) : (
        <View className="h-8 w-8 shrink-0 rounded-md bg-surface-2" />
      )}
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text numberOfLines={1} className="shrink text-sm font-semibold text-text">
            {itemName}
            {drop.ringLevel !== undefined && ` ${drop.ringLevel}레벨`}
          </Text>
          {drop.quantity > 1 && (
            <Text className="shrink-0 text-11 text-text-muted" style={TABULAR_NUMS}>
              ×{drop.quantity}
            </Text>
          )}
        </View>
        <View className="mt-1 flex-row items-center gap-1.5">
          <Badge variant={props.entry.difficulty}>{DIFFICULTY_NAME[props.entry.difficulty]}</Badge>
          <Text numberOfLines={1} className="shrink text-11 text-text-muted">
            {props.entry.bossName}
            {shareLabel}
          </Text>
        </View>
      </View>
      <PriceStatePill drop={drop} />
    </Pressable>
  )
}

/**
 * 아이템 가격 입력 화면
 * @example <DropPriceScreen scene={DROP_PRICE} />
 */
export function DropPriceScreen(props: { scene: DropPriceScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('drop-price')
  const now = new Date(useSceneNow())
  const tablet = isTabletLayout(useDesignLayout())
  const { cycle, periodKey } = scene

  const allEntries = scene.groups.flatMap((group) => group.entries)
  const total = allEntries.reduce((sum, entry) => sum + dropPayoutMeso(entry.drop), 0)
  const entered = allEntries.filter((entry) => entry.drop.priceState === 'entered').length
  const excluded = allEntries.filter((entry) => entry.drop.priceState === 'excluded').length
  const unpriced = allEntries.length - entered - excluded
  const periodLabel = formatBossProfitPeriodLabel(cycle, periodKey, now)

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            {/* 앱은 이 화면에 받은 시각을 주지 않는다. 그 줄은 자리만 남는다 */}
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">아이템 가격 입력</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View testID="screen-DropPrice" className="gap-4 px-4 pb-6">
          <PeriodStepper
            primary={periodLabel.primary}
            secondary={periodLabel.secondary}
            prev={{ label: '이전 기간', disabled: isEarliestNavigablePeriod(cycle, periodKey), onPress: noop }}
            next={{ label: '다음 기간', disabled: isLatestPeriod(cycle, periodKey, now), onPress: noop }}
          />

          {scene.status === 'failed' ? (
            <ErrorState
              title="가격 기록을 불러오지 못했습니다"
              description="기기에 저장된 기록을 읽지 못했습니다. 다시 시도해주세요."
              action={{ label: '다시 시도', onClick: noop }}
            />
          ) : scene.status === 'loading' ? (
            <LoadingState size="page" message="불러오고 있어요" />
          ) : allEntries.length === 0 ? (
            <EmptyState
              icon={PackageOpenIcon}
              title={`${cycle === 'weekly' ? '이 주' : '이 달'}에 기록된 아이템이 없습니다`}
              description="보스 수입에서 아이템을 먼저 기록하면 여기서 값을 매길 수 있습니다"
            />
          ) : (
            <>
              <DropPriceSummary cycle={cycle} total={total} entered={entered} unpriced={unpriced} excluded={excluded} />

              {unpriced > 0 && (
                <Pressable role="button" onPress={noop} className="w-full items-center rounded-full bg-primary py-3">
                  <Text className="text-base font-bold text-on-primary">미입력 {unpriced}건 이어서 입력</Text>
                </Pressable>
              )}

              {scene.groups.map((group) => (
                <View key={group.ocid} className="rounded-[14px] bg-surface">
                  {/* 캐릭터 머리. 보스 수입 아코디언 머리와 같은 짜임이다 */}
                  <View className="flex-row items-center gap-3 px-4 py-3">
                    <CharacterAvatar
                      overFrame
                      mirrored
                      imageUrl={group.imageUrl}
                      name={group.characterName}
                      size={PORTRAIT_COMPACT.faceSize}
                      className="shrink-0 bg-surface-2"
                      fallback={
                        <View className="h-full w-full items-center justify-center">
                          <Text className="text-xs font-bold text-text">{group.characterName.charAt(0)}</Text>
                        </View>
                      }
                    />
                    <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-text">
                      {group.characterName}
                    </Text>
                    <Text className="text-sm font-bold text-text" style={TABULAR_NUMS}>
                      {characterTotal(group).toLocaleString()} 메소
                    </Text>
                  </View>
                  <View className="gap-1.5 px-3 pb-3">
                    <ColumnGrid columns={tablet ? 2 : 1} testID="drop-price-entries">
                      {group.entries.map((entry) => (
                        <EntryRow key={entry.id} entry={entry} />
                      ))}
                    </ColumnGrid>
                  </View>
                </View>
              ))}
            </>
          )}
        </View>
      </ScreenScroll>
    </View>
  )
}
