/**
 * 오래 걸리는 작업의 진행률 모달 organism 의 브라우저 판. 단계 목록은 단계가 둘 이상일 때만 서고, 도는 단계의 스피너는 멈춘 한 장면이다
 */
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type {
  TaskProgressModalProps,
  TaskProgressStep,
} from '../../../src/components/organisms/TaskProgressModal/TaskProgressModal'
import { View } from '../../native'
import { CheckIcon } from '../atoms/Icon'
import { ProgressBar } from '../atoms/ProgressBar'
import { Spinner } from '../atoms/Spinner'
import { Text } from '../atoms/Text'
import { InsetRow } from '../molecules/InsetRow'
import { ModalHeader } from '../molecules/ModalHeader'
import { Modal } from './Modal'

/** 단계 한 줄. 상태 표시 · 이름 · 건수 */
function StepRow(props: { step: TaskProgressStep; unit: string }): React.JSX.Element {
  const { step } = props
  return (
    <View testID={`task-step-${step.state}`}>
      <InsetRow
        leading={
          step.state === 'done' ? (
            <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-primary">
              <CheckIcon className="h-3 w-3 text-on-primary" strokeWidth={2.5} aria-hidden />
            </View>
          ) : step.state === 'run' ? (
            <Spinner size={18} />
          ) : (
            <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
          )
        }
        label={step.label}
        sub={step.sub}
        value={
          step.state === 'wait'
            ? '대기'
            : step.state === 'done'
              ? `${step.total.toLocaleString()}${props.unit}`
              : `${step.done.toLocaleString()} / ${step.total.toLocaleString()}${props.unit}`
        }
        valueClassName={
          step.state === 'wait'
            ? 'text-xs text-text-disabled'
            : step.state === 'done'
              ? 'text-xs text-text-muted'
              : 'text-xs font-bold text-text'
        }
      />
    </View>
  )
}

export function TaskProgressModal(props: TaskProgressModalProps): React.JSX.Element {
  const unit = props.unit ?? '건'
  const percent = props.total > 0 ? Math.round((props.done * 100) / props.total) : 0
  const steps = props.steps ?? []

  return (
    <Modal onClose={() => {}} testId="task-progress" align="center">
      <Modal.Card>
        <View className="gap-4">
          <ModalHeader icon={props.icon} tone="primary" title={props.title} />

          {steps.length > 1 && (
            <View className="gap-1.5">
              {steps.map((step) => (
                <StepRow key={step.label} step={step} unit={unit} />
              ))}
            </View>
          )}

          <View className="gap-1.5">
            <ProgressBar percent={percent} aria={{ now: percent, max: 100 }} />
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-text" style={TABULAR_NUMS}>
                {`${props.done.toLocaleString()} / ${props.total.toLocaleString()}${unit}`}
              </Text>
              <Text className="text-xs font-bold text-primary-ink" style={TABULAR_NUMS}>
                {`${percent}%`}
              </Text>
            </View>
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
