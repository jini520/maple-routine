import { resolveDisplayRepresentative } from '../character-manage/derivations'
import { useCharacterSelectionStore } from '../character-selection/store'
import { useCharacterProfiles, useTrackedOcids } from '../schedule-sync/use-schedule-queries'

export interface TutorialFigure {
  name: string
  /** 모르면 `null`. 흰 실루엣으로 선다 */
  imageUrl: string | null
}

/** 말풍선 옆에 서는 대표 캐릭터. today 의 대표 캐릭터와 같다. 프로필을 받은 적이 없으면 `null` 이다. */
export function useTutorialFigure(): TutorialFigure | null {
  const tracked = useTrackedOcids()
  const stored = useCharacterSelectionStore((state) => state.representativeOcid)
  const profiles = useCharacterProfiles()
  const ocid = resolveDisplayRepresentative(tracked ?? [], stored)
  const profile = ocid === null ? undefined : profiles[ocid]
  return profile === undefined ? null : { name: profile.name, imageUrl: profile.imageUrl }
}
