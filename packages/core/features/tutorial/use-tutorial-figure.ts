import type { FigureMotion } from '../../types/figure-motion'
import { resolveDisplayRepresentative } from '../character-manage/derivations'
import { useCharacterSelectionStore } from '../character-selection/store'
import { figureMotionOf } from '../figure-motion/config'
import { useFigureMotionStore } from '../figure-motion/store'
import { useCharacterProfiles, useTrackedOcids } from '../schedule-sync/use-schedule-queries'

export interface TutorialFigure {
  name: string
  imageUrl: string
  motion: FigureMotion
}

/** 말풍선 옆에 서는 대표 캐릭터. today 의 대표 캐릭터와 같다. 프로필을 받은 적이 없으면 `null` 이다. */
export function useTutorialFigure(): TutorialFigure | null {
  const tracked = useTrackedOcids()
  const stored = useCharacterSelectionStore((state) => state.representativeOcid)
  const motions = useFigureMotionStore((state) => state.motions)
  const profiles = useCharacterProfiles()
  const ocid = resolveDisplayRepresentative(tracked ?? [], stored)
  const profile = ocid === null ? undefined : profiles[ocid]
  if (ocid === null || profile === undefined) return null
  return { name: profile.name, imageUrl: profile.imageUrl, motion: figureMotionOf(motions, ocid) }
}
