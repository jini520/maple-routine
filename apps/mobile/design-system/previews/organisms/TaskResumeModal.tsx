import { mvpBulkFeeTask, mvpRecalcFeeTask } from '@maple-routine/core/features/mvp-grade/tasks'

import type { Cards } from '../../card'
import { TaskResumeModal } from '../../parts/organisms/TaskResumeModal'

const noop = (): void => undefined

/** MVP 등급의 두 작업. 앞 작업은 멈춘 자리가 있고 뒤 작업은 그 뒤에서 기다린다. 웹 디자인 시스템의 이어서 하기 창과 같은 값이다 */
export const cards: Cards = {
  TaskResumeModal: {
    height: 380,
    width: 400,
    render: () => (
      <div className="relative overflow-hidden rounded-xl" style={{ width: 360, height: 340 }}>
        <TaskResumeModal
          tasks={[
            { name: mvpBulkFeeTask.name, done: 400, total: 1000, waiting: false },
            { name: mvpRecalcFeeTask.name, done: 0, total: 300, waiting: true },
          ]}
          busy={false}
          onResume={noop}
        />
      </div>
    ),
  },
}
