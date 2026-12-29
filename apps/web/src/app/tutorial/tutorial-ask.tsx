'use client'

import { TUTORIAL_GROUP } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialIntro } from '@maple-routine/core/features/tutorial/steps'
import { acceptTutorial, declineTutorial } from '@maple-routine/core/features/tutorial/store'
import { useTutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { useRef } from 'react'

import { useModalLayer } from '../../components/organisms/ModalFrame'
import { TutorialIntroBubble } from '../../components/organisms/TutorialScene'

/**
 * 가이드를 볼지 묻는 첫 화면의 배선. 뒤의 내 페이지는 어둡게 보이고 눌리지 않는다. Esc 는 `건너뛰기` 다
 *
 * @example <TutorialAsk intro={run.intro} />
 */
export function TutorialAsk({ intro }: { readonly intro: TutorialIntro }) {
  const root = useRef<HTMLDivElement>(null)
  const figure = useTutorialFigure()
  useModalLayer(declineTutorial, root, false)
  return (
    <div
      ref={root}
      data-tutorial-ask=""
      role="dialog"
      aria-modal="true"
      aria-label="튜토리얼"
      tabIndex={-1}
      className="fixed inset-0 z-[58] flex touch-none items-center justify-center bg-scrim/55 outline-none"
      style={{ paddingInline: TUTORIAL_GROUP.edge }}
    >
      <TutorialIntroBubble intro={intro} figure={figure} onDecline={declineTutorial} onAccept={acceptTutorial} />
    </div>
  )
}
