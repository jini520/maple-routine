/** `튜토리얼 다시 보기` 모달의 브라우저 판. 이름을 눌러도 재생하지 않는다 */
import { TUTORIAL_LIST } from '@maple-routine/core/features/tutorial/steps'

import { View } from '../../native'
import { GraduationCapIcon } from '../../parts/atoms/Icon'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { Modal } from '../../parts/organisms/Modal'
import { SettingsRow } from './SettingsRow'

/** 튜토리얼을 고르는 창의 props */
export interface TutorialListModalProps {
  onClose: () => void
}

function noop(): void {}

/**
 * 튜토리얼을 고르는 모달
 * @example <TutorialListModal onClose={noop} />
 */
export function TutorialListModal(props: TutorialListModalProps): React.JSX.Element {
  return (
    <Modal onClose={props.onClose} testId="tutorial-list-overlay" align="center">
      <Modal.Card close={{ onPress: props.onClose, testID: 'tutorial-list-close' }}>
        <View className="gap-4">
          <View className="pr-6">
            <ModalHeader icon={GraduationCapIcon} tone="primary" title="튜토리얼 다시 보기" />
          </View>
          <View testID="tutorial-list" className="gap-1.5">
            {TUTORIAL_LIST.map(({ page, label }) => (
              <SettingsRow key={page} label={label} onPress={noop} />
            ))}
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
