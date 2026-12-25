/**
 * 총 수입 요약의 결정석 칩과 그 칩이 여는 월드별 판매 현황 팝오버의 브라우저 판. 주간 탭은 주간 · 월간 두 칸이고 월간 탭은 월간 한 칸이다.
 * 월드가 둘 이상이면 칩이 버튼이 되어 메이플 ID · 월드별 현황을 연다
 *
 * 앱은 칩이 팝오버를 함께 든다. 브라우저 판은 장면이 연 칩을 재서 화면 위에 띄워야 해서, 칩은 열린 모양(`open`)만 그리고 팝오버는
 * `WorldCrystalPopover` 로 따로 내보낸다
 */
import { summarizeWorldCrystals, type CrystalLimitLine } from '@maple-routine/core/features/boss-profit/character-groups'
import { crystalBreakdown } from '@maple-routine/core/features/boss-profit/profit-view'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { appImage, worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { WEEKLY_CRYSTAL_SALE_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { characterListWidth } from '../../../src/app/boss-profit/character-list-width'
import type { CrystalSummaryChip as AppCrystalSummaryChip } from '../../../src/app/boss-profit/HeadlineChips'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { View } from '../../native'
import { ChevronDownIcon, ChevronUpIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { AnchoredPopover } from '../../parts/molecules/Popover'
import { anchorMark } from './ItemRevenueTrigger'

type ChipProps = Parameters<typeof AppCrystalSummaryChip>[0]

/** 그림 하나. 그림 목록에 없으면 그 자리를 비운다 */
function Icon(props: { readonly source: ImageAssetRef | null; readonly className: string }): React.JSX.Element | null {
  return props.source === null ? null : <img src={imageUri(props.source)} alt="" className={props.className} style={{ objectFit: 'contain' }} />
}

export function CrystalSummaryChip(props: ChipProps & { readonly open?: boolean }): React.JSX.Element | null {
  const monthlyOnly = props.variant === 'monthly'
  const isOpen = props.open === true
  // 한 칸 배치는 카드 폭을 채우고, 두 칸 배치는 금액 오른쪽에 글자만큼 선다
  const fill = characterListWidth(useDesignLayout()) === undefined ? 'flex-1 ' : ''
  const worlds = summarizeWorldCrystals(props.groups, props.monthlyByWorld, props.mapleIds?.ofOcid ?? null)
  if (worlds.length === 0) return null

  const cleared = worlds.reduce((sum, summary) => sum + summary.cleared, 0)
  const monthlyCleared = worlds.reduce((sum, summary) => sum + summary.monthlyCleared, 0)
  const isExpandable = worlds.length > 1
  const label = monthlyOnly ? `월간 결정석 ${monthlyCleared}개` : `주간 결정석 판매 ${cleared}개, 월간 결정석 ${monthlyCleared}개`
  const cellClassName = 'h-[30px] flex-row items-center gap-1.5 rounded-[10px] bg-card-inset px-2.5'
  const chevron = isExpandable ? (
    isOpen ? (
      <ChevronUpIcon className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={2.5} aria-hidden />
    ) : (
      <ChevronDownIcon className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={2.5} aria-hidden />
    )
  ) : null
  const content = (
    <>
      {!monthlyOnly && (
        <View className={`${fill}${cellClassName}`}>
          <Icon source={appImage('boss_crystal_weekly')} className="h-4 w-4 shrink-0" />
          <Text className="text-11 text-text-muted">주간 결정석</Text>
          <Text className="ml-auto text-xs font-bold text-text" style={TABULAR_NUMS}>
            {cleared}개
          </Text>
        </View>
      )}
      <View className={`${monthlyOnly ? fill : ''}${cellClassName}`}>
        <Icon source={appImage('boss_crystal_monthly')} className="h-4 w-4 shrink-0" />
        <Text className="text-11 text-text-muted">{monthlyOnly ? '월간 결정석' : '월간'}</Text>
        <Text className={`${monthlyOnly ? 'ml-auto ' : ''}text-xs font-bold text-text`} style={TABULAR_NUMS}>
          {monthlyCleared}개
        </Text>
        {chevron}
      </View>
    </>
  )
  const chipClassName = `${fill}flex-row items-center gap-1.5`

  if (!isExpandable) {
    return (
      <View role="img" aria-label={label} className={chipClassName}>
        {content}
      </View>
    )
  }
  return (
    <div className={`rn-view z-20 ${chipClassName}`} role="button" aria-label={label} aria-expanded={isOpen} {...anchorMark(isOpen)}>
      {content}
    </div>
  )
}

function limitLabel(prefix: string, line: CrystalLimitLine): string {
  return `${prefix}주간 결정석 판매 ${line.cleared} / ${WEEKLY_CRYSTAL_SALE_LIMIT}`
}

function LimitFigure(props: { readonly cleared: number }): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-0.5">
      <Icon source={appImage('boss_crystal_weekly')} className="h-4 w-3.5 shrink-0" />
      <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
        {props.cleared}
        <Text className="text-11 font-normal text-text-muted">/{WEEKLY_CRYSTAL_SALE_LIMIT}</Text>
      </Text>
    </View>
  )
}

/**
 * 결정석 칩이 여는 메이플 ID · 월드별 판매 현황. 앱의 칩이 여는 상자와 같은 값 · 같은 짜임이다. 부품 섹션의 `WorldCrystalPopover` 칸도
 * 이것으로 그린다
 * @example <WorldCrystalPopover groups={groups} weekKey={periodKey} monthlyByWorld={monthly} mapleIds={owners} anchor={anchor} onClose={close} />
 */
export function WorldCrystalPopover(
  props: ChipProps & { readonly anchor: PopoverAnchorRect | null; readonly onClose: () => void },
): React.JSX.Element {
  const nameOf = useMapleIdNameOf()
  const monthlyOnly = props.variant === 'monthly'
  const worlds = summarizeWorldCrystals(props.groups, props.monthlyByWorld, props.mapleIds?.ofOcid ?? null)
  const { sections, namesMapleIds, lineSections, titleLine } = crystalBreakdown(worlds, props.mapleIds?.order ?? [], monthlyOnly ? null : props.weekKey)
  const weeklyIcon = appImage('boss_crystal_weekly')
  const monthlyIcon = appImage('boss_crystal_monthly')

  return (
    <AnchoredPopover
      testID="world-crystal-breakdown"
      ariaLabel="월드별 결정석 판매 현황"
      closeLabel="월드별 결정석 판매 현황 닫기"
      anchor={props.anchor}
      onClose={props.onClose}
      className="p-3"
    >
      <View className="mb-2 flex-row items-center gap-2">
        <Text className="text-11 font-bold tracking-wide text-text-muted">{namesMapleIds ? '메이플 ID · 월드별 판매 현황' : '월드별 판매 현황'}</Text>
        {titleLine !== null && (
          <View aria-label={limitLabel('', titleLine)} className="ml-auto">
            <LimitFigure cleared={titleLine.cleared} />
          </View>
        )}
      </View>
      {lineSections !== null ? (
        <View className="gap-1">
          {lineSections.map((section, sectionIndex) => {
            const name = namesMapleIds && section.accountId !== null ? nameOf(section.accountId) : null
            const owner = name === null ? '' : `${name} `
            const nameLine = name !== null && section.lines.length === 1 ? section.lines[0] : null
            const headless = section.lines.length === 1 && (nameLine !== null || titleLine !== null)
            return (
              <View key={section.accountId ?? ''} className={`gap-1${sectionIndex === 0 ? '' : ' pt-1'}`}>
                {name !== null && (
                  <View aria-label={nameLine === null ? undefined : limitLabel(owner, nameLine)} className="flex-row items-center gap-2 px-0.5">
                    <Text className="text-11 font-bold text-text">{name}</Text>
                    {nameLine !== null && (
                      <View className="ml-auto">
                        <LimitFigure cleared={nameLine.cleared} />
                      </View>
                    )}
                  </View>
                )}
                {section.lines.map((line) => (
                  <View key={line.key} className="gap-1 rounded-[10px] bg-card-inset p-2">
                    {!headless && (
                      <View aria-label={limitLabel(`${owner}${line.name} `, line)} className="flex-row items-center gap-2">
                        <Text className="shrink text-xs font-semibold text-text" numberOfLines={1}>
                          {line.name}
                        </Text>
                        <View className="ml-auto">
                          <LimitFigure cleared={line.cleared} />
                        </View>
                      </View>
                    )}
                    {line.worlds.map((summary) => (
                      <View
                        key={summary.worldKey}
                        aria-label={`${owner}${summary.world} 주간 결정석 ${summary.cleared}개, 월간 결정석 ${summary.monthlyCleared}개`}
                        className="flex-row items-center gap-1.5"
                      >
                        <Icon source={worldEmblemUrl(summary.worldKey)} className="h-3.5 w-3.5 shrink-0" />
                        <Text className="mr-3 shrink grow text-xs text-text-muted" numberOfLines={1}>
                          {summary.world}
                        </Text>
                        <View className="flex-row items-center gap-0.5">
                          <Icon source={weeklyIcon} className="h-4 w-3.5 shrink-0" />
                          <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
                            {summary.cleared}
                          </Text>
                        </View>
                        <View className="ml-2 flex-row items-center gap-0.5">
                          <Icon source={monthlyIcon} className="h-4 w-3.5 shrink-0" />
                          <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
                            {summary.monthlyCleared}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )
          })}
        </View>
      ) : (
        <View className="gap-1">
          {sections.map((section, sectionIndex) => (
            <View key={section.accountId ?? ''} className="gap-1">
              {namesMapleIds && section.accountId !== null && (
                <Text className={`px-0.5 pb-0.5 text-11 font-bold text-text ${sectionIndex === 0 ? '' : 'pt-1.5'}`}>{nameOf(section.accountId)}</Text>
              )}
              {section.worlds.map((summary) => {
                const owner = namesMapleIds && summary.accountId !== null ? `${nameOf(summary.accountId)} ` : ''
                const rowLabel = monthlyOnly
                  ? `${owner}${summary.world} 월간 결정석 ${summary.monthlyCleared}개`
                  : `${owner}${summary.world} 주간 결정석 ${summary.cleared} / ${WEEKLY_CRYSTAL_SALE_LIMIT}, 월간 결정석 ${summary.monthlyCleared}개`
                return (
                  <View key={summary.worldKey} aria-label={rowLabel} className="flex-row items-center gap-1.5 rounded-[10px] bg-card-inset px-2 py-1.5">
                    <Icon source={worldEmblemUrl(summary.worldKey)} className="h-3.5 w-3.5 shrink-0" />
                    <Text className="mr-3 shrink grow text-xs font-semibold text-text" numberOfLines={1}>
                      {summary.world}
                    </Text>
                    {!monthlyOnly && (
                      <View className="flex-row items-center gap-0.5">
                        <Icon source={weeklyIcon} className="h-4 w-3.5 shrink-0" />
                        <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
                          {summary.cleared}
                          <Text className="text-11 font-normal text-text-muted">/{WEEKLY_CRYSTAL_SALE_LIMIT}</Text>
                        </Text>
                      </View>
                    )}
                    <View className={`flex-row items-center gap-0.5${monthlyOnly ? '' : ' ml-2'}`}>
                      <Icon source={monthlyIcon} className="h-4 w-3.5 shrink-0" />
                      <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
                        {summary.monthlyCleared}
                      </Text>
                    </View>
                  </View>
                )
              })}
            </View>
          ))}
        </View>
      )}
    </AnchoredPopover>
  )
}
