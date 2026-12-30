/**
 * 주간 보스 수입 계산기의 상태. 캐릭터마다 고른 보스와 기록 목록을 든다.
 *
 * 보스 관리 값으로 시작하지만 여기서 고친 값은 보스 관리에 쓰지 않는다. 따져 보려고 만진 값이 실제 기록의 파티 설정을
 * 흔들면 안 되기 때문이다.
 */
import { create } from 'zustand'

import { keepTopByPayout, sortByReferenceOrder, type CalculatorBoss } from '../../lib/boss/boss-profit-calculator'
import { randomUuid } from '../../native/uuid'
import {
  getBossProfitCalculatorRecords,
  setBossProfitCalculatorRecords,
  type BossProfitCalculatorRecord,
} from '../../storage/boss-profit-calculator-records'
import { displayedBosses } from '../boss-scheduler/displayed-bosses'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave } from '../manual-save/run'
import { partySizeKey, useBossSchedulerStore } from '../boss-scheduler/store'
import { readBossCharacters } from '../boss-scheduler/views'
import { useTrackingModeStore } from '../tracking-mode/store'
import type { BossDifficulty } from '../../types'

/** 저장 버튼의 두 모드. 연 기록이 없으면 늘 `new` 다 */
export type CalculatorSaveMode = 'overwrite' | 'new'

interface BossProfitCalculatorState {
  /** 저장소를 한 번이라도 읽었나. 읽기 전의 빈 값을 `보스 없음` 으로 그리지 않게 */
  loaded: boolean
  /** 저장 시각이 늦은 것부터 */
  records: BossProfitCalculatorRecord[]
  /** 지금 계산기에 띄운 기록. 저장할 때 덮을지 물을지 가른다 */
  openedId: string | null
  bossesByOcid: Record<string, CalculatorBoss[]>
  /** 계산기에 들어올 때. 모든 캐릭터가 빈 상태가 되고 기록 목록만 읽는다 */
  open: () => Promise<void>
  openRecord: (id: string) => void
  /** 기록 지우기. 서버가 받은 뒤에 목록에서 빠진다. 받지 않으면 던지고 목록은 그대로다 */
  deleteRecord: (id: string) => Promise<void>
  /** 저장소의 기록 목록을 다시 읽는다. 다른 기기가 지운 기록을 서버가 거절해 기기에서 지웠을 때 부른다. 아직 안 열었으면 하지 않는다 */
  reloadRecords: () => Promise<void>
  /** 결과 저장. 서버가 받은 뒤에 목록에 서고 그 기록을 연 상태가 된다. 받지 않으면 던지고 목록은 그대로다 */
  save: (mode: CalculatorSaveMode, now: Date) => Promise<void>
  /** @param autoFeePercent 그 캐릭터의 오늘 MVP 등급 요율. 12개를 넘을 때 몫을 견주는 데 쓴다(`bossPayoutMeso`) */
  importFromBossManage: (ocid: string, now: Date, autoFeePercent: number | null) => void
  clearCharacter: (ocid: string) => void
  /** 보스 선택의 `적용`. 고른 순서와 상관없이 보스 표 순서로 놓는다 */
  setBosses: (ocid: string, bosses: readonly CalculatorBoss[]) => void
  updateBoss: (ocid: string, bossKey: string, patch: Partial<Omit<CalculatorBoss, 'bossKey'>>) => void
}

/**
 * 보스 관리에 이 보스 · 난이도의 파티 설정이 있으면 그 인원과 비율, 없으면 1인. 보스 선택에서 새로 고른 보스가 쓴다.
 * 등급을 따르는 설정은 요율을 비운다. 계산기는 요율이 비었는지로 수수료 자동을 가른다
 */
export function bossWithPartySetting(ocid: string, bossKey: string, difficulty: BossDifficulty): CalculatorBoss {
  const scheduler = useBossSchedulerStore.getState()
  const key = partySizeKey(ocid, bossKey, difficulty)
  const columns = scheduler.partyShares[key]
  return {
    bossKey,
    difficulty,
    partySize: scheduler.partySizes[key] ?? 1,
    shares: {
      myShare: columns?.crystalMyShare ?? null,
      sharesTotal: columns?.crystalSharesTotal ?? null,
      splitFeePercent: columns?.splitFeeAuto === true ? null : (columns?.splitFeePercent ?? null),
    },
  }
}

/** 보스 관리에 등록된 이 캐릭터의 주간 보스 · 난이도 · 파티 설정. 12개가 넘으면 몫이 큰 12개만 남긴다 */
function bossesFromBossManage(ocid: string, now: Date, autoFeePercent: number | null): CalculatorBoss[] {
  const scheduler = useBossSchedulerStore.getState()
  const character = readBossCharacters().find((one) => one.ocid === ocid)
  if (character === undefined) return []
  const { mode } = useTrackingModeStore.getState()
  const seen = new Set<string>()
  const bosses: CalculatorBoss[] = []
  for (const boss of displayedBosses(character, 'weekly', mode, scheduler.manualTrackedByOcid, null, now)) {
    // 계산기는 보스 하나에 난이도 하나다. 자동 모드는 등록 난이도가 없으면 처치한 난이도를 여럿 보일 수 있다.
    if (boss.bossKey === null || seen.has(boss.bossKey)) continue
    seen.add(boss.bossKey)
    bosses.push(bossWithPartySetting(ocid, boss.bossKey, boss.difficulty))
  }
  return keepTopByPayout(bosses, now, autoFeePercent)
}

/** 기록에 있는 캐릭터는 기록 값, 기록을 남긴 뒤에 추적을 시작한 캐릭터는 빈 상태. 기록은 남긴 그때의 계산이다 */
function bossesOfRecord(record: BossProfitCalculatorRecord): Record<string, CalculatorBoss[]> {
  const byOcid: Record<string, CalculatorBoss[]> = {}
  for (const character of readBossCharacters()) {
    byOcid[character.ocid] = record.characters.find((one) => one.ocid === character.ocid)?.bosses ?? []
  }
  return byOcid
}

function newestFirst(records: readonly BossProfitCalculatorRecord[]): BossProfitCalculatorRecord[] {
  return [...records].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export const useBossProfitCalculatorStore = create<BossProfitCalculatorState>()((set, get) => ({
  loaded: false,
  records: [],
  openedId: null,
  bossesByOcid: {},

  async open() {
    // 늘 빈 상태로 연다. 캐릭터 하나만 따져 볼 때 다른 캐릭터의 값을 먼저 걷어 내지 않아도 되게 하려는 것이다.
    set({ loaded: true, records: newestFirst(await getBossProfitCalculatorRecords()), openedId: null, bossesByOcid: {} })
  },

  openRecord(id) {
    const record = get().records.find((one) => one.id === id)
    if (record === undefined) return
    set({ openedId: id, bossesByOcid: bossesOfRecord(record) })
  },

  async deleteRecord(id) {
    const records = get().records.filter((one) => one.id !== id)
    // 저장이 먼저다. 저장이 실패했는데 목록만 바뀌면 다시 열었을 때 지운 기록이 돌아온다.
    await runManualSave(SAVE_ROUTES.utilityCalculatorRecordRemove, (session) => setBossProfitCalculatorRecords(records, session))
    set((state) => ({ records, openedId: state.openedId === id ? null : state.openedId }))
  },

  async reloadRecords() {
    if (!get().loaded) return
    const records = newestFirst(await getBossProfitCalculatorRecords())
    set((state) => ({
      records,
      openedId: records.some((one) => one.id === state.openedId) ? state.openedId : null,
    }))
  },

  async save(mode, now) {
    const { openedId, records, bossesByOcid } = get()
    const id = mode === 'overwrite' && openedId !== null ? openedId : randomUuid()
    const record: BossProfitCalculatorRecord = {
      id,
      savedAt: now.toISOString(),
      characters: Object.entries(bossesByOcid).map(([ocid, bosses]) => ({ ocid, bosses })),
    }
    const next = newestFirst([record, ...records.filter((one) => one.id !== id)])
    await runManualSave(SAVE_ROUTES.utilityCalculatorRecord, (session) => setBossProfitCalculatorRecords(next, session))
    set({ records: next, openedId: id })
  },

  importFromBossManage(ocid, now, autoFeePercent) {
    set((state) => ({ bossesByOcid: { ...state.bossesByOcid, [ocid]: bossesFromBossManage(ocid, now, autoFeePercent) } }))
  },

  clearCharacter(ocid) {
    set((state) => ({ bossesByOcid: { ...state.bossesByOcid, [ocid]: [] } }))
  },

  setBosses(ocid, bosses) {
    set((state) => ({ bossesByOcid: { ...state.bossesByOcid, [ocid]: sortByReferenceOrder(bosses) } }))
  },

  updateBoss(ocid, bossKey, patch) {
    set((state) => ({
      bossesByOcid: {
        ...state.bossesByOcid,
        [ocid]: (state.bossesByOcid[ocid] ?? []).map((one) => (one.bossKey === bossKey ? { ...one, ...patch } : one)),
      },
    }))
  },
}))
