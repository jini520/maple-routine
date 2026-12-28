/**
 * 손으로 적는 저장 동작마다의 서버 경로와 그 경로가 받는 서버 표. 서버의 기능 모듈(`src/modules/<기능>`)이 같은 표를 받는다.
 *
 * 받는 표에는 그 저장이 쓰는 표와, 쓴 기록이 가리키는 표가 든다. 가리키는 기록이 아직 서버에 없으면 같은 요청의 앞에 싣는다.
 *
 * @see docs/foundation/server-sync.md `손으로 적는 저장`
 */
import type { SaveRoute } from './run'

/** 가계부 기록과 그 기록이 고치는 인벤토리 줄 · 기억한 레벨 */
const CASHBOOK = ['cashbookEntries', 'inventoryItems', 'rememberedLevels'] as const
/** 드롭과 그 드롭의 수익 건 */
const DROPS = ['bossProfitEntries', 'bossDrops'] as const
/** 추적 목록과, 수동 모드에서 추적을 시작하는 캐릭터에 채우는 추적 항목 */
const TRACKED = ['trackedCharacters', 'manualTrackedItems'] as const

export const SAVE_ROUTES = {
  cashbookIncome: { path: '/cashbook/income', tables: CASHBOOK },
  cashbookHuntSale: { path: '/cashbook/hunt-sale', tables: CASHBOOK },
  cashbookSpend: { path: '/cashbook/spend', tables: CASHBOOK },
  cashbookEdit: { path: '/cashbook/edit', tables: CASHBOOK },
  cashbookRemove: { path: '/cashbook/remove', tables: CASHBOOK },
  cashbookEnhancementCorrection: { path: '/cashbook/enhancement-correction', tables: ['enhancementTotals'] },

  itemDropDrops: { path: '/item-drop/drops', tables: DROPS },
  itemDropPriceRun: { path: '/item-drop/price-run', tables: DROPS },
  itemDropPrice: { path: '/item-drop/price', tables: DROPS },
  itemDropSkip: { path: '/item-drop/skip', tables: DROPS },

  bossProfitParty: { path: '/boss-profit/party', tables: ['bossProfitEntries'] },
  bossProfitManualCompletion: { path: '/boss-profit/manual-completion', tables: DROPS },
  bossProfitManualCompletionCancel: { path: '/boss-profit/manual-completion-cancel', tables: DROPS },

  bossSchedulerBoss: { path: '/boss-scheduler/boss', tables: ['bossSplitSettings', 'manualTrackedItems'] },
  bossSchedulerManage: { path: '/boss-scheduler/manage', tables: ['bossSplitSettings', 'manualTrackedItems'] },
  contentSchedulerManage: { path: '/content-scheduler/manage', tables: ['manualTrackedItems'] },

  inventoryAdd: { path: '/inventory/add', tables: ['inventoryItems'] },
  inventoryQuantity: { path: '/inventory/quantity', tables: ['inventoryItems'] },
  inventoryRemove: { path: '/inventory/remove', tables: ['inventoryItems', 'cashbookEntries'] },
  inventorySale: { path: '/inventory/sale', tables: CASHBOOK },
  inventoryHuntSale: { path: '/inventory/hunt-sale', tables: CASHBOOK },

  mvpGradeHistory: { path: '/mvp-grade/history', tables: ['mvpGradeHistory'] },
  mvpGradeAsk: { path: '/mvp-grade/ask', tables: ['mvpGradeHistory', 'accountSettings'] },
  mvpGradeWeeklyCheck: { path: '/mvp-grade/weekly-check', tables: ['accountSettings'] },

  settingsDataStartDate: { path: '/settings/data-start-date', tables: ['accountSettings', 'bossProfitEntries'] },
  settingsTrackingMode: { path: '/settings/tracking-mode', tables: ['accountSettings', 'manualTrackedItems'] },
  settingsBarOrder: { path: '/settings/bar-order', tables: ['accountSettings', 'bottomBarSubPageOrders'] },

  characterTracked: { path: '/character/tracked', tables: TRACKED },
  characterSetup: { path: '/character/setup', tables: TRACKED },
  characterRestoreTracked: { path: '/character/restore-tracked', tables: TRACKED },
  characterWorldLeap: {
    path: '/character/world-leap',
    tables: ['trackedCharacters', 'characterWorldLeaps', 'bossSplitSettings', 'manualTrackedItems'],
  },
  characterMapleIdName: { path: '/character/maple-id-name', tables: ['mapleIdNames'] },
  characterUntrackAccount: { path: '/character/untrack-account', tables: ['trackedCharacters'] },

  todayQuickLinks: { path: '/today/quick-links', tables: ['accountSettings'] },
  todayFigureMotion: { path: '/today/figure-motion', tables: ['representativeCharacterMotions'] },

  statsCumulativeStart: { path: '/stats/cumulative-start', tables: ['accountSettings'] },

  utilityCalculatorRecord: { path: '/utility/calculator-record', tables: ['bossProfitCalculatorRecords'] },
  utilityCalculatorRecordRemove: { path: '/utility/calculator-record-remove', tables: ['bossProfitCalculatorRecords'] },

  partyAppointmentsSave: { path: '/party-appointments/save', tables: ['parties', 'partyAppointments'] },
  partyAppointmentsRemove: { path: '/party-appointments/remove', tables: ['parties', 'partyAppointments'] },
} as const satisfies Record<string, SaveRoute>
