/**
 * 가계부 창 · 시트의 저장 · 고치기 · 지우기. 앱과 웹이 같은 토스트 문구와 같은 고치기 규칙을 쓰도록 한 자리에 둔다.
 *
 * 실패하면 토스트를 띄우고 다시 던진다. 삼키면 창이 닫히고, 닫힌 뒤에는 친 것이 사라져 적혔다와 구분되지 않는 그림만 남는다.
 * 저장소 실패를 말하는 것은 여기이고, 창을 지키는 것은 저장을 부른 쪽(`useSheetSubmit`)이다. 다른 기기 때문에 거절된 저장은 저장
 * 실행기가 이미 알렸으므로 여기서 다시 알리지 않는다.
 *
 * 저장 뒤 다시 읽지 않는다. 쓰기가 표의 판을 올리면 그 표를 읽는 쿼리가 무효화된다.
 */
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, type SaveRoute } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import { CASHBOOK_FAILURES } from './copy'
import {
  editIncome,
  editMesoMarketExchange,
  editSpend,
  isCoreShortage,
  isFragmentShortage,
  recordIncome,
  recordIncomes,
  recordSpend,
  removeRecord,
  type IncomeDraft,
  type IncomeSheetState,
  type ManualDayRecord,
  type SpendDraft,
  type SpendSheetState,
} from './records'

async function withErrorToast(write: () => Promise<void>, messageOf: (error: unknown) => string): Promise<void> {
  try {
    await write()
  } catch (error) {
    if (!isSaveRejected(error)) useToastStore.getState().showError(messageOf(error))
    throw error
  }
}

/**
 * 사냥 기록의 조각이나 코어를 뒤 기록이 가져갔을 때의 까닭. 다른 실패는 `null` 이다. 다시 해도 막혀서, 그 기록을 먼저 고쳐야 한다고
 * 말한다
 */
function huntBlockedBy(entry: ManualDayRecord, error: unknown): string | null {
  if (entry.kind !== 'income' || entry.record.category !== 'hunting') return null
  if (isFragmentShortage(error)) return '조각을 사용한 기록이 있어'
  return isCoreShortage(error) ? '코어를 판매한 기록이 있어' : null
}

/** 고치기 · 지우기 실패의 문구 */
function failureMessageOf(entry: ManualDayRecord, error: unknown, blocked: string, failed: string): string {
  const reason = huntBlockedBy(entry, error)
  return reason === null ? failed : `${reason} ${blocked}`
}

/**
 * 새 수입 하나
 *
 * @param route 이 저장의 서버 경로. 인벤토리의 판매 창은 자기 경로를 줌
 */
export function saveIncomeRecord(
  draft: IncomeDraft,
  sheet: IncomeSheetState = {},
  route: SaveRoute = SAVE_ROUTES.cashbookIncome,
): Promise<void> {
  return withErrorToast(() => recordIncome(draft, new Date(), sheet, route), () => CASHBOOK_FAILURES.income)
}

/**
 * 새 수입 여럿. 사냥 전리품 판매가 아이템마다 한 줄씩 적는다
 *
 * @param route 이 저장의 서버 경로. 인벤토리의 판매 창은 자기 경로를 줌
 */
export function saveIncomeRecords(drafts: readonly IncomeDraft[], route: SaveRoute = SAVE_ROUTES.cashbookHuntSale): Promise<void> {
  return withErrorToast(() => recordIncomes(drafts, new Date(), route), () => CASHBOOK_FAILURES.income)
}

/** 새 지출 하나 */
export function saveSpendRecord(draft: SpendDraft, sheet: SpendSheetState = {}): Promise<void> {
  return withErrorToast(() => recordSpend(draft, new Date(), sheet), () => CASHBOOK_FAILURES.spend)
}

/**
 * 손으로 적은 기록을 고친다. 창은 `id` 와 `recordedAt` 을 모르므로(초안만 만든다) 여기서 원본의 것을 얹는다. 그래야 고친 시각이
 * 적은 시각을 덮지 않는다.
 */
export function saveRecordEdit(entry: ManualDayRecord, draft: IncomeDraft | SpendDraft): Promise<void> {
  return withErrorToast(
    async () => {
      // 메소마켓 환전 수수료는 금액의 부호로 지출 · 수입을 다시 고른다. 원본이 수입이어도 지출 창에서 고친다.
      if ('exchange' in draft && draft.exchange !== undefined) {
        await editMesoMarketExchange(entry, draft as SpendDraft)
      } else if (entry.kind === 'spend') {
        // 메소마켓 수수료율도 원본의 것을 얹는다. 창은 요율을 모르고, 적힌 요율은 고쳐도 그대로다.
        await editSpend({
          ...(draft as SpendDraft),
          id: entry.record.id,
          recordedAt: entry.record.recordedAt,
          mesoMarketFeePercent: entry.record.mesoMarketFeePercent,
        })
      } else {
        await editIncome({ ...(draft as IncomeDraft), id: entry.record.id, recordedAt: entry.record.recordedAt })
      }
    },
    (error) => failureMessageOf(entry, error, '고칠 수 없습니다', CASHBOOK_FAILURES.edit),
  )
}

/** 손으로 적은 기록을 지운다 */
export function removeManualRecord(entry: ManualDayRecord): Promise<void> {
  return withErrorToast(
    () => removeRecord(entry),
    (error) => failureMessageOf(entry, error, '지울 수 없습니다', CASHBOOK_FAILURES.remove),
  )
}
