/** `튜토리얼 다시 보기` 모달. 이름을 누르면 그 튜토리얼을 재생하므로 버튼 줄이 없다. */
import { TUTORIAL_LIST, type TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { View } from 'react-native'

import { GraduationCapIcon } from '../../components/atoms'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
import { SettingsRow } from './SettingsRow'

export interface TutorialListModalProps {
  onSelect: (page: TutorialPage) => void
  onClose: () => void
}

/** @example <TutorialListModal onSelect={play} onClose={() => setShowTutorials(false)} /> */
export function TutorialListModal(props: TutorialListModalProps): React.JSX.Element {
  return (
    <Modal onClose={props.onClose} testId="tutorial-list-overlay" align="center">
      <Modal.Card close={{ onPress: props.onClose, testID: 'tutorial-list-close' }}>
        <View className="gap-4">
          {/* 제목이 닫기 X 밑으로 들어가지 않게 X 자리만큼 비운다. */}
          <View className="pr-6">
            <ModalHeader icon={GraduationCapIcon} tone="primary" title="튜토리얼 다시 보기" />
          </View>
          <View testID="tutorial-list" className="gap-1.5">
            {TUTORIAL_LIST.map(({ page, label }) => (
              <SettingsRow key={page} label={label} onPress={() => props.onSelect(page)} />
            ))}
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
