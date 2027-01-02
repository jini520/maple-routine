/**
 * 보스 수익 화면의 캐릭터 카드. 펼침·고가 드롭 강조·실패 배지·아이템 내역을 갖는 아코디언.
 *
 * 화면과 나눈 것은 줄 수가 아니라 관심사다. 화면은 기간·탭·목록을 알고 이 카드는 펼침 상태와
 * 카드 안의 것들을 안다.
 *
 * 고가 드롭을 먹은 카드는 테두리 대신 카드 전면의 오로라 금속빛(`HologramSheen`)으로 강조한다. 빛만 저절로 흐르고 카드는 고정이다.
 *
 * @see docs/features/boss-profit.md 의 `보스 수익 화면`
 */
import { Pressable, View } from 'react-native'

import { AnimatedNumber, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, Text } from '../../components/atoms'
import { AuroraText } from '../../components/molecules/AuroraText/AuroraText'
import { ValuableDropMark } from '../../components/organisms/ValuableDropMark/ValuableDropMark'
import { HologramSheen } from '../../components/organisms/HologramSheen/HologramSheen'
import { useHoloMotion } from '../../components/organisms/HologramSheen/holo-motion'
import { AURORA_TEXT } from '@maple-routine/tokens/aurora'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { useThemeMode } from '../../theme/context'
import { usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { selectionFeedback } from '@maple-routine/core/native/haptics'
import { useScreenLayout } from '../../lib/screen-layout'
import { AccordionBody } from './AccordionBody'
import { ItemRevenueTrigger } from './ItemRevenueTrigger'
import { useBossProfitContext } from './boss-profit-context'
import { CharacterPortrait } from '../../components/organisms/CharacterPortrait/CharacterPortrait'
import { CharacterIssueAmount, CharacterIssueBadge, CharacterIssuePopover } from './CharacterIssue'
import type { CharacterIssue } from '@maple-routine/core/features/boss-profit/character-issue-text'
import { monthlyCrystalMesoOf, type CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { characterCardFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { useAnchoredPopover } from '../../hooks/useAnchoredPopover'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { ItemRevenuePopover } from './ItemRevenuePopover'

/** 카드 수익 내역 상자에 싣는 아이템 건수. 나머지는 한 줄로 접는다. */
const CARD_REVENUE_LIST_LIMIT = 5

/**
 * 머리의 금액 상자. 아이템이 섞였을 때만 **금액 자체가 내역을 여는 버튼**이 된다.
 *
 * 감싸는 분기가 따로 있는 것은 실패 배지의 절대배치 기준(금액 칸)이 안쪽 상자여야 하기
 * 때문이다. 아이템이 없으면 래퍼를 아예 안 만들어 그 행의 트리가 안 달라진다.
 */
function MoneyBox({
  // 구조 분해가 필수다. `props.triggerRef` 로 읽으면 `react-hooks/refs` 가 그 접근을 렌더 중
  // ref 접근으로 본다(보스 행이 훅을 구조 분해하는 것과 같은 이유).
  triggerRef,
  ...props
}: {
  wrap: boolean
  label: string
  isOpen: boolean
  onPress: () => void
  triggerRef: (node: View | null) => void
  markColor?: string
  children: React.ReactNode
}): React.JSX.Element {
  if (!props.wrap) return <>{props.children}</>
  return (
    <ItemRevenueTrigger
      ref={triggerRef}
      label={props.label}
      isOpen={props.isOpen}
      onPress={props.onPress}
      markColor={props.markColor}
    >
      {props.children}
    </ItemRevenueTrigger>
  )
}

/**
 * 카드 머리를 감싸는 상자. 펼치거나 고를 수 있으면 버튼이고 아니면 보통 상자다.
 *
 * 누를 수 없는 카드에서 버튼 역할까지 빼는 것은 스크린리더 때문이다. `onPress` 만 떼면 그
 * 자리가 여전히 `펼치기` 로 읽혀 누를 것이 있다고 말한다.
 */
function CardHeader(props: {
  pressable: boolean
  /** 펼치는 카드의 상태. 고르는 카드는 없다 */
  isExpanded?: boolean
  /** 고르는 카드의 상태. 펼치는 카드는 없다 */
  isSelected?: boolean
  onPress: () => void
  className: string
  children: React.ReactNode
}): React.JSX.Element {
  if (!props.pressable) return <View className={props.className}>{props.children}</View>
  return (
    <Pressable
      role="button"
      aria-expanded={props.isExpanded}
      aria-selected={props.isSelected}
      onPress={props.onPress}
      className={props.className}
    >
      {props.children}
    </Pressable>
  )
}

export function CharacterAccordion(props: {
  group: CharacterGroup
  /** 이 캐릭터의 동기화가 실패했으면 그 종류(없으면 `undefined`). */
  issue?: CharacterIssue
  /**
   * 조회 불가 팝오버의 `캐릭터 관리로 이동하기`. **화면이 준다** - 이 카드는 네비게이션을 모르고,
   * 알게 하면 카드만 세우는 테스트가 전부 네비게이션 컨테이너를 요구한다.
   *
   * 안 주면 그 버튼이 안 선다. 화면이 주는지는 `BossProfitScreen` 테스트가 지킨다.
   */
  onOpenCharacterManage?: () => void
  /** 태블릿의 왼쪽 목록에 설 때. 누르면 펼치지 않고 고른다. 고른 캐릭터의 본문은 `CharacterDetailCard` 가 그린다 */
  pick?: { selected: boolean; onSelect: () => void }
  /** 펼친 채로 시작한다 */
  defaultExpanded?: boolean
}): React.JSX.Element {
  const { tab, loadedTab, loadedPeriodKey, dropsByRowKey } = useBossProfitContext()
  const kind = useScreenLayout((layout) => layout.kind)
  const [isOpenedByUser, setIsOpenedByUser] = usePageState(props.defaultExpanded ?? false)
  // 배지 글자는 원인만 말해서, 누르면 처방을 적은 설명 팝오버를 연다. 누른 배지를 재서 꼬리를 댄다.
  const {
    ref: issueAnchorRef,
    isOpen: isIssueOpen,
    anchor: issueAnchor,
    toggle: toggleIssue,
    close: closeIssue,
  } = useAnchoredPopover()
  const {
    ref: itemChipRef,
    isOpen: isItemPopoverOpen,
    anchor: itemAnchor,
    toggle: toggleItemPopover,
    close: closeItemPopover,
  } = useAnchoredPopover()

  const { group, pick } = props
  // 금액 · 금액을 말할 수 없는 카드 · 금액 위 배지 · 고가 드롭 강조 · 내역 상자의 값은 웹 보스 수입 카드와 같은 core 함수가 센다.
  // 고가 드롭 강조는 머리가 실패를 말하는 카드에서 꺼진다(사용자 지정). 배지와 아이템 그림이 같은 칸에 서기 때문이다.
  const facts = characterCardFacts(group, dropsByRowKey, { tab, issue: props.issue })
  const { totalMeso, cannotStateAmount, badgeIssue, valuableDrops, hasValuable, hasItemRevenue, weeklyItemLines } = facts
  /**
   * 실제로 펼쳐진 상태. **금액을 말할 수 없는 카드는 펼치지 않는다**(사용자 지정).
   *
   * 그 카드는 본문에 그릴 것이 없다. 주간이면 행이 아예 없거나 낡은 스케줄 캐시가 만든 미완료
   * 행만 남고, 월간이면 금액을 말할 수 있는 주가 하나도 없어 주차 줄마다 같은 배지가 반복된다.
   *
   * 펼침 state 를 지우지 않고 곱하는 것은 되돌아올 자리를 남기기 위해서다. 드롭 값이 지워져
   * 금액이 0 으로 떨어지면 본문이 닫히고, 값이 다시 생기면 열어 둔 그대로 돌아온다.
   */
  const isExpanded = pick === undefined && isOpenedByUser && !cannotStateAmount
  const holoMotion = useHoloMotion(hasValuable)
  const themeMode = useThemeMode()

  const amountText = (
    <>
      <AnimatedNumber identity={`character|${group.ocid}|${loadedTab}|${loadedPeriodKey}`} value={totalMeso} />
      {' 메소'}
    </>
  )

  // 셋(이름 · 표시 · 금액)은 폰과 태블릿이 같고 놓는 자리만 다르다.
  const name = (
    <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-text">
      {group.characterName}
    </Text>
  )
  const mark = (
    <>
      {badgeIssue !== undefined && (
        <CharacterIssueBadge ref={issueAnchorRef} issue={badgeIssue} onToggle={toggleIssue} />
      )}
      {hasValuable && <ValuableDropMark drops={valuableDrops} label="고가 드롭" />}
    </>
  )
  const amount = (
    <MoneyBox
      wrap={hasItemRevenue}
      label={`${group.characterName} 아이템 수입 확인`}
      isOpen={isItemPopoverOpen}
      onPress={toggleItemPopover}
      triggerRef={itemChipRef}
      // 화살표는 금액 바로 왼쪽이라 그라디언트가 시작하는 색이어야 금액과 한 덩어리로 보인다.
      markColor={hasValuable ? AURORA_TEXT[themeMode][0] : undefined}
    >
      {/* 금액 칸에 `조회 불가` 알약이 서면 설명 팝오버가 꼬리를 대는 상자다. 아이템이 섞이면
          금액 색이 달라진다. 새 색을 만들지 않고 보스 행과 같은 `primary-ink` 를 쓴다. */}
      <View ref={cannotStateAmount ? issueAnchorRef : undefined} className="flex-row items-center">
        {cannotStateAmount ? (
          <CharacterIssueAmount onToggle={toggleIssue} />
        ) : hasValuable ? (
          <AuroraText testID="character-amount-aurora" className="text-sm font-bold" style={TABULAR_NUMS}>
            {amountText}
          </AuroraText>
        ) : (
          <Text
            className={`text-sm font-bold ${hasItemRevenue ? 'text-primary-ink' : 'text-text'}`}
            style={TABULAR_NUMS}
          >
            {amountText}
          </Text>
        )}
      </View>
    </MoneyBox>
  )
  const Chevron = pick !== undefined ? ChevronRightIcon : isExpanded ? ChevronUpIcon : ChevronDownIcon
  // 폭 252 인 목록에는 이름과 금액이 한 줄에 못 선다. 금액이 이름 아래로 내려가고 화살표가 빠진다.
  const stacked = pick !== undefined && kind === 'mid'

  return (
    // 형제 순서가 곧 그리는 순서이고 `zIndex` 도 부모 안에서만 겨루므로 그 격리가 기본값이다.
    <View testID="character-accordion" className="relative">
      {props.issue !== undefined && isIssueOpen && (
        <CharacterIssuePopover
          issue={props.issue}
          anchor={issueAnchor}
          onClose={closeIssue}
          onOpenCharacterManage={
            props.onOpenCharacterManage === undefined
              ? undefined
              : () => {
                  closeIssue()
                  props.onOpenCharacterManage?.()
                }
          }
        />
      )}

      {/* 아이템 내역은 별도 네이티브 윈도우로 화면 위에 뜬다. 보스 행이 쓰는 것과 같은
          컴포넌트다. 카드 셸의 클리핑을 피하는 것이 그 선택의 이유다. */}
      {isItemPopoverOpen && (
        <ItemRevenuePopover
          drops={facts.revenueDrops}
          limit={CARD_REVENUE_LIST_LIMIT}
          weeklyLines={weeklyItemLines}
          crystalMeso={totalMeso - facts.itemMeso}
          monthlyCrystalMeso={monthlyCrystalMesoOf(group)}
          itemMeso={facts.itemMeso}
          anchor={itemAnchor}
          onClose={closeItemPopover}
        />
      )}

      {/* 머리와 본문을 한 셸이 감싸 펼쳐도 한 카드로 읽힌다. 빛은 셸의 첫 자식이라 바탕과 내용 사이에 깔리고,
          펼치면 본문 바탕까지 덮는다. */}
      <View
        testID="character-card-shell"
        className={`rounded-[14px] ${pick?.selected === true ? 'bg-primary-tint' : 'bg-surface'}`}
      >
        {hasValuable && <HologramSheen variant="card" motion={holoMotion} testID="character-card-sheen" />}
        <TutorialAnchor name="boss-profit-card" of={group.ocid}>
          <CardHeader
            pressable={!cannotStateAmount}
            isExpanded={pick === undefined ? isExpanded : undefined}
            isSelected={pick?.selected}
            // 접기는 **상태만 바꾼다.** 여기에 스크롤 조작을 다시 넣지 말 것.
            onPress={() => {
              // 카드를 여닫으면 설명 팝오버를 닫는다. 펼침이 레이아웃을 바꿔 열기 직전에 잰 위치가 낡은 값이 된다.
              closeIssue()
              if (pick === undefined) {
                setIsOpenedByUser((expanded) => !expanded)
                return
              }
              if (!pick.selected) selectionFeedback()
              pick.onSelect()
            }}
            className={stacked ? 'w-full flex-row items-center gap-2.5 px-3 py-2.5' : 'w-full flex-row items-center gap-3 px-4 py-3'}
          >
            <CharacterPortrait
              variant="compact"
              mirrored
              characterName={group.characterName}
              imageUrl={group.imageUrl}
              unavailable={props.issue === 'unavailable'}
              clears={{
                cleared: facts.clears.cleared,
                total: facts.clears.total,
                label: facts.clears.label,
              }}
            />
            {stacked ? (
              <View className="min-w-0 flex-1 gap-0.5">
                <View testID="character-header-mark-slot" className="h-[22px] flex-row items-center gap-1.5">
                  {name}
                  {mark}
                </View>
                <View className="h-[22px] flex-row items-center">{amount}</View>
              </View>
            ) : (
              <>
                {name}
                {/* 숫자 표기(n/12)는 두지 않는다. 헤더 가로폭을 캐릭터명과 다투는 문제가 안 풀렸다.
                    진행률은 아바타 링이 표현한다. */}

                {/* 오른쪽 열은 위가 실패 배지나 고가 드롭 표시, 아래가 금액이다. 윗칸이 빈 카드도 금액이 같은
                    줄에 서서 카드끼리 금액이 맞는다. */}
                <View className="shrink-0 items-end gap-0.5">
                  <View testID="character-header-mark-slot" className="h-[22px] justify-center">
                    {mark}
                  </View>
                  <View className="h-[22px] justify-center">{amount}</View>
                </View>

                {/* 누를 수 없는 카드에는 안 세운다. 눌러도 아무 일이 없는 셰브런은 거짓 어포던스다. */}
                {!cannotStateAmount && (
                  // lucide 그림은 `testID` 를 넘기지 않아 감싼 상자가 받는다.
                  <View testID="accordion-chevron">
                    <Chevron className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
                  </View>
                )}
              </>
            )}
          </CardHeader>
        </TutorialAnchor>

        {isExpanded && <AccordionBody group={group} issue={props.issue} />}
      </View>
    </View>
  )
}

/**
 * 태블릿 오른쪽 칸의 카드. 왼쪽 목록에서 고른 캐릭터의 초상화와 이름 아래에 본문을 늘 펼쳐 둔 것.
 *
 * 금액과 표시는 왼쪽 카드에 이미 있어 다시 적지 않는다.
 */
export function CharacterDetailCard(props: { group: CharacterGroup; issue?: CharacterIssue }): React.JSX.Element {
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
