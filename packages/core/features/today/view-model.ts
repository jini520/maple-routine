/**
 * today 위젯이 읽는 뷰모델 하나를 조립하는 순수 함수. 화면이 스토어 넷을 읽어 한 번 모으고 위젯에는
 * 프롭으로만 준다.
 *
 * 스토어를 import 하지 않고 **상태를 값으로 받는다**. 그래야 로직 전부를 값 조합만으로 검증할 수
 * 있다. 같은 이유로 `new Date()` 를 안 부르고 `now` 를 받는다.
 *
 * **판정을 여기서 새로 쓰지 않는다.** today 가 세는 남은 것은 스케줄러 화면이 보여 주는 것과 한
 * 글자도 다르면 안 되므로 전부 남의 것을 부른다. 컨텐츠 완료는 `content-completion`, 표시 대상
 * 보스는 `displayed-bosses`, 수익 합산은 `character-groups`, 한도 분모는 `boss-matching` 이다.
 *
 * 대가로 화면 사이 import 가 하나 생긴다(`boss-profit`). 판정을 두 벌로 만드는 것보다 낫다고 보고
 * 감수한다.
 */

import { resolveDisplayRepresentative } from '../character-manage/derivations'
import {
  remainingOfChecklist,
  scheduleChecklistOf,
  type RemainingBossView,
  type ScheduleChecklist,
} from '../remaining-schedule/remaining-schedule'
import type { BossCharacterView } from '../boss-scheduler/store'
import type { ContentCharacterView } from '../content-scheduler/store'
import type { BossProfitRow } from '../boss-profit/store'
import { dropRowKey } from '../boss-profit/store'
import { WEEKLY_CRYSTAL_SALE_LIMIT } from '../../lib/boss/boss-matching'
import { worldNameOf } from '../../lib/world/worlds'
import type { MaspiResponse } from '../../server/market'
import { mapleIdNameOf } from '../../lib/maple-id-name'
import type { MapleIdOwners } from '../maple-id/owners'
import { getSharedContentGroups } from '../../lib/scheduler/scheduler-content-scope'
import { contentCategoryNameOf, type ContentCategoryKey } from '../../lib/scheduler/content-categories'
import { groupWeeklyLimitOf, isClosedByWeeklyLimit } from '../../lib/scheduler/group-weekly-limit'
import {
  getAdjacentPeriodKey,
  getCurrentBossProfitPeriod,
  isEffectiveIn,
} from '../../lib/boss/boss-profit-period'
import {
  getPeriodStartUtcMs,
  type DropHistoryPeriodGroup,
  type DropHistoryRecord,
} from '../../lib/drop/drop-history'
import { dropItemNameOf } from '../../lib/drop/drop-items'
import { bossNameOf } from '../../lib/boss/bosses'
import { dropPayoutMeso } from '../../lib/drop/drop-price'
import { getCurrentKstDateKey, getMostRecentWeeklyResetKst } from '../../lib/scheduler/reset-clock'
import { endClockOf } from '../party-appointments/agenda'
import { groupBossesByCharacter } from '../party-appointments/boss-groups'
import { partyCharacterNames, partyRowsInWeek } from '../party-appointments/parties'
import { nextPartyOccurrences } from '../party-appointments/upcoming'
import { resetWeekStartOf } from '../../lib/calendar'
import type { Party } from '../../types/party'
import type { PartyAppointment, PartyAppointmentBoss } from '../../types/party-appointment'
import type { QuickLinksConfig } from '../../types/quick-links'
import type { FigureMotion } from '../../types/figure-motion'
import { figureMotionOf } from '../figure-motion/config'
import type { ManualTrackedItem } from '../../storage/manual-tracked-content'
import type { TrackingMode } from '../../storage/tracking-mode'
import type {
  CharacterBasicProfile,
  DailyContent,
  DropCategory,
  WeeklyContent,
} from '../../types'
import type { RecordedDrop } from '../../types/drops'

import { orderByTracked } from '../../lib/scheduler/tracked-order'
import { buildCharacterGroups, crystalLimitLines, summarizeWorldCrystals } from '../boss-profit/character-groups'
import {
  categoryTotalsBetween,
  characterCategoriesBetween,
  characterTotalsBetween,
  totalsBetween,
  type CategoryTotal,
  type DaysByDate,
  type StatsTotals,
} from '../stats/aggregate'
import { statsRanges } from '../stats/periods'

import { dailyContentCompletion, weeklyContentCompletion } from '../content-scheduler/content-completion'
import { mergeSharedProgress } from '../content-scheduler/shared-contents'

const DAY_MS = 24 * 60 * 60 * 1000


/** 대표 캐릭터 카드가 그리는 것. 값이 없는 줄은 위젯이 그리지 않는다. */
export interface RepresentativeView {
  ocid: string
  name: string
  level: number
  /** 모르면 `null`. 위젯이 흰 실루엣을 세운다 */
  imageUrl: string | null
  /** 월드 key. 엠블럼과 그 읽기 글자는 위젯이 `worldEmblemUrl` · `worldNameOf` 로 푼다. */
  worldKey?: string | null
  jobClass?: string
  /** `null` = 미가입 · `undefined` = 모름. */
  guildName?: string | null
  expRate?: number
  /**
   * 조회할 수 없게 된 캐릭터인가. 참이면 위젯이 배지를 단다.
   *
   * 동기화 실패(`failed`)는 여기 안 든다. 그쪽은 마지막으로 확인한 값을 보여주는 상태라
   * 새로고침이 처방이고, 이쪽은 영구라 캐릭터 관리에서 손봐야 한다.
   */
  unavailable: boolean
  /** 이 캐릭터가 고른 행동 · 표정. 고르지 않았으면 처음 값이다 */
  motion: FigureMotion
}

/**
 * 한 캐릭터의 남은 것 넷. 세는 함수는 `features/remaining-schedule` 에 있고 미완료 스케줄 알림이 같이 쓴다.
 *
 * 라벨(일퀘·주간퀘·주간 보스·**검마**)은 위젯이 붙인다. 검마는 월간 보스가 하나뿐이라 성립하는
 * 이름이라 참조 데이터에서 파생시키지 않는다.
 */
export type { RemainingBossView }

/**
 * 캐릭터 한 줄.
 *
 * 개수 대신 이름을 든다. 접힘의 수치는 이 배열들의 `length` 이고 펼침의 본문은 같은 배열을
 * 이름으로 그린다. 두 층이 같은 배열 하나를 보므로 세는 것 = 보이는 것 이 구조로 성립한다.
 * 주간 보스만 예외다. 남은 수는 주간 한도로 자른 `weeklyBossRemainingCount` 이고 이름은 후보를 모두 든다.
 */
export interface ScheduleRowView {
  ocid: string
  characterName: string
  imageUrl: string | null
  /** 월드 key. 웹 열 머리의 엠블럼을 위젯이 `worldEmblemUrl` 로 푼다 */
  worldKey: string | null
  /** 끝낸 것까지 든 체크리스트. 아래 남은 것 넷은 이것에서 고른 것이다. 웹은 이것을 그린다 */
  checklist: ScheduleChecklist
  dailyNames: readonly string[]
  weeklyNames: readonly string[]
  weeklyBosses: readonly RemainingBossView[]
  /** 이번 주에 더 잡을 수 있는 주간 보스 수. 등록 밖 처치로 목록이 열둘을 넘으면 `weeklyBosses` 의 길이보다 작다 */
  weeklyBossRemainingCount: number
  monthlyBosses: readonly RemainingBossView[]
  /**
   * 보스 수익 스토어의 캐릭터 단위 실패. 있으면 위젯이 수치 대신 그 사실을 그린다.
   *
   * **종류를 나른다.** 처방이 갈리기 때문이다 - `unavailable` 은 영구라 캐릭터 관리에서 손봐야
   * 하고 `failed` 는 새로고침이면 풀린다. 참·거짓 하나로 접으면 화면이 둘을 같은 말로 덮는다.
   */
  syncIssue: 'unavailable' | 'failed' | null
}

/**
 * 공유 컨텐츠 한 줄.
 *
 * **캐릭터가 없다**. 진행이 공유되므로 캐릭터 수만큼 세면 하루 한 번 할 일이 넷으로 부풀고, 그
 * 부풀림을 없애는 것이 위젯 9의 존재 이유다.
 */
export interface SharedContentItemView {
  /** 컨텐츠 key. 화면이 줄 앞의 아이콘을 찾는다. */
  contentKey: string
  /** 그리는 이름. 계열명이 위에 있으므로 그것을 뺀 나머지다(카탈로그의 `shortName`). */
  shortName: string
  /**
   * 진행 카운트. `null` 이면 화면이 오른쪽을 비운다.
   *
   * 값이 서는 것은 주간 한도가 없는 계열의 미완료이면서 분모가 있는 항목뿐이다. 완료한 항목의
   * 몇 번 했나 는 언제나 `max` 라 숫자가 더 말하는 것이 없고, 분모가 없는 항목에 `0/1` 을 붙이려면
   * API 에 없는 값을 앱이 지어내야 한다. 주간 한도가 있는 계열(에픽 던전)은 머리의 `weeklyLimit` 이
   * 이번 주 진행을 보인다.
   */
  count: { now: number; max: number } | null
  isComplete: boolean
  /** 계열의 주간 한도가 차서 더 진행할 수 없는 미완료 줄. 화면이 체크 없이 흐리게 그린다. */
  isWeeklyLimitClosed: boolean
}

export interface SharedContentGroupView {
  category: ContentCategoryKey
  /** 계열 머리글. 분류 표의 이름이다. */
  label: string
  items: SharedContentItemView[]
  /** 계열의 주간 한도. `now` 는 완료한 줄 수다. 한도가 없는 계열이면 `null`. */
  weeklyLimit: { now: number; max: number } | null
}

/** 메이플 ID 하나의 공유 컨텐츠. 웹은 메이플 ID 를 고르지 않고 모두 나란히 놓는다 */
export interface SharedMapleIdContentsView {
  /** 메이플 ID. 나눌 메이플 ID 가 둘 미만이면 하나뿐인 그 ID 이거나, 소속을 못 읽었으면 `null` 이다 */
  accountId: string | null
  /** 메이플 ID 이름. 소속을 못 읽었으면 빈 글자다 */
  name: string
  groups: SharedContentGroupView[]
}

/** 이번 주 수입 위젯의 캐릭터 한 줄. 합계와 분류는 통계 화면과 같은 집계 함수가 낸다. */
export interface WeeklyIncomeCharacterView extends StatsTotals {
  /** 통계의 캐릭터 key(`ocid:…` · `name:…`) */
  key: string
  name: string
  imageUrl: string | null
  income: CategoryTotal[]
  expense: CategoryTotal[]
}

export interface WeeklyIncomeView {
  /** 기록을 아직 못 읽었다. 읽기 전의 0 을 사실처럼 그리지 않으려고 가른다 */
  loading: boolean
  totals: StatsTotals
  /** 통계의 수입 내역 분류. 큰 순서다 */
  income: CategoryTotal[]
  /** 통계의 지출 내역 분류. 큰 순서다 */
  expense: CategoryTotal[]
  /** 이번 주 기록이 있는 캐릭터 전부. 순위는 위젯이 고른 세그먼트로 세운다 */
  characters: WeeklyIncomeCharacterView[]
}

/**
 * 드롭 한 건에서 **금액을 뺀** 나머지. 위젯 7(가격 미입력)이 읽는 모양이다.
 *
 * 금액이 있는 쪽(`PricedDropView`)이 이것을 넓히는 것이 방향이 맞다. 미입력 건은 아직 값이 없는
 * 것이지 0원인 것이 아니라, 그 사실이 타입에서도 필드의 부재로 남는다.
 */
export interface UnpricedDropView {
  ocid: string
  /**
   * 프로필 캐시에 있을 때만. 없으면 위젯이 보스만 그린다(ocid 는 사용자에게 뜻이 없는 값이라
   * 대신 넣지 않는다, 대표 카드와 같은 규칙).
   */
  characterName?: string
  /** 보이는 보스 이름. 보스 표의 이름이고, 표에서 빠진 보스는 적어 둔 이름이다. */
  boss: string
  difficulty: string
  /** 보이는 이름. 마스터 표의 지금 이름이고, 표에서 못 찾은 옛 기록은 적어 둔 이름이다. */
  itemName: string
  /** 아이콘 조회(`dropItemIconOf(itemKey)`)가 쓰는 칸. `null` 이면 조용한 폴백 원이다. */
  itemKey: string | null
  ringLevel?: number
  quantity: number
  category: DropCategory
}

export interface PricedDropView extends UnpricedDropView {
  /**
   * 실수령액. 입력한 판매 총액을 분배 인원으로 나눈 값(`dropPayoutMeso`).
   *
   * 총액이 아니라 이 값을 쓰는 것은 today 가 답하는 질문이 내가 이번 주에 얼마를 벌었나 이기
   * 때문이다. 같은 화면의 주간 보스 수익이 이미 `sumDropPayout` 으로 더하므로, 총액으로
   * 순위를 매기면 최고가 아이템이 총 수익보다 큰 화면이 나온다.
   *
   * 순위 기준도 이 값이다. 표시와 순위가 갈리면 1위가 2위보다 작은 숫자를 달고 선다.
   */
  payoutMeso: number
}

export interface CrystalLimitView {
  /** 한도 줄의 열쇠. 메이플 ID 안에서 목록의 신원이다 */
  key: string
  /** 줄 이름. `일반 월드` · `챌린저스`, 월드마다 세던 주는 월드 이름 */
  name: string
  cleared: number
  limit: number
}

/** 메이플 ID 하나의 결정석 한도. 한도는 메이플 ID 안에서도 한도 줄마다 따로다. */
export interface CrystalMapleIdView {
  /** 메이플 ID. 소속을 아직 못 읽었으면 `null` 이고 묶음이 하나다 */
  accountId: string | null
  /** 메이플 ID 이름. 소속을 못 읽은 묶음은 빈 글자다 */
  name: string
  lines: CrystalLimitView[]
}

/** 위젯 드롭다운 버튼이 고르는 메이플 ID 하나. */
export interface MapleIdOptionView {
  accountId: string
  name: string
}

export interface ResetCountdown {
  /** 다음 초기화 시각(epoch ms). */
  atMs: number
  /** `now` 기준 남은 밀리초. */
  remainingMs: number
  /**
   * 이 주기 한 바퀴의 길이(ms). 2x2 타일의 진행 바가 주기의 어디쯤인가 를 그리는 분모다.
   *
   * 일일·주간은 상수지만 월간은 달마다 다르다(28~31일). 위젯이 그것을 스스로 구하려면 KST 달
   * 경계를 다시 계산해야 하고, 그 순간 리셋 시각의 진실이 둘이 된다. 그래서 경계를 이미 아는
   * 이 파일이 함께 낸다.
   */
  periodMs: number
}

export interface ResetCountdownView {
  daily: ResetCountdown
  weekly: ResetCountdown
  monthly: ResetCountdown
}

/**
 * 스토어 **상태를 값으로** 받는다(스토어 인스턴스가 아니라). 필드 하나하나가 어느 스토어의 어느
 * 값인지는 아래 주석이 적어 둔다. `TodayScreen` 의 배선이 기계적이어야 한다.
 */
export interface TodayViewModelInput {
  now: Date
  /** 캐릭터 관리 순서(= 추적 목록 저장 순서). */
  orderedOcids: string[]
  /** 사용자가 대표라고 말한 ocid. 미지정이면 첫 번째가 선다. */
  representativeOcid: string | null
  /** `character-basic-cache` 에서 읽은 프로필. */
  profilesByOcid: Readonly<Record<string, CharacterBasicProfile>>
  /** 컨텐츠 스케줄러 스토어. */
  contentCharacters: readonly ContentCharacterView[]
  /** 보스 스케줄러 스토어. */
  bossCharacters: readonly BossCharacterView[]
  trackingMode: TrackingMode
  /**
   * 수동 멤버십의 **계열별 주인**.
   *
   * 저장소 키는 하나인데(`manualTrackedContent`) 스케줄러 스토어 **둘이 각자 사본**을 든다. 사본을
   * 갱신하는 것은 각자 자기 계열을 바꿀 때뿐이므로(`saveManualContentDraft` 는 컨텐츠 스토어만,
   * `saveBossManageDraft` 는 보스 스토어만) 계열마다 최신인 사본이 정해져 있다. 스케줄러 화면 둘은 자기
   * 계열만 그려 이 사실을 몰라도 되지만, **두 계열을 한 화면에서 그리는 것은 여기뿐**이라 이 조립은
   * 둘을 다 받아야 한다. 하나로 합쳐 받으면 반대쪽 계열이 옛 사본에 굳는다.
   */
  manualContentByOcid: Record<string, ManualTrackedItem[]> | null
  manualBossByOcid: Record<string, ManualTrackedItem[]> | null
  /**
   * 사용자가 직접 적은 완료(`bossKey|difficulty`). 보스 스토어가 이번 주·이번 달 기록에서 뽑아 둔다.
   *
   * 남은 스케줄이 스케줄러 카드와 **같은 집합**을 세려면 같은 값을 같은 함수에 넘겨야 한다.
   */
  manualCompletedByOcid: Record<string, string[]>
  /** 보스 수익 스토어의 캐릭터 단위 실패 표식. 위젯 2·3 이 물려받는다. */
  characterIssues: Readonly<Record<string, 'unavailable' | 'failed'>>
  /**
   * 보스 수익 스토어의 **이번 주 행**(`currentWeekRows`). 주간 보스 + 그 주에 선 월간 보스다.
   *
   * 자르는 일은 스토어가 끝냈다. 여기서 기간이나 주기로 다시 거르지 말 것 - 그 자가 보스 수익
   * 화면을 그리는 자와 갈려, 그 주에 잡은 월간 보스 수익이 이 화면에서만 사라진다.
   */
  profitRows: readonly BossProfitRow[]
  profitDropsByRowKey: Readonly<Record<string, RecordedDrop[]>>
  /** 드롭 히스토리 스토어(전 기간). */
  dropGroups: readonly DropHistoryPeriodGroup[]
  /** 통계가 읽는 가계부 기록(날짜별). 이번 주를 품어야 한다. 아직 못 읽었으면 `null` */
  statsDays: DaysByDate | null
  /** 파티 스케줄 스토어. 위젯 10. */
  partyAppointments: readonly PartyAppointment[]
  /**
   * 매주 시간을 정하는 파티. 숨은 보스를 뺀 목록(`useParties` 의 `parties`)이다. 위젯 10.
   *
   * 그 주에 정했는지는 `partyAppointments` 로 본다. 이번 주의 이어진 스케줄은 파티와 같은 보스를 들어, 숨은 보스를 뺀 목록으로 봐도
   * 파티 시간 정하기 화면과 같은 파티가 남는다.
   */
  parties: readonly Party[]
  /** 빠른 이동 스토어. 위젯이 스토어를 모르게 화면이 넘긴다. */
  quickLinks: QuickLinksConfig
  /** 대표 캐릭터 동작 스토어. 캐릭터마다 고른 값이다 */
  figureMotions: Readonly<Record<string, FigureMotion>>
  /** 시세 쿼리의 MASPI. 기기에 남긴 값도 없고 받지도 못했으면 `null` */
  maspi: MaspiResponse | null
  /** 캐릭터마다의 메이플 ID 와 그 차례. 못 읽었으면 `null` 이고, 그때는 메이플 ID 를 가르지 않는다 */
  mapleIds: MapleIdOwners | null
  /** 공유 컨텐츠 위젯에서 고른 메이플 ID. today 를 떠나면 비워진다 */
  selectedSharedMapleId: string | null
  /** 사용자가 바꾼 메이플 ID 이름. 없으면 기본 이름이다 */
  mapleIdNames?: Readonly<Record<string, string>>
  /** 지금 넥슨이 점검 중인가(점검 스토어의 `active`) */
  nexonMaintenance: boolean
}

/** 다음 파티 스케줄의 캐릭터 묶음 하나 */
export interface NextPartyGroupView {
  ocid: string
  name: string
  imageUrl: string | null
  /** 월드 key. 칸 머리의 엠블럼을 위젯이 `worldEmblemUrl` 로 푼다 */
  worldKey: string | null
  bosses: PartyAppointmentBoss[]
}

/** 위젯 10 이 그리는 회차 하나 */
export interface NextPartyView {
  appointmentId: string
  /** KST 날짜 `YYYY-MM-DD` */
  dateKey: string
  timeKst: string
  /** 종료 시각 글자. 자정을 넘어도 시계 그대로(`00:30`) */
  endClock: string
  startsAtMs: number
  endsAtMs: number
  groups: NextPartyGroupView[]
  leadMinutes: number | null
  repeats: boolean
  /** 약속의 메모. 없으면 칸째 없다 */
  memo?: string
}

/** 위젯 10 이 회차 아래에 그리는, 이번 주 시간을 정하지 않은 파티 한 줄 */
export interface UndecidedPartyView {
  party: Party
  /** 줄의 캐릭터 이름(`partyCharacterNames`) */
  characterNames: string
  /** 그 파티가 시간 미정인 리셋 주. 누르면 이 주의 파티 시간 정하기를 연다 */
  weekStart: string
}

export interface TodayViewModel {
  representative: RepresentativeView | null
  /** 넥슨이 점검 중이라 대표 캐릭터의 이름이나 EXP 를 받지 못했는가. 참이면 위젯이 그 자리에 점검이 끝나면 갱신된다고 적는다 */
  awaitsRepresentativeInfo: boolean
  /** 계열별로 묶인 공유 컨텐츠. 고른 메이플 ID 의 추적 캐릭터만 모은다. 위젯 9. */
  sharedContents: SharedContentGroupView[]
  /** 공유 컨텐츠를 고를 수 있는 메이플 ID. 추적 캐릭터가 있는 메이플 ID 만 메이플 ID 차례로 선다 */
  sharedMapleIds: MapleIdOptionView[]
  /** 공유 컨텐츠가 보이는 메이플 ID. 고를 것이 없으면 `null` */
  selectedSharedMapleId: string | null
  /** 메이플 ID 마다의 공유 컨텐츠. 메이플 ID 차례다. 웹이 읽는다 */
  sharedContentsByMapleId: SharedMapleIdContentsView[]
  /** **캐릭터 관리 순서**의 목록. 남은 개수 많은 순은 탭을 아는 위젯이 세운다. */
  schedule: ScheduleRowView[]
  weeklyIncome: WeeklyIncomeView
  /** 이번 주 기록한 판매가 중 가장 큰 아이템 */
  topItem: PricedDropView | null
  /** 이번 주 가격 미입력 드롭 건수. 최고가 위젯 안에 넣지 않는다. */
  unpricedCount: number
  /** 메이플 ID 마다의 결정석 한도. 메이플 ID 차례다 */
  crystalLimits: CrystalMapleIdView[]
  resets: ResetCountdownView
  /**
   * 진행 중인 파티 스케줄 회차와 지금 뒤에 시작하는 회차. 시작 순. 위젯 10 은 분마다 시계를 읽어 아직 끝나지 않은 맨 앞을 그린다.
   * 이것과 `undecidedParties` 가 모두 비어 있으면 그 위젯이 맨 아래 줄로 내려간다.
   */
  nextParty: NextPartyView[]
  /** 이번 주 시간을 정하지 않은 파티. 파티 시간 정하기 화면의 차례다. 있으면 회차가 없어도 위젯 10 이 제자리에 남는다 */
  undecidedParties: UndecidedPartyView[]
  /** 빠른 이동 구성. 스토어 값을 그대로 넘긴다 */
  quickLinks: QuickLinksConfig
  /** MASPI 위젯. 쿼리 값을 그대로 넘긴다 */
  maspi: MaspiResponse | null
}

export function buildTodayViewModel(input: TodayViewModelInput): TodayViewModel {
  const weeklyPeriodKey = getCurrentBossProfitPeriod('weekly', input.now).periodKey
  const weeklyDrops = collectWeeklyDrops(input.dropGroups, weeklyPeriodKey, input.profitRows)
  const schedule = buildScheduleRows(input, weeklyPeriodKey)
  // 값을 기다리는 것 의 정의는 `priceState === undefined` 하나다. `'excluded'`(기록 안 함)는
  // 사용자가 값을 매기지 않기로 정한 것이라 기다리는 건이 아니다.
  const unpriced = weeklyDrops.filter((record) => record.priceState === undefined)

  const sharedMapleIds = buildSharedMapleIds(input)
  const selectedSharedMapleId = sharedMapleIds.some((one) => one.accountId === input.selectedSharedMapleId)
    ? input.selectedSharedMapleId
    : (sharedMapleIds[0]?.accountId ?? null)
  const sharedContents = buildSharedContents(input, weeklyPeriodKey, sharedMapleIds.length >= 2 ? selectedSharedMapleId : null)
  // 나눌 메이플 ID 가 둘 미만이면 앱처럼 모든 캐릭터를 모은다. 소속을 모르는 캐릭터가 빠지지 않게 하려는 것이다.
  const sharedContentsByMapleId: SharedMapleIdContentsView[] =
    sharedMapleIds.length >= 2
      ? sharedMapleIds.map((one) => ({ ...one, groups: buildSharedContents(input, weeklyPeriodKey, one.accountId) }))
      : [{ accountId: sharedMapleIds[0]?.accountId ?? null, name: sharedMapleIds[0]?.name ?? '', groups: sharedContents }]

  const representative = buildRepresentative(input)

  return {
    representative,
    awaitsRepresentativeInfo:
      input.nexonMaintenance &&
      input.orderedOcids.length > 0 &&
      (representative === null || (representative.expRate === undefined && !representative.unavailable)),
    sharedContents,
    sharedMapleIds,
    selectedSharedMapleId,
    sharedContentsByMapleId,
    schedule,
    weeklyIncome: buildWeeklyIncome(input, weeklyPeriodKey),
    topItem: buildTopItem(weeklyDrops, input.profilesByOcid),
    unpricedCount: unpriced.length,
    crystalLimits: buildCrystalLimits(input, weeklyPeriodKey),
    resets: buildResets(input.now),
    nextParty: buildNextParty(input),
    undecidedParties: buildUndecidedParties(input),
    quickLinks: input.quickLinks,
    maspi: input.maspi,
  }
}

/** 파티 캐릭터의 이름 · 얼굴 · 월드. 스케줄러 캐릭터에서 읽는다. 남은 스케줄 위젯과 같은 두 출처다 */
function partyCharacterOf(input: TodayViewModelInput, ocid: string): Pick<NextPartyGroupView, 'name' | 'imageUrl' | 'worldKey'> {
  const content = input.contentCharacters.find((character) => character.ocid === ocid)
  const boss = input.bossCharacters.find((character) => character.ocid === ocid)
  return {
    name: content?.characterName ?? boss?.characterName ?? '',
    imageUrl: content?.imageUrl ?? boss?.imageUrl ?? null,
    worldKey: content?.worldKey ?? boss?.worldKey ?? input.profilesByOcid[ocid]?.worldKey ?? null,
  }
}

function buildUndecidedParties(input: TodayViewModelInput): UndecidedPartyView[] {
  const weekStart = resetWeekStartOf(getCurrentKstDateKey(input.now))
  const nameOf = (ocid: string): string => partyCharacterOf(input, ocid).name
  return partyRowsInWeek(input.parties, input.partyAppointments, weekStart, nameOf)
    .filter((row) => row.occurrence === null)
    .map(({ party }) => ({ party, characterNames: partyCharacterNames(party, nameOf), weekStart }))
}

function buildNextParty(input: TodayViewModelInput): NextPartyView[] {
  const characterOf = (ocid: string) => partyCharacterOf(input, ocid)
  return nextPartyOccurrences(input.partyAppointments, input.now).map((occurrence) => ({
    appointmentId: occurrence.appointment.id,
    dateKey: occurrence.dateKey,
    timeKst: occurrence.timeKst,
    endClock: endClockOf(occurrence),
    startsAtMs: occurrence.startsAt.getTime(),
    endsAtMs: occurrence.endsAt.getTime(),
    groups: groupBossesByCharacter(occurrence.bosses).map((group) => ({ ...group, ...characterOf(group.ocid) })),
    leadMinutes: occurrence.leadMinutes,
    repeats: occurrence.appointment.schedule.type === 'weekly',
    ...(occurrence.appointment.memo === undefined ? {} : { memo: occurrence.appointment.memo }),
  }))
}

/**
 * 이 회차에 **캐릭터 단위 실패로 확인된 것** 전부. 두 출처를 합친다.
 *
 * 합치는 이유는 **도착 시각이 다르기 때문**이다. 스케줄러 뷰의 `error` 는 캐시 우선 표시에서
 * 즉시 오는데 보스 수익 스토어의 `characterIssues` 는 그 스토어가 돌고 난 뒤에 온다. 뒤엣것만
 * 보면 그 사이에 조회 불가 캐릭터의 **빈 내용 배열이 `0개 남음 = CLEAR` 로 읽혀**, 앱을 켜면
 * `CLEAR` 가 떴다가 `조회 불가` 로 바뀐다(관측된 증상).
 *
 * **`unavailable` 이 `failed` 를 이긴다.** 한 캐릭터가 두 출처에서 다르게 오면 영구인 쪽이
 * 사실이다. 새로고침하면 풀린다고 말해 놓고 안 풀리는 것이 그 반대보다 나쁘다.
 */
function resolveCharacterIssues(
  input: TodayViewModelInput,
): Record<string, 'unavailable' | 'failed'> {
  const issues: Record<string, 'unavailable' | 'failed'> = { ...input.characterIssues }

  for (const view of [...input.contentCharacters, ...input.bossCharacters]) {
    if (view.error === null) continue
    const kind = view.error.kind === 'characterUnavailable' ? 'unavailable' : 'failed'
    if (kind === 'unavailable' || issues[view.ocid] === undefined) {
      issues[view.ocid] = kind
    }
  }
  return issues
}

function buildRepresentative(input: TodayViewModelInput): RepresentativeView | null {
  const ocid = resolveDisplayRepresentative(input.orderedOcids, input.representativeOcid)
  if (ocid === null) return null

  // 이름 없이 카드를 그릴 수 없다. ocid 는 사용자에게 뜻이 없는 값이라 대신 넣지 않는다
  // (`drop-history-query` 가 캐시 미스에 항목을 만들지 않는 것과 같은 규칙).
  const profile = input.profilesByOcid[ocid]
  if (profile === undefined) return null

  return {
    ocid,
    name: profile.name,
    level: profile.level,
    imageUrl: profile.imageUrl,
    worldKey: profile.worldKey,
    jobClass: profile.jobClass,
    guildName: profile.guildName,
    expRate: profile.expRate,
    unavailable: resolveCharacterIssues(input)[ocid] === 'unavailable',
    motion: figureMotionOf(input.figureMotions, ocid),
  }
}

/**
 * 공유 컨텐츠를 고를 수 있는 메이플 ID. 스케줄러는 캐릭터로만 부를 수 있어서, 추적 캐릭터가 없는 메이플 ID 는 보여 줄 값이 없다.
 */
function buildSharedMapleIds(input: TodayViewModelInput): MapleIdOptionView[] {
  if (input.mapleIds === null) return []
  const { ofOcid, order } = input.mapleIds
  const tracked = new Set(input.orderedOcids.flatMap((ocid) => (ofOcid[ocid] === undefined ? [] : [ofOcid[ocid]])))
  return order.filter((accountId) => tracked.has(accountId)).map((accountId) => ({ accountId, name: mapleIdNameOf(accountId, input.mapleIdNames) }))
}

/**
 * 공유 컨텐츠를 계열별로 묶는 조립.
 *
 * 값은 가장 앞선 캐릭터 것이다. 진행이 공유되므로 캐릭터마다 같은 값이어야 하는데, 마지막
 * 동기화 시각이 달라 뒤처진 캐릭터가 낮은 값을 들고 있을 수 있다. 주기 안에서 진행은 줄지
 * 않으므로 최댓값이 곧 최신값이고, 완료는 하나라도 완료면 완료다.
 *
 * 값은 캐릭터의 원본 목록(`dailyContents`/`weeklyContents`)이다. API 는 등록 여부와 무관하게 진행을 준다. 그래서 아무도
 * 등록 안 한 에픽 던전도 값이 있으면 완료로 그려진다. 그리는 줄은 횟수를 확인하는 공유 컨텐츠뿐이다
 * (`getSharedContentGroups`).
 *
 * 줄은 카탈로그에서 만들므로 게임에 아직 없는 컨텐츠도 카탈로그에 있으면 선다. 그래서 줄의 시작
 * 기간을 **지금 주간 기간**으로 거른다.
 *
 * @param mapleId 고른 메이플 ID. 이 메이플 ID 의 캐릭터만 모은다. `null` 이면 모든 캐릭터다(고를 메이플 ID 가 하나뿐일 때)
 */
function buildSharedContents(
  input: TodayViewModelInput,
  weeklyPeriodKey: string,
  mapleId: string | null,
): SharedContentGroupView[] {
  const daily: DailyContent[] = []
  const weekly: WeeklyContent[] = []
  // 에픽 던전 · 메이플 유니온의 한도는 메이플 ID 마다 따로라, 다른 메이플 ID 의 진행이 섞이면 틀린다.
  const characters =
    mapleId === null || input.mapleIds === null
      ? input.contentCharacters
      : input.contentCharacters.filter((content) => input.mapleIds?.ofOcid[content.ocid] === mapleId)

  for (const content of characters) {
    daily.push(...content.dailyContents)
    weekly.push(...content.weeklyContents)
  }

  return getSharedContentGroups()
    .map((group): SharedContentGroupView => {
      const items = group.entries
        .filter((entry) => isEffectiveIn(entry, weeklyPeriodKey))
        .map((entry): SharedContentItemView => {
          const matches = (entry.section === 'daily' ? daily : weekly).filter(
            (item) => item.contentKey === entry.contentKey,
          )
          // 가장 앞선 값으로 합치는 규칙은 컨텐츠 스케줄러 공유 탭과 같은 함수다. 두 화면이 같은 컨텐츠를 다르게 그리지 않는다.
          // `maxCount` 는 스토어가 이미 표의 최대 횟수를 얹은 값이다(`scheduler-merge`).
          const merged = matches.length === 0 ? null : mergeSharedProgress(matches)
          const isComplete =
            merged !== null &&
            (entry.section === 'daily'
              ? dailyContentCompletion(merged as DailyContent)
              : weeklyContentCompletion(merged as WeeklyContent)) === 'complete'
          const max = merged?.maxCount ?? 0
          const now = merged?.nowCount ?? 0

          return {
            contentKey: entry.contentKey,
            shortName: entry.shortName,
            // 완료하면 카운트를 안 준다. 완료한 항목의 몇 번 했나 는 언제나 `max` 라 체크가
            // 이미 그 말을 하고, 안 주면 카운트로 완료를 재지 않는 항목이 끝냈는데 `0/2` 로
            // 보이는 위험도 함께 사라진다. 그 항목만 예외로 적으면 그것이 이름으로 유추하는
            // 규칙이 된다.
            count: !isComplete && max > 0 ? { now: Math.min(now, max), max } : null,
            isComplete,
            isWeeklyLimitClosed: false,
          }
        })

      // 한도는 컨텐츠 스케줄러의 카드 · 링과 같은 판정이다. 한도가 있는 계열은 머리의 `n/3` 이 진행을 보이므로 줄에는 카운트를 안 준다.
      const limit = groupWeeklyLimitOf(group.category, items)
      const limitedItems =
        limit === null
          ? items
          : items.map((item): SharedContentItemView => ({ ...item, count: null, isWeeklyLimitClosed: isClosedByWeeklyLimit(item, items) }))

      return {
        category: group.category,
        label: contentCategoryNameOf(group.category),
        items: limitedItems,
        weeklyLimit: limit === null ? null : { now: limit.completed, max: limit.limit },
      }
    })
    .filter((group) => group.items.length > 0)
}

function buildScheduleRows(input: TodayViewModelInput, weeklyPeriodKey: string): ScheduleRowView[] {
  const issues = resolveCharacterIssues(input)
  const contentByOcid = new Map(input.contentCharacters.map((view) => [view.ocid, view]))
  const bossByOcid = new Map(input.bossCharacters.map((view) => [view.ocid, view]))

  // 두 스토어의 합집합이다. 한쪽에만 있는 캐릭터를 버리면 카드가 통째로 사라진다. 순서를 정하는
  // 함수가 목록의 크기를 바꾸지 않는다.
  const ocids: string[] = []
  const seen = new Set<string>()
  for (const view of [...input.contentCharacters, ...input.bossCharacters]) {
    if (seen.has(view.ocid)) continue
    seen.add(view.ocid)
    ocids.push(view.ocid)
  }

  const rows = ocids.map((ocid): ScheduleRowView => {
    const content = contentByOcid.get(ocid)
    const boss = bossByOcid.get(ocid)

    // 세는 규칙은 `scheduleChecklistOf` 하나다. 미완료 스케줄 알림도 같은 함수에서 남은 것을 고른다.
    const checklist = scheduleChecklistOf({
      content,
      boss,
      trackingMode: input.trackingMode,
      manualContentItems: (content === undefined ? undefined : input.manualContentByOcid?.[content.ocid]) ?? [],
      manualBossByOcid: input.manualBossByOcid,
      manualCompletedByOcid: input.manualCompletedByOcid,
      weeklyPeriodKey,
      now: input.now,
    })
    return {
      ocid,
      characterName: content?.characterName ?? boss?.characterName ?? '',
      imageUrl: content?.imageUrl ?? boss?.imageUrl ?? null,
      worldKey: content?.worldKey ?? boss?.worldKey ?? input.profilesByOcid[ocid]?.worldKey ?? null,
      checklist,
      ...remainingOfChecklist(checklist),
      syncIssue: issues[ocid] ?? null,
    }
  })

  // 여기서 세우는 것은 관리 순서 하나다. 남은 개수 많은 순 은 어느 주기의 개수인지가 정해져야
  // 셀 수 있는데 그 주기는 위젯의 탭이라, 그 정렬은 탭을 아는 쪽이 한다. 뷰모델이 총합으로 한
  // 번 세워 두면 위젯이 그것을 다시 세우게 되고 순서의 계약이 두 벌이 된다.
  return orderByTracked(rows, input.orderedOcids)
}

/** 모르는 차례(무한대)끼리는 같다고 본다. 빼면 NaN 이 되어 차례가 흔들린다. */
function compareRank(left: number, right: number): number {
  return left === right ? 0 : left < right ? -1 : 1
}

function buildCrystalLimits(input: TodayViewModelInput, weeklyPeriodKey: string): CrystalMapleIdView[] {
  // 스토어가 이번 주로 자른 행을 그대로 받는다. 여기서 다시 거르면 그 자가 보스 수익 화면의
  // 자와 갈려, 그 주에 잡은 월간 보스 수익이 이 화면에서만 사라진다(사용자 제보 2026-10-04).
  // 월간 탭에서만 채워지는 값이라 이번 주 계산에는 언제나 빈 배열이다.
  const groups = buildCharacterGroups([...input.profitRows], [])
  // 소속을 못 읽었으면 메이플 ID 를 가르지 않고 한 묶음으로 센다. 메이플 ID 를 모르는 캐릭터는 어느 한도에도 넣지 않는다.
  const ofOcid = input.mapleIds?.ofOcid ?? null
  const worlds = summarizeWorldCrystals(groups, undefined, ofOcid)
  // 처치 행이 없는 추적 캐릭터의 월드도 0 으로 세운다. 처치가 없으면 아직 하나도 안 판 것이다.
  for (const ocid of input.orderedOcids) {
    const profile = input.profilesByOcid[ocid]
    const worldKey = profile?.worldKey
    if (worldKey == null) continue
    const accountId = ofOcid === null ? null : (ofOcid[ocid] ?? undefined)
    if (accountId === undefined) continue
    if (worlds.some((summary) => summary.accountId === accountId && summary.worldKey === worldKey)) continue
    worlds.push({ accountId, worldKey, world: worldNameOf(worldKey, profile.world ?? worldKey), cleared: 0, monthlyCleared: 0 })
  }
  const byMapleId = new Map<string | null, CrystalLimitView[]>()
  for (const line of crystalLimitLines(worlds, weeklyPeriodKey)) {
    const view = { key: line.key, name: line.name, cleared: line.cleared, limit: WEEKLY_CRYSTAL_SALE_LIMIT }
    byMapleId.set(line.accountId, [...(byMapleId.get(line.accountId) ?? []), view])
  }

  const order = input.mapleIds?.order ?? []
  const rankOf = (accountId: string | null): number => {
    const index = accountId === null ? -1 : order.indexOf(accountId)
    return index === -1 ? Number.POSITIVE_INFINITY : index
  }
  return [...byMapleId.entries()]
    .sort(([left], [right]) => compareRank(rankOf(left), rankOf(right)))
    .map(([accountId, lines]) => ({ accountId, name: accountId === null ? '' : mapleIdNameOf(accountId, input.mapleIdNames), lines }))
}

/**
 * 이번 주 수입. 통계 화면과 같은 집계 함수로 같은 주를 센다. 같은 주를 두 화면이 다르게 세면 안 된다.
 *
 * 그림은 프로필 캐시에서 찾는다. 이름으로만 남은 강화 기록(개명 전 이름)은 그림이 없다.
 */
function buildWeeklyIncome(input: TodayViewModelInput, weeklyPeriodKey: string): WeeklyIncomeView {
  const range = statsRanges('weekly', weeklyPeriodKey).current
  const days = input.statsDays ?? {}
  const categories = characterCategoriesBetween(days, range)
  return {
    loading: input.statsDays === null,
    totals: totalsBetween(days, range),
    income: categoryTotalsBetween(days, range, 'income'),
    expense: categoryTotalsBetween(days, range, 'expense'),
    // 순위는 얼굴이 서는 자리라 그림이 없는 메이플 ID 줄은 세우지 않는다. 합계와 도넛은 위에서 모든 기록을 센다.
    characters: characterTotalsBetween(days, range)
      .filter((row) => row.accountId === undefined)
      .map((row) => ({
        ...row,
        imageUrl: row.ocid === null ? null : (input.profilesByOcid[row.ocid]?.imageUrl ?? null),
        income: categories.get(row.key)?.income ?? [],
        expense: categories.get(row.key)?.expense ?? [],
      })),
  }
}

/**
 * 이번 주 드롭 기록. 주간 키 묶음 전부 + **그 주에 선 월간 보스**의 기록이다.
 *
 * 월간 보스 드롭은 달 키(`YYYY-MM`)로 저장되므로 주간 키로는 안 걸린다. 어느 주에 서는지는
 * 스토어가 이미 판정해 `weekRows` 의 월간 행으로 실어 보냈고, 여기서는 그 행과 짝이 맞는 기록만
 * 집는다. 주를 여기서 다시 판정하면 그 판정이 세 벌(보스 수익 화면 · 아이템 가격 입력 · 이 화면)
 * 이 되어, 위젯이 `미입력 0` 이라 말하는데 그 위젯이 여는 화면에 미입력 건이 서게 된다.
 *
 * @param weekRows 스토어가 자른 이번 주 행(`currentWeekRows`)
 */
function collectWeeklyDrops(
  groups: readonly DropHistoryPeriodGroup[],
  weeklyPeriodKey: string,
  weekRows: readonly BossProfitRow[],
): DropHistoryRecord[] {
  const monthlyRows = weekRows.filter((row) => row.cycle === 'monthly')
  const monthlyRowKeys = new Set(
    monthlyRows.map((row) => dropRowKey(row.ocid, row.bossKey, row.difficulty, row.periodKey)),
  )
  // 묶음을 먼저 좁힌다. 이 함수는 렌더마다 돌고 `groups` 는 **전 기간**이라, 묶음을 안 좁히면
  // 기록 한 건마다 짝을 찾느라 과거 전부를 훑는다. 월간 행이 품은 달은 많아야 둘이다.
  const monthKeys = new Set(monthlyRows.map((row) => row.periodKey))
  return groups.flatMap((group) => {
    if (group.periodKey === weeklyPeriodKey) return group.records
    if (!monthKeys.has(group.periodKey)) return []
    return group.records.filter((record) =>
      monthlyRowKeys.has(dropRowKey(record.ocid, record.bossKey, record.difficulty, record.periodKey)),
    )
  })
}

/**
 * 저장 행 하나 → 위젯이 읽는 모양. **금액은 싣지 않는다**. 값이 있는 쪽만 그것을 얹는다.
 *
 * 캐릭터 이름이 옵셔널인 것이 요점이다(프로필 캐시에 있을 때만. ocid 를 대신 넣지 않는다).
 */
function toDropView(
  record: DropHistoryRecord,
  profilesByOcid: Readonly<Record<string, CharacterBasicProfile>>,
): UnpricedDropView {
  return {
    ocid: record.ocid,
    characterName: profilesByOcid[record.ocid]?.name,
    boss: bossNameOf(record.bossKey, record.boss),
    difficulty: record.difficulty,
    itemName: dropItemNameOf(record.itemKey, record.itemName),
    itemKey: record.itemKey,
    ringLevel: record.ringLevel,
    quantity: record.quantity,
    category: record.category,
  }
}

function buildTopItem(
  records: DropHistoryRecord[],
  profilesByOcid: Readonly<Record<string, CharacterBasicProfile>>,
): PricedDropView | null {
  // 가격을 아직 안 적은 기록은 순위에 넣지 않는다. 값을 모르는 것을 가장 싼 것으로 단정하는
  // 일이다. 합산(`dropPayoutMeso`)이 미입력을 0 으로 접는 것과는 다른 문제다. 합산은 더할 것이
  // 없다 이지만 순위는 비교했다 를 주장한다.
  const priced = records
    .filter((record) => record.priceState === 'entered' && typeof record.priceMeso === 'number')
    .map(
      (record): PricedDropView => ({
        ...toDropView(record, profilesByOcid),
        // 분배는 여기서 다시 나누지 않는다. `dropPayoutMeso` 가 그 규칙(0 나눗셈 방어 포함)을
        // 이미 갖고 있고, 보스 수익 화면의 아이템 합(`sumDropPayout`)이 같은 함수를 쓴다.
        payoutMeso: dropPayoutMeso(record),
      }),
    )
    .sort((a, b) => b.payoutMeso - a.payoutMeso)
  return priced[0] ?? null
}

/**
 * 다음 초기화까지 남은 시간.
 *
 * 세 값 모두 **기존 KST 계산을 조합**한다. 오프셋 상수를 여기서 다시 선언하면 리셋 시각의 진실이
 * 둘이 된다. 일일은 오늘의 KST 날짜 키가 가리키는 자정 + 24h, 주간은 가장 최근 목요일 리셋 + 7일,
 * 월간은 다음 달 기간 키의 시작(1일 00:00 KST)이다.
 */
function buildResets(now: Date): ResetCountdownView {
  const nowMs = now.getTime()
  const countdown = (atMs: number, periodMs: number): ResetCountdown => ({
    atMs,
    remainingMs: Math.max(0, atMs - nowMs),
    periodMs,
  })

  const monthlyPeriodKey = getCurrentBossProfitPeriod('monthly', now).periodKey
  // 이번 달의 두 경계. 길이는 그 차이다(28~31일이라 상수로 둘 수 없다).
  const monthlyStartMs = getPeriodStartUtcMs(monthlyPeriodKey)
  const monthlyAtMs = getPeriodStartUtcMs(getAdjacentPeriodKey('monthly', monthlyPeriodKey, 'next'))

  return {
    daily: countdown(getPeriodStartUtcMs(getCurrentKstDateKey(now)) + DAY_MS, DAY_MS),
    weekly: countdown(getMostRecentWeeklyResetKst(now).getTime() + 7 * DAY_MS, 7 * DAY_MS),
    monthly: countdown(monthlyAtMs, monthlyAtMs - monthlyStartMs),
  }
}
