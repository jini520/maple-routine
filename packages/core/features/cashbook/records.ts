/**
 * 가계부의 오케스트레이션. 화면과 저장소 사이.
 *
 * 화면은 `storage/` 를 직접 안 부른다. 여기서 하는 일은 셋이다.
 *
 * ① 행의 신원을 만든다. `id` 와 `recordedAt`. 어댑터가 만들면 같은 입력에 같은 SQL 이 깨져
 *    테스트가 값을 못 박는다. 그래서 불순한 자리를 여기 하나로 모은다. `Math.random()` 과
 *    `new Date()` 는 이 파일에서만 부른다.
 * ② 시세를 기억한다. 메포 지출을 저장할 때 그 시세를 다음 입력의 기본값으로 남긴다.
 * ③ 여러 원천을 하루로 접는다. 캘린더 칸이 받는 `CalendarAmounts` 를 만든다. 원천이 넷이고
 *    (손입력 둘 · 보스 결정석 · 아이템 판매) 뒤의 둘은 여기서 못 고친다.
 */
import { isHiddenRecord, loadHiddenMapleIds, type HiddenMapleIds } from '../maple-id/inactive'
import { countCoreSave } from '../app-review/request'
import { recordUsageAction } from '../usage-log/record'
import { withSqliteFallback } from '../boss-profit/sqlite-guards'
import type { BossDifficulty } from '../../types'
import { compareBossOrder } from '../../lib/boss/boss-matching'
import { bossNameOf } from '../../lib/boss/bosses'
import { resetWeekStartOf, type CalendarAmounts, type CalendarDayAmounts } from '../../lib/calendar'
import { dropItemNameOf } from '../../lib/drop/drop-items'
import { dropPayoutMeso } from '../../lib/drop/drop-price'
import { cashbookCategoryOf, countsQuantity, itemKindUnitOf, type ItemKindKey } from '../../lib/cashbook/categories'
import {
  buildSpendRewardName,
  findSpendChoice,
  findSpendRewardChoice,
  pointToMeso,
  spentPointToMeso,
  rewardCoinMeso,
  mesoMarketFeeOf,
  spendGroupCardTitleOf,
  spendRewardCoins,
} from '../../lib/cashbook/spend-catalog'
import { hexaStorageCandidates, hexaTargetOf, type HexaStorages } from '../../lib/cashbook/hexa-matrix'
import { accountOfOcid } from '../../lib/mvp/membership'
import { findSymbol } from '../../lib/cashbook/symbol-costs'
import { getBossDropRecords, type BossDropRecord } from '../../storage/boss-drops'
import { getDatedBossProfitRecords } from '../../storage/boss-profit'
import { getDataStartDate } from '../../storage/data-start-date'
import { readCharacterBasic } from '../schedule-sync/read-schedule'
import { getRecordedCharacterOcids } from '../../storage/boss-profit'
import { resolveDisplayProfiles } from '../character-profile/resolve'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import {
  bumpIncomeRecordsRevision,
  deleteIncomeRecord,
  getFragmentStorage,
  getHuntCoreFloors,
  getHuntCoreStorage,
  getIncomeRecordsBetween,
  insertIncomeRecord,
  insertIncomeRecords,
  updateIncomeRecord,
  type IncomeRecord,
} from '../../storage/income'
import { ensureEnhancementTotals } from '../enhancement-history/legacy-totals'
import { getMvpGradeHistories } from '../../storage/mvp-grades'
import { getCharacterAccountSightings } from '../../storage/character-accounts'
import { getOtherFragmentStorage } from '../../storage/inventory'
import { CoreShortageError, FragmentShortageError } from '../../storage/fragment-ledger'
import { getHuntFragmentFloor, type HexaSources } from '../../storage/fragment-moves'
import type { MvpGradeEntry } from '../../lib/mvp/history'
import { starforceMvpDiscountOf } from '../../lib/mvp/starforce'
import { withMvpDiscount } from '../../lib/enhancement/cost'
import { loadEnhancementTotals, type EnhancementTotal } from '../../storage/enhancement-totals'
import { enhancementCategoryNameOf, type EnhancementCategory } from '../../lib/enhancement/categories'
import { findHuntLoot } from '../../lib/cashbook/hunt-loot'
import { findHuntCore, findHuntingGround, sortHuntCores } from '../../lib/cashbook/hunting-grounds'
import { mesoMarketExchangeMeso } from '../../lib/cashbook/meso-market-exchange'
import type { EntryExchange } from '../../storage/cashbook-entries'
import { recordedItemNameOf, withRingLevel } from '../../lib/item-catalog'
import { randomUuid } from '../../native/uuid'
import { getLastPointRate, setLastPointRate } from '../../storage/last-point-rate'
import { getLastHunts, setLastHunt, type LastHunt, type LastHunts } from '../../storage/last-hunts'
import { getTypedMesoRates, removeTypedMesoRate, setTypedMesoRate, type TypedMesoRates } from '../../storage/typed-meso-rates'
import {
  getLastBossIncomeTransfers,
  setLastBossIncomeTransfer,
  type LastBossIncomeTransfer,
  type LastBossIncomeTransfers,
} from '../../storage/last-boss-income-transfers'
import {
  getLastEpicDungeonRewards,
  setLastEpicDungeonReward,
  withLastEpicDungeonReward,
  type FormItemKeys,
  type LastEpicDungeonRewards,
  type RewardOwner,
} from '../../storage/last-epic-dungeon-rewards'
import {
  DEFAULT_HEXA_STORAGE_CHECKS,
  getHexaStorageChecks,
  setHexaStorageChecks,
  type HexaStorageChecks,
} from '../../storage/hexa-storage-checks'
import {
  bumpSpendRecordsRevision,
  deleteSpendRecord,
  getSpendRecordsBetween,
  insertSpendRecord,
  mergeSpendRecords,
  updateSpendRecord,
  type SpendRecord,
} from '../../storage/spend'
import { loadAccountLabels } from './account-names'
import { hexaMergePlan, isMergeableHexaSkill, isSameHexaCoreDay, type HexaMergePlan } from './hexa-merge'
import { latestLevelRecordId, rememberAfterEdit, rememberAfterRemove, rememberAfterSave } from './remembered-levels'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave, type SaveRoute } from '../manual-save/run'

export type IncomeDraft = Omit<IncomeRecord, 'id' | 'recordedAt'>
/** 시트가 만드는 지출. 메소마켓 수수료율은 시트가 정하지 않고 저장할 때 붙인다(`withMesoMarketFee`). */
export type SpendDraft = Omit<SpendRecord, 'id' | 'recordedAt' | 'mesoMarketFeePercent'>

/** 친 메소 획득량에 할 일. 남기거나 지운다. 없으면 그대로 둔다. */
export type TypedMesoRateChange = { kind: 'set'; percent: number } | { kind: 'clear' }

/** 기록에 저장하지 않는 수입 시트의 상태. 새 기록을 저장할 때 기억에만 적는다. */
export interface IncomeSheetState {
  /** 그 캐릭터의 친 메소 획득량에 할 일. 사냥 계산기 · 핸즈의 새 기록만 낸다 */
  typedMesoRate?: TypedMesoRateChange
}

/** 기록에 저장하지 않는 시트의 상태. 새 기록을 저장할 때 기억에만 적는다. */
export interface SpendSheetState {
  /** `주간 보스 수입 이전` 의 `이번주 보스 수입 옮기기` 체크 */
  transferFillsWeek?: boolean
}

/** 새 수입 이전 기록이 남길 보내는 캐릭터 몫. 자동 수수료의 요율은 그때의 등급 값이라 남기지 않는다. */
function lastTransferOf(draft: SpendDraft, sheet: SpendSheetState): { sender: string; transfer: LastBossIncomeTransfer } | null {
  if (draft.transfer === undefined || draft.ocid === null) return null
  const { receiverOcid, feeAuto, feePercent } = draft.transfer
  return {
    sender: draft.ocid,
    transfer: {
      receiverOcid,
      feeAuto,
      feePercent: !feeAuto && (feePercent === 3 || feePercent === 5) ? feePercent : null,
      fillsWeek: sheet.transferFillsWeek === true,
    },
  }
}

/** 새 에픽던전 리워드 기록이 남길 던전 몫. 형태별 단계가 없는 컨텐츠 항목은 `null` 이다. */
function lastEpicRewardOf(draft: SpendDraft): { choiceKey: string; owner: RewardOwner; formItemKeys: FormItemKeys } | null {
  if (draft.formItemKeys === null) return null
  const reward = findSpendRewardChoice(draft.category, draft.formItemKeys)
  const owner: RewardOwner | null =
    draft.accountId !== undefined ? { accountId: draft.accountId } : draft.ocid !== null ? { ocid: draft.ocid } : null
  if (reward === null || owner === null) return null
  return { choiceKey: reward.choice.key, owner, formItemKeys: draft.formItemKeys }
}

/** 저장 뒤 화면이 드는 수입 이전 기억. 저장이 쓴 것과 같은 규칙이고 남길 것이 없으면 그대로 돌려준다. */
export function nextLastBossIncomeTransfers(
  draft: SpendDraft,
  sheet: SpendSheetState,
  current: LastBossIncomeTransfers,
): LastBossIncomeTransfers {
  const remembered = lastTransferOf(draft, sheet)
  return remembered === null ? current : { ...current, [remembered.sender]: remembered.transfer }
}

/** 저장 뒤 화면이 드는 에픽던전 기억. 저장이 쓴 것과 같은 규칙이고 남길 것이 없으면 그대로 돌려준다. */
export function nextLastEpicDungeonRewards(draft: SpendDraft, current: LastEpicDungeonRewards): LastEpicDungeonRewards {
  const remembered = lastEpicRewardOf(draft)
  return remembered === null
    ? current
    : withLastEpicDungeonReward(current, remembered.choiceKey, remembered.owner, remembered.formItemKeys)
}

/** 저장할 지출에 메소마켓 수수료율을 붙인다. 메포 지출만 요율이 있다. */
function withMesoMarketFee(record: SpendRecord): SpendRecord {
  return { ...record, mesoMarketFeePercent: record.pointAmount === null ? null : mesoMarketFeeOf(record.mesoMarketFeePercent) }
}


/**
 * 수입 한 건 넣기.
 *
 * @param route 이 저장의 서버 경로. 인벤토리의 판매 시트는 자기 경로를 줌
 */
export async function recordIncome(
  draft: IncomeDraft,
  now: Date,
  sheet: IncomeSheetState = {},
  route: SaveRoute = SAVE_ROUTES.cashbookIncome,
): Promise<void> {
  const id = randomUuid()
  await runManualSave(route, (session) => insertIncomeRecord({ ...draft, id, recordedAt: now.toISOString() }, session))
  countCoreSave()
  recordUsageAction('cashbook-add')
  // 저장이 성공한 뒤에만 기억한다.
  const remembered = lastHuntOf(draft)
  if (remembered !== null) await quietly(() => setLastHunt(remembered.ocid, remembered.hunt))
  const { typedMesoRate } = sheet
  const ocid = draft.ocid
  if (typedMesoRate !== undefined && ocid !== null) {
    await quietly(() => (typedMesoRate.kind === 'set' ? setTypedMesoRate(ocid, typedMesoRate.percent) : removeTypedMesoRate(ocid)))
  }
}

/**
 * 여러 건을 한 번에 적는다. 하나라도 못 적으면 아무것도 안 남는다. 사냥 전리품 판매가 아이템마다 한 줄씩 적는다.
 *
 * @param route 이 저장의 서버 경로. 인벤토리의 판매 시트는 자기 경로를 줌
 */
export async function recordIncomes(
  drafts: readonly IncomeDraft[],
  now: Date,
  route: SaveRoute = SAVE_ROUTES.cashbookHuntSale,
): Promise<void> {
  const records = drafts.map((draft) => ({ ...draft, id: randomUuid(), recordedAt: now.toISOString() }))
  await runManualSave(route, (session) => insertIncomeRecords(records, session))
  countCoreSave()
  recordUsageAction('cashbook-add')
}

/**
 * 저장한 수입이 남길 캐릭터별 마지막 사냥. 남길 것이 없으면 `null` 이다.
 *
 * 계산기로 적은 사냥만 남긴다. 수동 폼에는 사냥터 · 아이템 줄이 없어 거기서 빈 값을 적으면 계산기에서
 * 골라 두던 것이 지워진다. 캐릭터 없는 몫은 없다(사냥 기록은 캐릭터를 골라야 저장된다).
 */
function lastHuntOf(draft: IncomeDraft): { ocid: string; hunt: LastHunt } | null {
  if (draft.category !== 'hunting' || draft.hunt?.mode !== 'calculator') return null
  if (draft.ocid === null || draft.itemKey === null) return null
  return {
    ocid: draft.ocid,
    hunt: { groundKey: draft.itemKey, boosts: [...draft.hunt.boosts], unionTier: draft.hunt.unionTier },
  }
}

/** 저장 뒤 화면이 드는 기억. 저장이 쓴 것과 같은 규칙이고 남길 것이 없으면 그대로 돌려준다. */
export function nextLastHunts(draft: IncomeDraft, current: LastHunts): LastHunts {
  const remembered = lastHuntOf(draft)
  return remembered === null ? current : { ...current, [remembered.ocid]: remembered.hunt }
}

/** 저장 뒤 화면이 드는 친 메소 획득량. 저장이 쓴 것과 같은 규칙이고 할 일이 없으면 그대로 돌려준다. */
export function nextTypedMesoRates(draft: IncomeDraft, sheet: IncomeSheetState, current: TypedMesoRates): TypedMesoRates {
  const { typedMesoRate } = sheet
  const ocid = draft.ocid
  if (typedMesoRate === undefined || ocid === null) return current
  if (typedMesoRate.kind === 'set') return { ...current, [ocid]: typedMesoRate.percent }
  return Object.fromEntries(Object.entries(current).filter(([each]) => each !== ocid))
}

/** 기록을 저장한 뒤 기억(강화 레벨 · 마지막 입력 · 폼의 체크 · 친 메소 획득량)을 적는 함수. 저장의 곁가지라 실패해도 저장을 실패로 돌리지 않는다. */
async function quietly(task: () => Promise<void>): Promise<void> {
  try {
    await task()
  } catch {
    // 못 적은 기억은 다음 폼에서 사용자가 고친다. 기억 때문에 저장을 실패로 돌리지 않는다. 서버가 받은 뒤의 기억이 던지면 사용자가 다시
    // 눌러 기록이 둘이 된다.
  }
}

/** 환전 기록의 금액은 시트 입력으로 다시 센다. 0 보다 작으면 수익이라 `기타` 수입이다 */
type ExchangeSave = { kind: 'spend'; record: SpendRecord } | { kind: 'income'; record: IncomeRecord }

function exchangeSaveOf(draft: SpendDraft, exchange: EntryExchange, id: string, recordedAt: string): ExchangeSave {
  const meso = mesoMarketExchangeMeso({
    soldMeso: exchange.soldMeso,
    sellRate: exchange.sellPointPer100mMeso,
    boughtMeso: exchange.boughtMeso,
    buyRate: exchange.buyPointPer100mMeso,
    feePercent: exchange.mesoMarketFeePercent,
  })
  if (meso >= 0) return { kind: 'spend', record: { ...draft, id, recordedAt, mesoAmount: meso, mesoMarketFeePercent: null } }
  return {
    kind: 'income',
    record: {
      id,
      ocid: draft.ocid,
      ...(draft.accountId === undefined ? {} : { accountId: draft.accountId }),
      earnedOn: draft.spentOn,
      category: 'etc',
      item: draft.item,
      itemKey: null,
      mesoAmount: -meso,
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      quantity: draft.quantity,
      itemKind: null,
      hunt: null,
      recordedAt,
      exchange,
    },
  }
}

/**
 * 메소마켓 환전 기록을 고친다. 금액의 부호가 바뀌면 같은 `id` 로 지출과 수입 사이를 옮기고, 떠난 쪽 목록도 다시 읽게 판을 올린다.
 */
export async function editMesoMarketExchange(entry: ManualDayRecord, draft: SpendDraft): Promise<void> {
  if (draft.exchange === undefined) throw new Error('editMesoMarketExchange: 시트 입력이 없는 초안입니다')
  const saved = exchangeSaveOf(draft, draft.exchange, entry.record.id, entry.record.recordedAt)
  await runManualSave(SAVE_ROUTES.cashbookEdit, (session) =>
    saved.kind === 'spend' ? updateSpendRecord(saved.record, session) : updateIncomeRecord(saved.record, undefined, session),
  )
  if (saved.kind === entry.kind) return
  if (saved.kind === 'spend') bumpIncomeRecordsRevision()
  else bumpSpendRecordsRevision()
}

/** 수입으로 저장된 환전 기록을 지출 시트가 열 수 있는 모양으로 바꾼다. 그 시트에서 적은 기록이라 같은 시트로 연다 */
export function exchangeSpendViewOf(record: IncomeRecord): SpendRecord {
  return {
    id: record.id,
    ocid: record.ocid,
    ...(record.accountId === undefined ? {} : { accountId: record.accountId }),
    spentOn: record.earnedOn,
    category: 'etc',
    item: record.item,
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: record.quantity,
    mesoAmount: record.mesoAmount,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: record.recordedAt,
    ...(record.exchange === undefined ? {} : { exchange: record.exchange }),
  }
}

/** 지출 한 건 넣기. 그날 같은 캐릭터 · 같은 코어의 헥사 스킬 기록이 있으면 새 기록을 넣지 않고 먼저 적은 기록 하나로 합친다. */
export async function recordSpend(draft: SpendDraft, now: Date, sheet: SpendSheetState = {}): Promise<void> {
  const id = randomUuid()
  if (draft.exchange !== undefined) {
    const saved = exchangeSaveOf(draft, draft.exchange, id, now.toISOString())
    await runManualSave(SAVE_ROUTES.cashbookSpend, (session) =>
      saved.kind === 'spend' ? insertSpendRecord(saved.record, session) : insertIncomeRecord(saved.record, session),
    )
    countCoreSave()
    recordUsageAction('cashbook-add')
    return
  }
  const record = withMesoMarketFee({ ...draft, id, recordedAt: now.toISOString(), mesoMarketFeePercent: null })
  const merge = await hexaMergeOf(record, false)
  await runManualSave(SAVE_ROUTES.cashbookSpend, async (session) => {
    if (merge === null) await insertSpendRecord(record, session)
    else await mergeSpendRecords(merge.keep, merge.removeIds, session)
    // 강화 레벨의 기억은 이 기록과 같은 요청으로 서버에 간다.
    await quietly(() => rememberAfterSave(merge?.keep ?? record, session))
  })
  // 다음 새 헥사 폼이 이 상태로 열린다. 수정 저장은 그 기록만 고치는 일이라 적지 않는다.
  const hexa = record.hexa
  if (hexa !== null) {
    await quietly(() => setHexaStorageChecks({ useStorage: hexa.useStorage, storageAsSpend: hexa.storageAsSpend }))
  }
  // 다음 새 수입 이전 · 에픽던전 폼이 이 입력으로 열린다. 수정 저장은 지난 기록만 고치는 일이라 적지 않는다.
  const transfer = lastTransferOf(draft, sheet)
  if (transfer !== null) await quietly(() => setLastBossIncomeTransfer(transfer.sender, transfer.transfer))
  const reward = lastEpicRewardOf(draft)
  if (reward !== null) await quietly(() => setLastEpicDungeonReward(reward.choiceKey, reward.owner, reward.formItemKeys))
  countCoreSave()
  recordUsageAction('cashbook-add')
  // 저장이 성공한 뒤에만 기억한다. 던진 입력의 시세를 다음 기본값으로 남기면 안 된다.
  const pointRate = draft.pointPer100mMeso
  if (pointRate !== null) await quietly(() => setLastPointRate(pointRate))
}

/**
 * 손입력 한 건의 메소 축 금액.
 *
 * 메소로 낸(번) 것 + 메소마켓 시세로 환산한 메포다. 캐시는 안 든다. 환산 자체를 안 하므로
 * 캐시가 낀 날은 이 값이 그날의 전부가 아니다. 그 사실은 고른 날의 상세가 따로 말한다.
 *
 * 수입과 지출이 같은 시세로 바꾼다. 그래야 수입 − 지출 이 한 자로 재인다. 받은 메포를 메소로 바꾸는 것은 메소를 사는
 * 쪽이라 메소마켓 수수료가 없다.
 */
export function incomeMesoOf(record: IncomeRecord): number {
  const meso = record.mesoAmount ?? 0
  if (record.pointAmount === null || record.pointPer100mMeso === null) return meso
  return meso + pointToMeso(record.pointAmount, record.pointPer100mMeso)
}

/**
 * 지출 한 건의 메소 축 금액. 수입과 **같은 시세**로 바꾸되 메소마켓 수수료와 주화가 더 있다.
 *
 * 메포를 쓰려면 메소를 팔아야 하고 메소마켓은 1억 단위로 팔아 받는 메포에서 수수료를 떼므로, 그 기록의 메포를 받을 수 있는
 * 가장 적은 억 수를 판 것으로 세고 남은 메포를 되돌린다.
 *
 * 에픽던전 추가 리워드는 세라자르 주화를 주고 그 주화는 상점에 팔면 메소가 되므로, 실제로 나간
 * 돈은 메포 값에서 주화 판매가를 뺀 값이다. 그 뺄셈을 **읽을 때** 한다. 저장 칸을 안 더하므로
 * 지난 기록도 다음 읽기부터 뺀 값으로 선다.
 *
 * 뺀 값이 음수면 음수 그대로다. 0 에서 멈추면 그 줄과 하루 합계가 조용히 달라진다.
 */
export function spendMesoOf(record: SpendRecord): number {
  const meso = record.mesoAmount ?? 0
  // 메포를 환산하지 않는 행이라 주화를 얹을 축도 없다.
  if (record.pointAmount === null || record.pointPer100mMeso === null) return meso
  return meso + spentPointToMeso(record.pointAmount, record.pointPer100mMeso, record.mesoMarketFeePercent) - rewardCoinMesoOf(record)
}

/**
 * 그 기록이 받은 세라자르 주화의 판매가. 무엇을 샀는지는 형태별 항목 key 가 든다.
 *
 * 그 칸이 `null` 인 옛 행은 셀 수 없어 0 이다. 주화를 안 주는 항목도 0 이다.
 */
function rewardCoinMesoOf(record: SpendRecord): number {
  const reward = findSpendRewardChoice(record.category, record.formItemKeys)
  if (reward === null) return 0
  return rewardCoinMeso(spendRewardCoins(reward.choice, reward.tierByForm))
}


/**
 * 자동으로 흘러든 하루치. 캐릭터 하나 × 하루.
 *
 * 보스마다 한 줄이 아니라 이 요약이 한 줄이 된다. 한 줄이 한 기록 규칙에서 보스만 빠지는 것은
 * 그 규칙의 근거가 접으면 어느 쪽을 고치는지 못 고른다 였는데 보스 줄은 여기서 못 고치기
 * 때문이다. 접지 않으면 목요일 한 칸이 캐릭터 수 × 12줄이 된다.
 */
interface BossDaySummary {
  dateKey: string
  ocid: string
  crystalMeso: number
  bossCount: number
  /**
   * 그날 잡은 보스. 줄을 펼치면 뜨는 타일의 원재료다.
   *
   * 새로 읽는 것이 아니다. `getDatedBossProfitRecords` 가 이미 보스·난이도를 돌려주고 있었고
   * 그것을 `crystalMeso` 로 접기만 하고 버리던 것을 들고 있게 한 것뿐이다.
   *
   * 마리당 금액은 안 든다. 타일은 금액을 안 적는다. 파티원 수·정가와 함께 봐야 뜻이 생겨
   * 그 자리가 보스 수익 탭이다.
   */
  bosses: DefeatedBoss[]
  dropMeso: number
  dropCount: number
  /** 그날 판 아이템. 값을 넣은 드롭 한 행이 한 칸이다. 판매 줄을 펼치면 뜨는 줄의 원재료다 */
  soldItems: SoldItem[]
}

function summaryKey(dateKey: string, ocid: string): string {
  return `${dateKey}|${ocid}`
}

/** 드롭이 짝인 수익 행을 찾는 키. 넷이 같으면 같은 처치다. */
function bossRowKey(record: {
  ocid: string
  bossKey: string
  difficulty: string
  periodKey: string
}): string {
  return `${record.ocid}|${record.bossKey}|${record.difficulty}|${record.periodKey}`
}

/**
 * 이 범위(두 끝 포함)에 잡은 것으로 밝혀진 보스 수익. **날짜를 모르는 기록은 안 든다.** 어느
 * 칸에 얹으면 그 순간 거짓 날짜가 된다.
 *
 * 이 화면은 주간 보기도 일일 칸을 접은 값이라 그 기록은 **어느 보기에도 안 뜬다**. 날짜 없이도
 * 제자리에 서는 곳은 보스 수익 탭이다(거기는 `period_key` 가 곧 그 주다).
 *
 * 아무것도 안 읽고 끝나는 길이 둘이다. 추적 캐릭터가 없다 · 그 범위에 날짜 붙은 보스 기록이
 * 없다. 후자에서 드롭 조회를 건너뛰는 것이 중요하다. 드롭은 자기 날짜가 없어서 보스 행이
 * 없으면 어차피 어느 칸에도 못 선다.
 */
/**
 * 그날 줄을 그릴 캐릭터. 추적 목록 ∪ 기록을 남긴 캐릭터에서 숨은 메이플 ID 의 캐릭터를 뺀 것이다.
 *
 * 추적 목록만 보면 캐릭터를 관리 목록에서 뺀 순간 과거 날짜의 결정석·판매 줄이 통째로 사라진다.
 * 기록은 원래부터 안 지워졌고 조회 범위만 추적 목록이었다. 같은 화면의 손입력 줄은 날짜로만
 * 골라 이미 남아 있었으므로, 한 목록 안에서 줄의 출처에 따라 다르게 살아남고 있었다.
 *
 * 던지지 않는다. 한쪽을 못 읽으면 아는 만큼으로 그린다.
 */
async function resolveDisplayOcids(hidden: HiddenMapleIds): Promise<string[]> {
  const [tracked, recorded] = await Promise.all([
    getTrackedCharacterOcids().catch(() => null),
    getRecordedCharacterOcids().catch(() => []),
  ])
  return [...new Set([...(tracked ?? []), ...recorded])].filter((ocid) => !hidden.ocids.has(ocid))
}

/** 처치한 날이 밝혀진 판 드롭 하나. 드롭에는 날짜가 없어 짝인 보스 수익 행의 처치 날짜를 물려받는다. */
export interface DatedSoldDrop {
  dateKey: string
  drop: BossDropRecord
}

/** 이 범위(두 끝 포함)에 처치한 날이 밝혀진 보스 수익 행과, 그 처치에서 값을 넣은 드롭. 가계부 줄과 거래 내역이 같이 읽는다. */
async function loadDatedBossRows(
  fromDateKey: string,
  toDateKey: string,
  startDateKey: string | null,
  hidden: HiddenMapleIds,
): Promise<{ records: Awaited<ReturnType<typeof getDatedBossProfitRecords>>; soldDrops: DatedSoldDrop[] }> {
  const ocids = await resolveDisplayOcids(hidden)
  if (ocids.length === 0) return { records: [], soldDrops: [] }

  const startWeekKey = startDateKey === null ? null : resetWeekStartOf(startDateKey)
  const records = await withSqliteFallback(getDatedBossProfitRecords(ocids, fromDateKey, toDateKey, startWeekKey), [])
  if (records.length === 0) return { records, soldDrops: [] }

  const dateByBossRow = new Map(records.map((record) => [bossRowKey(record), record.defeatedOn]))
  const periodKeys = [...new Set(records.map((record) => record.periodKey))]
  const drops = await withSqliteFallback(getBossDropRecords(ocids, periodKeys), [])
  const soldDrops: DatedSoldDrop[] = []
  for (const drop of drops) {
    // 짝인 수익 행이 없으면 물려받을 날짜가 없다. 결정석 가격을 모르는 보스가 그렇다.
    const dateKey = dateByBossRow.get(bossRowKey(drop))
    // 가계부는 판 것만 보여 준다. 값을 안 넣은 드롭과 `'excluded'`(기록 안 함)는 줄에도 판에도 안 든다.
    if (dateKey === undefined || drop.priceState !== 'entered') continue
    soldDrops.push({ dateKey, drop })
  }
  return { records, soldDrops }
}

/** 이 범위(두 끝 포함)에 처치한 보스의 판 드롭. 거래 내역이 드롭 한 건을 한 줄로 세운다. */
export async function loadSoldDropsBetween(fromDateKey: string, toDateKey: string): Promise<DatedSoldDrop[]> {
  const [startDateKey, hidden] = await Promise.all([readDataStartDate(), loadHiddenMapleIds()])
  return (await loadDatedBossRows(fromDateKey, toDateKey, startDateKey, hidden)).soldDrops
}

/** 기록 시작일. 못 읽으면 숨기지 않는다. */
function readDataStartDate(): Promise<string | null> {
  return getDataStartDate().catch(() => null)
}

async function loadBossDaySummaries(
  fromDateKey: string,
  toDateKey: string,
  startDateKey: string | null,
  hidden: HiddenMapleIds,
): Promise<BossDaySummary[]> {
  const { records, soldDrops } = await loadDatedBossRows(fromDateKey, toDateKey, startDateKey, hidden)
  if (records.length === 0) {
    return []
  }

  const summaries = new Map<string, BossDaySummary>()
  function bucketOf(dateKey: string, ocid: string): BossDaySummary {
    const key = summaryKey(dateKey, ocid)
    const existing = summaries.get(key)
    if (existing !== undefined) return existing
    const created: BossDaySummary = {
      dateKey,
      ocid,
      crystalMeso: 0,
      bossCount: 0,
      bosses: [],
      dropMeso: 0,
      dropCount: 0,
      soldItems: [],
    }
    summaries.set(key, created)
    return created
  }

  for (const record of records) {
    // 0 이 된 결정석(`제외` · 한도 초과)은 판 것이 아니라 줄에 안 세운다. 그 보스의 드롭은 처치 날짜를 그대로 물려받는다.
    if (record.crystalExcluded || record.overCrystalLimit) continue
    const bucket = bucketOf(record.defeatedOn, record.ocid)
    bucket.crystalMeso += record.payoutMeso
    bucket.bossCount += 1
    bucket.bosses.push({
      bossKey: record.bossKey,
      bossName: bossNameOf(record.bossKey, record.boss),
      // 이 컬럼이 드는 값은 다섯뿐이다. `rows.ts`·`drop-price-store.ts` 가 같은 단언을 한다.
      difficulty: record.difficulty as BossDifficulty,
      payoutMeso: record.payoutMeso,
    })
  }

  for (const { dateKey, drop } of soldDrops) {
    const bucket = bucketOf(dateKey, drop.ocid)
    const payoutMeso = dropPayoutMeso(drop)
    bucket.dropMeso += payoutMeso
    bucket.dropCount += 1
    bucket.soldItems.push({ itemKey: drop.itemKey, itemName: dropItemNameOf(drop.itemKey, drop.itemName), payoutMeso })
  }

  return [...summaries.values()]
}

/** 화면이 쓰는 강화 합계 한 줄. 금액은 보정한 금액이고, 보정하지 않았으면 MVP 할인을 붙인 금액이다. */
interface EnhancementSpending {
  /** 합계 줄 id. 보정을 이 줄에 적는다 */
  totalId: string
  dateKey: string
  /** 그 줄을 붙인 캐릭터. 이름을 바꿔도 같은 값이라 이것으로 묶는다 */
  ocid: string
  /** 그날의 이름. 지금 이름을 모를 때 보인다. 그것도 모르면 `null` */
  characterName: string | null
  category: EnhancementCategory
  itemKey: string | null
  /** 넥슨이 준 장비 이름. 장비 칸을 이 글자로 묶는다 */
  targetItem: string
  attempts: number
  /** 지출. 보정했으면 보정한 금액이다 */
  costMeso: number
  /** 앱이 매긴 금액(MVP 할인을 붙인 값) */
  apiCostMeso: number
  corrected: boolean
  fromStar: number | null
  toStar: number | null
}

/** 앱이 매긴 그 합계 줄의 금액. 스타포스는 그 날짜 · 그 캐릭터의 메이플 ID 의 MVP 할인을 시도 비용에 붙인다. */
function apiCostMesoOf(total: EnhancementTotal, histories: ReadonlyMap<string, MvpGradeEntry[]>): number {
  if (total.enhancementCategory !== 'starforce') return total.attemptCostMeso + total.destroyDefenceCostMeso
  return withMvpDiscount(
    {
      attemptMeso: total.attemptCostMeso,
      destroyDefenceMeso: total.destroyDefenceCostMeso,
      superiorMeso: total.superiorCostMeso,
    },
    // 소속 기록이 하나도 없는 캐릭터는 메이플 ID 를 몰라 등급을 못 찾는다. 할인 없이 센다.
    total.accountId === null ? 0 : starforceMvpDiscountOf(histories, total.accountId, total.historyDate),
  )
}

/**
 * 그 범위의 강화 합계를 **금액이 붙은 줄**로. 스타포스는 그 날짜 · 그 캐릭터의 메이플 ID 의 MVP 할인을 시도 비용에 붙인다.
 *
 * 이벤트 월드 줄과 판정하지 못한 줄은 지출이 아니라 뺀다. 읽기가 실패하면 빈 목록이다. 칸이 지출을 빼고 보이지만 화면은 산다.
 */
async function loadEnhancementSpending(
  fromDateKey: string,
  toDateKey: string,
  startDateKey: string | null,
): Promise<EnhancementSpending[]> {
  await ensureEnhancementTotals()
  const [totals, histories] = await Promise.all([
    withSqliteFallback(loadEnhancementTotals(fromDateKey, toDateKey), []),
    withSqliteFallback(getMvpGradeHistories(), new Map<string, MvpGradeEntry[]>()),
  ])
  return totals
    // 기록 시작일 앞의 합계는 넥슨에서 받아 둔 것이라 숨긴다. 보정한 금액은 그 줄에 붙어 함께 숨는다.
    .filter((total) => total.eventWorld === false && (startDateKey === null || total.historyDate >= startDateKey))
    .map((total) => {
      const apiCostMeso = apiCostMesoOf(total, histories)
      return {
      totalId: total.id,
      dateKey: total.historyDate,
      ocid: total.ocid,
      characterName: total.characterName,
      category: total.enhancementCategory,
      itemKey: total.itemKey,
      targetItem: total.itemName,
      attempts: total.attempts,
      fromStar: total.fromStar,
      toStar: total.toStar,
      // 보정한 금액은 사용자가 실제로 낸 금액이라 MVP 할인을 붙이지 않는다.
      costMeso: total.correctedCostMeso ?? apiCostMeso,
      apiCostMeso,
      corrected: total.correctedCostMeso !== null,
      }
    })
}

/**
 * 날짜 범위의 **그날 줄들**. 두 끝을 포함하고 날짜를 키로 접는다.
 *
 * 접는 원천은 손입력 둘(수입 · 지출, `cashbook_entries`), 보스 둘(결정석 · 아이템 판매), 강화 합계(`enhancement_totals`)다.
 *
 * **격자와 상세가 이 한 읽기에서 함께 나온다.** 전에는 칸 금액과 그날 목록이 조회를 따로
 * 가졌는데, 같은 네 원천을 같은 범위로 읽고 한쪽은 합계만 남기고 행을 버렸다. 그래서 날을
 * 고를 때마다 이미 읽은 것을 다시 읽었고, 두 경로가 같은 수를 낸다 를 테스트로 지켜야 했다.
 * 이제 칸 금액은 `amountsOfDays` 가 이 결과를 접어 낸다.
 *
 * 날짜를 모르는 보스 기록은 안 든다. 어느 칸에 얹으면 그것이 거짓 날짜가 된다. 그런 기록은
 * 주간 보기에서 기간 값(`period_code`)으로 제자리에 서므로 잃는 것은 월간 칸뿐이다.
 *
 * 읽기 실패는 **빈 값으로 진행한다**. 한쪽만 실패하면 다른 쪽은 보인다.
 */
export async function loadMonthDays(
  fromDateKey: string,
  toDateKey: string,
): Promise<Record<string, DayRecord[]>> {
  const [startDateKey, hidden] = await Promise.all([readDataStartDate(), loadHiddenMapleIds()])
  const [allIncomes, allSpends, bossSummaries, allEnhancements] = await Promise.all([
    withSqliteFallback(getIncomeRecordsBetween(fromDateKey, toDateKey), []),
    withSqliteFallback(getSpendRecordsBetween(fromDateKey, toDateKey), []),
    loadBossDaySummaries(fromDateKey, toDateKey, startDateKey, hidden),
    loadEnhancementSpending(fromDateKey, toDateKey, startDateKey),
  ])
  // 숨은 메이플 ID 의 기록은 줄째 뺀다. 칸 금액 · 통계 · today 가 이 줄을 더해 합계에서도 빠진다.
  const incomes = allIncomes.filter((record) => !isHiddenRecord(hidden, record.accountId, record.ocid))
  const spends = allSpends.filter((record) => !isHiddenRecord(hidden, record.accountId, record.ocid))
  const enhancements = allEnhancements.filter((row) => !isHiddenRecord(hidden, undefined, row.ocid))

  /**
   * 이름을 한 번에 찾는 조회. 손입력 줄과 보스 줄이 같은 캐릭터를 가리킬 수 있어, 갈라 부르면
   * 같은 `ocid` 를 두 번 읽는다. 범위로 한 번이라 날짜 수만큼 안 곱해진다.
   */
  const [names, accountLabels] = await Promise.all([
    namesByOcid([
      ...incomes.flatMap((record) => (record.ocid === null ? [] : [record.ocid])),
      ...spends.flatMap((record) => (record.ocid === null ? [] : [record.ocid])),
      ...bossSummaries.map((summary) => summary.ocid),
      ...enhancements.map((row) => row.ocid),
    ]),
    loadAccountLabels([
      ...new Set([...incomes, ...spends].flatMap((record) => (record.accountId === undefined ? [] : [record.accountId]))),
    ]),
  ])
  /** 기록이 붙은 캐릭터나 메이플 ID 의 이름. 줄의 첫 줄 앞에 선다. */
  const nameOf = (record: IncomeRecord | SpendRecord): string =>
    record.accountId !== undefined
      ? (accountLabels.get(record.accountId) ?? '')
      : record.ocid === null
        ? ''
        : (names.get(record.ocid) ?? '')

  /** 자동 줄이 위, 손입력이 아래. 손입력끼리는 적은 순이다. */
  const days: Record<string, { auto: DayRecord[]; manual: ManualDayRecord[] }> = {}
  const bucketOf = (dateKey: string): { auto: DayRecord[]; manual: ManualDayRecord[] } => {
    const existing = days[dateKey]
    if (existing !== undefined) return existing
    const created = { auto: [] as DayRecord[], manual: [] as ManualDayRecord[] }
    days[dateKey] = created
    return created
  }

  for (const summary of bossSummaries) {
    bucketOf(summary.dateKey).auto.push(...toAutoRecords([summary], names))
  }
  for (const [dateKey, rows] of groupByDate(enhancements)) {
    bucketOf(dateKey).auto.push(...toEnhancementRecords(rows, names))
  }
  for (const record of incomes) {
    bucketOf(record.earnedOn).manual.push({ kind: 'income', record, characterName: nameOf(record) })
  }
  for (const record of spends) {
    bucketOf(record.spentOn).manual.push({ kind: 'spend', record, characterName: nameOf(record) })
  }

  const byDate: Record<string, DayRecord[]> = {}
  for (const [dateKey, bucket] of Object.entries(days)) {
    const rows = [
      ...bucket.auto,
      ...bucket.manual.sort((left, right) =>
        left.record.recordedAt.localeCompare(right.record.recordedAt),
      ),
    ].filter((entry) => !isEmptySpend(entry))
    if (rows.length > 0) byDate[dateKey] = rows
  }
  return byDate
}

function groupByDate(rows: readonly EnhancementSpending[]): Map<string, EnhancementSpending[]> {
  const byDate = new Map<string, EnhancementSpending[]>()
  for (const row of rows) {
    const bucket = byDate.get(row.dateKey)
    if (bucket === undefined) byDate.set(row.dateKey, [row])
    else bucket.push(row)
  }
  return byDate
}

/**
 * 그날 줄들을 **칸 금액으로** 접는다. 격자가 읽는 표다.
 *
 * 칸에 적힌 수와 그 칸을 눌러 나온 수가 **한 계산에서** 나온다. 전에는 조회 둘이 각자 세고
 * 같기를 테스트가 지켰다.
 */
export function amountsOfDays(byDate: Readonly<Record<string, readonly DayRecord[]>>): CalendarAmounts {
  const amounts: Record<string, CalendarDayAmounts> = {}
  for (const [dateKey, rows] of Object.entries(byDate)) {
    amounts[dateKey] = dayTotalsOf(rows)
  }
  return amounts
}


/**
 * 시트가 고를 수 있는 캐릭터 목록.
 *
 * 추적 캐릭터만 든다. 가계부가 보스 줄의 이름을 붙일 때 쓰는 그 경로 그대로다.
 *
 * 이름을 모르는 캐릭터는 안 든다. `ocid` 는 사용자에게 아무 뜻도 없는 문자열이고 알 수 없음 은
 * 있지도 않은 캐릭터를 목록에 만든다. 캐시는 캐릭터를 한 번이라도 연 뒤에 찬다.
 *
 * 던지지 않는다. 못 읽으면 목록이 비고 그때 고르개에는 캐릭터가 없다.
 */
export async function loadTrackedCharacters(): Promise<
  Array<{ ocid: string; name: string; level: number | null; worldKey: string | null; jobClass: string | null }>
> {
  const ocids = await getTrackedCharacterOcids().catch(() => null)
  if (ocids === null || ocids.length === 0) {
    return []
  }
  const named = await Promise.all(
    ocids.map(async (ocid) => {
      const profile = readCharacterBasic(ocid)?.profile
      return {
        ocid,
        name: profile?.name ?? '',
        // 레벨은 사냥 계산기가 쓴다. 지역을 거르고 레벨 차이 페널티를 낸다. 캐시가 아직
        // 안 따뜻하면 `null` 이고 그때는 페널티 없이 계산하며 시트가 그 사실을 한 줄로 말한다.
        level: profile?.level ?? null,
        // 시트의 캐릭터 드롭다운이 월드 엠블럼을 그린다. 모르면 이름만 선다.
        worldKey: profile?.worldKey ?? null,
        // 헥사 매트릭스 폼이 직업의 코어 목록을 고른다. 모르면 코어를 못 고른다.
        jobClass: profile?.jobClass ?? null,
      }
    }),
  )
  return named.filter((each) => each.name !== '')
}


/** 다음 입력의 시세 기본값. 화면이 `storage/` 를 직접 안 부르게 한 번 감싼다. */
export async function loadLastPointRate(): Promise<number | null> {
  return getLastPointRate().catch(() => null)
}

/** 캐릭터를 고르면 설 마지막 사냥. 그 사냥터 · 아이템이 참조표에 아직 있는지는 시트가 판정한다. */
export async function loadLastHunts(): Promise<LastHunts> {
  return getLastHunts().catch(() => ({}))
}

/** 사냥 계산기 · 핸즈에서 캐릭터를 고르면 넥슨 값과 견줄 친 메소 획득량. */
export async function loadTypedMesoRates(): Promise<TypedMesoRates> {
  return getTypedMesoRates().catch(() => ({}))
}

/** 보내는 캐릭터를 고르면 설 마지막 수입 이전. 받는 캐릭터가 지금 목록에 있는지는 시트가 판정한다. */
export async function loadLastBossIncomeTransfers(): Promise<LastBossIncomeTransfers> {
  return getLastBossIncomeTransfers().catch(() => ({}))
}

/** 던전 타일을 누르면 설 마지막 에픽던전 리워드. 주인 · 단계가 지금 있는지는 시트가 판정한다. */
export async function loadLastEpicDungeonRewards(): Promise<LastEpicDungeonRewards> {
  return getLastEpicDungeonRewards().catch(() => ({}))
}


/**
 * 그날 목록의 손입력 줄. 여기서 고치고 지운다.
 *
 * 수입과 지출은 테이블이 갈려 있어 한 목록에 세우려면 어느 쪽인지를 들고 다녀야 한다. 그
 * 표식이 `kind` 다.
 */
interface ManualDayRecordBase {
  /**
   * 그 기록에 붙은 캐릭터의 이름, 메이플 ID 기록이면 그 ID 의 이름(`메이플ID-da9b2f21`). 없으면 빈 문자열이다.
   *
   * 캐시에 이름이 없으면 빈다. 줄은 그때 항목만 적는다.
   */
  characterName: string
}

export type ManualDayRecord =
  | ({ kind: 'income'; record: IncomeRecord } & ManualDayRecordBase)
  | ({ kind: 'spend'; record: SpendRecord } & ManualDayRecordBase)

/** 펼친 결정석 줄의 타일 하나. 초상·난이도·이름이 여기서 나온다. */
export interface DefeatedBoss {
  /** 보스 key. 타일의 신원이다. */
  bossKey: string
  /** 보이는 보스 이름. 보스 표 이름이고, 표에서 빠진 보스면 적어 둔 이름이다. */
  bossName: string
  difficulty: BossDifficulty
  /** 그 보스의 내 몫 결정석. 통계의 보스별 수익이 읽는다 */
  payoutMeso: number
}

/**
 * 자동 줄이 함께 드는 것. 캐릭터 하나 × 하루 × 종류 하나.
 *
 * 두 종류가 갈라져 있어도 머리는 같다. 누가·얼마·몇. 그 셋으로 줄의 겉모습(`recordCardOf`·
 * `recordMesoOf`)이 나오므로 종류를 안 물어보고 그린다.
 */
interface AutoDayRecordBase {
  ocid: string
  /** 캐시에 없으면 빈 문자열. 그때 줄은 종류 이름만 적는다(`recordCardOf`). */
  characterName: string
  payoutMeso: number
  /** 결정석이면 마리, 판매면 건. */
  count: number
}

/**
 * 결정석 줄. 누르면 그 자리에서 펼쳐진다.
 *
 * `bosses` 는 이 종류에만 있어 판매 줄에서는 보스 타일을 펼 수 없다. 화면이 조건을 잘못 쓰면
 * 컴파일 단계에서 걸린다.
 */
export interface BossCrystalDayRecord extends AutoDayRecordBase {
  kind: 'bossCrystal'
  /** 그날 잡은 보스. 비어 있지 않다. 이 줄이 서는 조건이다. */
  bosses: readonly DefeatedBoss[]
}

/** 아이템 판매 줄. 누르면 그 자리에서 판 아이템을 편다. */
export interface DropSaleDayRecord extends AutoDayRecordBase {
  kind: 'dropSale'
  /** 판 아이템. 금액이 큰 순이고 같으면 이름 순이다. **비어 있지 않다.** 이 줄이 서는 조건이다 */
  items: readonly SoldItem[]
}

/**
 * 펼친 판매 줄의 한 칸. 드롭 기록 한 행이라 같은 아이템을 둘 팔았으면 두 칸이다(사용자 지정).
 *
 * 수량을 안 든다. 드롭 시트가 행마다 수량 1 을 쓴다.
 */
export interface SoldItem {
  /** 그림을 찾는 열쇠. 드롭 아이템 표에 없으면 `null` 이고 그림 없이 이름부터 선다 */
  itemKey: string | null
  /** 아이템 key 로 찾은 표 이름. 없으면 기록에 적어 둔 이름이다 */
  itemName: string
  /** 분배 후 금액. 줄의 합계에 더한 값과 같다 */
  payoutMeso: number
}

/**
 * 강화 사용 내역 줄. **캐릭터 하나 × 분류 하나**다.
 *
 * 넷을 안 묶는다(사용자 지정). 큐브·스타포스·잠재능력·에디셔널 잠재능력은 비용이 서는 방식이
 * 아예 달라, 묶으면 그날 무엇에 썼는지가 한 숫자에 가려진다.
 *
 * **자동 줄인데 지출이다.** 앞의 둘과 갈리는 자리가 이것뿐이고, `dayTotalsOf` 와 화면의 아이콘이
 * 그 하나를 안다.
 *
 * 강화 응답은 이름만 주지만, 합계 줄은 그날 그 이름이었던 캐릭터(ocid)에 붙어 있다. 그래서 이름을 바꾼 캐릭터의 줄도 한
 * 캐릭터로 묶인다.
 */
export interface EnhancementDayRecord {
  kind: 'enhancement'
  /** 분류 key. 캐릭터와 함께 이 줄의 신원이다. 제목에 적는 글자는 분류 표에서 찾는다 */
  category: EnhancementCategory
  ocid: string
  /** 그 캐릭터의 지금 이름. 모르면 그날의 이름이다 */
  characterName: string
  /** 그날 쓴 메소. 스타포스는 MVP 할인을 붙인 값이다 */
  payoutMeso: number
  /** 강화 횟수 */
  count: number
  /** 무엇을 강화했나. **비어 있지 않다.** 이 줄이 서는 조건이다 */
  items: readonly EnhancedItem[]
}

/** 펼친 강화 줄의 한 칸. 장비 하나가 그날 먹은 메소다. */
export interface EnhancedItem {
  /** 이 칸의 합계 줄 id. 보정을 이 줄에 적는다 */
  totalId: string
  /** 이름으로 장비 표에서 찾은 장비 key. 표에 없는 장비면 `null` 이다 */
  itemKey: string | null
  /** 넥슨이 준 장비 이름. 띄어쓰기가 살아 있다. 장비 표 이름은 붙여 써서 이 글자를 보인다. 칸을 이 글자로 묶는다 */
  targetItem: string
  count: number
  /** 지출. 보정했으면 보정한 금액이다 */
  costMeso: number
  /** 앱이 매긴 금액(MVP 할인을 붙인 값). 보정 시트의 `API 금액` 과 펼친 칸의 취소선이 보인다 */
  apiCostMeso: number
  /** 사용자가 보정한 칸인가. 0 으로 보정한 칸도 참이다 */
  corrected: boolean
  /** 스타포스의 그날 첫 성과 끝 성. 다른 분류와 다시 받기 전의 옛 줄은 `null` */
  fromStar: number | null
  toStar: number | null
}

/**
 * 그날 목록의 자동 줄. 원천이 밖에 있어 여기서 못 고친다.
 *
 * 갈라 두는 것은 출처가 다르기 때문이고(`boss_profit_entries` · `boss_drops` ·
 * `enhancement_totals`) 합치면 미입력 n 을 걸 자리가 없어진다. 갈라 둔 덕에 누르면 하는 일도
 * 갈린다. 결정석은 펼치고 판매는 저쪽으로 가고 강화는 아무 데도 안 간다.
 */
export type AutoDayRecord = BossCrystalDayRecord | DropSaleDayRecord | EnhancementDayRecord

/**
 * 그날 목록의 한 줄. 갈리는 기준은 테이블이다. `cashbook_entries` 에서 온 줄이면
 * 손입력이고, 그것이 곧 여기서 고칠 수 있는가 의 답이다.
 */
export type DayRecord = ManualDayRecord | AutoDayRecord

/** 이 줄을 여기서 고칠 수 있나. */
export function isManualRecord(entry: DayRecord): entry is ManualDayRecord {
  return entry.kind === 'income' || entry.kind === 'spend'
}

/**
 * 목록의 `key`. 손입력은 행의 `id`(자연키가 없어 만든 신원), 자동 줄은 **종류 + 캐릭터**다.
 * 하루에 그 조합이 하나뿐이라 그것이 곧 신원이다.
 */
export function rowKeyOf(entry: DayRecord): string {
  if (isManualRecord(entry)) return entry.record.id
  // 강화 줄은 하루에 캐릭터 하나가 분류마다 한 줄이라 그 둘이 신원이다.
  return entry.kind === 'enhancement' ? `${entry.kind}:${entry.category}:${entry.ocid}` : `${entry.kind}:${entry.ocid}`
}

/**
 * 한 푼도 안 쓴 지출 줄인가. **그런 줄은 목록에 안 세운다**(사용자 지정).
 *
 * 실제로 생긴다. 120 이하 장비의 큐브는 감정비용이 없고(통찰력 100 가정) 강화권을 쓴 스타포스도
 * 메소가 안 든다. 그런 날은 `낟넘 · 큐브 9회 −0` 같은 줄이 서는데 읽을 것이 없다.
 *
 * 수익 줄은 안 본다. 결정석 0 원이어도 그날 무엇을 잡았는지가 그 줄에 있다.
 */
function isEmptySpend(entry: DayRecord): boolean {
  if (entry.kind === 'enhancement') {
    // 0 으로 보정한 칸이 있는 줄은 남긴다. 숨기면 가계부에서 뺀 장비를 되돌릴 자리가 없다.
    return entry.payoutMeso === 0 && !entry.items.some((item) => item.corrected)
  }
  if (entry.kind === 'spend') {
    // 헥사 기록은 0 이어도 선다. 교환 불가 조각이 더 많은 기록도 레벨을 옮겨서 고치거나 지울 길이 있어야 한다.
    if (entry.record.category === 'hexa_matrix') return false
    return spendMesoOf(entry.record) === 0 && (entry.record.cashAmount ?? 0) === 0
  }
  return false
}

/**
 * 강화 합계를 **캐릭터(ocid) · 분류마다 한 줄**로 접는다. 하루 수백 건이라 안 접으면 목록이 그것만으로 찬다.
 *
 * 펼친 장비 칸은 넥슨이 준 장비 이름으로 묶는다. 합계 표가 한 줄을 이 이름으로 가린다.
 */
function toEnhancementRecords(
  rows: readonly EnhancementSpending[],
  names: ReadonlyMap<string, string>,
): EnhancementDayRecord[] {
  const groups = new Map<string, { record: EnhancementDayRecord; items: Map<string, EnhancedItem> }>()
  for (const row of rows) {
    const key = `${row.category}|${row.ocid}`
    let group = groups.get(key)
    if (group === undefined) {
      group = {
        record: {
          kind: 'enhancement',
          category: row.category,
          ocid: row.ocid,
          characterName: names.get(row.ocid) ?? row.characterName ?? '',
          payoutMeso: 0,
          count: 0,
          items: [],
        },
        items: new Map(),
      }
      groups.set(key, group)
    }
    group.record.count += row.attempts
    group.record.payoutMeso += row.costMeso

    const item = group.items.get(row.targetItem) ?? {
      totalId: row.totalId,
      itemKey: row.itemKey,
      targetItem: row.targetItem,
      count: 0,
      costMeso: 0,
      apiCostMeso: 0,
      corrected: false,
      fromStar: row.fromStar,
      toStar: row.toStar,
    }
    item.count += row.attempts
    item.costMeso += row.costMeso
    item.apiCostMeso += row.apiCostMeso
    item.corrected ||= row.corrected
    group.items.set(row.targetItem, item)
  }

  return [...groups.values()]
    .map(({ record, items }) => ({
      ...record,
      // 큰 금액이 위다. 펼쳐서 보는 이유가 **어디에 썼나** 라서 이름순이면 그 답이 안 보인다.
      // 값이 같으면 건수로, 그것도 같으면 이름으로 가른다(순서가 흔들리면 안 된다).
      // 펼친 줄도 같다. 한 푼도 안 쓴 장비는 안 세운다. 0 으로 보정한 장비는 되돌릴 자리가 있어야 해서 세운다.
      items: [...items.values()]
        .filter((item) => item.costMeso > 0 || item.corrected)
        .sort(
        (left, right) =>
          right.costMeso - left.costMeso ||
          right.count - left.count ||
          left.targetItem.localeCompare(right.targetItem),
        ),
    }))
    // 캐릭터로 먼저 모으고 그 안에서 큰 금액이 위다. 분류를 고정 순서로 두면 그날 제일 많이 쓴
    // 것이 목록 가운데에 숨는다.
    .sort(
      (left, right) =>
        left.characterName.localeCompare(right.characterName) ||
        right.payoutMeso - left.payoutMeso ||
        // key 가 아니라 보이는 글자 순서다. key 로 가르면 전과 달리 큐브가 스타포스 앞에 선다.
        enhancementCategoryNameOf(left.category).localeCompare(enhancementCategoryNameOf(right.category)),
    )
}

/**
 * `ocid` → 캐릭터 이름. 줄에 이름은 여기서만 붙인다.
 *
 * 자동 줄(보스)과 손입력 줄이 같은 표를 쓴다. 갈라 두면 같은 캐릭터가 한 목록 안에서 다르게
 * 불릴 수 있다.
 *
 * 출처는 지워지지 않는 스냅샷이다.
 *
 * 못 찾은 `ocid` 는 표에 안 든다. 부르는 쪽이 그때 빈 문자열을 쓴다. `ocid` 는 사용자에게 아무
 * 뜻도 없는 문자열이라 그것을 적을 바에 이름을 안 적는다.
 */
export async function namesByOcid(ocids: readonly string[]): Promise<Map<string, string>> {
  const profiles = await resolveDisplayProfiles(ocids).catch(() => new Map())
  return new Map([...profiles].map(([ocid, profile]) => [ocid, profile.name]))
}

/** 요약을 줄로. 이름은 부르는 쪽이 이미 찾아 둔 표에서 온다(캘린더 칸은 이름이 필요 없다). */
function toAutoRecords(
  summaries: BossDaySummary[],
  names: Map<string, string>,
): AutoDayRecord[] {
  const rows: AutoDayRecord[] = []
  for (const summary of summaries) {
    const characterName = names.get(summary.ocid) ?? ''
    if (summary.bossCount > 0) {
      rows.push({
        kind: 'bossCrystal',
        ocid: summary.ocid,
        characterName,
        payoutMeso: summary.crystalMeso,
        count: summary.bossCount,
        /**
         * 보스 표 차례다. 앱에서 보스 무리가 서는 네 자리가 한 순서를 쓴다.
         *
         * 비교자가 완전 결정적이라 `getDatedBossProfitRecords` 의 조회 순서에 안 기댄다. 그
         * SELECT 에는 `ORDER BY` 가 없다.
         */
        bosses: [...summary.bosses].sort((a, b) =>
          compareBossOrder({ boss: a.bossKey, difficulty: a.difficulty }, { boss: b.bossKey, difficulty: b.difficulty }),
        ),
      })
    }
    /**
     * 판 것이 하나라도 있어야 줄이 선다. 가계부는 돈이 오간 기록을 세는 자리라, 아직 값이 없는
     * 건이 0원으로 서면 그날의 목록이 그만큼 헐거워진다.
     */
    if (summary.dropCount > 0) {
      rows.push({
        kind: 'dropSale',
        ocid: summary.ocid,
        characterName,
        payoutMeso: summary.dropMeso,
        count: summary.dropCount,
        // 큰 금액이 위다. 펼쳐서 보는 이유가 무엇을 얼마에 팔았나 라서다. 같으면 이름으로 가른다(순서가 흔들리면 안 된다).
        items: [...summary.soldItems].sort(
          (left, right) => right.payoutMeso - left.payoutMeso || left.itemName.localeCompare(right.itemName),
        ),
      })
    }
  }
  return rows
}

/** 원천 표의 줄은 손입력 분류가 아니라 제목을 앱이 든다. */
const AUTO_TITLES: Record<AutoDayRecord['kind'], string> = {
  bossCrystal: '보스 결정석',
  dropSale: '보스 드롭 판매',
  enhancement: '강화',
}

/** 자동 줄의 종류 이름(`보스 드롭 판매` 등). 거래 내역이 드롭 줄과 상세 시트 머리에 같은 이름을 쓴다. */
export function autoRecordTitleOf(kind: AutoDayRecord['kind']): string {
  return AUTO_TITLES[kind]
}

/** 하루 목록 카드의 두 줄. 둘째 줄이 없으면 `null` 이다. */
export interface RecordCard {
  title: string
  detail: string | null
}

/** 천 단위 쉼표를 찍은 수량과 단위. `toLocaleString` 에 옵션을 안 주는 것은 Hermes 의 Intl 편차 때문이다. */
function quantityText(quantity: number, unit: string | undefined): string {
  return `${quantity.toLocaleString()}${unit ?? ''}`
}

/** 빈 조각을 뺀 나머지를 한 칸씩 띄워 잇는다. 다 비면 `null` 이다. */
function joined(parts: ReadonlyArray<string | null | undefined>, separator = ' '): string | null {
  const kept = parts.filter((part): part is string => part !== null && part !== undefined && part !== '')
  return kept.length === 0 ? null : kept.join(separator)
}

/** 아이템 구매 · 판매 줄의 이름. 고른 아이템은 아이템 표의 이름이고, 특수스킬 반지는 이름 뒤에 레벨이 붙는다. */
function tradedItemName(record: { item: string | null; itemKey: string | null; ringLevel?: number }): string | null {
  const name = recordedItemNameOf(record.item, record.itemKey)
  return name === null ? null : withRingLevel(name, record.ringLevel)
}

/** 종류 단위의 수량. 장비처럼 단위가 없는 종류는 수량이 없다. */
function tradedItemQuantity(kind: ItemKindKey | null, quantity: number | null): string | null {
  return kind !== null && countsQuantity(kind) && quantity !== null ? quantityText(quantity, itemKindUnitOf(kind)) : null
}

/** 사냥 기록에서 바로 판 조각이나 코어 하나 */
export interface HuntSale {
  /** 코어의 아이템 줄 id. 조각은 `null` 이다 */
  readonly itemId: string | null
  readonly name: string
  readonly quantity: number
  /** 개당 가격 */
  readonly price: number
}

/** 사냥 기록에서 바로 판 것. 사냥 폼의 칸 차례대로 조각 다음에 코어가 낮은 지역부터 선다. 가격을 비워 보관한 것은 빠진다. */
export function huntSalesOf(record: IncomeRecord): HuntSale[] {
  const { hunt } = record
  if (hunt === null) return []
  const sales: HuntSale[] = sortHuntCores(hunt.cores ?? []).flatMap((core) =>
    core.price === null
      ? []
      : [
          {
            itemId: core.itemId,
            name: findHuntCore(core.itemId)?.name ?? cashbookCategoryOf('income', 'hunt_loot_sale')?.name ?? core.itemId,
            quantity: core.quantity,
            price: core.price,
          },
        ],
  )
  if (hunt.fragmentPrice === null || hunt.fragments <= 0) return sales
  const name = cashbookCategoryOf('income', 'sol_erda_fragment')?.name ?? '솔 에르다 조각'
  return [{ itemId: null, name, quantity: hunt.fragments, price: hunt.fragmentPrice }, ...sales]
}

/** 사냥에서 바로 판 것의 이름과 개수. 판 것이 없으면 `null` 이다. */
function huntSaleText(record: IncomeRecord): string | null {
  const sold = joined(
    huntSalesOf(record).map((sale) => `${sale.name} ${quantityText(sale.quantity, '개')}`),
    ' · ',
  )
  return sold === null ? null : `${sold} 판매`
}

/** 기타는 한 건을 적는 일이 대부분이라 2 이상일 때만 수량을 붙인다. */
function etcQuantity(quantity: number | null, unit: string | undefined): string | null {
  return quantity !== null && quantity > 1 ? quantityText(quantity, unit) : null
}

/** 강화 전후 레벨(`7 → 10`). 둘 중 하나라도 없으면 `null` 이다. */
function levelsText(record: SpendRecord): string | null {
  return record.levelFrom === null || record.levelTo === null ? null : `${record.levelFrom} → ${record.levelTo}`
}

/** 펼친 칸의 이름과 둘째 줄. 기록 줄의 둘째 줄은 대개 이 둘을 한 칸 띄워 이은 것이다. */
type TileParts = readonly [name: string | null, detail: string | null]

function incomeParts(record: IncomeRecord): TileParts {
  const category = cashbookCategoryOf('income', record.category)
  switch (record.category) {
    case 'hunting': {
      // 핸즈는 소재가 아니라 쓴 시간이다. 계산기 전 기록은 소재 수를 몰라 1소재다. 통계의 소재 합과 같은 셈이다.
      const done =
        record.hunt?.mode === 'hands' ? `핸즈 ${record.hunt.hours.toLocaleString()}시간` : quantityText(record.hunt?.sojae ?? 1, category?.unit)
      const ground = record.itemKey === null ? null : findHuntingGround(record.itemKey)
      return [ground?.ground.name ?? null, joined([done, huntSaleText(record)], ', ')]
    }
    case 'sol_erda_fragment':
      return [category?.name ?? null, record.quantity === null ? null : `${quantityText(record.quantity, category?.unit)} 판매`]
    case 'hunt_loot_sale':
      return [findHuntLoot(record.itemKey)?.name ?? null, record.quantity === null ? null : `${quantityText(record.quantity, '개')} 판매`]
    case 'item_sale':
      return [tradedItemName(record), tradedItemQuantity(record.itemKind ?? 'equipment', record.quantity)]
    case 'etc':
      return [record.item, etcQuantity(record.quantity, category?.unit)]
  }
}

function incomeCard(record: IncomeRecord): RecordCard {
  const category = cashbookCategoryOf('income', record.category)
  const title = category?.cardTitle ?? record.category
  const [name, detail] = incomeParts(record)
  switch (record.category) {
    // 제목이 이미 `사냥` 이라 줄에는 사냥터를 적지 않는다. 사냥터는 펼친 칸에서 기록을 가르는 이름이다.
    case 'hunting':
      return { title, detail }
    // 줄은 제목이 `사냥` 이라 무엇을 팔았는지를 둘째 줄이 말한다. 판 것의 이름을 모르면 분류 이름을 적는다.
    case 'sol_erda_fragment':
      return { title, detail: detail === null ? null : joined([name ?? title, detail]) }
    case 'hunt_loot_sale':
      return { title, detail: joined([name ?? category?.name ?? title, detail]) }
    default:
      return { title, detail: joined([name, detail]) }
  }
}

/** 지출 목록에서 고른 기록의 묶음 카드 제목 · 항목 이름 · 수량. 에픽던전 추가 리워드는 형태마다의 단계가 이름이다. */
function listedSpendOf(record: SpendRecord): { groupTitle: string | null; name: string | null; quantity: string | null } {
  const reward = findSpendRewardChoice(record.category, record.formItemKeys)
  if (reward !== null) {
    const group = reward.choice.items[0]?.group
    return {
      groupTitle: group === undefined ? null : spendGroupCardTitleOf(group),
      name: buildSpendRewardName(reward.choice, reward.tierByForm),
      quantity: null,
    }
  }
  const chosen = findSpendChoice(record.category, record.itemKey)
  if (chosen === null) return { groupTitle: null, name: record.item, quantity: null }
  return {
    groupTitle: spendGroupCardTitleOf(chosen.item.group),
    name: chosen.item.name,
    quantity: record.quantity === null ? null : quantityText(record.quantity, chosen.item.unit),
  }
}

function spendParts(record: SpendRecord): TileParts {
  switch (record.category) {
    case 'symbol': {
      const found = findSymbol(record.itemKey)
      return found === null ? [record.item, null] : [found.symbol.name, levelsText(record)]
    }
    case 'hexa_matrix':
      return hexaParts(record)
    case 'item_purchase':
      return [tradedItemName(record), tradedItemQuantity(record.itemKind ?? 'equipment', record.quantity)]
    case 'etc':
      return [record.item, etcQuantity(record.quantity, cashbookCategoryOf('spend', 'etc')?.unit)]
    default: {
      const listed = listedSpendOf(record)
      return [listed.name, listed.quantity]
    }
  }
}

function spendCard(record: SpendRecord): RecordCard {
  const categoryTitle = cashbookCategoryOf('spend', record.category)?.cardTitle ?? record.category
  switch (record.category) {
    case 'symbol':
    case 'hexa_matrix':
    case 'item_purchase':
    case 'etc':
      return { title: categoryTitle, detail: joined(spendParts(record)) }
    default: {
      const listed = listedSpendOf(record)
      const title = listed.groupTitle ?? categoryTitle
      // 항목 이름이 제목과 같으면(몬스터 파크) 수량만 적는다. 같은 글자가 두 줄에 서지 않게.
      return { title, detail: joined([listed.name === title ? null : listed.name, listed.quantity]) }
    }
  }
}

/** 헥사 기록의 이름(코어의 첫 스킬이나 스탯)과 레벨. */
function hexaParts(record: SpendRecord): TileParts {
  const target = hexaTargetOf(record.itemKey, record.hexa?.activation != null)
  return [target?.name ?? record.item, levelsText(record)]
}

/**
 * 합친 줄을 펼친 칸의 두 줄. 기록 줄의 둘째 줄을 이름과 레벨 · 수량으로 나눈 것이라 두 곳이 같은 조각을 쓴다.
 * 이름을 모르면 분류 이름이다. 칸에는 분류를 말하는 제목이 없어 이름 자리가 비면 무엇을 적은 기록인지 알 수 없다.
 */
export function recordTileOf(entry: ManualDayRecord): RecordCard {
  const [name, detail] = entry.kind === 'income' ? incomeParts(entry.record) : spendParts(entry.record)
  return { title: name ?? cashbookCategoryOf(entry.kind, entry.record.category)?.name ?? entry.record.category, detail }
}

/** 거래 내역 줄의 윗줄. 아이템 이름과 개수를 갈라 든다. 이름이 길면 이름만 줄이고 개수는 남기기 때문이다. */
export interface TradeLine {
  name: string
  /** 종류 단위의 개수(`3,000개`). 장비처럼 단위가 없는 종류는 `null` */
  quantity: string | null
  /** 아이템 검색이 찾는 이름인가. 지출 목록에서 고른 항목의 이름은 찾지 않는다 */
  searchable: boolean
}

/**
 * 아이템을 사고판 기록의 윗줄. 이름 · 단위는 하루 목록 줄과 같은 표에서 찾는다. 거래가 아닌 기록(기타 · 심볼 · 헥사)은
 * `null` 이다. 사냥은 기록 하나에 판 것이 여럿일 수 있어 `huntSalesOf` 가 낸다.
 */
export function tradeLineOf(entry: ManualDayRecord): TradeLine | null {
  if (entry.kind === 'income') {
    const record = entry.record
    const category = cashbookCategoryOf('income', record.category)
    switch (record.category) {
      case 'item_sale':
        return {
          name: tradedItemName(record) ?? category?.name ?? record.category,
          quantity: tradedItemQuantity(record.itemKind ?? 'equipment', record.quantity),
          searchable: true,
        }
      case 'sol_erda_fragment':
        return {
          name: category?.name ?? record.category,
          quantity: record.quantity === null ? null : quantityText(record.quantity, category?.unit),
          searchable: true,
        }
      case 'hunt_loot_sale':
        return {
          name: findHuntLoot(record.itemKey)?.name ?? category?.name ?? record.category,
          quantity: record.quantity === null ? null : quantityText(record.quantity, '개'),
          searchable: true,
        }
      case 'hunting':
      case 'etc':
        return null
    }
  }
  const record = entry.record
  switch (record.category) {
    case 'item_purchase':
      return {
        name: tradedItemName(record) ?? cashbookCategoryOf('spend', record.category)?.name ?? record.category,
        quantity: tradedItemQuantity(record.itemKind ?? 'equipment', record.quantity),
        searchable: true,
      }
    case 'scroll':
    case 'buff':
    case 'event_bm':
    case 'content': {
      const reward = findSpendRewardChoice(record.category, record.formItemKeys)
      if (reward !== null) {
        const name = buildSpendRewardName(reward.choice, reward.tierByForm) ?? cashbookCategoryOf('spend', record.category)?.name
        return { name: name ?? record.category, quantity: null, searchable: false }
      }
      const chosen = findSpendChoice(record.category, record.itemKey)
      return {
        name: chosen?.item.name ?? record.item ?? cashbookCategoryOf('spend', record.category)?.name ?? record.category,
        quantity: chosen === null || record.quantity === null ? null : quantityText(record.quantity, chosen.item.unit),
        searchable: false,
      }
    }
    default:
      return null
  }
}

/** 판 드롭의 개수. 드롭은 늘 하나이고, 장비가 아니면 `1개` 다. */
export function dropTradeQuantityOf(kind: ItemKindKey): string | null {
  return tradedItemQuantity(kind, 1)
}

function autoDetail(entry: AutoDayRecord): string {
  if (entry.kind === 'bossCrystal') return `${entry.count}마리`
  if (entry.kind === 'dropSale') return `${entry.count}건`
  return `${enhancementCategoryNameOf(entry.category)} ${entry.count}회`
}

/**
 * 하루 목록 카드의 두 줄(ADR 이 분류마다의 규칙을 든다). 이름 · 카드 제목 · 단위는 서버 표에서 찾으므로, 관리 화면에서
 * 고치면 옛 기록도 새 글자로 선다. key 로 못 찾으면 적어 둔 이름, 그것도 없으면 분류 제목이다.
 *
 * 첫 줄 앞에는 캐릭터 이름이, 메이플 ID 기록이면 그 ID 의 이름이 붙는다. 이름을 모르는 줄은 제목만 선다.
 */
export function recordCardOf(entry: DayRecord): RecordCard {
  const card = isManualRecord(entry)
    ? entry.kind === 'income'
      ? incomeCard(entry.record)
      : spendCard(entry.record)
    : { title: AUTO_TITLES[entry.kind], detail: autoDetail(entry) }
  return entry.characterName === '' ? card : { ...card, title: `${entry.characterName} · ${card.title}` }
}

/** 줄의 메소 축 금액. 캐시는 환산을 안 하므로 0 이다. */
export function recordMesoOf(entry: DayRecord): number {
  if (!isManualRecord(entry)) return entry.payoutMeso
  return entry.kind === 'income' ? incomeMesoOf(entry.record) : spendMesoOf(entry.record)
}

/**
 * 그날 상세의 합계 두 줄. 그날 줄들에서 바로 낸다.
 *
 * 칸 금액 표(`loadCalendarAmounts`)를 안 본다. 그 표는 지금 격자가 덮는 범위 것이고 고른 날은
 * 기간을 옮겨도 안 바뀌므로, 표를 보면 그 날이 범위 밖으로 나가는 순간 상세가 통째로 사라진다.
 * 그 날 기록이 없다 와 그 날이 범위 밖이다 가 같은 `undefined` 로 말해진다.
 *
 * 두 길은 같은 수를 낸다. 수입 = 손입력 + 결정석 + 판매, 지출 = `spendMesoOf`. 그 등식을
 * `records.spec` 이 붙들고 있다. 깨지면 칸에 적힌 수와 그 칸을 눌러 나온 수가 갈린다.
 *
 * 캐시로 낸 지출은 0 을 더한다. 환산을 안 하므로 메소 축에 얹을 값이 없고, 그 사실은 그 줄이
 * 원 으로 적히는 것으로 말한다.
 */
export function dayTotalsOf(entries: readonly DayRecord[]): CalendarDayAmounts {
  let incomeMeso = 0
  let expenseMeso = 0
  for (const entry of entries) {
    // 지출은 둘이다. 손입력과 강화 사용 내역. 나머지 자동 줄은 언제나 수익이다.
    if (entry.kind === 'spend' || entry.kind === 'enhancement') {
      expenseMeso += recordMesoOf(entry)
      continue
    }
    incomeMeso += recordMesoOf(entry)
  }
  return { incomeMeso, expenseMeso }
}

/**
 * 캐시로 낸(번) 줄만 갖는 값. 그 줄은 메소가 아니라 원으로 적힌다.
 *
 * 수입도 같다. 이벤트 보상이 캐시로 들어오는 자리가 있고, 환산을 안 하는 것도 지출과 같은
 * 이유다.
 */
export function recordCashOf(entry: DayRecord): number | null {
  if (entry.kind === 'spend') return entry.record.cashAmount
  return entry.kind === 'income' ? entry.record.cashAmount : null
}

/**
 * 한 캐릭터가 그 날 쓸 수 있는 솔 에르다 조각. 그 날과 뒤 모든 날의 남은 개수 가운데 가장 작은 값이고, 정산 폼이 쓴다.
 *
 * 못 읽으면 `null` 이다. 0 으로 읽으면 보관이 있는데도 정산 폼이 없다고 적는다.
 *
 * @param excludeRecordId 수정 중인 정산 기록. 그 기록이 판 개수를 빼야 상한이 자기 몫을 포함한다.
 */
export function loadFragmentStorage(
  ocid: string,
  dateKey: string,
  excludeRecordId: string | undefined,
): Promise<number | null> {
  return withSqliteFallback<number | null>(getFragmentStorage(ocid, dateKey, excludeRecordId), null)
}

/**
 * 한 캐릭터가 그 날 팔 수 있는 어센틱코어. 조각 보관과 같은 셈이고 코어의 아이템 줄 id 별이다. 못 읽으면 `null` 이다.
 *
 * @param excludeRecordId 수정 중인 판매 기록
 */
export function loadHuntCoreStorage(
  ocid: string,
  dateKey: string,
  excludeRecordId: string | undefined,
): Promise<Readonly<Record<string, number>> | null> {
  return withSqliteFallback<Readonly<Record<string, number>> | null>(getHuntCoreStorage(ocid, dateKey, excludeRecordId), null)
}

/**
 * 헥사 강화가 보관 조각을 가져올 캐릭터의 차례를 내는 함수. 강화한 캐릭터가 먼저이고, 그다음은 같은 메이플 ID · 같은
 * 월드의 추적 캐릭터를 캐릭터 관리 순서로 둔다. 월드는 캐릭터 기본 정보 캐시에서 읽는다.
 */
export async function loadHexaCandidatesOf(): Promise<(ocid: string) => string[]> {
  const [trackedOcids, sightings] = await Promise.all([getTrackedCharacterOcids(), getCharacterAccountSightings()])
  return (ocid) =>
    hexaStorageCandidates({
      ocid,
      trackedOcids: trackedOcids ?? [],
      accountOf: (each) => accountOfOcid(sightings, each),
      worldOf: (each) => readCharacterBasic(each)?.profile?.worldKey ?? null,
    })
}

/** 헥사 강화가 기타 조각을 가져올 메이플 ID · 월드를 내는 함수. 월드는 캐릭터 기본 정보 캐시에서 읽는다. */
export async function loadHexaOwnerOf(): Promise<(ocid: string) => { accountId: string; worldKey: string } | null> {
  const sightings = await getCharacterAccountSightings()
  return (ocid) => {
    const accountId = accountOfOcid(sightings, ocid)
    const worldKey = readCharacterBasic(ocid)?.profile?.worldKey ?? null
    return accountId === null || worldKey === null ? null : { accountId, worldKey }
  }
}

/**
 * 헥사 강화가 가져올 보관. 강화한 캐릭터의 메이플 ID · 월드의 기타 조각과, 그 날 쓸 수 있는 캐릭터별 사냥 조각이다. 사냥
 * 조각의 차례는 `loadHexaCandidatesOf` 다.
 *
 * 한 자리라도 못 읽으면 `null` 이다. 못 읽은 캐릭터를 건너뛰면 차례가 뒤 캐릭터로 밀려 다른 보관이 빠진다.
 *
 * @param exclude 수정 중인 헥사 기록, 또는 같은 코어로 합칠 헥사 기록 여럿. 그 기록이 가져간 몫을 보관에 되돌려야 다시 배분할
 * 수 있다.
 */
export async function loadHexaStorages(
  ocid: string,
  dateKey: string,
  exclude: string | readonly string[] | undefined,
): Promise<HexaStorages | null> {
  try {
    const [candidatesOf, ownerOf] = await Promise.all([loadHexaCandidatesOf(), loadHexaOwnerOf()])
    const owner = ownerOf(ocid)
    const [other, hunts] = await Promise.all([
      owner === null
        ? null
        : getOtherFragmentStorage(owner.accountId, owner.worldKey, exclude).then((stored) => ({ ...owner, stored })),
      Promise.all(
        candidatesOf(ocid).map(async (each) => ({
          ocid: each,
          stored: await getFragmentStorage(each, dateKey, exclude),
        })),
      ),
    ])
    return { other, hunts }
  } catch {
    return null
  }
}

/** 새 헥사 폼의 두 체크. 못 읽으면 둘 다 꺼진 상태다. */
export function loadHexaStorageChecks(): Promise<HexaStorageChecks> {
  return getHexaStorageChecks().catch(() => DEFAULT_HEXA_STORAGE_CHECKS)
}

/**
 * 그날 그 캐릭터 · 그 코어의 다른 헥사 스킬 기록과 합친 셈. 보관은 묶인 기록이 가져간 몫을 모두 되돌려 읽는다. 합칠 기록이
 * 없거나 다시 셀 수 없으면 `null` 이고, 그때는 따로 저장한다.
 *
 * @param saved 고치기인가. 새 기록은 표에 없어 남는 기록이 될 수 없다
 */
async function hexaMergeOf(record: SpendRecord, saved: boolean): Promise<HexaMergePlan | null> {
  if (!isMergeableHexaSkill(record)) return null
  const others = (await getSpendRecordsBetween(record.spentOn, record.spentOn)).filter(
    (each) => each.id !== record.id && isSameHexaCoreDay(each, record),
  )
  if (others.length === 0) return null
  const storages =
    record.hexa?.useStorage === true && record.ocid !== null
      ? await loadHexaStorages(record.ocid, record.spentOn, [record.id, ...others.map((each) => each.id)])
      : null
  return hexaMergePlan({ record, others, storages, saved })
}

/**
 * 고치기. `recordedAt` 은 안 바뀐다. 시세를 기억하는 순서는 넣을 때와 같다. 성공한 뒤에만. 그날 같은 코어의 헥사 스킬 기록과
 * 겹치면 먼저 적은 기록 하나로 합친다.
 */
export async function editSpend(edited: SpendRecord): Promise<void> {
  const record = withMesoMarketFee(edited)
  const merge = await hexaMergeOf(record, true)
  await runManualSave(SAVE_ROUTES.cashbookEdit, async (session) => {
    if (merge === null) await updateSpendRecord(record, session)
    else await mergeSpendRecords(merge.keep, merge.removeIds, session)
    await quietly(() => rememberAfterEdit(merge?.keep ?? record, session))
  })
  const pointRate = record.pointPer100mMeso
  if (pointRate !== null) await quietly(() => setLastPointRate(pointRate))
}

/** 사냥 기록을 고쳐 조각이 모자라면 헥사 강화를 옮길 곳. 강화할 때 가져오는 차례와 같다. */
async function loadHexaSources(): Promise<HexaSources> {
  const [candidatesOf, ownerOf] = await Promise.all([loadHexaCandidatesOf(), loadHexaOwnerOf()])
  return { candidatesOf, ownerOf }
}

/** 사냥 기록만 옮길 곳을 넘긴다. 정산은 폼이 쓸 수 있는 개수까지만 받아, 모자라면 그 저장만 실패한다. */
async function sourcesFor(record: IncomeRecord): Promise<HexaSources | undefined> {
  return record.category === 'hunting' ? loadHexaSources() : undefined
}

export async function editIncome(record: IncomeRecord): Promise<void> {
  const sources = await sourcesFor(record)
  await runManualSave(SAVE_ROUTES.cashbookEdit, (session) => updateIncomeRecord(record, sources, session))
}

/**
 * 수정으로 연 사냥 기록의 조각을 이보다 적게 저장할 수 없는 개수. 정산 · 헥사 강화가 가져간 몫이다. 못 읽으면 0 이고,
 * 그때는 저장이 막히는지를 본다.
 */
export function loadHuntFragmentFloor(record: IncomeRecord): Promise<number> {
  return loadHexaSources()
    .then((sources) => getHuntFragmentFloor(record, sources))
    .catch(() => 0)
}

/** 수정으로 연 사냥 기록의 코어를 이보다 적게 저장할 수 없는 개수. 이미 판 몫이고 코어의 아이템 줄 id 별이다. 못 읽으면 빈 값이다. */
export function loadHuntCoreFloors(record: IncomeRecord): Promise<Readonly<Record<string, number>>> {
  return getHuntCoreFloors(record).catch(() => ({}))
}

/** 조각 장부가 모자라 저장이 막혔는가. 다시 저장해도 같아서 화면이 다른 실패와 문구를 가른다. */
export function isFragmentShortage(error: unknown): boolean {
  return error instanceof FragmentShortageError
}

/** 코어 장부가 모자라 저장이 막혔는가. 조각도 모자라면 조각의 에러가 먼저 온다. */
export function isCoreShortage(error: unknown): boolean {
  return error instanceof CoreShortageError
}

/** 지우기. 종류마다 어느 테이블인지를 안다. 손입력만 받는다. */
export async function removeRecord(entry: ManualDayRecord): Promise<void> {
  if (entry.kind === 'spend') {
    const record = entry.record
    // 가장 최근 기록이었는지는 지우기 전에만 알 수 있다.
    let latestId: string | null = null
    await quietly(async () => {
      latestId = await latestLevelRecordId(record)
    })
    await runManualSave(SAVE_ROUTES.cashbookRemove, async (session) => {
      await deleteSpendRecord(record.id, session)
      await quietly(() => rememberAfterRemove(record, latestId, session))
    })
  } else {
    const sources = await sourcesFor(entry.record)
    await runManualSave(SAVE_ROUTES.cashbookRemove, (session) => deleteIncomeRecord(entry.record.id, sources, session))
  }
}
