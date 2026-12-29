import { TUTORIAL_EXIT_ROW, TUTORIAL_GROUP } from '@maple-routine/core/features/tutorial/placement'
import { tutorialIntroOf, tutorialMovesOf } from '@maple-routine/core/features/tutorial/steps'

import { Button } from '../../../src/components/atoms/Button'
import { TutorialExit, TutorialIntroBubble, TutorialScene } from '../../../src/components/organisms/TutorialScene'
import type { Cards } from '../../card'
import { ADELE } from '../../demo'

const noop = () => undefined

const MOVES = tutorialMovesOf('boss-manage', 'wide')
/** `저장` 을 누르는 동작 */
const SAVE = MOVES.find(({ anchor }) => anchor === 'boss-manage-save')!
const STEPS = [...new Set(MOVES.map(({ step }) => step))]
const FIGURE = { name: ADELE.name, imageUrl: ADELE.imageUrl }
/** 페이지 대신 서는 상자와 그 안의 버튼 */
const SCREEN = { width: 460, height: 260, safeTop: 0 }
const MARK = { left: 130, top: 200, width: 200, height: 40, radius: 20 }

/** 데모 화면을 덮은 어두운 바탕 */
const SCRIM = 'relative overflow-hidden rounded-[20px] bg-scrim'

export const cards = {
  TutorialExit: {
    height: 66,
    width: 220,
    render: () => (
      <div className={SCRIM} style={{ width: 200, height: TUTORIAL_EXIT_ROW }}>
        <TutorialExit onExit={noop} />
      </div>
    ),
  },
  TutorialIntroBubble: {
    height: 240,
    width: 430,
    render: () => (
      <div className={`${SCRIM} flex items-center`} style={{ width: TUTORIAL_GROUP.width + TUTORIAL_GROUP.edge * 2, height: 210, paddingInline: TUTORIAL_GROUP.edge }}>
        <TutorialIntroBubble intro={tutorialIntroOf('boss-manage', 'wide')} figure={FIGURE} onDecline={noop} onAccept={noop} />
      </div>
    ),
  },
  TutorialScene: {
    height: 290,
    width: 480,
    render: () => (
      <div className="relative overflow-hidden rounded-[20px] bg-bg" style={{ width: SCREEN.width, height: SCREEN.height }}>
        <div className="absolute flex flex-col" style={{ left: MARK.left, top: MARK.top, width: MARK.width, height: MARK.height }}>
          <Button variant="primary" onClick={noop}>
            저장
          </Button>
        </div>
        <TutorialScene
          move={SAVE}
          step={STEPS.indexOf(SAVE.step)}
          count={STEPS.length}
          hasNext={MOVES.some(({ step, advance }) => step === SAVE.step && advance === 'look')}
          isLast={false}
          rect={MARK}
          screen={SCREEN}
          open={false}
          figure={FIGURE}
          moves={false}
          onSkip={noop}
          onNext={noop}
          onPress={noop}
        />
      </div>
    ),
  },
} satisfies Cards
