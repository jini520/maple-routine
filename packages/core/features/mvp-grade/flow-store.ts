/**
 * MVP 등급을 묻는 흐름의 상태. 무엇을 물을지 정하고(`evaluate`), 모달의 답을 받아 적는다(`complete`).
 *
 * @see docs/features/mvp-grade.md 묻는 때와 화면
 */
import { create } from 'zustand'

import type { AccountSummaryView } from '../character-manage/derivations'
import { resetWeekStartOf } from '../../lib/calendar'
import type { MvpGradeKey } from '../../lib/mvp/grades'
import { firstChangedDate, setGradeFrom, type MvpGradeEntry } from '../../lib/mvp/history'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { getBulkFeeDropRecords } from '../../storage/boss-drops'
import { getCharacterAccountSightings } from '../../storage/character-accounts'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import { getBulkFeeIncomeRecords } from '../../storage/income'
import {
  getMvpBulkApplyAsked,
  getMvpLastCheckedWeek,
  getMvpWeeklyCheckOff,
  setMvpBulkApplyAsked,
  setMvpLastCheckedWeek,
  setMvpWeeklyCheckOff,
} from '../../storage/mvp-grade-prefs'
import { getMvpGradeHistories, replaceMvpGradeHistory } from '../../storage/mvp-grades'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { loadAccountIdentities, trackedAccountIdsOf } from './accounts'
import { afterGradeChange } from './after-change'
import { decideMvpAsk, type MvpAsk } from './ask'
import { receiveRecordsFrom } from './receive-records'
import { fillBeforeWrite } from '../server-sync/fill-before-write'
import { askRecordSummary } from '../server-sync/record-summary'

/** 모달의 ID 카드 하나. */
export interface MvpAskAccount {
  accountId: string
  /** ID 표시. 목록을 못 받았으면 `null` 이라 ID 만 적는다 */
  summary: AccountSummaryView | null
  portraitUrl: string | null
  /** 지금 등급. 이력이 없으면 `null` */
  currentGrade: MvpGradeKey | null
}

/** 모달이 돌려주는 ID 하나의 답. */
export interface MvpAskChoice {
  accountId: string
  grade: MvpGradeKey
  /** 그 등급을 달성한 날 */
  startDate: string
  /** 주간 확인에서 등급을 바꿨나. 안 바꾼 ID 는 이력을 안 건드린다 */
  changed: boolean
}

export interface MvpAskResult {
  choices: MvpAskChoice[]
  /** `앞으로 등급은 직접 바꿀게요` */
  weeklyOff: boolean
  /** `지난 기록에도 수수료 적용하기` */
  bulkApply: boolean
}

interface MvpAskState {
  ask: MvpAsk | null
  accounts: MvpAskAccount[]
  /** 저장된 `앞으로 등급은 직접 바꿀게요`. 모달의 체크박스가 이 값으로 선다 */
  weeklyOff: boolean
  /**
   * 추적 캐릭터와 이력 · preferences 를 읽어 물을 것을 정한다. 물을 것이 있을 때만 ID 표시를 받는다.
   * 모달이 떠 있으면 안 잰다. 고르던 값이 새 물음으로 덮인다.
   */
  evaluate: (now: Date) => Promise<void>
  /**
   * 모달의 답을 적고 모달을 닫는다. 수수료를 고칠 기록을 받지 못하면 적지 않고 거짓을 돌려준다. 서버가 받지 않으면 던지고 모달은
   * 그대로다. 다른 기기 때문에 거절된 답만 모달을 닫고 참을 돌려준다.
   */
  complete: (result: MvpAskResult, now: Date) => Promise<boolean>
}

/**
 * 표시 없이 **ID 와 지금 등급만** 세운다. 둘 다 로컬에서 나온다.
 *
 * 화면이 카드를 세우는 데 필요한 것이 이만큼이다. 표시(닉네임 · 초상)는 넥슨 목록에서 오고
 * 못 받으면 화면이 메이플 ID 이름만 적는다.
 */
function accountsWithoutIdentity(
  accountIds: readonly string[],
  histories: Map<string, MvpGradeEntry[]>,
): MvpAskAccount[] {
  return accountIds.map((accountId) => ({
    accountId,
    summary: null,
    portraitUrl: null,
    currentGrade: histories.get(accountId)?.at(-1)?.grade ?? null,
  }))
}

/** 받아 온 표시를 이미 선 카드에 얹는다. 못 받은 ID 는 그대로 둔다. */
function withIdentities(
  accounts: readonly MvpAskAccount[],
  identities: Map<string, { summary: AccountSummaryView | null; portraitUrl: string | null }>,
): MvpAskAccount[] {
  return accounts.map((account) => ({
    ...account,
    summary: identities.get(account.accountId)?.summary ?? null,
    portraitUrl: identities.get(account.accountId)?.portraitUrl ?? null,
  }))
}

async function evaluateAsk(now: Date, set: (partial: Partial<MvpAskState>) => void): Promise<void> {
  const [tracked, sightings, histories, weeklyOff, lastCheckedWeek, bulkAsked] = await Promise.all([
    getTrackedCharacterOcids(),
    getCharacterAccountSightings(),
    getMvpGradeHistories(),
    getMvpWeeklyCheckOff(),
    getMvpLastCheckedWeek(),
    getMvpBulkApplyAsked(),
  ])
  const trackedAccountIds = trackedAccountIdsOf(tracked, sightings)
  // 일괄 적용 대상은 물을 때만 센다. 한 번 물었으면 다시 안 세운다.
  const hasPastRecords = bulkAsked
    ? false
    : (await getBulkFeeIncomeRecords()).length + (await getBulkFeeDropRecords()).length > 0
  const ask = decideMvpAsk({
    trackedAccountIds,
    historyAccountIds: new Set([...histories].filter(([, entries]) => entries.length > 0).map(([id]) => id)),
    weeklyOff,
    lastCheckedWeek,
    thisWeek: resetWeekStartOf(getCurrentKstDateKey(now)),
    bulkAsked,
    hasPastRecords,
  })
  if (ask === null) {
    set({ ask: null, accounts: [], weeklyOff })
    return
  }
  /*
   * **ID 를 먼저 알린다.** 고를 ID 는 로컬로 이미 확정됐고(추적 캐릭터 + 소속 기록), 표시만
   * 넥슨 `character/list` 에서 온다. 그것을 기다린 뒤에 한 번만 알리면 망이 느린 사용자가
   * 온보딩에서 전면 스피너를 조회 상한(10초)까지 본다 - 재시도가 없는 조회다.
   */
  const accounts = accountsWithoutIdentity(ask.accountIds, histories)
  set({ ask, accounts, weeklyOff })

  await Promise.all([
    // 표시는 뒤이어 얹는다. 못 받으면 카드가 메이플 ID 이름만으로 선 채로 남는다.
    loadAccountIdentities(ask.accountIds)
      .catch(() => null)
      .then((identities) => {
        if (identities !== null) set({ accounts: withIdentities(accounts, identities) })
      }),
    ask.kind === 'weekly' || ask.bulk || bulkAsked
      ? undefined
      : hasUnreceivedRecords().then((found) => {
          // 답을 기다리는 사이에 고르기를 마쳤으면 모달을 다시 띄우지 않는다.
          if (found && useMvpAskStore.getState().ask === ask) set({ ask: { ...ask, bulk: true } })
        }),
  ])
}

/**
 * 일부만 받은 기기가 받지 않은 기록에 일괄 적용 대상이 있을 수 있는지. 수수료가 비었는지는 받아야 알아, 수수료를 붙이는 드롭과 가계부
 * 기록이 서버에 있는지만 본다.
 */
async function hasUnreceivedRecords(): Promise<boolean> {
  if ((await getServerSyncScope()) === null) return false
  const summary = await askRecordSummary()
  return summary !== null && summary.counts.bossDrops + summary.counts.cashbookEntries > 0
}

/** 진행 중인 `evaluate`. 부팅 · 복귀 · 캐릭터 저장이 겹쳐도 목록을 한 번만 받는다. */
let evaluating: Promise<void> | null = null

export const useMvpAskStore = create<MvpAskState>()((set, get) => ({
  ask: null,
  accounts: [],
  weeklyOff: false,

  evaluate(now) {
    if (get().ask !== null) return Promise.resolve()
    evaluating ??= evaluateAsk(now, set).finally(() => {
      evaluating = null
    })
    return evaluating
  },

  async complete(result, now) {
    const ask = get().ask
    if (ask === null) return true
    const first = ask.kind !== 'weekly'
    const bulkApply = first && ask.bulk && result.bulkApply
    const histories = await getMvpGradeHistories()
    const changes = result.choices
      .filter((choice) => first || choice.changed)
      .map((choice) => {
        const before = histories.get(choice.accountId) ?? []
        return { accountId: choice.accountId, before, after: setGradeFrom(before, choice.startDate, choice.grade) }
      })
    const changedDates = changes.flatMap(({ before, after }) => firstChangedDate(before, after) ?? []).sort()
    const received = bulkApply ? await fillBeforeWrite('all') : await receiveRecordsFrom(changedDates[0] ?? null, now)
    if (!received) return false
    try {
      // 고른 등급 · 확인한 주 · 매주 확인 끄기는 한 요청으로 가서 함께 남는다.
      await runManualSave(SAVE_ROUTES.mvpGradeAsk, async (session) => {
        for (const { accountId, after } of changes) {
          await replaceMvpGradeHistory(accountId, after, now.toISOString(), session)
        }
        await setMvpLastCheckedWeek(resetWeekStartOf(getCurrentKstDateKey(now)), session)
        await setMvpWeeklyCheckOff(result.weeklyOff, session)
      })
    } catch (error) {
      if (!isSaveRejected(error)) throw error
      // 다른 기기 때문에 거절된 답은 다시 눌러도 같은 답이다. 창을 닫고, 받은 뒤의 이력으로 다음에 다시 잰다.
      set({ ask: null, accounts: [] })
      return true
    }
    // 모달을 먼저 닫는다. 작업의 진행률은 그 뒤에 선다.
    set({ ask: null, accounts: [] })
    await afterGradeChange({
      bulkApply,
      // 첫 흐름을 마치면 일괄 적용을 다시 안 묻는다(체크박스가 안 섰던 온보딩도 같다). 끝나지 않은 작업 표시를 적은 뒤에
      // 적어야 그 사이 앱이 닫혀도 적용이 이어진다.
      onRecorded: first ? setMvpBulkApplyAsked : undefined,
    })
    return true
  },
}))
