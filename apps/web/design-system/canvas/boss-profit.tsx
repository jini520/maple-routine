/**
 * Figma `Web/보스 수입` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 창 · 팝오버가 뜬 섹션과 빈 상태 · 불러오는 중 · 동기화 실패 섹션은
 * 캔버스 파일 수를 줄이려고 몇 개씩 묶고, 나머지는 섹션마다 캔버스 화면 하나다. 창이 뜬 장면은 화면 한 장으로 자른 페이지 위에 배선이 세우는
 * 창을 띄운다. 좁음 · 중간 폭의 페이지는 끝에 둔다. 가격 입력 · 상자 결과 고르기와 FAQ · 총 수입 자세히 · 월드별 결정석은 단추를 눌러
 * 연다(`Pressed`). 드롭 난이도 바꾸기는 바꾼 뒤의 난이도를 처음 값으로 그린다. 누른 뒤에야 서는 하드 타일의 그림은 캔버스 빌드가 모으지
 * 못하고 캔버스에도 없어서다. `보스 수입 · 부품` 섹션에서는 페이지 섹션에 없는 캐릭터 문제 설명만 옮긴다. `그림 원본` 은 게임 데이터 표가
 * 가리키는 그림이고, `보류 · 직접 완료` 는 웹에 없는 기능이라 옮기지 않는다. 보스 목록과 난이도는 Figma 화면에 그려 둔 그대로이고, 잡은
 * 보스와 파티 인원은 데모 값에서, 결정석 몫은 게임 데이터 fixture 의 가격을 파티 인원으로 나눈 값이다. 드롭은 앱 캔버스와 같은 Figma 의 두
 * 연마석에, Figma 웹의 아이템 가격 입력이 그린 미입력 데이브레이크 펜던트를 더했다. 이번 달 합계와 강은호의 지난 세 주 금액은 Figma 의
 * 값이다
 */
import { buildCharacterGroups, summarizeWorldCrystals, type CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import type { CharacterIssue } from '@maple-routine/core/features/boss-profit/character-issue-text'
import { withBoxResult } from '@maple-routine/core/features/boss-profit/drop-picks'
import type { DropPriceEntry, DropPriceGroup } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { crystalPairKey, type MonthlyCrystalsByWorld } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import { partyPlanKey, SOLO_PARTY_PLAN, type BossPartyPlan } from '@maple-routine/core/features/boss-profit/party-plans'
import type { BossProfitWeeklySubtotal } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { bossRowParty, characterCardFacts, crystalBreakdown, periodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { dropRowKey, dropShareSeedOf, type BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { tutorialBossRow } from '@maple-routine/core/features/tutorial/boss-row'
import { findPriceEntry } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { formatBossProfitPeriodLabel, isLatestPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { activeDifficultiesOf, bossCycleOf, bossNameOf, getMaxPartySize, withOwnDifficulty } from '@maple-routine/core/lib/boss/bosses'
import { crystalPayoutMeso } from '@maple-routine/core/lib/boss/party-shares'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { sumDropPayout } from '@maple-routine/core/lib/drop/drop-price'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossCycle, BossDifficulty } from '@maple-routine/core/types'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { useState, type ReactNode } from 'react'

import { DropPriceButton } from '../../src/components/molecules/DropPriceButton'
import { BossDropModal } from '../../src/components/organisms/BossDropModal'
import { BossProfitRow as BossProfitRowView, MonthlyBossViewRow, WeeklySubtotalRow } from '../../src/components/organisms/BossProfitRows'
import { DropPriceModal, type DropPriceSource, type PriceChain } from '../../src/components/organisms/DropPriceModal'
import { PartySizeModal } from '../../src/components/organisms/PartySizeModal'
import { BossManageButton, CharacterIssueBadge, ProfitAccordionCard, ProfitDetailCard, ProfitRailCard, ProfitRowGrid, SectionHeader } from '../../src/components/organisms/ProfitCards'
import { ProfitSummaryBar, type CrystalCountView } from '../../src/components/organisms/ProfitSummaryBar'
import { BossProfitBody, type BossProfitBodyState } from '../../src/components/templates/BossProfitBody'
import { useFrame } from '../../src/frame/use-frame'
import type { WebTheme } from '../../src/theme/theme-boot'
import {
  ADELE,
  CHEONGMYO,
  DEMO_CHARACTERS,
  DEMO_JINGYEOK_CANNON_BOSSES,
  DEMO_MAPLE_ID,
  DEMO_DROP_PRICES,
  DEMO_SECOND_MAPLE_ID,
  DEMO_WEEKLY_BOSSES,
  DEMO_WEEKLY_CLEARED,
  demoPartySize,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  SENA,
  TAYO,
  type DemoCharacter,
} from '../demo'
import { FaqWindow, noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { FRAME_SCREENS, narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 제목 아래 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'
/** 장면의 지금. 보스의 가격 기간과 기간 이름이 이 시각으로 선다 */
const NOW = new Date(SCENE_NOW)
/** 이번 주(목요일 key)와 이번 달 */
const WEEK = '2026-11-26'
const MONTH = '2026-11'
/** 이번 달의 지난 세 주 */
const PAST_WEEKS = ['2026-11-05', '2026-11-12', '2026-11-19'] as const

/** 추적하는 캐릭터. 레일 카드가 이 차례로 선다 */
const TRACKED: readonly string[] = DEMO_CHARACTERS.map((character) => character.ocid)
/** 캐릭터 → 메이플 ID */
const MAPLE_ID_OF: Readonly<Record<string, string>> = Object.fromEntries(DEMO_CHARACTERS.map((character) => [character.ocid, character.mapleId]))

/** 강은호가 림보 익스트림에서 먹은 생명의 연마석. 생명의 보스 반지 상자의 결과로 적힌 기록이고, 가격은 Figma 의 값이다 */
const LIFE_DROP: RecordedDrop = {
  ...withBoxResult([], { key: 'life_boss_ring_box', name: '생명의 보스 반지 상자' }, 'consumable', 'life_whetstone')[0],
  priceState: 'entered',
  priceMeso: 857_480_000,
}

/** 강은호가 발드릭스 익스트림에서 먹은 신념의 연마석. 가격은 Figma 의 값이다 */
const FAITH_DROP: RecordedDrop = {
  dropRecordId: null,
  category: 'consumable',
  itemKey: 'faith_whetstone',
  itemName: '신념의 연마석',
  quantity: 1,
  priceState: 'entered',
  priceMeso: 3_160_260_000,
}

/** 강은호가 선택받은 세렌 익스트림에서 먹고 아직 값을 매기지 않은 데이브레이크 펜던트. Figma 웹의 아이템 가격 입력이 그린 미입력 한 건이다 */
const PENDANT_DROP: RecordedDrop = {
  dropRecordId: null,
  category: 'equipment',
  itemKey: 'daybreak_pendant',
  itemName: '데이브레이크 펜던트',
  quantity: 1,
}

/** 하드 발드릭스 드롭 기록 창에서 고른 죽음의 맹세 */
const OATH_DROP: RecordedDrop = {
  dropRecordId: null,
  category: 'equipment',
  itemKey: 'oath_of_death',
  itemName: '죽음의 맹세',
  quantity: 1,
}

/** 지난 주마다 하나씩 적은 생명의 연마석. 가격은 데모 시세다 */
const PAST_WEEK_DROP: RecordedDrop = {
  dropRecordId: null,
  category: 'consumable',
  itemKey: 'life_whetstone',
  itemName: '생명의 연마석',
  quantity: 1,
  priceState: 'entered',
  priceMeso: DEMO_DROP_PRICES.life_whetstone,
}

/** 이번 주 강은호가 먹은 드롭. 보스 줄 key → 기록이다 */
const KANG_EUNHO_DROPS: Readonly<Record<string, RecordedDrop[]>> = {
  [dropRowKey(KANG_EUNHO.ocid, 'chosen_seren', 'extreme', WEEK)]: [PENDANT_DROP],
  [dropRowKey(KANG_EUNHO.ocid, 'limbo', 'extreme', WEEK)]: [LIFE_DROP],
  [dropRowKey(KANG_EUNHO.ocid, 'bardrix', 'extreme', WEEK)]: [FAITH_DROP],
}
/** 이번 주 강은호가 먹은 드롭 전부 */
const KANG_EUNHO_WEEK_DROPS: readonly RecordedDrop[] = Object.values(KANG_EUNHO_DROPS).flat()

/** 캐릭터가 이번 주에 등록한 주간 보스. 진격캐넌은 Figma 진격캐넌 줄의 난이도이고, 나머지는 데모의 열둘이다 */
function weeklyBossesOf(character: DemoCharacter): readonly (readonly [string, BossDifficulty])[] {
  return character.ocid === JINGYEOK_CANNON.ocid ? DEMO_JINGYEOK_CANNON_BOSSES : DEMO_WEEKLY_BOSSES
}

/**
 * 보스 수입 행 하나. 가격은 그 기간의 fixture 가격이고, 잡은 행의 몫은 데모 파티 인원으로 고르게 나눈 값이다. 안 잡은 행은 몫이 0 이고
 * 인원은 파티 설정(`PARTY_PLANS`)에서 읽는다
 */
function profitRow(character: DemoCharacter, bossKey: string, difficulty: BossDifficulty, periodKey: string, isComplete: boolean, defeatedOn: string | null = null): BossProfitRow {
  const cycle = bossCycleOf(bossKey) ?? 'weekly'
  const priceMeso = findPriceEntry(bossKey, difficulty, periodKey, NOW)?.priceMeso ?? null
  const partySize = demoPartySize(character.ocid, bossKey)
  return {
    ocid: character.ocid,
    characterName: character.name,
    imageUrl: character.imageUrl,
    world: character.world,
    worldKey: character.worldKey,
    bossKey,
    bossName: bossNameOf(bossKey, bossKey),
    difficulty,
    cycle,
    periodKey,
    periodLabel: formatBossProfitPeriodLabel(cycle, periodKey, NOW).primary,
    priceMeso,
    maxPartySize: getMaxPartySize(bossKey, difficulty),
    partySize: isComplete ? partySize : null,
    payoutMeso: !isComplete ? 0 : priceMeso === null ? null : crystalPayoutMeso(priceMeso, partySize, { myShare: null, sharesTotal: null, splitFeePercent: null }),
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete,
    defeatedOn,
    source: 'auto',
  }
}

/** 이번 주 행. 아델은 이번 주에 등록한 보스가 없어 카드가 서지 않는다 */
const WEEKLY_ROWS: readonly BossProfitRow[] = DEMO_CHARACTERS.filter((character) => DEMO_WEEKLY_CLEARED[character.ocid] !== undefined).flatMap((character) =>
  weeklyBossesOf(character).map(([bossKey, difficulty]) => profitRow(character, bossKey, difficulty, WEEK, DEMO_WEEKLY_CLEARED[character.ocid].includes(bossKey))),
)

/** 안 잡은 행의 파티 설정. 데모 파티 인원이 둘 이상인 행만 적고, 나머지는 솔로로 선다 */
const PARTY_PLANS: Readonly<Record<string, BossPartyPlan>> = Object.fromEntries(
  WEEKLY_ROWS.filter((row) => !row.isComplete && demoPartySize(row.ocid, row.bossKey) > 1).map((row) => [
    partyPlanKey(row.ocid, row.bossKey, row.difficulty, row.periodKey),
    { ...SOLO_PARTY_PLAN, partySize: demoPartySize(row.ocid, row.bossKey) },
  ]),
)

/** 이번 주 결정석 몫과 드롭 판매 몫의 합. 이번 주 소계의 금액이다 */
function weekTotal(ocid: string): number {
  const crystal = WEEKLY_ROWS.filter((row) => row.ocid === ocid && row.isComplete).reduce((sum, row) => sum + (row.payoutMeso ?? 0), 0)
  return crystal + (ocid === KANG_EUNHO.ocid ? sumDropPayout([...KANG_EUNHO_WEEK_DROPS]) : 0)
}

/** 이번 달 검은 마법사 익스트림. 여섯 캐릭터가 모두 11월 10일에 잡았다 */
const MONTHLY_ROWS: readonly BossProfitRow[] = DEMO_CHARACTERS.map((character) => profitRow(character, 'black_mage', 'extreme', MONTH, true, '2026-11-10'))

/** Figma 의 캐릭터마다 이번 달 합계 */
const MONTH_TOTALS: Readonly<Record<string, number>> = {
  [ADELE.ocid]: 120_672_864_999,
  [KANG_EUNHO.ocid]: 159_816_333_332,
  [JINGYEOK_CANNON.ocid]: 126_493_640_000,
  [SENA.ocid]: 109_058_043_333,
  [CHEONGMYO.ocid]: 206_358_053_333,
  [TAYO.ocid]: 118_049_079_998,
}

/** Figma 의 강은호 지난 세 주 금액 */
const KANG_EUNHO_PAST_WEEKS: readonly number[] = [40_342_203_333, 45_381_353_333, 40_604_103_333]

/**
 * 지난 세 주의 금액. 강은호는 Figma 의 값이고, 나머지는 이번 달 합계에서 이번 주와 검은 마법사 몫을 뺀 나머지를 세 주에 고르게 나눈다.
 * 나눠 떨어지지 않은 메소는 마지막 주에 붙인다
 */
function pastWeekTotals(character: DemoCharacter): readonly number[] {
  if (character.ocid === KANG_EUNHO.ocid) return KANG_EUNHO_PAST_WEEKS
  const blackMage = MONTHLY_ROWS.find((row) => row.ocid === character.ocid)?.payoutMeso ?? 0
  const rest = MONTH_TOTALS[character.ocid] - weekTotal(character.ocid) - blackMage
  const each = Math.floor(rest / PAST_WEEKS.length)
  return PAST_WEEKS.map((_, index) => (index === PAST_WEEKS.length - 1 ? rest - each * (PAST_WEEKS.length - 1) : each))
}

/** 월간 탭의 주차 소계. 지난 세 주는 기록이 있고 이번 주는 진행 중이다 */
const WEEKLY_SUBTOTALS: readonly BossProfitWeeklySubtotal[] = DEMO_CHARACTERS.flatMap((character) => {
  const base = { ocid: character.ocid, characterName: character.name, imageUrl: character.imageUrl }
  const past = pastWeekTotals(character).map((totalMeso, index) => ({ ...base, periodKey: PAST_WEEKS[index], totalMeso, drops: [PAST_WEEK_DROP], state: 'recorded' as const }))
  const current = {
    ...base,
    periodKey: WEEK,
    totalMeso: weekTotal(character.ocid),
    drops: character.ocid === KANG_EUNHO.ocid ? [...KANG_EUNHO_WEEK_DROPS] : [],
    state: 'inProgress' as const,
  }
  return [...past, current]
})

/** 이번 달 월간 결정석. 메이플 ID · 월드마다 검은 마법사를 잡은 캐릭터 수다 */
const MONTHLY_BY_WORLD: MonthlyCrystalsByWorld = DEMO_CHARACTERS.reduce<MonthlyCrystalsByWorld>((acc, character) => {
  const worldKey = character.worldKey ?? ''
  const key = crystalPairKey(character.mapleId, worldKey)
  return { ...acc, [key]: { accountId: character.mapleId, worldKey, world: character.world ?? '', count: (acc[key]?.count ?? 0) + 1 } }
}, {})

/** 배선이 스토어 · 쿼리에서 읽어 본문을 채우는 값. 기간의 기록과 고른 캐릭터, 카드의 실패 · 키 없음이다 */
interface ProfitView {
  readonly tab: BossCycle
  readonly periodKey: string
  readonly rows: readonly BossProfitRow[]
  readonly weeklySubtotals: readonly BossProfitWeeklySubtotal[]
  readonly dropsByRowKey: Readonly<Record<string, RecordedDrop[]>>
  readonly selected: string
  readonly issues: Readonly<Record<string, CharacterIssue>>
  /** 카드 대신 서는 상태. 없으면 카드다 */
  readonly status: 'no-characters' | 'loading' | 'failed' | 'no-kills' | null
  /** 이전 화살표가 잠기나. 기록 시작일이 든 기간에서 잠긴다 */
  readonly prevDisabled?: boolean
  /** 좁은 폭의 캐릭터 카드를 모두 접었나 */
  readonly folded?: boolean
}

/** 이번 주 강은호를 고른 값 */
export const WEEKLY: ProfitView = {
  tab: 'weekly',
  periodKey: WEEK,
  rows: WEEKLY_ROWS,
  weeklySubtotals: [],
  dropsByRowKey: KANG_EUNHO_DROPS,
  selected: KANG_EUNHO.ocid,
  issues: {},
  status: null,
}

/** 이번 달 강은호를 고른 값 */
const MONTHLY: ProfitView = { ...WEEKLY, tab: 'monthly', periodKey: MONTH, rows: MONTHLY_ROWS, weeklySubtotals: WEEKLY_SUBTOTALS, dropsByRowKey: {} }

/** 카드 상태. 세나는 동기화가 실패했다 */
const CARD_STATES: ProfitView = {
  ...WEEKLY,
  issues: { [SENA.ocid]: 'failed' },
}

/** 기간의 카드 · 요약 · 결정석. 배선(`profit-host.tsx`)과 같은 core 계산이다 */
function factsOf(view: ProfitView) {
  const groups = orderByTracked(buildCharacterGroups([...view.rows], [...view.weeklySubtotals], []), [...TRACKED])
  const weeklyTab = view.tab === 'weekly'
  const worlds = summarizeWorldCrystals(groups, weeklyTab ? MONTHLY_BY_WORLD : undefined, MAPLE_ID_OF)
  const crystals: CrystalCountView | null =
    worlds.length === 0
      ? null
      : {
          weekly: worlds.reduce((sum, world) => sum + world.cleared, 0),
          monthly: worlds.reduce((sum, world) => sum + world.monthlyCleared, 0),
          breakdown: worlds.length > 1 ? crystalBreakdown(worlds, [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID], weeklyTab ? view.periodKey : null) : null,
        }
  const cards = groups.map((group) => {
    const issue = view.issues[group.ocid]
    const facts = characterCardFacts(group, view.dropsByRowKey, { tab: view.tab, issue })
    return { group, issue, facts, selectable: !facts.cannotStateAmount }
  })
  const shown = cards.find((card) => card.selectable && card.group.ocid === view.selected) ?? cards.find((card) => card.selectable) ?? null
  return { groups, summary: periodSummaryFacts(groups, view.dropsByRowKey), crystals, cards, shown }
}

/** 이번 주 요약의 결정석 칩. 월드별 결정석 장면이 누를 칩의 이름을 짓는다 */
const WEEKLY_CRYSTALS = factsOf(WEEKLY).crystals

function rowDrops(view: ProfitView, row: BossProfitRow): RecordedDrop[] {
  return view.dropsByRowKey[dropRowKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)] ?? []
}

function rowKeyOf(row: BossProfitRow): string {
  return `${row.bossKey}-${row.difficulty}-${row.cycle}-${row.periodKey}`
}

/**
 * 상세 카드의 묶음. 배선의 `detailSections` 와 같은 차례 · 머리다
 * @param manage 좁은 폭의 펼친 카드가 첫 묶음 머리에 두는 보스 관리 단추
 */
function detailSections(view: ProfitView, group: CharacterGroup, unavailable: boolean, manage?: ReactNode): ReactNode {
  const monthlyRows = group.bossRows.filter((row) => row.cycle === 'monthly')
  if (view.tab === 'monthly') {
    return (
      <>
        {monthlyRows.length === 0 ? null : (
          <>
            <SectionHeader label="월간 보스" action={manage} />
            <ProfitRowGrid>
              {monthlyRows.map((row) => (
                <MonthlyBossViewRow key={rowKeyOf(row)} row={row} drops={rowDrops(view, row)} />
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
                  label={formatBossProfitPeriodLabel('weekly', subtotal.periodKey, NOW)}
                  unavailable={unavailable}
                  onRetry={noop}
                />
              ))}
            </ProfitRowGrid>
          </>
        )}
      </>
    )
  }
  const weeklyRows = group.bossRows.filter((row) => row.cycle !== 'monthly')
  const guideRow = tutorialBossRow([group], PARTY_PLANS, () => unavailable)
  const bossRow = (row: BossProfitRow) => (
    <BossProfitRowView
      key={rowKeyOf(row)}
      row={row}
      drops={rowDrops(view, row)}
      party={bossRowParty(row, PARTY_PLANS)}
      onEditParty={noop}
      onOpenDrops={noop}
      guided={row === guideRow}
    />
  )
  return (
    <>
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

/** 본문의 상태. 배선처럼 캐릭터 없음 · 불러오는 중 · 실패 · 처치 없음이 카드보다 먼저다. 좁은 폭(`phone`)은 고른 캐릭터를 펼친 카드 목록이다 */
function stateOf(view: ProfitView, phone: boolean): BossProfitBodyState {
  const periodName = formatBossProfitPeriodLabel(view.tab, view.periodKey, NOW).primary
  if (view.status === 'no-characters') return { kind: 'no-characters' }
  if (view.status === 'loading') return { kind: 'loading', message: `${periodName} 기록을 불러오고 있어요` }
  if (view.status === 'failed') return { kind: 'failed', onRetry: noop }
  if (view.status === 'no-kills') return { kind: 'no-kills' }
  const { summary, crystals, cards, shown } = factsOf(view)
  return {
    kind: 'cards',
    summary: <ProfitSummaryBar tab={view.tab} periodName={periodName} summary={summary} crystals={crystals} />,
    cards: cards.map((card) =>
      phone ? (
        <ProfitAccordionCard key={card.group.ocid} group={card.group} facts={card.facts} issue={card.issue} open={card === shown && view.folded !== true} onToggle={noop} guided={card === shown}>
          {detailSections(view, card.group, card.issue === 'unavailable', <BossManageButton onClick={noop} />)}
        </ProfitAccordionCard>
      ) : (
        <ProfitRailCard
          key={card.group.ocid}
          group={card.group}
          facts={card.facts}
          issue={card.issue}
          selected={card === shown}
          onSelect={noop}
        />
      ),
    ),
    detail:
      phone || shown === null ? null : (
        <ProfitDetailCard group={shown.group} facts={shown.facts} issue={shown.issue} onManage={noop}>
          {detailSections(view, shown.group, shown.issue === 'unavailable')}
        </ProfitDetailCard>
      ),
  }
}

/**
 * 보스 수입 페이지 한 장. 머리 줄의 아이템 가격 입력 배지는 이 기간에 값을 매기지 않은 드롭 수다. 좁은 폭의 아이템 가격 입력은 본문 자리에 서는
 * 페이지라, 배선처럼 `covered` 로 본문을 숨긴다
 */
export function ProfitPage({
  theme,
  view,
  bagOpen = false,
  covered = false,
  children,
}: {
  readonly theme: WebTheme
  readonly view: ProfitView
  readonly bagOpen?: boolean
  readonly covered?: boolean
  readonly children?: ReactNode
}): React.JSX.Element {
  const faq = useFaqSheet('profit')
  const phone = useFrame() === 'phone'
  const label = formatBossProfitPeriodLabel(view.tab, view.periodKey, NOW)
  const weeklyTab = view.tab === 'weekly'
  const unpriced = Object.values(view.dropsByRowKey)
    .flat()
    .filter((drop) => drop.priceState === undefined).length
  return (
    <WebPage pathname="/profit" theme={theme} bagOpen={bagOpen}>
      {covered ? null : (
        <BossProfitBody
          faq={faq}
          caption={formatFetchedAt(FETCHED_AT)}
          head={{
            tab: view.tab,
            onSelectTab: noop,
            period: {
              primary: label.primary,
              secondary: label.secondary,
              prev: { label: '이전 기간', disabled: view.prevDisabled === true, onClick: noop },
              next: { label: '다음 기간', disabled: isLatestPeriod(view.tab, view.periodKey, NOW), onClick: noop },
              jumpForward: { label: weeklyTab ? '이번 주로 이동' : '이번 달로 이동', disabled: true, onClick: noop },
            },
            dropPrice: weeklyTab ? <DropPriceButton unpriced={unpriced} onClick={noop} /> : null,
          }}
          state={stateOf(view, phone)}
        />
      )}
      {children}
    </WebPage>
  )
}

function pageScene(name: string, height: number, view: ProfitView): Scene {
  return { name, width: PAGE_WIDTH, height, render: (theme) => <ProfitPage theme={theme} view={view} /> }
}

/**
 * 화면 한 장으로 자른 페이지 위에 창 · 팝오버를 띄운 장면
 * @param names 그린 뒤 차례로 누를 단추
 */
function overlayScene(name: string, overlay: ReactNode, view: ProfitView = WEEKLY, names?: readonly string[]): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names}>
        <ProfitPage theme={theme} view={view}>
          {overlay}
        </ProfitPage>
      </Pressed>
    ),
  }
}

/** 아이템 가격 입력의 한 건. 분배의 처음 값은 그 줄의 데모 파티 인원이다 */
function priceEntry(bossKey: string, drop: RecordedDrop): DropPriceEntry {
  return {
    id: `${KANG_EUNHO.ocid}|${bossKey}|extreme|${WEEK}|0`,
    ocid: KANG_EUNHO.ocid,
    bossKey,
    bossName: bossNameOf(bossKey, bossKey),
    difficulty: 'extreme',
    periodKey: WEEK,
    dropIndex: 0,
    drop,
    defaultShare: dropShareSeedOf(demoPartySize(KANG_EUNHO.ocid, bossKey), {}),
  }
}

/** 이번 주 아이템 가격 입력 목록. 강은호가 먹은 세 드롭이 보스 차례로 선다 */
const PRICE_GROUPS: DropPriceGroup[] = [
  {
    ocid: KANG_EUNHO.ocid,
    characterName: KANG_EUNHO.name,
    imageUrl: KANG_EUNHO.imageUrl,
    entries: [priceEntry('chosen_seren', PENDANT_DROP), priceEntry('limbo', LIFE_DROP), priceEntry('bardrix', FAITH_DROP)],
  },
]

/** 아이템 가격 입력 창이 배선에서 받는 값. 이번 주를 읽어 둔 목록이다 */
const PRICE_SOURCE: DropPriceSource = {
  status: 'ready',
  periodKey: WEEK,
  groups: PRICE_GROUPS,
  load: async () => {},
  savePrice: async () => {},
  excludePrice: async () => {},
  gradeContext: null,
}

/** 이번 주 한 캐릭터의 보스 줄 */
function weeklyRow(character: DemoCharacter, bossKey: string): BossProfitRow {
  const row = WEEKLY_ROWS.find((one) => one.ocid === character.ocid && one.bossKey === bossKey)
  if (row === undefined) throw new Error(`${character.name} 의 ${bossKey} 줄이 없다`)
  return row
}

/**
 * 보스 줄의 `＋ 드롭 추가` 가 여는 드롭 기록 창. `picked` 는 창을 연 뒤 고른 것이고, `shown` 은 미완료 줄의 고르개에서 고른 난이도다. 드롭
 * 연출은 켜 두었다
 */
function DropModal({
  row,
  picked,
  shown = row.difficulty,
}: {
  readonly row: BossProfitRow
  readonly picked: readonly RecordedDrop[]
  readonly shown?: BossDifficulty
}): React.JSX.Element {
  const party = bossRowParty(row, PARTY_PLANS)
  return (
    <BossDropModal
      bossKey={row.bossKey}
      difficulty={shown}
      periodKey={row.periodKey}
      isComplete={row.isComplete}
      initialDrops={picked}
      onSave={noop}
      onClose={noop}
      dropEffect={{ enabled: true, setEnabled: async () => {} }}
      pricing={{ defaultShare: dropShareSeedOf(party.partySize, party.shares), characterName: row.characterName, ocid: row.ocid, gradeContext: null }}
    />
  )
}

/** 파티 인원을 연 줄. 강은호 선택받은 세렌 익스트림, 데모 3인이다 */
const PARTY_ROW = weeklyRow(KANG_EUNHO, 'chosen_seren')

/** 보스 줄의 `변경` 이 여는 파티 인원 창. 배선이 그 줄의 인원 · 비율 · 가격으로 연다 */
function Party(): React.JSX.Element {
  const party = bossRowParty(PARTY_ROW, PARTY_PLANS)
  return (
    <PartySizeModal
      bossKey={PARTY_ROW.bossKey}
      bossName={PARTY_ROW.bossName}
      difficulties={withOwnDifficulty(activeDifficultiesOf(PARTY_ROW.bossKey, PARTY_ROW.periodKey, NOW), PARTY_ROW.difficulty)}
      difficulty={PARTY_ROW.difficulty}
      partySize={party.partySize}
      maxPartySize={PARTY_ROW.maxPartySize}
      shares={{
        crystalMyShare: party.shares.myShare,
        crystalSharesTotal: party.shares.sharesTotal,
        splitFeePercent: party.shares.splitFeePercent,
        splitFeeAuto: party.shares.splitFeeAuto,
        crystalExcluded: party.shares.excluded,
      }}
      crystalPriceMeso={PARTY_ROW.priceMeso}
      autoFee={null}
      onApply={noop}
      onClose={noop}
    />
  )
}

/** 카드의 실패 배지 하나. 누르면 설명이 배지 오른쪽 끝에 맞춰 아래로 열린다 */
function issueScene(issue: CharacterIssue, label: string): Scene {
  return {
    name: `CharacterIssuePopover · ${label}`,
    width: 300,
    height: issue === 'unavailable' ? 170 : 134,
    render: () => (
      <Pressed names={[`${label} 설명`]}>
        <div className="flex justify-end p-4">
          <CharacterIssueBadge issue={issue} />
        </div>
      </Pressed>
    ),
  }
}

/** 머리 줄의 `아이템 가격 입력` 이 여는 창. 배선처럼 가격 연쇄를 든다 */
function Prices({ page = false }: { readonly page?: boolean }): React.JSX.Element {
  const [chain, setChain] = useState<PriceChain | null>(null)
  return <DropPriceModal periodKey={WEEK} source={PRICE_SOURCE} page={page} chain={chain} onChangeChain={setChain} onClose={noop} />
}
const PRICES = (): ReactNode => <Prices />
/** 가격 장면이 누르는 단추. 목록에서 가격을 넣지 않은 아이템으로 넘어간다 */
const PRICE_STEPS = ['미입력 1건 이어서 입력']
/** 좁은 폭에서 창 대신 여는 아이템 가격 입력 페이지 */
function pricePage(name: string, height: number, names?: readonly string[]): Scene {
  return narrowScene(
    'phone',
    name,
    (theme) => (
      <Pressed names={names}>
        <ProfitPage theme={theme} view={WEEKLY} covered>
          <Prices page />
        </ProfitPage>
      </Pressed>
    ),
    { height },
  )
}
const PENDANT = (): ReactNode => <DropModal row={weeklyRow(KANG_EUNHO, 'verus_hilla')} picked={[PENDANT_DROP]} />
/** 상자 장면이 누르는 단추. 상자를 열어 반지와 레벨을 고른다 */
const BOX_STEPS = ['흑옥의 보스 반지 상자', '리스트레인트 링', '4레벨']
const BARDRIX = (): ReactNode => <DropModal row={weeklyRow(JINGYEOK_CANNON, 'bardrix')} picked={[OATH_DROP]} shown="hard" />

/** `Web/Modal` 의 보스 수입 섹션 칸. 높이는 그린 창을 잰 값이다 */
const MODALS: readonly Scene[] = [
  windowScene('BossProfitModal · 웹 · 아이템 가격 입력 · 목록', 480, 638, PRICES),
  windowScene('BossProfitModal · 웹 · 아이템 가격 입력 · 가격', 480, 638, () => <Pressed names={PRICE_STEPS}>{PRICES()}</Pressed>),
  windowScene('BossProfitModal · 웹 · 드롭 기록', 480, 699, PENDANT),
  windowScene('BossProfitModal · 웹 · 드롭 기록 · 상자', 480, 699, () => <Pressed names={BOX_STEPS}>{PENDANT()}</Pressed>),
  windowScene('BossProfitModal · 웹 · 드롭 기록 · 하드 발드릭스', 480, 699, BARDRIX),
  windowScene('BossProfitFaqModal · 웹', 480, 790, () => <FaqWindow sheet="profit" />),
  windowScene('PartySizeModal · 웹 · 파티 인원 (보스 스케줄러와 같은 창)', 400, 369, () => <Party />),
]

function board(id: string, title: string, items: readonly Scene[], themes: readonly WebTheme[] = BOTH): Board {
  return { id, title, themes, items }
}

/** 기록 시작일 장면의 시작 주 목요일. 시작일 11월 24일(화)이 든 리셋 주의 목요일(11월 19일)이다 */
const START_WEEK = resetWeekStartOf('2026-11-24')

/**
 * 기록 시작일이 11월 24일인 월간 값. 시작 주 목요일 앞의 주는 `기간 외` 이고, 그 앞에 잡은 월간 보스는 시작 주 목요일에 잡은 것으로 선다.
 * 이번 달 앞으로는 넘어가지 않는다
 */
const START_MONTHLY: ProfitView = {
  ...MONTHLY,
  prevDisabled: true,
  rows: MONTHLY.rows.map((row) => (row.defeatedOn !== null && row.defeatedOn < START_WEEK ? { ...row, defeatedOn: START_WEEK } : row)),
  weeklySubtotals: MONTHLY.weeklySubtotals.map((subtotal) =>
    subtotal.periodKey < START_WEEK ? { ...subtotal, totalMeso: 0, drops: [], state: 'beforeStart' as const } : subtotal,
  ),
}

export const page: CanvasPage = {
  name: 'Web/보스 수입',
  rows: [
    [board('web-profit-page', '보스 수입 · 페이지', [pageScene('강은호 고름', 1312, WEEKLY), pageScene('진격캐넌 고름', 1312, { ...WEEKLY, selected: JINGYEOK_CANNON.ocid })])],
    [board('web-profit-monthly', '보스 수입 · 월간', [pageScene('월간 · 강은호 고름', 1232, MONTHLY)])],
    [board('web-profit-start', '보스 수입 · 월간 · 기록 시작일 11월 24일(화)', [pageScene('월간 · 앞의 두 주 기간 외', 1232, START_MONTHLY)])],
    [
      board('web-profit-windows', '보스 수입 · 아이템 가격 입력 · 드롭 기록 창', [
        overlayScene('아이템 가격 입력 · 머리 줄의 버튼을 누르면', PRICES()),
        overlayScene('아이템 가격 입력 · 미입력을 이어서 입력하면', PRICES(), WEEKLY, PRICE_STEPS),
        overlayScene('드롭 기록 · 진 힐라 줄의 드롭 추가에서 데이브레이크 펜던트를 고른 뒤', PENDANT()),
        overlayScene('상자 결과 고르기 · 흑옥의 보스 반지 상자', PENDANT(), WEEKLY, BOX_STEPS),
        overlayScene('드롭 기록 · 진격캐넌의 노멀 발드릭스 줄에서 하드로 바꾸고 죽음의 맹세를 고른 뒤', BARDRIX(), {
          ...WEEKLY,
          selected: JINGYEOK_CANNON.ocid,
        }),
      ]),
    ],
    [
      board('web-profit-windows-more', '보스 수입 · 파티 인원 · FAQ · 총 수입 자세히 · 월드별 결정석', [
        overlayScene('파티 인원 · 보스 줄의 변경을 누르면', <Party />),
        overlayScene('FAQ · 제목 옆 물음표를 누르면', null, WEEKLY, ['자주 묻는 질문']),
        overlayScene('총 수입 자세히 · 요약의 자세히를 누르면', null, WEEKLY, ['자세히']),
        overlayScene('월드별 결정석 · 결정석 칩을 누르면', null, WEEKLY, [
          `주간 결정석 판매 ${WEEKLY_CRYSTALS?.weekly ?? 0}개, 월간 결정석 ${WEEKLY_CRYSTALS?.monthly ?? 0}개, 월드별 보기`,
        ]),
      ]),
    ],
    [
      board('web-profit-states', '보스 수입 · 빈 상태 · 불러오는 중 · 동기화 실패', [
        pageScene('추적 중인 캐릭터가 없을 때', 731, { ...WEEKLY, status: 'no-characters' }),
        pageScene('이 기간에 처치한 보스가 없을 때', 750, { ...WEEKLY, rows: [], dropsByRowKey: {}, status: 'no-kills' }),
        pageScene('이 기간을 불러오지 못했을 때', 750, { ...WEEKLY, rows: [], dropsByRowKey: {}, status: 'failed' }),
        pageScene('이 기간을 처음 읽는 동안', 775, { ...WEEKLY, rows: [], dropsByRowKey: {}, status: 'loading' }),
        pageScene('세나 동기화 실패', 1312, CARD_STATES),
      ]),
    ],
    [board('web-profit-issue', '보스 수입 · 부품 · 캐릭터 문제 설명', [issueScene('unavailable', '조회 불가'), issueScene('failed', '동기화 실패')], ['light'])],
    [
      board('web-profit-phone', '보스 수입 · 좁은 폭', [
        narrowScene('phone', '주간 · 강은호 카드를 펼친 뒤', (theme) => <ProfitPage theme={theme} view={WEEKLY} />, { height: 2325 }),
        narrowScene('phone', '월간 · 강은호 카드를 펼친 뒤', (theme) => <ProfitPage theme={theme} view={MONTHLY} />, { height: 1909 }),
        pricePage('아이템 가격 입력 페이지 · 머리 줄의 버튼을 누르면', 1277),
        pricePage('아이템 가격 입력 · 페이지 위에 뜨는 가격 단계 창', FRAME_SCREENS.phone.height, PRICE_STEPS),
      ]),
      board('web-profit-mid', '보스 수입 · 중간 폭', [
        narrowScene('mid', '주간 · 강은호 고름', (theme) => <ProfitPage theme={theme} view={WEEKLY} />, { height: 1856 }),
        narrowScene('mid', '월간 · 강은호 고름', (theme) => <ProfitPage theme={theme} view={MONTHLY} />, { height: 1346 }),
      ]),
    ],
  ],
  modals: MODALS,
}
