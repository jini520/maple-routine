/**
 * 이어서 하는 작업을 띄우는 자리의 브라우저 판. 작업이 도는 동안의 진행률 창과, 끝나지 않은 작업을 이어서 할지 묻는 창 가운데 하나를 그린다.
 *
 * 앱은 작업 러너 스토어의 진행률과 재진행 확인을 읽는다. 브라우저 판은 그 값을 장면 값으로 받는다
 */
import type { TaskProgressView, TaskResumeView } from '@maple-routine/core/features/resumable-task/store'
import type { TaskIcon } from '@maple-routine/core/features/resumable-task/task'

import { CrownIcon, UsersIcon } from '../../parts/atoms/Icon'
import { TaskProgressModal } from '../../parts/organisms/TaskProgressModal'
import { TaskResumeModal } from '../../parts/organisms/TaskResumeModal'

/** 이어서 하는 작업 장면 하나의 값. 앱의 작업 러너 스토어가 드는 것이다 */
export interface TaskHostScene {
  /** 진행률 창이 그릴 작업. 재진행 확인보다 먼저 선다 */
  readonly progress: TaskProgressView | null
  /** 재진행 확인의 작업 줄 */
  readonly resume: TaskResumeView[] | null
  /** 작업이 도는 중. 재진행 확인의 버튼이 도는 모양이다 */
  readonly running: boolean
}

const ICONS: Record<TaskIcon, typeof CrownIcon> = {
  crown: CrownIcon,
  users: UsersIcon,
}

function noop(): void {}

/**
 * 진행률 창이나 재진행 확인. 둘 다 없으면 아무것도 그리지 않는다
 * @example <TaskHost scene={{ progress: null, resume: [{ name: '지난 기록 수수료 적용', done: 120, total: 480, unit: '건', waiting: false }], running: false }} />
 */
export function TaskHost(props: { readonly scene: TaskHostScene }): React.JSX.Element | null {
  const { progress, resume, running } = props.scene

  if (progress !== null) {
    return (
      <TaskProgressModal
        icon={ICONS[progress.icon]}
        title={progress.title}
        unit={progress.unit}
        done={progress.done}
        total={progress.total}
        steps={progress.steps}
      />
    )
  }
  if (resume !== null) {
    return <TaskResumeModal tasks={resume} busy={running} onResume={noop} />
  }
  return null
}
