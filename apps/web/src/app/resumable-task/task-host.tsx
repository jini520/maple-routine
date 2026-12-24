'use client'

import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { findResumableTask } from '@maple-routine/core/features/resumable-task/registry'
import { useFillBeforeWriteStore } from '@maple-routine/core/features/server-sync/fill-before-write'
import { useTaskRunnerStore } from '@maple-routine/core/features/resumable-task/store'
import type { TaskIcon } from '@maple-routine/core/features/resumable-task/task'
import { Crown, Users, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'

import { LoadingWindow } from '../../components/organisms/LoadingWindow'
import { TaskProgressWindow, TaskResumeWindow } from '../../components/organisms/TaskWindows'

const ICONS: Record<TaskIcon, LucideIcon> = {
  crown: Crown,
  users: Users,
}

/**
 * 이어서 하는 작업의 창을 세우는 자리. 앱의 `TaskHost` 와 같다. 진입 단계를 마치면 끝나지 않은 작업을 확인해 이어서 하기 창을 세우고,
 * 작업이 도는 동안 진행 창을 세운다. 작업이 고쳐 쓸 기록을 먼저 받는 동안에는 불러오는 창을 세운다.
 *
 * 진행 창이 먼저다. 이어서 진행하면 이어서 하기 창이 진행 창이 설 때까지 버튼 대기로 남아, 두 창 사이에 뒤 화면이 비치지 않는다.
 *
 * @example {isReady ? <TaskHost /> : null}
 */
export function TaskHost() {
  const isReady = useAppEntryStore((state) => state.stage === 'ready')
  const progress = useTaskRunnerStore((state) => state.progress)
  const resume = useTaskRunnerStore((state) => state.resume)
  const running = useTaskRunnerStore((state) => state.running)
  const receiving = useFillBeforeWriteStore((state) => state.progress)

  useEffect(() => {
    if (isReady) void useTaskRunnerStore.getState().checkPending(findResumableTask)
  }, [isReady])

  if (receiving !== null) return <LoadingWindow title="기록을 불러오고 있어요" done={receiving.done} total={receiving.total} />
  if (progress !== null) {
    return (
      <TaskProgressWindow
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
    return <TaskResumeWindow tasks={resume} busy={running} onResume={() => void useTaskRunnerStore.getState().resumePending()} />
  }
  return null
}
