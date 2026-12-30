/**
 * Figma `App/보스 수입` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 부품 · 창과 시트 섹션마다 캔버스 화면 하나이고, 화면 섹션은 테마
 * 여섯으로 그린 장면과 라이트 · 다크로 그린 상태로 나눈다. 금액은 Figma 화면에 그려 둔 그대로다. 결정석 몫은 게임 데이터 fixture 의 가격을
 * 데모 파티 인원으로 나눈 값이고, 이번 주 강은호의 두 드롭 가격과 캐릭터마다의 이번 달 합계가 Figma 의 값이다
 */
import { dropTilesOf, toggleNormalDrop, withBoxResult } from '@maple-routine/core/features/boss-profit/drop-picks'
import type { BossProfitWeeklySubtotal, WeeklySubtotalState } from '@maple-routine/core/features/boss-profit/period-snapshot'
import type { DropPriceEntry } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { crystalPairKey, type MonthlyCrystalsByWorld } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import { partyPlanKey, SOLO_PARTY_PLAN, type BossPartyPlan } from '@maple-routine/core/features/boss-profit/party-plans'
import { dropRowKey, type BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { AutoFee } from '@maple-routine/core/features/mvp-grade/store'
import { findPriceEntry } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossCycleOf, bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { crystalPayoutMeso } from '@maple-routine/core/lib/boss/party-shares'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import type { FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { sumDropPayout } from '@maple-routine/core/lib/drop/drop-price'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { DropCandidate, RecordedDrop } from '@maple-routine/core/types/drops'
import type { ReactNode } from 'react'

import { BossProfitContextProvider } from '../../src/app/boss-profit/boss-profit-context'
import type { ShareValue } from '../../src/components/organisms/InputCard/InputCard'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import {
  ADELE,
  CHEONGMYO,
  DEMO_CHARACTERS,
  DEMO_DROP_PRICES,
  DEMO_MAPLE_ID,
  DEMO_MVP_GRADE,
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
import { View } from '../native'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { LoadingModal } from '../parts/organisms/LoadingModal'
import { SectionBand, WeeklySubtotalRow } from '../screens/boss-profit/AccordionBody'
import { BossDropSheet, DropCategoryHeader, DropPricePrompt, DropTile, FixedDropIcon } from '../screens/boss-profit/BossDropSheet'
import { BossProfitBossRow, BossProfitPartyModal } from '../screens/boss-profit/BossProfitBossRow'
import {
  bossProfitContextOf,
  bossProfitGroups,
  BossProfitScreen,
  ProfitSummaryCard,
  type BossProfitScene,
} from '../screens/boss-profit/BossProfitScreen'
import { ProfitCharacterHeader } from '../screens/boss-profit/CharacterAccordion'
import { DropPriceFab } from '../screens/boss-profit/DropPriceFab'
import { DropPriceScreen, DropPriceSummary, EntryRow, type DropPriceScene } from '../screens/boss-profit/DropPriceScreen'
import { CrystalSummaryChip, WorldCrystalPopover } from '../screens/boss-profit/HeadlineChips'
import { ItemRevenuePopover } from '../screens/boss-profit/ItemRevenuePopover'
import { MonthlyBossViewRow } from '../screens/boss-profit/MonthlyBossViewRow'
import { ScrollAt, StackScreen, TabScreen, type ScrollPosition } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'

/** 화면의 지금. today 와 같은 목요일 18:30 이다 */
const PROFIT_NOW = Date.parse('2026-11-26T18:30:00+09:00')
/** 머리 아래 갱신 시각 줄의 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'
/** 이번 주(목요일 key)와 이번 달 */
const WEEK = '2026-11-26'
const MONTH = '2026-11'
/** 이번 달의 지난 세 주 */
const PAST_WEEKS = ['2026-11-05', '2026-11-12', '2026-11-19'] as const

function noop(): void {}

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

/** 지난 주마다 하나씩 적은 생명의 연마석. Figma 의 지난 주 금액이 아이템 수입 색이라 넣었고, 가격은 데모 시세다 */
const PAST_WEEK_DROP: RecordedDrop = {
  dropRecordId: null,
  category: 'consumable',
  itemKey: 'life_whetstone',
  itemName: '생명의 연마석',
  quantity: 1,
  priceState: 'entered',
  priceMeso: DEMO_DROP_PRICES.life_whetstone,
}

/** 이번 주 강은호가 먹은 드롭 */
const KANG_EUNHO_WEEK_DROPS: readonly RecordedDrop[] = [LIFE_DROP, FAITH_DROP]
/** 이번 주 강은호가 먹은 드롭의 몫 */
const KANG_EUNHO_ITEM_MESO = sumDropPayout([...KANG_EUNHO_WEEK_DROPS])

/** 이번 주 강은호의 드롭. 보스 줄 key → 기록이다 */
const KANG_EUNHO_DROPS: Readonly<Record<string, RecordedDrop[]>> = {
  [dropRowKey(KANG_EUNHO.ocid, 'limbo', 'extreme', WEEK)]: [LIFE_DROP],
  [dropRowKey(KANG_EUNHO.ocid, 'bardrix', 'extreme', WEEK)]: [FAITH_DROP],
}

/**
 * 보스 수입 행 하나. 가격은 그 기간의 fixture 가격이고, 잡은 행의 몫은 데모 파티 인원으로 고르게 나눈 값이다. 안 잡은 행은 앱처럼 몫이 0
 * 이고 인원은 파티 설정(`PARTY_PLANS`)에서 읽는다
 */
function profitRow(character: DemoCharacter, bossKey: string, difficulty: BossDifficulty, periodKey: string, isComplete: boolean, defeatedOn: string | null = null): BossProfitRow {
  const cycle = bossCycleOf(bossKey) ?? 'weekly'
  const priceMeso = findPriceEntry(bossKey, difficulty, periodKey, new Date(PROFIT_NOW))?.priceMeso ?? null
  const partySize = demoPartySize(character.ocid, bossKey)
  const shares = { myShare: null, sharesTotal: null, splitFeePercent: null }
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
    periodLabel: formatBossProfitPeriodLabel(cycle, periodKey, new Date(PROFIT_NOW)).primary,
    priceMeso,
    maxPartySize: getMaxPartySize(bossKey, difficulty),
    partySize: isComplete ? partySize : null,
    payoutMeso: !isComplete ? 0 : priceMeso === null ? null : crystalPayoutMeso(priceMeso, partySize, shares),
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
  DEMO_WEEKLY_BOSSES.map(([bossKey, difficulty]) => profitRow(character, bossKey, difficulty, WEEK, DEMO_WEEKLY_CLEARED[character.ocid].includes(bossKey))),
)

/** 안 잡은 행의 파티 설정. 데모 파티 인원이 둘 이상인 행만 적고, 나머지는 솔로로 선다 */
const PARTY_PLANS: Readonly<Record<string, BossPartyPlan>> = Object.fromEntries(
  WEEKLY_ROWS.filter((row) => !row.isComplete && demoPartySize(row.ocid, row.bossKey) > 1).map((row) => [
    partyPlanKey(row.ocid, row.bossKey, row.difficulty, row.periodKey),
    { ...SOLO_PARTY_PLAN, partySize: demoPartySize(row.ocid, row.bossKey) },
  ]),
)

/** 이번 주에 잡은 행의 결정석 몫 */
function weekCrystal(ocid: string): number {
  return WEEKLY_ROWS.filter((row) => row.ocid === ocid && row.isComplete).reduce((sum, row) => sum + (row.payoutMeso ?? 0), 0)
}

/** 이번 주 결정석 몫과 드롭의 합. 이번 주 소계의 금액이다 */
function weekTotal(ocid: string): number {
  return weekCrystal(ocid) + (ocid === KANG_EUNHO.ocid ? KANG_EUNHO_ITEM_MESO : 0)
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
  const current = { ...base, periodKey: WEEK, totalMeso: weekTotal(character.ocid), drops: character.ocid === KANG_EUNHO.ocid ? [...KANG_EUNHO_WEEK_DROPS] : [], state: 'inProgress' as const }
  return [...past, current]
})

/** 이번 달 월간 결정석. 메이플 ID · 월드마다 검은 마법사를 잡은 캐릭터 수다 */
const MONTHLY_BY_WORLD: MonthlyCrystalsByWorld = DEMO_CHARACTERS.reduce<MonthlyCrystalsByWorld>((acc, character) => {
  const worldKey = character.worldKey ?? ''
  const key = crystalPairKey(character.mapleId, worldKey)
  return { ...acc, [key]: { accountId: character.mapleId, worldKey, world: character.world ?? '', count: (acc[key]?.count ?? 0) + 1 } }
}, {})

/** 보스 수입의 주간 장면 값. 강은호 카드를 폈다 */
const WEEKLY: BossProfitScene = {
  tab: 'weekly',
  periodKey: WEEK,
  loading: false,
  periodState: 'recorded',
  rows: WEEKLY_ROWS,
  weeklySubtotals: [],
  dropsByRowKey: KANG_EUNHO_DROPS,
  trackedOcids: DEMO_CHARACTERS.map((character) => character.ocid),
  characterIssues: {},
  partyPlans: PARTY_PLANS,
  monthlyByWorld: MONTHLY_BY_WORLD,
  mapleIds: {
    ofOcid: Object.fromEntries(DEMO_CHARACTERS.map((character) => [character.ocid, character.mapleId])),
    order: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID],
  },
  canGoPreviousPeriod: true,
  unpricedDrops: 0,
  expandedOcids: [KANG_EUNHO.ocid],
}

/** 보스 수입의 월간 장면 값. 강은호 카드를 폈다 */
const MONTHLY: BossProfitScene = {
  ...WEEKLY,
  tab: 'monthly',
  periodKey: MONTH,
  rows: MONTHLY_ROWS,
  weeklySubtotals: WEEKLY_SUBTOTALS,
  dropsByRowKey: {},
  monthlyByWorld: null,
}

/** 기간의 기록을 아직 못 읽은 장면 값 */
const LOADING: BossProfitScene = { ...WEEKLY, loading: true, rows: [] }

/** 기록 시작일 장면의 시작 주 목요일. 시작일 11월 24일(화)이 든 리셋 주의 목요일(11월 19일)이다 */
const START_WEEK = resetWeekStartOf('2026-11-24')

/**
 * 기록 시작일이 11월 24일인 월간 장면 값. 시작 주 목요일 앞의 주는 `기간 외` 이고, 그 앞에 잡은 월간 보스는 시작 주 목요일에 잡은 것으로
 * 선다. 이번 달 앞으로는 넘어가지 않는다
 */
const START_MONTHLY: BossProfitScene = {
  ...MONTHLY,
  canGoPreviousPeriod: false,
  rows: MONTHLY.rows.map((row) => (row.defeatedOn !== null && row.defeatedOn < START_WEEK ? { ...row, defeatedOn: START_WEEK } : row)),
  weeklySubtotals: MONTHLY.weeklySubtotals.map((subtotal) =>
    subtotal.periodKey < START_WEEK ? { ...subtotal, totalMeso: 0, drops: [], state: 'beforeStart' as const } : subtotal,
  ),
}

/** 이번 주 강은호의 보스 줄 하나 */
function kangEunhoRow(bossKey: string): BossProfitRow {
  return WEEKLY_ROWS.find((row) => row.ocid === KANG_EUNHO.ocid && row.bossKey === bossKey) as BossProfitRow
}

/** 아이템 가격 입력의 이번 주 기록. 강은호가 먹은 두 드롭이다 */
function priceEntry(bossKey: string, drop: RecordedDrop, index = 0): DropPriceEntry {
  return {
    id: `${KANG_EUNHO.ocid}|${bossKey}|extreme|${WEEK}|${index}`,
    ocid: KANG_EUNHO.ocid,
    bossKey,
    bossName: bossNameOf(bossKey, bossKey),
    difficulty: 'extreme',
    periodKey: WEEK,
    dropIndex: index,
    drop,
    defaultShare: { mode: 'even', partySize: 1, myShare: 1, sharesTotal: 1 },
  }
}

const DROP_PRICE: DropPriceScene = {
  status: 'ready',
  cycle: 'weekly',
  periodKey: WEEK,
  groups: [{ ocid: KANG_EUNHO.ocid, characterName: KANG_EUNHO.name, imageUrl: KANG_EUNHO.imageUrl, entries: [priceEntry('limbo', LIFE_DROP), priceEntry('bardrix', FAITH_DROP)] }],
}

/** 장면의 시각 상자. 보스의 가격 기간과 기간 이름이 화면의 지금으로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={PROFIT_NOW}>{children}</SceneClockContext.Provider>
}

/** 보스 수입 탭 화면 한 장. `overlay` 는 하단 바까지 덮는 시트다 */
function profitScene(name: string, scene: BossProfitScene, position: ScrollPosition = 'top', overlay?: ReactNode, fetchedAt: string | null = FETCHED_AT): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Profit" overlay={overlay}>
          <ScrollAt position={position}>
            <BossProfitScreen scene={scene} fetchedAt={fetchedAt} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 아이템 가격 입력 한 장. 루트 스택에 쌓이는 하위 페이지라 하단 바가 없다 */
function dropPriceScene(name: string, scene: DropPriceScene): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <ScrollAt position="top">
            <DropPriceScreen scene={scene} />
          </ScrollAt>
        </StackScreen>
      </AtNow>
    ),
  }
}

/** 드롭 기록 시트의 가격 매기기 값. 강은호 솔로다 */
const PRICING = { defaultShare: { mode: 'even', partySize: 1 } as ShareValue, characterName: KANG_EUNHO.name, ocid: KANG_EUNHO.ocid }

/** 드롭 기록 시트. 림보 익스트림 줄에서 열었고, 상자 결과 고르기는 그 상자를 처음부터 연 모양이다 */
function dropSheet(kind: 'record' | 'accessory' | 'ring'): ReactNode {
  if (kind === 'ring') {
    return (
      <BossDropSheet
        bossKey="lotus"
        difficulty="extreme"
        periodKey={WEEK}
        isComplete
        initialDrops={[]}
        onSave={noop}
        onClose={noop}
        openBox={{ key: 'white_boss_ring_box', pick: { item: 'restraint_ring', level: 4 } }}
      />
    )
  }
  return (
    <BossDropSheet
      bossKey="limbo"
      difficulty="extreme"
      periodKey={WEEK}
      isComplete
      initialDrops={[LIFE_DROP]}
      pricing={kind === 'record' ? PRICING : undefined}
      onSave={noop}
      onClose={noop}
      openBox={kind === 'accessory' ? { key: 'chaos_pitch_black_accessory_box', pick: { item: 'dreamy_belt', level: null } } : undefined}
    />
  )
}

/** 화면 전용 부품 하나를 그 크기의 상자에 담은 칸. 보스 줄 · 카드가 읽는 기간 맥락을 장면 값에서 내린다 */
function part(name: string, width: number, height: number, render: () => ReactNode, scene: BossProfitScene = WEEKLY): PartItem {
  return {
    name,
    width,
    height,
    render: () => (
      <AtNow>
        <BossProfitContextProvider value={bossProfitContextOf(scene, new Date(PROFIT_NOW))}>{render()}</BossProfitContextProvider>
      </AtNow>
    ),
  }
}

/** 카드 머리. 앱처럼 카드 바탕 위에 선다 */
function header(scene: BossProfitScene, ocid: string, expanded: boolean): ReactNode {
  const group = bossProfitGroups(scene).find((one) => one.ocid === ocid)
  return group === undefined ? null : (
    <View className="rounded-[14px] bg-surface">
      <ProfitCharacterHeader group={group} issue={undefined} expanded={expanded} />
    </View>
  )
}

/** 강은호 11월 첫 주 소계를 상태만 바꾼 줄 */
function subtotal(state: WeeklySubtotalState, withItem: boolean, unavailable = false): ReactNode {
  const first = WEEKLY_SUBTOTALS.find((one) => one.ocid === KANG_EUNHO.ocid) as BossProfitWeeklySubtotal
  return <WeeklySubtotalRow subtotal={{ ...first, state, drops: withItem ? first.drops : [] }} unavailable={unavailable} />
}

/** 팝오버 칸. 앵커를 칸 위 가운데에 두어 팝오버가 칸 맨 위에서 8 아래에 선다 */
function popoverAnchor(width: number): { left: number; top: number; width: number; height: number } {
  return { left: width / 2, top: 0, width: 0, height: 0 }
}

const LIMBO_TILES = dropTilesOf('limbo', 'extreme', WEEK, new Date(PROFIT_NOW))
const LIMBO_CANDIDATES: readonly DropCandidate[] = LIMBO_TILES.categories.flatMap((entry) => entry.candidates)
const FAITH = LIMBO_CANDIDATES.find((candidate) => candidate.key === 'faith_whetstone') as DropCandidate
const ACCESSORY_BOX = LIMBO_CANDIDATES.find((candidate) => candidate.key === 'chaos_pitch_black_accessory_box') as DropCandidate
const PICKED_FAITH = toggleNormalDrop([], FAITH)[0]
const WEEKLY_GROUPS = bossProfitGroups(WEEKLY)

const PARTS_ITEMS: readonly PartItem[] = [
  part('ProfitSectionBand', 334, 20, () => <SectionBand label="주간" count="7 / 12" />),
  part('BossProfitRow · 완료', 334, 68, () => <BossProfitBossRow row={kangEunhoRow('lotus')} drops={[]} />),
  part('BossProfitRow · 드롭', 334, 68, () => <BossProfitBossRow row={kangEunhoRow('limbo')} drops={[LIFE_DROP]} />),
  part('BossProfitRow · 미완료', 334, 68, () => <BossProfitBossRow row={kangEunhoRow('verus_hilla')} drops={[]} />),
  part('BossProfitRow · 가격 미확정', 334, 68, () => <BossProfitBossRow row={{ ...kangEunhoRow('lotus'), priceMeso: null, payoutMeso: null }} drops={[]} />),
  part('BossProfitRow · 직접 기록', 334, 68, () => <BossProfitBossRow row={{ ...kangEunhoRow('lotus'), source: 'manual' }} drops={[]} />),
  part('MonthlyBossViewRow', 334, 72, () => <MonthlyBossViewRow row={MONTHLY_ROWS.find((row) => row.ocid === KANG_EUNHO.ocid) as BossProfitRow} drops={[]} />, MONTHLY),
  part('WeeklySubtotalRow · 기록', 334, 57, () => subtotal('recorded', false), MONTHLY),
  part('WeeklySubtotalRow · 기록 · 아이템', 334, 57, () => subtotal('recorded', true), MONTHLY),
  part('WeeklySubtotalRow · 진행 중', 334, 74, () => subtotal('inProgress', false), MONTHLY),
  part('WeeklySubtotalRow · 진행 중 · 아이템', 334, 74, () => subtotal('inProgress', true), MONTHLY),
  part('WeeklySubtotalRow · 예정', 334, 57, () => subtotal('upcoming', false), MONTHLY),
  part('WeeklySubtotalRow · 불러오지 못함', 334, 57, () => subtotal('failed', false), MONTHLY),
  part('WeeklySubtotalRow · 조회 불가', 334, 57, () => subtotal('notCollected', false, true), MONTHLY),
  part('CrystalSummaryChip · 주간', 270, 30, () => (
    <CrystalSummaryChip weekKey={WEEK} groups={WEEKLY_GROUPS} monthlyByWorld={MONTHLY_BY_WORLD} mapleIds={WEEKLY.mapleIds} />
  )),
  part('CrystalSummaryChip · 월간', 270, 30, () => <CrystalSummaryChip variant="monthly" weekKey={null} groups={bossProfitGroups(MONTHLY)} mapleIds={MONTHLY.mapleIds} />, MONTHLY),
  part('ProfitSummaryCard', 358, 125, () => <ProfitSummaryCard scene={WEEKLY} groups={WEEKLY_GROUPS} />),
  part('ProfitCharacterHeader · 기본', 358, 70, () => header(WEEKLY, JINGYEOK_CANNON.ocid, false)),
  part('ProfitCharacterHeader · 아이템', 358, 70, () => header(MONTHLY, KANG_EUNHO.ocid, false), MONTHLY),
  part('ProfitCharacterHeader · 고가 드롭', 358, 70, () => header(WEEKLY, KANG_EUNHO.ocid, false)),
  part('ProfitCharacterHeader · 기본 · 펼침', 358, 70, () => header(WEEKLY, JINGYEOK_CANNON.ocid, true)),
  part('ProfitCharacterHeader · 아이템 · 펼침', 358, 70, () => header(MONTHLY, KANG_EUNHO.ocid, true), MONTHLY),
  part('ProfitCharacterHeader · 고가 드롭 · 펼침', 358, 70, () => header(WEEKLY, KANG_EUNHO.ocid, true)),
  part('DropPriceFab', 72, 68, () => <DropPriceFab periodKey={WEEK} />),
  part('ItemRevenuePopover', 272, 161, () => (
    <ItemRevenuePopover drops={[...KANG_EUNHO_WEEK_DROPS]} crystalMeso={weekCrystal(KANG_EUNHO.ocid)} itemMeso={KANG_EUNHO_ITEM_MESO} anchor={popoverAnchor(272)} onClose={noop} />
  )),
  part('WorldCrystalPopover', 256, 193, () => (
    <WorldCrystalPopover weekKey={WEEK} groups={WEEKLY_GROUPS} monthlyByWorld={MONTHLY_BY_WORLD} mapleIds={WEEKLY.mapleIds} anchor={popoverAnchor(256)} onClose={noop} />
  )),
  part('DropTile · 기본', 72, 96, () => <DropTile candidate={FAITH} drop={undefined} onPress={noop} />),
  part('DropTile · 고름', 72, 96, () => <DropTile candidate={FAITH} drop={PICKED_FAITH} onPress={noop} />),
  part('DropTile · 가격', 72, 96, () => <DropTile candidate={FAITH} drop={{ ...PICKED_FAITH, priceState: 'entered', priceMeso: FAITH_DROP.priceMeso }} onPress={noop} />),
  part('DropTile · 상자', 72, 96, () => <DropTile candidate={ACCESSORY_BOX} drop={undefined} onPress={noop} />),
  part('FixedDropIcon', 32, 32, () => <FixedDropIcon icon={{ imageKey: null, itemKey: 'distorted_desire_crystal', count: 5 }} />),
  part('DropCategoryHeader · 장비', 55, 24, () => <DropCategoryHeader category="equipment" />),
  part('DropCategoryHeader · 소비', 55, 24, () => <DropCategoryHeader category="consumable" />),
  part('DropCategoryHeader · 고정', 55, 24, () => <DropCategoryHeader category="fixed" />),
  part('DropPricePrompt', 338, 44, () => <DropPricePrompt drops={[LIFE_DROP]} onPress={noop} />),
  part('DropPriceEntryRow · 입력', 334, 64, () => <EntryRow entry={priceEntry('limbo', LIFE_DROP)} />),
  part('DropPriceEntryRow · 미입력', 334, 64, () => <EntryRow entry={priceEntry('limbo', { ...LIFE_DROP, priceState: undefined, priceMeso: undefined })} />),
  part('DropPriceEntryRow · 기록 안함', 334, 64, () => <EntryRow entry={priceEntry('limbo', { ...LIFE_DROP, priceState: 'excluded', priceMeso: undefined })} />),
  part('DropPriceSummary', 358, 135, () => <DropPriceSummary cycle="weekly" total={KANG_EUNHO_ITEM_MESO} entered={2} unpriced={0} excluded={0} />),
]

function FaqOf(): React.JSX.Element | null {
  const faq = useFaqSheet('profit')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭에 시트 높이와 아래 여백 10 을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

const LAYER_ITEMS: readonly PartItem[] = [
  layer('BossDropSheet · 드롭 아이템 기록', 653, () => dropSheet('record')),
  layer('BossDropSheet · 상자 결과 고르기 · 장신구', 400, () => dropSheet('accessory')),
  layer('BossDropSheet · 상자 결과 고르기 · 반지', 585, () => dropSheet('ring')),
  layer('LedgerLoadingModal', 213, () => <LoadingModal title="기록을 불러오고 있어요" done={42} total={84} />),
  layer('BossProfitScreen · FaqSheet', 749, () => <FaqOf />),
]

/** 데모 MVP 등급의 자동 수수료. 앱이 그 기록 날짜의 등급으로 정하는 값이다 */
const DEMO_AUTO_FEE: AutoFee = { grade: DEMO_MVP_GRADE, percent: auctionFeePercentOf(DEMO_MVP_GRADE) as FeePercent }

/** 파티 인원 모달을 연 줄. 이번 달 장면의 강은호 검은 마법사 줄이다 */
const PARTY_ROW = MONTHLY_ROWS.find((row) => row.ocid === KANG_EUNHO.ocid) as BossProfitRow

/** App/Modal 에 놓는 창 칸. 창 · 시트 칸에 보스 줄이 띄우는 파티 인원 모달을 더한다 */
export const MODAL_ITEMS: readonly PartItem[] = [
  ...LAYER_ITEMS,
  part('BossProfitBossRow · PartySizeModal', 390, 340, () => <BossProfitPartyModal row={PARTY_ROW} autoFee={DEMO_AUTO_FEE} />, MONTHLY),
]

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = {
  folded: profitScene('카드 접음', { ...WEEKLY, expandedOcids: [] }),
  opened: profitScene('카드 폄', WEEKLY),
} as const

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...profitScene('세로 주간', WEEKLY), device: 'tablet-port' },
  { ...profitScene('세로 월간', MONTHLY), device: 'tablet-port' },
  { ...profitScene('세로 드롭 아이템 기록', WEEKLY, 'top', dropSheet('record')), device: 'tablet-port' },
  { ...dropPriceScene('세로 아이템 가격 입력', DROP_PRICE), device: 'tablet-port' },
  { ...profitScene('가로 주간', WEEKLY), device: 'tablet-land' },
  { ...profitScene('가로 월간', MONTHLY), device: 'tablet-land' },
  { ...dropPriceScene('가로 아이템 가격 입력', DROP_PRICE), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/보스 수입',
  rows: [
    [
      { kind: 'parts', id: 'boss-profit-parts', title: '보스 수입 · 부품', width: 1640, items: PARTS_ITEMS },
      { kind: 'parts', id: 'boss-profit-layers', title: '보스 수입 · 창 · 시트', width: 1330, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'boss-profit-screen',
        title: '보스 수입 · 화면',
        themes: ALL_THEMES,
        scenes: [
          profitScene('주간 · 맨 위', WEEKLY),
          profitScene('주간 · 맨 아래', WEEKLY, 'bottom'),
          profitScene('월간 · 맨 위', MONTHLY),
          profitScene('월간 · 맨 아래', MONTHLY, 'bottom'),
          dropPriceScene('아이템 가격 입력', DROP_PRICE),
        ],
      },
      {
        kind: 'screens',
        id: 'boss-profit-state',
        title: '보스 수입 · 상태',
        themes: TWO_THEMES,
        scenes: [
          profitScene('불러오는 중', LOADING, 'top', undefined, null),
          profitScene('처치한 보스 없음', { ...WEEKLY, rows: [], periodState: 'confirmedEmpty' }),
          profitScene('넥슨 점검 중이라 캐릭터 이름을 모름', { ...WEEKLY, rows: [], periodState: 'confirmedEmpty', awaitsCharacterNames: true }),
          profitScene('불러오지 못함', { ...WEEKLY, rows: [], periodState: 'failed' }),
          profitScene('추적 캐릭터 없음', { ...WEEKLY, rows: [], trackedOcids: [] }, 'top', undefined, null),
          profitScene('조회할 수 없는 캐릭터', { ...WEEKLY, characterIssues: { [TAYO.ocid]: 'unavailable' }, expandedOcids: [] }),
          profitScene('총 수입 자세히', { ...WEEKLY, popover: { kind: 'total' } }),
          profitScene('월드별 결정석', { ...WEEKLY, popover: { kind: 'world' } }),
          profitScene('캐릭터 아이템 수입', { ...WEEKLY, popover: { kind: 'character', ocid: KANG_EUNHO.ocid } }),
          profitScene('드롭 아이템 기록', WEEKLY, 'top', dropSheet('record')),
          dropPriceScene('아이템 가격 입력 · 불러오는 중', { ...DROP_PRICE, status: 'loading' }),
          dropPriceScene('아이템 가격 입력 · 기록 없음', { ...DROP_PRICE, groups: [] }),
          dropPriceScene('아이템 가격 입력 · 불러오지 못함', { ...DROP_PRICE, status: 'failed' }),
          profitScene('상자 결과 고르기 · 장신구', WEEKLY, 'top', dropSheet('accessory')),
          profitScene('상자 결과 고르기 · 반지', WEEKLY, 'top', dropSheet('ring')),
          profitScene('기록 시작일 11월 24일 · 월간 · 맨 위', START_MONTHLY),
          profitScene('기록 시작일 11월 24일 · 월간 · 맨 아래 · 앞의 두 주 기간 외', START_MONTHLY, 'bottom'),
        ],
      },
    ],
  ],
}
