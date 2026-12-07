'use client'

import { TASK_RESUME_COPY, TASK_RESUME_DESCRIPTION } from '@maple-routine/core/features/resumable-task/copy'
import type { TaskResumeView, TaskStepView } from '@maple-routine/core/features/resumable-task/store'
import { RefreshCw, type LucideIcon } from 'lucide-react'

import { ModalHeader } from '../molecules/ModalHeader'
import { ProgressMeter } from '../molecules/ProgressMeter'
import { StepRow } from '../molecules/StepRow'
import { ModalFrame } from './ModalFrame'
import { NoticeModal } from './NoticeModal'

/** 단계의 오른쪽 글자. 끝난 단계는 건수, 도는 단계는 `N / M`, 남은 단계는 `대기` 다 */
function stepValue(step: TaskStepView, unit: string): string {
  if (step.state === 'wait') return '대기'
  if (step.state === 'done') return `${step.total.toLocaleString()}${unit}`
  return `${step.done.toLocaleString()} / ${step.total.toLocaleString()}${unit}`
}

/**
 * 오래 걸리는 작업의 400 진행 창. 앱의 `TaskProgressModal` 과 같은 내용이다. 배지 아이콘 · 제목 · 단위 · 단계는 작업이 주고, 막대 ·
 * 건수 · 백분율은 이 창이 갖는다. 단계 목록은 단계가 둘 이상일 때만 선다.
 *
 * 닫을 수 없다. 작업이 끝나면 부르는 쪽이 내린다.
 *
 * @example <TaskProgressWindow icon={Crown} title="자동 수수료를 다시 계산하고 있어요" unit="건" done={812} total={1240} steps={steps} />
 */
export function TaskProgressWindow({
  icon,
  title,
  unit = '건',
  done,
  total,
  steps = [],
}: {
  readonly icon: LucideIcon
  /** 무엇을 하는 중인지 한 문장. `…하고 있어요` */
  readonly title: string
  /** 건수의 단위 */
  readonly unit?: string
  readonly done: number
  readonly total: number
  readonly steps?: readonly TaskStepView[]
}) {
  return (
    <ModalFrame width={400} label={title} className="gap-4 rounded-[28px] p-[22px]">
      <ModalHeader icon={icon} tone="accent" title={title} />
      {steps.length > 1 ? (
        <div className="flex flex-col gap-1.5">
          {steps.map((step) => (
            <StepRow key={step.label} label={step.label} sub={step.sub} state={step.state} value={stepValue(step, unit)} />
          ))}
        </div>
      ) : null}
      <ProgressMeter label={title} done={done} total={total} unit={unit} />
    </ModalFrame>
  )
}

/**
 * 페이지가 중간에 닫혀 끝나지 않은 작업을 이어서 할지 묻는 400 창. 앱의 `TaskResumeModal` 과 같은 내용이고 제목 · 버튼은 같은 core
 * 문구다. 작업마다 이름 · 멈춘 곳까지의 막대 · 건수를 한 줄에 보인다.
 *
 * 미루면 일부만 바뀐 기록으로 금액을 계산하게 되어 버튼이 하나이고 닫을 수 없다.
 *
 * @example <TaskResumeWindow tasks={resume} busy={running} onResume={resumePending} />
 */
export function TaskResumeWindow({
  tasks,
  busy,
  onResume,
}: {
  readonly tasks: readonly TaskResumeView[]
  readonly busy: boolean
  readonly onResume: () => void
}) {
  return (
    <NoticeModal
      icon={RefreshCw}
      tone="accent"
      title={TASK_RESUME_COPY.title}
      description={TASK_RESUME_DESCRIPTION.web}
      content={tasks.map((task) => {
        const percent = task.total > 0 ? Math.round((task.done * 100) / task.total) : 0
        return (
          <div key={task.name} className="flex flex-col gap-1.5 rounded-[10px] bg-field px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-text">{task.name}</span>
              {task.waiting ? (
                <span className="text-xs text-text-subtle">대기</span>
              ) : (
                <span className="text-xs font-bold text-text tabular-nums">{`${task.done.toLocaleString()} / ${task.total.toLocaleString()}${task.unit}`}</span>
              )}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-hover">
              <div className="h-full rounded-full bg-accent" style={{ width: `${task.waiting ? 0 : percent}%` }} />
            </div>
          </div>
        )
      })}
      action={{ label: TASK_RESUME_COPY.action, onClick: onResume, busy }}
    />
  )
}
