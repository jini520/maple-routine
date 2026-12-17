import type { ReactNode } from 'react'

import { mvpRecalcFeeTask } from '@maple-routine/core/features/mvp-grade/tasks'

import type { TaskProgressStep } from '../../../src/components/organisms/TaskProgressModal/TaskProgressModal'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'
import { CrownIcon, UsersIcon } from '../../parts/atoms/Icon'
import { TaskProgressModal } from '../../parts/organisms/TaskProgressModal'

/** 자동 수수료 다시 계산의 단계 건수. 첫 단계를 마치고 둘째 단계를 도는 중이다. 웹 디자인 시스템의 작업 창과 같은 값이다 */
const STEP_COUNTS: readonly Pick<TaskProgressStep, 'state' | 'done' | 'total'>[] = [
  { state: 'done', done: 640, total: 640 },
  { state: 'run', done: 172, total: 400 },
  { state: 'wait', done: 0, total: 150 },
  { state: 'wait', done: 0, total: 50 },
]

const STEPS: TaskProgressStep[] = mvpRecalcFeeTask.steps.map((step, index) => ({
  label: step.label,
  sub: step.sub,
  ...(STEP_COUNTS[index] ?? { state: 'wait', done: 0, total: 0 }),
}))

/** 모달 층이 덮는 장면 상자. 앱의 화면 한 장 자리 */
function Scene(props: { label: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-xl" style={{ width: 360, height: 400 }}>
        {props.children}
      </div>
    </div>
  )
}

/** 단계가 넷인 작업(자동 수수료 다시 계산)과 단계가 없는 작업(캐릭터 정보 저장) */
export const cards: Cards = {
  TaskProgressModal: {
    height: 460,
    width: 776,
    render: () => (
      <div className="flex flex-row items-start gap-6">
        <Scene label="steps 4">
          <TaskProgressModal
            icon={CrownIcon}
            title={mvpRecalcFeeTask.title}
            done={STEPS.reduce((sum, step) => sum + step.done, 0)}
            total={STEPS.reduce((sum, step) => sum + step.total, 0)}
            steps={STEPS}
          />
        </Scene>
        <Scene label="steps 없음 · unit 개">
          <TaskProgressModal icon={UsersIcon} title="캐릭터 정보를 저장하고 있어요" unit="개" done={2} total={DEMO_CHARACTERS.length} />
        </Scene>
      </div>
    ),
  },
}
