/**
 * 불러오는 중을 한 장으로 말하는 모달 organism 의 브라우저 판. 분모를 모르면 바는 서 있고 숫자 자리에 `-` 가 선다
 */
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { LoadingModalProps } from '../../../src/components/organisms/LoadingModal/LoadingModal'
import { View } from '../../native'
import { ProgressBar } from '../atoms/ProgressBar'
import { Text } from '../atoms/Text'
import { ModalHeader } from '../molecules/ModalHeader'
import { Modal } from './Modal'

export function LoadingModal(props: LoadingModalProps): React.JSX.Element {
  const total = props.total ?? 0
  const done = props.done ?? 0
  /** 분모가 왔나 */
  const known = total > 0
  const percent = known ? Math.min(100, Math.round((done / total) * 100)) : 0

  return (
    <Modal onClose={() => {}} align="center" testId="loading-modal">
      <Modal.Card>
        <View className="gap-4">
          <ModalHeader busy tone="primary" title={props.title} />
          <View testID="loading-modal-progress" className="w-full gap-1.5">
            <ProgressBar percent={percent} aria={known ? { now: done, max: total } : undefined} />
            <View className="flex-row justify-between">
              <Text className="text-xs text-text" style={TABULAR_NUMS}>
                {known ? `${done} / ${total}` : '- / -'}
              </Text>
              <Text className="text-xs font-bold text-primary-ink" style={TABULAR_NUMS}>
                {known ? `${percent}%` : '-'}
              </Text>
            </View>
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
