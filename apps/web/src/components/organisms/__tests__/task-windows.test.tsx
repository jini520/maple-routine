// 웹의 작업 진행 창과 이어서 하기 창. 작업을 돌리고 이어서 하는 일은 core 러너가 하고 그쪽 시험이 본다. 여기서는 창이 앱과 같은 규칙으로
// 서는지 본다. 단계 목록은 단계가 둘 이상일 때만, 두 창 모두 닫기가 없고, 기다리는 작업은 `대기` 다.
import type { TaskStepView } from '@maple-routine/core/features/resumable-task/store'
import { Crown } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'

import { TaskProgressWindow, TaskResumeWindow } from '../TaskWindows'

const step = (label: string, state: TaskStepView['state']): TaskStepView => ({ label, state, done: 3, total: 10 })

describe('작업 진행 창', () => {
  it('단계 목록은 단계가 둘 이상일 때만 선다', () => {
    const one = renderToStaticMarkup(<TaskProgressWindow icon={Crown} title="계산하고 있어요" done={3} total={10} steps={[step('판매 기록', 'run')]} />)
    const two = renderToStaticMarkup(
      <TaskProgressWindow icon={Crown} title="계산하고 있어요" done={3} total={20} steps={[step('판매 기록', 'done'), step('드롭 판매가', 'run')]} />,
    )

    expect(one).not.toContain('data-state')
    expect(two).toContain('data-state="done"')
    expect(two).toContain('data-state="run"')
  })

  // 닫아도 작업은 계속 도는데 화면은 다 끝난 것처럼 보인다.
  it('닫기가 없다', () => {
    expect(renderToStaticMarkup(<TaskProgressWindow icon={Crown} title="계산하고 있어요" done={3} total={10} />)).not.toContain('닫기')
  })
})

describe('이어서 하기 창', () => {
  const markup = renderToStaticMarkup(
    <TaskResumeWindow
      tasks={[
        { name: '지난 기록 수수료 적용', done: 400, total: 1000, unit: '건', waiting: false },
        { name: '자동 수수료 다시 계산', done: 0, total: 300, unit: '건', waiting: true },
      ]}
      busy={false}
      onResume={() => {}}
    />,
  )

  // 미루면 일부만 바뀐 기록으로 금액을 계산하게 된다.
  it('버튼은 이어서 진행하기 하나이고 닫기가 없다', () => {
    expect(markup.match(/<button/g)).toHaveLength(1)
    expect(markup).toContain('이어서 진행하기')
  })

  it('멈춘 작업은 건수를, 기다리는 작업은 대기를 적는다', () => {
    expect(markup).toContain('400 / 1,000건')
    expect(markup).toContain('대기')
    expect(markup).not.toContain('0 / 300건')
  })
})
