/**
 * 보스 수익의 캐릭터 카드 · 보스 줄 · 주차 줄 · 총 수익 요약 · 결정석 팝오버가 그리는 값. 앱 화면과 웹 페이지가 같은 함수로 세어야
 * 두 화면의 금액 · 배지 · 고가 드롭 강조가 갈리지 않는다.
 */
import { WEEKLY_BOSS_CLEAR_LIMIT } from '../../lib/boss/boss-matching'
import { bossesInSection } from '../../lib/boss/bosses'
import { countsCrystalLimitPerMapleId } from '../../lib/boss/crystal-limit'
import type { PartyShares } from '../../lib/boss/party-shares'
import { sumDropPayout } from '../../lib/drop/drop-price'
import type { BossCycle } from '../../types'
import type { RecordedDrop } from '../../types/drops'
import {
  collectAllValuableDrops,
  collectGroupValuableDrops,
  collectRevenueDrops,
  countGroupClearedMonthlyBosses,
  countGroupClearedWeeklyBosses,
  crystalLimitLines,
  groupTotalMeso,
  monthlyCrystalMesoOf,
  type CharacterGroup,
  type CrystalLimitLine,
  type WorldCrystalSummary,
} from './character-groups'
import { SOLO_PARTY_PLAN, partyPlanKey, type BossPartyPlan } from './party-plans'
import type { BossProfitWeeklySubtotal, WeeklySubtotalState } from './period-snapshot'
import type { CharacterIssueKind } from './round-view'
import type { BossProfitRow } from './rows'

/** 월간 탭 카드 내역 상자의 주차 한 줄 */
export interface WeeklyItemLine {
  readonly periodKey: string
  /** `1주차` · `2주차` */
  readonly label: string
  readonly meso: number
}

/** 캐릭터 카드 머리가 그리는 값 */
export interface CharacterCardFacts {
  readonly totalMeso: number
  /** 금액 안의 아이템 몫. 카드 내역 상자의 `아이템` 줄이다 */
  readonly itemMeso: number
  /** 카드 내역 상자에 싣는 드롭. 금액과 같은 원천이다 */
  readonly revenueDrops: RecordedDrop[]
  /** 아이템이 섞여 금액이 내역을 여는 버튼이 된다. 키 없는 계정의 카드는 열지 않는다 */
  readonly hasItemRevenue: boolean
  /**
   * 금액을 말할 수 없어 그 자리에 `조회 불가` 가 선다. 조회할 수 없고 금액이 0 일 때다. 0 이 아니면 그 돈은 기록에서 온 아는
   * 사실이라 덮지 않는다. 이 카드는 펼치지 않는다
   */
  readonly cannotStateAmount: boolean
  /**
   * 금액 위 칸의 배지. 금액 칸에 `조회 불가` 가 서면 같은 말이라 빼고, 월간의 조회 불가는 주차 줄마다 적혀 뺀다. `failed` 는
   * 카드 전체의 사실이라 남는다
   */
  readonly badgeIssue: CharacterIssueKind | undefined
  readonly valuableDrops: RecordedDrop[]
  /** 고가 드롭의 빛과 오로라 금액. 배지가 서거나 금액을 말할 수 없거나 키가 없으면 끈다 */
  readonly hasValuable: boolean
  /** 월간 탭 카드 내역 상자의 주차 줄. 아이템이 든 주만 선다 */
  readonly weeklyItemLines: readonly WeeklyItemLine[]
  /** 초상 링이 세는 처치. 주간은 12 한도, 월간은 월간 보스 수다 */
  readonly clears: { readonly cleared: number; readonly total: number; readonly label: '주간' | '월간' }
}

/**
 * 캐릭터 카드 하나의 값.
 *
 * @example const facts = characterCardFacts(group, dropsByRowKey, { tab, issue: round.characterIssues[group.ocid], keyLost })
 */
export function characterCardFacts(
  group: CharacterGroup,
  dropsByRowKey: Record<string, RecordedDrop[]>,
  input: { readonly tab: BossCycle; readonly issue: CharacterIssueKind | undefined; readonly keyLost: boolean },
): CharacterCardFacts {
  const totalMeso = groupTotalMeso(group, dropsByRowKey)
  const cannotStateAmount = input.issue === 'unavailable' && totalMeso === 0
  const badgeIssue = cannotStateAmount || (input.tab === 'monthly' && input.issue === 'unavailable') ? undefined : input.issue
  const valuableDrops = collectGroupValuableDrops(group, dropsByRowKey)
  const revenueDrops = collectRevenueDrops(group, dropsByRowKey)
  const itemMeso = sumDropPayout(revenueDrops)
  return {
    totalMeso,
    itemMeso,
    revenueDrops,
    hasItemRevenue: !input.keyLost && itemMeso > 0,
    cannotStateAmount,
    badgeIssue,
    valuableDrops,
    hasValuable: !input.keyLost && !cannotStateAmount && badgeIssue === undefined && valuableDrops.length > 0,
    weeklyItemLines: group.weeklySubtotals
      .map((subtotal, index) => ({ periodKey: subtotal.periodKey, label: `${index + 1}주차`, meso: sumDropPayout(subtotal.drops) }))
      .filter((line) => line.meso > 0),
    clears:
      input.tab === 'weekly'
        ? { cleared: countGroupClearedWeeklyBosses(group), total: WEEKLY_BOSS_CLEAR_LIMIT, label: '주간' }
        : { cleared: countGroupClearedMonthlyBosses(group), total: bossesInSection('monthly').length, label: '월간' },
  }
}

/** 보스 줄의 파티 요약과 파티 창이 읽는 값 */
export interface BossRowParty {
  readonly partySize: number
  readonly shares: Required<Pick<PartyShares, 'excluded'>> & PartyShares
  /** 완료 줄은 가격을 알 때만 고친다. 기록을 다시 세는 곳이라 가격이 없으면 셀 수 없다. 미완료 줄은 나누는 약속이라 늘 고친다 */
  readonly editable: boolean
}

/**
 * 보스 줄의 파티. 완료 줄은 기록이 든 값이고, 미완료 줄은 파티 계획(설정 + 그 기간에 갈라진 값)이며 계획이 없으면 솔로다.
 *
 * @example const party = bossRowParty(row, partyPlans)
 */
export function bossRowParty(row: BossProfitRow, partyPlans: Readonly<Record<string, BossPartyPlan>>): BossRowParty {
  if (row.isComplete) {
    return {
      partySize: row.partySize ?? 1,
      shares: {
        myShare: row.crystalMyShare,
        sharesTotal: row.crystalSharesTotal,
        splitFeePercent: row.splitFeePercent,
        splitFeeAuto: row.splitFeeAuto,
        excluded: row.crystalExcluded === true,
      },
      editable: row.priceMeso !== null,
    }
  }
  const plan = partyPlans[partyPlanKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)] ?? SOLO_PARTY_PLAN
  return {
    partySize: plan.partySize,
    shares: {
      myShare: plan.crystalMyShare,
      sharesTotal: plan.crystalSharesTotal,
      splitFeePercent: plan.splitFeePercent,
      splitFeeAuto: plan.splitFeeAuto,
      excluded: plan.crystalExcluded === true,
    },
    editable: true,
  }
}

/**
 * 월간 보스 열람 줄의 `2인 · 9월 2일 완료`. 처치일을 모르면 날짜를 빼고, 분배 방식 `제외` 면 인원 대신 `제외` 다. 날짜는 그 달 앞
 * 2주 안에 앱을 열었을 때만 찬다. 없는 날짜를 지어내지 않는다.
 *
 * @example monthlyCompletionLabel(row) // '2인 · 9월 2일 완료'
 */
export function monthlyCompletionLabel(row: Pick<BossProfitRow, 'crystalExcluded' | 'partySize' | 'defeatedOn'>): string {
  const party = row.crystalExcluded === true ? '제외' : `${row.partySize ?? 1}인`
  if (row.defeatedOn === null) return `${party} · 완료`
  const [, month, day] = row.defeatedOn.split('-')
  return `${party} · ${Number(month)}월 ${Number(day)}일 완료`
}

/** 금액 대신 서는 주차 줄의 글자. 기간을 읽지 못한 주라 사용자가 할 일이 없다 */
const SUBTOTAL_STATIC_LABEL: Partial<Record<WeeklySubtotalState, string>> = {
  upcoming: '예정',
  outOfRange: '조회 불가',
  notCollected: '집계 전',
  beforeStart: '기간 외',
}

/** 주차 줄 하나가 그리는 것 */
export interface WeeklySubtotalFacts {
  /** 캐릭터를 조회할 수 없고 기록도 없는 주. 금액 자리에 금지 표시와 `조회 불가` 가 선다 */
  readonly cannotStateWeek: boolean
  /** 금액을 그린다. 기록이 있거나 0 으로 확정됐거나 진행 중인 주다 */
  readonly showsMeso: boolean
  /** 금액 대신 서는 흐린 글자(`예정` · `조회 불가` · `집계 전` · `기간 외`). 줄 전체가 흐리다 */
  readonly staticLabel: string | undefined
  /** 불러오지 못해 `다시 시도` 가 선다 */
  readonly retry: boolean
  readonly inProgress: boolean
  /** 그 주 금액 안의 아이템 몫. 0 보다 크면 금액이 내역을 연다 */
  readonly itemMeso: number
}

/**
 * 월간 탭 주차 줄의 값.
 *
 * @param unavailable 이 캐릭터를 조회할 수 없다. 기록이 있는 주만 아는 값이고 나머지 주는 모르는 값이다
 * @example const facts = weeklySubtotalFacts(subtotal, issue === 'unavailable')
 */
export function weeklySubtotalFacts(subtotal: BossProfitWeeklySubtotal, unavailable: boolean): WeeklySubtotalFacts {
  // 기록 시작일 앞의 주는 조회할 수 있어도 안 보이는 주라 `기간 외` 가 앞선다.
  const cannotStateWeek = unavailable && subtotal.state !== 'recorded' && subtotal.state !== 'beforeStart'
  return {
    cannotStateWeek,
    showsMeso:
      !cannotStateWeek && (subtotal.state === 'recorded' || subtotal.state === 'confirmedEmpty' || subtotal.state === 'inProgress'),
    staticLabel: SUBTOTAL_STATIC_LABEL[subtotal.state],
    retry: subtotal.state === 'failed',
    inProgress: subtotal.state === 'inProgress' && !cannotStateWeek,
    itemMeso: sumDropPayout(subtotal.drops),
  }
}

/** 총 수익 요약과 그 내역 상자의 값 */
export interface PeriodSummaryFacts {
  readonly totalMeso: number
  readonly revenueDrops: RecordedDrop[]
  readonly itemMeso: number
  /** 결정석 합. 총액에서 아이템을 뺀 값이라 두 줄의 합이 늘 총액과 맞는다 */
  readonly crystalMeso: number
  /** 결정석 합 안의 월간 보스 몫 */
  readonly monthlyCrystalMeso: number
  /** 이 기간 전체의 고가 드롭 */
  readonly valuableDrops: RecordedDrop[]
}

/**
 * 총 수익 요약. 키 없는 계정의 카드는 빼고 넘긴다.
 *
 * @example const summary = periodSummaryFacts(countedGroups, dropsByRowKey)
 */
export function periodSummaryFacts(
  groups: CharacterGroup[],
  dropsByRowKey: Record<string, RecordedDrop[]>,
): PeriodSummaryFacts {
  const totalMeso = groups.reduce((sum, group) => sum + groupTotalMeso(group, dropsByRowKey), 0)
  const revenueDrops = groups.flatMap((group) => collectRevenueDrops(group, dropsByRowKey))
  const itemMeso = sumDropPayout(revenueDrops)
  return {
    totalMeso,
    revenueDrops,
    itemMeso,
    crystalMeso: totalMeso - itemMeso,
    monthlyCrystalMeso: groups.reduce((sum, group) => sum + monthlyCrystalMesoOf(group), 0),
    valuableDrops: collectAllValuableDrops(groups, dropsByRowKey),
  }
}

/** 메이플 ID 하나와 그 월드들 */
export interface CrystalMapleIdSection {
  readonly accountId: string | null
  readonly worlds: WorldCrystalSummary[]
}

/** 월드별 결정석 팝오버가 그리는 묶음 */
export interface CrystalBreakdown {
  readonly sections: readonly CrystalMapleIdSection[]
  /** 메이플 ID 가 둘 이상이라 묶음 위에 이름을 적는다 */
  readonly namesMapleIds: boolean
  /**
   * 한도를 메이플 ID 마다 세는 주(2026-11-19 부터)의 한도 줄. 그 전 주와 월간 탭은 `null` 이고 월드마다 `판 수/90` 한 줄이다
   */
  readonly lineSections: readonly { readonly accountId: string | null; readonly lines: CrystalLimitLine[] }[] | null
  /** 한도 줄이 하나뿐이라 `판 수/90` 을 제목 줄 오른쪽에 둔다 */
  readonly titleLine: CrystalLimitLine | null
}

/** 펼친 줄을 메이플 ID 마다 묶는다. 메이플 ID 차례이고, 차례를 모르는 메이플 ID 와 소속을 가르지 않은 묶음은 뒤에 선다 */
function sectionsByMapleId(worlds: readonly WorldCrystalSummary[], order: readonly string[]): CrystalMapleIdSection[] {
  const sections = new Map<string | null, WorldCrystalSummary[]>()
  for (const summary of worlds) sections.set(summary.accountId, [...(sections.get(summary.accountId) ?? []), summary])
  const rankOf = (accountId: string | null): number => {
    const index = accountId === null ? -1 : order.indexOf(accountId)
    return index === -1 ? order.length : index
  }
  return [...sections.entries()]
    .sort(([left], [right]) => rankOf(left) - rankOf(right))
    .map(([accountId, list]) => ({ accountId, worlds: list }))
}

/**
 * 월드별 결정석 팝오버의 묶음.
 *
 * @param order 메이플 ID 의 차례
 * @param weekKey 주간 탭이 보고 있는 주. 월간 탭은 `null`
 * @example const breakdown = crystalBreakdown(worlds, mapleIds?.order ?? [], tab === 'weekly' ? periodKey : null)
 */
export function crystalBreakdown(
  worlds: readonly WorldCrystalSummary[],
  order: readonly string[],
  weekKey: string | null,
): CrystalBreakdown {
  const sections = sectionsByMapleId(worlds, order)
  const namesMapleIds = sections.length > 1
  const lineSections =
    weekKey !== null && countsCrystalLimitPerMapleId(weekKey)
      ? sections.map((section) => ({ accountId: section.accountId, lines: crystalLimitLines(section.worlds, weekKey) }))
      : null
  const titleLine =
    lineSections !== null && !namesMapleIds && lineSections.length === 1 && lineSections[0].lines.length === 1 ? lineSections[0].lines[0] : null
  return { sections, namesMapleIds, lineSections, titleLine }
}
