/**
 * 끝나지 않은 작업을 이어서 할지 묻는 모달 organism 의 브라우저 판. 제목 · 설명 · 버튼은 core 문구이고, 작업 줄만 작업이 준다
 */
import { TASK_RESUME_COPY, TASK_RESUME_DESCRIPTION } from '@maple-routine/core/features/resumable-task/copy'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { TaskResumeModal as AppTaskResumeModal } from '../../../src/components/organisms/TaskResumeModal/TaskResumeModal'
import { View } from '../../native'
import { RefreshCwIcon } from '../atoms/Icon'
import { ProgressBar } from '../atoms/ProgressBar'
import { Text } from '../atoms/Text'
import { INSET_ROW_CLASS } from '../molecules/InsetRow'
import { NoticeModal } from './NoticeModal'

export function TaskResumeModal(props: Parameters<typeof AppTaskResumeModal>[0]): React.JSX.Element {
  return (
    <NoticeModal
      icon={RefreshCwIcon}
      tone="primary"
      title={TASK_RESUME_COPY.title}
      content={
        <View className="gap-1.5">
          {props.tasks.map((task, index) => {
            const percent = task.total > 0 ? Math.round((task.done * 100) / task.total) : 0
            return (
              <View key={task.name} testID={`task-resume-${index}`} className={`gap-1.5 ${INSET_ROW_CLASS}`}>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-xs font-semibold text-text">{task.name}</Text>
                  {task.waiting ? (
                    <Text className="text-xs text-text-disabled">대기</Text>
                  ) : (
                    <Text className="text-xs font-bold text-text" style={TABULAR_NUMS}>
                      {`${task.done.toLocaleString()} / ${task.total.toLocaleString()}${task.unit ?? '건'}`}
                    </Text>
                  )}
                </View>
                <ProgressBar percent={task.waiting ? 0 : percent} />
              </View>
            )
          })}
        </View>
      }
      description={TASK_RESUME_DESCRIPTION.app}
      action={{ label: TASK_RESUME_COPY.action, onPress: props.onResume, busy: props.busy }}
      testId="task-resume"
    />
  )
}
