import { tutorialMovesOf, tutorialTopicsOf } from '@maple-routine/core/features/tutorial/steps'

import { Button } from '../../../src/components/atoms/Button'
import { TutorialScene } from '../../../src/components/organisms/TutorialScene'
import type { Cards } from '../../card'
import { ADELE } from '../../demo'

const noop = () => undefined

const MOVES = tutorialMovesOf('boss-manage', tutorialTopicsOf('boss-manage'), 'wide')
/** `저장` 을 누르는 동작 */
const SAVE = MOVES.find(({ anchor }) => anchor === 'boss-manage-save')!
const STEPS = [...new Set(MOVES.map(({ step }) => step))]
const FIGURE = { name: ADELE.name, imageUrl: ADELE.imageUrl }
/** 페이지 대신 서는 상자와 그 안의 버튼 */
const SCREEN = { width: 460, height: 260, safeTop: 0 }
const MARK = { left: 130, top: 200, width: 200, height: 40, radius: 20 }

export const cards = {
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
