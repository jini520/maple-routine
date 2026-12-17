/**
 * 주간 보스 수입 계산기 화면의 값. 앱 계산기 화면과 웹 계산기 페이지가 같이 쓴다.
 *
 * 캐릭터 차례 · 고른 캐릭터 · 캐릭터마다의 금액 · 오늘 등급 요율 · 보스 선택의 `스케줄러` 묶음을 낸다. 고친 값과 기록은
 * `useBossProfitCalculatorStore` 가 든다. 금액은 값을 고칠 때마다 바로 다시 세므로 계산 버튼이 없다.
 */
import { useEffect, useRef, useState } from 'react'

import { totalPayoutMeso, type CalculatorBoss } from '../../lib/boss/boss-profit-calculator'
import { isSeasonBoss } from '../../lib/boss/bosses'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { orderByTracked } from '../../lib/scheduler/tracked-order'
import { displayedBosses } from '../boss-scheduler/displayed-bosses'
import { useBossSchedulerStore } from '../boss-scheduler/store'
import { useBossSchedule } from '../boss-scheduler/use-boss-schedule'
import type { BossCharacterView } from '../boss-scheduler/views'
import { resolveSelectedCharacter } from '../character-selection/selected-character'
import { useCharacterSelection } from '../character-selection/use-selection'
import { autoFeeFrom, useMvpGradeContext, type AutoFee } from '../mvp-grade/store'
import type { PickerTile } from '../party-appointments/boss-picker'
import { useTrackingModeStore } from '../tracking-mode/store'
import { useBossProfitCalculatorStore } from './store'
import type { TotalCharacter } from './total-legend'

export interface CalculatorBoard {
  /** 기록 목록을 읽고 빈 상태로 열었나. 그 전에는 불러오는 중이다 */
  readonly loaded: boolean
  /** 화면을 연 시각. 가격 · 시즌 보스 · 등급 요율이 이 시각을 센다 */
  readonly now: Date
  /** 추적 차례의 캐릭터. 앱 레일 · 웹 캐릭터 카드의 차례다 */
  readonly characters: readonly BossCharacterView[]
  /** 고른 캐릭터. 고르기 전에는 첫 캐릭터이고 캐릭터가 없으면 `null` */
  readonly selected: BossCharacterView | null
  readonly select: (ocid: string) => void
  readonly bossesOf: (ocid: string) => CalculatorBoss[]
  /** 그 캐릭터의 오늘 MVP 등급과 요율. 등급 기록을 아직 못 읽었으면 `null` */
  readonly autoFeeOf: (ocid: string) => AutoFee | null
  readonly autoFeePercentOf: (ocid: string) => number | null
  /** 보스 관리에 등록한 고른 캐릭터의 주간 보스. 보스 선택의 `스케줄러` 묶음이다 */
  readonly registered: readonly PickerTile[]
  /** 캐릭터 차례의 캐릭터마다 주간 수입. 합계 카드의 재료다 */
  readonly characterTotals: readonly TotalCharacter[]
  /** 모든 캐릭터가 고른 보스 수 */
  readonly bossCount: number
  /** 고른 캐릭터의 보스. 보스 표 차례다 */
  readonly selectedBosses: readonly CalculatorBoss[]
  /** 고른 캐릭터의 주간 수입 */
  readonly selectedTotal: number
  /** 고른 캐릭터가 12개 한도에 세는 보스 수. 시즌 보스는 세지 않는다 */
  readonly countedBosses: number
  /** 그 캐릭터가 12개 한도에 세는 보스 수. 웹 캐릭터 카드의 링이다 */
  readonly countedBossesOf: (ocid: string) => number
}

/**
 * 계산기 화면의 값 훅. 들어올 때마다 모든 캐릭터를 빈 상태로 연다. 캐릭터를 읽은 뒤에 연다. 동기화가 실패해도(`error`) 스토어는
 * 마지막으로 본 캐릭터를 들고 있다.
 *
 * @example const board = useCalculatorBoard()
 */
export function useCalculatorBoard(): CalculatorBoard {
  const scheduler = useBossSchedulerStore()
  // 보스 관리 값이 첫 값이 될 수 있어 캐시의 스케줄을 함께 본다. 자동 진입은 이 훅이 한다.
  const schedule = useBossSchedule()
  const { mode } = useTrackingModeStore()
  // 고른 캐릭터는 화면 안에만 둔다. 스케줄러의 페이지 안 선택을 이어받지도 바꾸지도 않는다.
  const { selectedOcid, select } = useCharacterSelection(null)
  const calculator = useBossProfitCalculatorStore()
  const gradeContext = useMvpGradeContext()
  const [now] = useState(() => new Date())

  const settled = schedule.status === 'loaded' || schedule.status === 'error' || schedule.characters.length > 0
  const openedHere = useRef(false)
  const { open } = calculator
  useEffect(() => {
    if (!settled || openedHere.current) return
    openedHere.current = true
    void open()
  }, [settled, open])

  const characters = orderByTracked(schedule.characters, schedule.trackedOcids ?? [])
  const selected = resolveSelectedCharacter(selectedOcid, characters)
  // 계산기는 저장한 날이 아니라 오늘을 센다. 수수료 자동도 가격처럼 그 캐릭터의 오늘 등급 요율이다.
  const todayKey = getCurrentKstDateKey(now)
  const autoFeeOf = (ocid: string): AutoFee | null => (gradeContext === null ? null : autoFeeFrom(gradeContext, ocid, todayKey))
  const autoFeePercentOf = (ocid: string): number | null => autoFeeOf(ocid)?.percent ?? null
  const bossesOf = (ocid: string): CalculatorBoss[] => calculator.bossesByOcid[ocid] ?? []
  const selectedBosses = selected === null ? [] : bossesOf(selected.ocid)
  const countedBossesOf = (ocid: string): number => bossesOf(ocid).filter((boss) => !isSeasonBoss(boss.bossKey)).length

  const seen = new Set<string>()
  const registered: PickerTile[] =
    selected === null
      ? []
      : displayedBosses(selected, 'weekly', mode, scheduler.manualTrackedByOcid, null, now).flatMap((boss) => {
          if (boss.bossKey === null || seen.has(boss.bossKey)) return []
          seen.add(boss.bossKey)
          return [{ bossKey: boss.bossKey, difficulty: boss.difficulty }]
        })

  return {
    loaded: calculator.loaded,
    now,
    characters,
    selected,
    select,
    bossesOf,
    autoFeeOf,
    autoFeePercentOf,
    registered,
    characterTotals: characters.map((character) => ({
      ocid: character.ocid,
      name: character.characterName,
      meso: totalPayoutMeso(bossesOf(character.ocid), now, autoFeePercentOf(character.ocid)),
    })),
    bossCount: characters.reduce((sum, character) => sum + bossesOf(character.ocid).length, 0),
    selectedBosses,
    selectedTotal: selected === null ? 0 : totalPayoutMeso(selectedBosses, now, autoFeePercentOf(selected.ocid)),
    countedBosses: selected === null ? 0 : countedBossesOf(selected.ocid),
    countedBossesOf,
  }
}
