/**
 * 보스 추가 단계가 늘어놓는 캐릭터와 그 캐릭터의 보스 묶음. 앱 시트와 웹 창이 같은 차례 · 같은 묶음을 보도록 둘이 함께 쓴다.
 */
import { useMemo } from 'react'

import { resolveDisplayRepresentative } from '../character-manage/derivations'
import { useCharacterSelectionStore } from '../character-selection/store'
import { displayedBosses } from '../boss-scheduler/displayed-bosses'
import { useBossSchedulerStore } from '../boss-scheduler/store'
import { useBossSchedule } from '../boss-scheduler/use-boss-schedule'
import { useTrackingModeStore } from '../tracking-mode/store'
import { bossPickerSections, type BossPickerSections, type PickerTile } from './boss-picker'

/** 캐릭터 고르개 한 줄 */
export interface PickerCharacter {
  ocid: string
  name: string
  level: number | null
  /** 캐릭터 얼굴 그림 URL */
  imageUrl: string | null
  /** 월드 key. 모르면 엠블럼 자리를 비운다 */
  worldKey: string | null
  /** 스케줄러에 등록한 보스 수 */
  registeredCount: number
}

export interface BossPickerSource {
  /** 추적 차례의 캐릭터 */
  characters: PickerCharacter[]
  /** 처음 여는 캐릭터. 대표 캐릭터이고, 미지정이거나 추적 목록에 없으면 추적 순서의 첫 캐릭터다. 캐릭터가 없으면 빈 글자 */
  initialOcid: string
  /** 그 캐릭터의 `파티` · `스케줄러` · `모든 보스` 묶음 */
  sectionsOf: (ocid: string) => BossPickerSections
}

/**
 * 보스 추가 단계의 캐릭터 · 보스 묶음.
 *
 * @example const source = useBossPickerSource()
 */
export function useBossPickerSource(): BossPickerSource {
  const { characters, trackedOcids, manualCompletedByOcid } = useBossSchedule()
  const partySizes = useBossSchedulerStore((state) => state.partySizes)
  const partyShares = useBossSchedulerStore((state) => state.partyShares)
  const manualTrackedByOcid = useBossSchedulerStore((state) => state.manualTrackedByOcid)
  const { mode } = useTrackingModeStore()
  const representativeOcid = useCharacterSelectionStore((state) => state.representativeOcid)

  // 추적 차례대로. 추적 목록을 아직 못 읽었으면 동기화된 차례를 쓴다.
  const ordered = useMemo(() => {
    const byOcid = new Map(characters.map((character) => [character.ocid, character]))
    const order = trackedOcids ?? characters.map((character) => character.ocid)
    return order.flatMap((ocid) => {
      const character = byOcid.get(ocid)
      return character === undefined ? [] : [character]
    })
  }, [characters, trackedOcids])

  // 스케줄러 화면이 세우는 차례 그대로다. 월간이 앞이고, 같은 보스는 처음 것 하나만 남긴다.
  const registeredByOcid = useMemo(
    () =>
      new Map(
        ordered.map((character) => {
          const seen = new Set<string>()
          const tiles = [
            ...displayedBosses(character, 'monthly', mode, manualTrackedByOcid, manualCompletedByOcid),
            ...displayedBosses(character, 'weekly', mode, manualTrackedByOcid, manualCompletedByOcid),
          ].flatMap((boss): PickerTile[] => {
            if (boss.bossKey === null || seen.has(boss.bossKey)) return []
            seen.add(boss.bossKey)
            return [{ bossKey: boss.bossKey, difficulty: boss.difficulty }]
          })
          return [character.ocid, tiles]
        }),
      ),
    [ordered, mode, manualTrackedByOcid, manualCompletedByOcid],
  )

  return useMemo(
    () => ({
      characters: ordered.map((character) => ({
        ocid: character.ocid,
        name: character.characterName,
        level: character.level ?? null,
        imageUrl: character.imageUrl ?? null,
        worldKey: character.worldKey ?? null,
        registeredCount: registeredByOcid.get(character.ocid)?.length ?? 0,
      })),
      initialOcid: resolveDisplayRepresentative(ordered.map((character) => character.ocid), representativeOcid) ?? '',
      sectionsOf: (ocid: string) =>
        bossPickerSections({ ocid, registered: registeredByOcid.get(ocid) ?? [], partySizes, partyShares }),
    }),
    [ordered, registeredByOcid, representativeOcid, partySizes, partyShares],
  )
}
