/**
 * 보스 수입 화면의 캐릭터 카드의 브라우저 판. 머리가 초상 · 이름 · 금액이고, 펼치면 주간은 보스 줄, 월간은 월간 보스와 주차별 합계가 선다.
 * 고가 드롭을 먹은 카드는 카드 전면의 홀로그램 빛과 오로라 금액으로 강조한다. 태블릿은 펴지 않고 왼쪽 목록에서 고르고(`pick`), 고른 캐릭터의
 * 본문은 오른쪽 카드(`CharacterDetailCard`)에 선다
 *
 * 앱은 머리를 눌러 펴고 금액을 눌러 내역을 연다. 브라우저 판은 멈춘 장면이라 편 모양(`expanded`)과 내역을 연 모양(`itemOpen`)을 장면 값으로
 * 받고, 내역 상자는 장면이 연 금액을 재서 화면 위에 띄운다
 */
import { characterCardFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { AURORA_TEXT } from '@maple-routine/tokens/aurora'

import { useBossProfitContext } from '../../../src/app/boss-profit/boss-profit-context'
import type { CharacterAccordion as AppCharacterAccordion, CharacterDetailCard as AppCharacterDetailCard } from '../../../src/app/boss-profit/CharacterAccordion'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { AnimatedNumber } from '../../parts/atoms/AnimatedNumber'
import { ChevronDownIcon, ChevronRightIcon, ChevronUpIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { AuroraText } from '../../parts/molecules/AuroraText'
import { CharacterPortrait } from '../../parts/organisms/CharacterPortrait'
import { HologramSheen } from '../../parts/organisms/HologramSheen'
import { ValuableDropMark } from '../../parts/organisms/ValuableDropMark'
import { useThemeAppearance } from '../../theme'
import { TutorialAnchor } from '../../tutorial-anchor'
import { AccordionBody } from './AccordionBody'
import { CharacterIssueAmount, CharacterIssueBadge } from './CharacterIssue'
import { ItemRevenueTrigger } from './ItemRevenueTrigger'

function noop(): void {}

/** 장면이 정하는 카드 모양. 편 카드인가, 금액을 눌러 내역을 연 카드인가 */
interface SceneCardState {
  readonly expanded?: boolean
  readonly itemOpen?: boolean
}

type CardProps = Parameters<typeof AppCharacterAccordion>[0] & SceneCardState

/**
 * 캐릭터 카드의 머리. 부품 섹션의 `ProfitCharacterHeader` 칸도 이것으로 그린다
 * @example <ProfitCharacterHeader group={group} issue={undefined} expanded />
 */
export function ProfitCharacterHeader(props: Omit<CardProps, 'onOpenCharacterManage'>): React.JSX.Element {
  const { tab, loadedTab, loadedPeriodKey, dropsByRowKey } = useBossProfitContext()
  const themeMode = useThemeAppearance().definition.mode
  const layout = useDesignLayout()
  const { group, pick } = props
  const facts = characterCardFacts(group, dropsByRowKey, { tab, issue: props.issue })
  const { totalMeso, cannotStateAmount, badgeIssue, valuableDrops, hasValuable, hasItemRevenue } = facts
  const isExpanded = props.expanded === true && !cannotStateAmount
  const amountText = (
    <>
      <AnimatedNumber identity={`character|${group.ocid}|${loadedTab}|${loadedPeriodKey}`} value={totalMeso} />
      {' 메소'}
    </>
  )
  const amount = (
    <View className="flex-row items-center">
      {cannotStateAmount ? (
        <CharacterIssueAmount onToggle={noop} />
      ) : hasValuable ? (
        <AuroraText testID="character-amount-aurora" className="text-sm font-bold" style={TABULAR_NUMS}>
          {amountText}
        </AuroraText>
      ) : (
        <Text className={`text-sm font-bold ${hasItemRevenue ? 'text-primary-ink' : 'text-text'}`} style={TABULAR_NUMS}>
          {amountText}
        </Text>
      )}
    </View>
  )

  const name = (
    <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-text">
      {group.characterName}
    </Text>
  )
  const mark = (
    <>
      {badgeIssue !== undefined && <CharacterIssueBadge issue={badgeIssue} onToggle={noop} />}
      {hasValuable && <ValuableDropMark drops={valuableDrops} label="고가 드롭" />}
    </>
  )
  const amountBox = hasItemRevenue ? (
    <ItemRevenueTrigger
      label={`${group.characterName} 아이템 수입 확인`}
      isOpen={props.itemOpen === true}
      onPress={noop}
      markColor={hasValuable ? AURORA_TEXT[themeMode][0] : undefined}
    >
      {amount}
    </ItemRevenueTrigger>
  ) : (
    amount
  )
  const Chevron = pick !== undefined ? ChevronRightIcon : isExpanded ? ChevronUpIcon : ChevronDownIcon
  // 폭 252 인 목록에는 이름과 금액이 한 줄에 못 선다. 금액이 이름 아래로 내려가고 화살표가 빠진다
  const stacked = pick !== undefined && layout.kind === 'mid'

  return (
    <Pressable
      role="button"
      className={stacked ? 'w-full flex-row items-center gap-2.5 px-3 py-2.5' : 'w-full flex-row items-center gap-3 px-4 py-3'}
    >
      <CharacterPortrait
        variant="compact"
        mirrored
        characterName={group.characterName}
        imageUrl={group.imageUrl}
        unavailable={props.issue === 'unavailable'}
        clears={{ cleared: facts.clears.cleared, total: facts.clears.total, label: facts.clears.label }}
      />
      {stacked ? (
        <View className="min-w-0 flex-1 gap-0.5">
          <View testID="character-header-mark-slot" className="h-[22px] flex-row items-center gap-1.5">
            {name}
            {mark}
          </View>
          <View className="h-[22px] flex-row items-center">{amountBox}</View>
        </View>
      ) : (
        <>
          {name}

          <View className="shrink-0 items-end gap-0.5">
            <View testID="character-header-mark-slot" className="h-[22px] justify-center">
              {mark}
            </View>
            <View className="h-[22px] justify-center">{amountBox}</View>
          </View>

          {!cannotStateAmount && (
            <View testID="accordion-chevron">
              <Chevron className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
            </View>
          )}
        </>
      )}
    </Pressable>
  )
}

export function CharacterAccordion(props: CardProps): React.JSX.Element {
  const { tab, dropsByRowKey } = useBossProfitContext()
  const { group, pick } = props
  const facts = characterCardFacts(group, dropsByRowKey, { tab, issue: props.issue })
  // 금액을 말할 수 없는 카드는 펴지 않는다
  const isExpanded = pick === undefined && props.expanded === true && !facts.cannotStateAmount

  return (
    <View testID="character-accordion" className="relative">
      <View testID="character-card-shell" className={`rounded-[14px] ${pick?.selected === true ? 'bg-primary-tint' : 'bg-surface'}`}>
        {facts.hasValuable && <HologramSheen variant="card" testID="character-card-sheen" />}
        <TutorialAnchor name="boss-profit-card">
          <ProfitCharacterHeader group={group} issue={props.issue} expanded={props.expanded} itemOpen={props.itemOpen} pick={pick} />
        </TutorialAnchor>
        {isExpanded && <AccordionBody group={group} issue={props.issue} />}
      </View>
    </View>
  )
}

/** 태블릿 오른쪽 칸의 카드의 브라우저 판. 고른 캐릭터의 초상화와 이름 아래에 본문을 늘 펼쳐 둔다 */
export function CharacterDetailCard(props: Parameters<typeof AppCharacterDetailCard>[0]): React.JSX.Element {
  const { tab, dropsByRowKey } = useBossProfitContext()
  const { group } = props
  const { clears } = characterCardFacts(group, dropsByRowKey, { tab, issue: props.issue })
  return (
    <View testID="character-detail-card" className="rounded-[14px] bg-surface">
      <View className="w-full flex-row items-center gap-3 px-4 py-3">
        <CharacterPortrait
          variant="compact"
          mirrored
          characterName={group.characterName}
          imageUrl={group.imageUrl}
          unavailable={props.issue === 'unavailable'}
          clears={{ cleared: clears.cleared, total: clears.total, label: clears.label }}
        />
        <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-text">
          {group.characterName}
        </Text>
      </View>
      <AccordionBody group={group} issue={props.issue} />
    </View>
  )
}
