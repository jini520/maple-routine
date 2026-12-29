'use client'

import { summarizeWorldCrystals, type CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import type { MonthlyCrystalsByWorld } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import { bossRowParty, characterCardFacts, crystalBreakdown, periodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import type { BossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import { dropRowKey, type BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import type { BossProfitStore } from '@maple-routine/core/features/boss-profit/store'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { formatBossProfitPeriodLabel, getCurrentBossProfitPeriod, isLatestPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import type { BossCycle } from '@maple-routine/core/types'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { ReactNode } from 'react'

import { BossProfitRow as BossProfitRowView, MonthlyBossViewRow, WeeklySubtotalRow } from '../../components/organisms/BossProfitRows'
import {
  BossManageButton,
  ProfitAccordionCard,
  ProfitDetailCard,
  ProfitRailCard,
  ProfitRowGrid,
  SectionHeader,
} from '../../components/organisms/ProfitCards'
import { ProfitSummaryBar, type CrystalCountView } from '../../components/organisms/ProfitSummaryBar'
import { BossProfitBody, type BossProfitBodyState } from '../../components/templates/BossProfitBody'
import { useFrame } from '../../frame/use-frame'

/** 줄 하나에 적힌 드롭. 기록된 순서 그대로다 */
export function rowDrops(dropsByRowKey: Record<string, RecordedDrop[]>, row: BossProfitRow): RecordedDrop[] {
  return dropsByRowKey[dropRowKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)] ?? []
}

function rowKeyOf(row: BossProfitRow): string {
  return `${row.bossKey}-${row.difficulty}-${row.cycle}-${row.periodKey}`
}

export interface ProfitViewProps {
  readonly faq: FaqSheetContent | null
  readonly fetchedAt: Parameters<typeof formatFetchedAt>[0]
  readonly now: Date
  readonly tab: BossCycle
  readonly periodKey: string
  readonly status: BossProfitBodyState['kind']
  /** 카드 차례대로의 캐릭터 */
  readonly groups: CharacterGroup[]
  readonly dropsByRowKey: Record<string, RecordedDrop[]>
  readonly partyPlans: BossProfitStore['partyPlans']
  /** 캐릭터별 조회 실패. 지금 기간의 카드에만 적는다 */
  readonly issues: BossProfitRound['characterIssues']
  /** 주간 탭 칩의 월간 몫. 아직 세지 못했으면 `null` */
  readonly monthlyCrystals: MonthlyCrystalsByWorld | null
  readonly mapleIds: MapleIdOwners | null
  readonly canGoPrevious: boolean
  /** 넓음 · 중간 폭에서 고른 캐릭터. 카드가 없거나 고를 수 없으면 고를 수 있는 첫 카드다 */
  readonly selectedOcid: string | null
  /** 좁은 폭의 펼친 카드인가 */
  readonly isOpen: (ocid: string) => boolean
  /** 제목 줄의 아이템 가격 입력 버튼. 월간 탭이면 `null` 이다 */
  readonly dropPrice: ReactNode
  readonly onSelectTab: (tab: BossCycle) => void
  readonly onPrevious: () => void
  readonly onNext: () => void
  readonly onCurrent: () => void
  readonly onRetry: () => void
  readonly onSelectCard: (ocid: string) => void
  readonly onToggleCard: (ocid: string) => void
  readonly onOpenManage: (ocid: string) => void
  readonly onEditParty: (row: BossProfitRow) => void
  readonly onOpenDrops: (row: BossProfitRow) => void
}

/**
 * 보스 수입 페이지의 그리는 부분. 받은 기간의 줄에서 카드 · 상세 · 요약을 세어 본문에 넘긴다. 스토어 · 쿼리는 배선(`ProfitHost`)이 읽고,
 * 튜토리얼의 데모 화면은 지어낸 값을 준다.
 *
 * @example <ProfitView tab="weekly" periodKey={periodKey} status="cards" groups={groups} … onOpenManage={openManage} />
 */
export function ProfitView(props: ProfitViewProps) {
  const { tab, periodKey, now, groups, dropsByRowKey, partyPlans, mapleIds } = props
  const phone = useFrame() === 'phone'
  const weeklyTab = tab === 'weekly'
  const isOnCurrentPeriod = periodKey === getCurrentBossProfitPeriod(tab, now).periodKey
  const periodLabel = formatBossProfitPeriodLabel(tab, periodKey, now)

  const worlds = summarizeWorldCrystals(groups, weeklyTab ? (props.monthlyCrystals ?? undefined) : undefined, mapleIds?.ofOcid ?? null)
  const crystals: CrystalCountView | null =
    worlds.length === 0
      ? null
      : {
          weekly: worlds.reduce((sum, world) => sum + world.cleared, 0),
          monthly: worlds.reduce((sum, world) => sum + world.monthlyCleared, 0),
          breakdown: worlds.length > 1 ? crystalBreakdown(worlds, mapleIds?.order ?? [], weeklyTab ? periodKey : null) : null,
        }

  const cards = groups.map((group) => {
    const issue = isOnCurrentPeriod ? props.issues[group.ocid] : undefined
    const facts = characterCardFacts(group, dropsByRowKey, { tab, issue })
    return { group, issue, facts, selectable: !facts.cannotStateAmount }
  })
  // 고른 캐릭터가 탭 · 기간을 바꿔도 남아 있으면 그대로 두고, 없으면 고를 수 있는 첫 카드다.
  const shownCard = cards.find((card) => card.selectable && card.group.ocid === props.selectedOcid) ?? cards.find((card) => card.selectable) ?? null

  /** 고르거나 펼친 캐릭터의 묶음들. `manage` 는 첫 묶음 머리의 오른쪽 끝에 서는 단추다 */
  function detailSections(group: CharacterGroup, unavailable: boolean, manage?: ReactNode) {
    const monthlyRows = group.bossRows.filter((row) => row.cycle === 'monthly')
    if (tab === 'monthly') {
      return (
        <>
          {monthlyRows.length === 0 ? null : (
            <>
              <SectionHeader label="월간 보스" action={manage} />
              <ProfitRowGrid>
                {monthlyRows.map((row) => (
                  <MonthlyBossViewRow key={rowKeyOf(row)} row={row} drops={rowDrops(dropsByRowKey, row)} />
                ))}
              </ProfitRowGrid>
            </>
          )}
          {group.weeklySubtotals.length === 0 ? null : (
            <>
              <SectionHeader label="주차별 합계" action={monthlyRows.length === 0 ? manage : undefined} />
              <ProfitRowGrid>
                {group.weeklySubtotals.map((subtotal) => (
                  <WeeklySubtotalRow
                    key={subtotal.periodKey}
                    subtotal={subtotal}
                    label={formatBossProfitPeriodLabel('weekly', subtotal.periodKey, now)}
                    unavailable={unavailable}
                    onRetry={props.onRetry}
                  />
                ))}
              </ProfitRowGrid>
            </>
          )}
        </>
      )
    }
    const weeklyRows = group.bossRows.filter((row) => row.cycle !== 'monthly')
    const bossRow = (row: BossProfitRow) => (
      <BossProfitRowView
        key={rowKeyOf(row)}
        row={row}
        drops={rowDrops(dropsByRowKey, row)}
        party={bossRowParty(row, partyPlans)}
        onEditParty={() => props.onEditParty(row)}
        onOpenDrops={() => props.onOpenDrops(row)}
      />
    )
    return (
      <>
        {/* 월간 보스가 맨 위에 서고 그 아래가 주간 12 마리다. 주간 머리는 늘 선다. 주간 한도를 숫자로 말하는 유일한 자리다 */}
        {monthlyRows.length === 0 ? null : (
          <>
            <SectionHeader label="월간" action={manage} />
            <ProfitRowGrid>{monthlyRows.map(bossRow)}</ProfitRowGrid>
          </>
        )}
        <SectionHeader
          label="주간"
          count={`${weeklyRows.filter((row) => row.isComplete).length} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
          action={monthlyRows.length === 0 ? manage : undefined}
        />
        <ProfitRowGrid>{weeklyRows.map(bossRow)}</ProfitRowGrid>
      </>
    )
  }

  function stateOf(): BossProfitBodyState {
    if (props.status === 'loading') return { kind: 'loading', message: `${periodLabel.primary} 기록을 불러오고 있어요` }
    if (props.status === 'failed') return { kind: 'failed', onRetry: props.onRetry }
    if (props.status !== 'cards') return { kind: props.status }
    return {
      kind: 'cards',
      // 아직 집계 안 된 날이 있으면 카드가 없어도 요약을 그린다. 그때의 0 메소는 확정이 아니라 덜 온 것이다.
      summary: <ProfitSummaryBar tab={tab} periodName={periodLabel.primary} summary={periodSummaryFacts(groups, dropsByRowKey)} crystals={crystals} />,
      cards: cards.map((card) =>
        phone ? (
          <ProfitAccordionCard
            key={card.group.ocid}
            group={card.group}
            facts={card.facts}
            issue={card.issue}
            open={props.isOpen(card.group.ocid)}
            onToggle={() => props.onToggleCard(card.group.ocid)}
          >
            {detailSections(card.group, card.issue === 'unavailable', <BossManageButton onClick={() => props.onOpenManage(card.group.ocid)} />)}
          </ProfitAccordionCard>
        ) : (
          <ProfitRailCard
            key={card.group.ocid}
            group={card.group}
            facts={card.facts}
            issue={card.issue}
            selected={card === shownCard}
            onSelect={() => props.onSelectCard(card.group.ocid)}
          />
        ),
      ),
      detail:
        phone || shownCard === null ? null : (
          <ProfitDetailCard
            group={shownCard.group}
            facts={shownCard.facts}
            issue={shownCard.issue}
            onManage={() => props.onOpenManage(shownCard.group.ocid)}
          >
            {detailSections(shownCard.group, shownCard.issue === 'unavailable')}
          </ProfitDetailCard>
        ),
    }
  }

  return (
    <BossProfitBody
      faq={props.faq}
      caption={formatFetchedAt(props.fetchedAt)}
      head={{
        tab,
        onSelectTab: props.onSelectTab,
        period: {
          primary: periodLabel.primary,
          secondary: periodLabel.secondary,
          prev: { label: '이전 기간', disabled: !props.canGoPrevious, onClick: props.onPrevious },
          next: { label: '다음 기간', disabled: isLatestPeriod(tab, periodKey, now), onClick: props.onNext },
          jumpForward: { label: weeklyTab ? '이번 주로 이동' : '이번 달로 이동', disabled: isOnCurrentPeriod, onClick: props.onCurrent },
        },
        dropPrice: props.dropPrice,
      }}
      state={stateOf()}
    />
  )
}
