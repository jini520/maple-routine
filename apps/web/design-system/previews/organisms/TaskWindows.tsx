import { mvpBulkFeeTask, mvpRecalcFeeTask } from '@maple-routine/core/features/mvp-grade/tasks'
import type { TaskStepView } from '@maple-routine/core/features/resumable-task/store'
import { Crown } from 'lucide-react'

import { TaskProgressWindow, TaskResumeWindow } from '../../../src/components/organisms/TaskWindows'
import type { Cards } from '../../card'

const noop = () => undefined

/** 자동 수수료 다시 계산의 단계. 첫 단계를 마치고 둘째 단계를 도는 중이다 */
const STEP_COUNTS: readonly Pick<TaskStepView, 'state' | 'done' | 'total'>[] = [
  { state: 'done', done: 640, total: 640 },
  { state: 'run', done: 172, total: 400 },
  { state: 'wait', done: 0, total: 150 },
  { state: 'wait', done: 0, total: 50 },
]

const STEPS: TaskStepView[] = mvpRecalcFeeTask.steps.map((step, index) => ({ label: step.label, sub: step.sub, ...STEP_COUNTS[index] }))

export const cards = {
  TaskProgressWindow: {
    height: 480,
    render: () => (
      <TaskProgressWindow
        icon={Crown}
        title={mvpRecalcFeeTask.title}
        unit="건"
        done={STEPS.reduce((sum, step) => sum + step.done, 0)}
        total={STEPS.reduce((sum, step) => sum + step.total, 0)}
        steps={STEPS}
      />
    ),
  },
  TaskResumeWindow: {
    height: 480,
    render: () => (
      <TaskResumeWindow
        tasks={[
          { name: mvpBulkFeeTask.name, done: 400, total: 1000, unit: '건', waiting: false },
          { name: mvpRecalcFeeTask.name, done: 0, total: 300, unit: '건', waiting: true },
        ]}
        busy={false}
        onResume={noop}
      />
    ),
  },
} satisfies Cards
