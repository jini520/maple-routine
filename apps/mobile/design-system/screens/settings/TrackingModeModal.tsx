/**
 * 스케줄 관리 방법(자동/수동) 모달의 브라우저 판. 앱이 스토어에서 읽는 지금 방법을 `mode` 로 받고, 고른 칸은 모달 안에서만 바뀐다. `적용` 은
 * 일을 하지 않는다
 */
import { useState } from 'react'

import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'

import type { TrackingModeModalProps } from '../../../src/app/settings/TrackingModeModal'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { ListChecksIcon } from '../../parts/atoms/Icon'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { Modal } from '../../parts/organisms/Modal'
import { TrackingModeSelector } from './TrackingModeSelector'

function noop(): void {}

/**
 * 스케줄 관리 방법 모달
 * @example <TrackingModeModal mode="auto" onClose={noop} />
 */
export function TrackingModeModal(
  props: TrackingModeModalProps & {
    /** 지금 적용된 방법. 처음 고른 칸이고, 이것과 같은 칸이면 `적용` 이 꺼진다 */
    readonly mode: TrackingMode
  },
): React.JSX.Element {
  const [selected, setSelected] = useState<TrackingMode>(props.mode)
  const isUnchanged = selected === props.mode

  return (
    <Modal onClose={props.onClose} testId="tracking-mode-modal-overlay" align="center">
      <Modal.Card
        close={{ onPress: props.onClose, testID: 'tracking-mode-modal-close' }}
        footer={
          <View className="mt-4">
            <Button
              variant="primary"
              disabled={isUnchanged}
              onPress={noop}
              className={`w-full items-center${isUnchanged ? ' opacity-50' : ''}`}
            >
              적용
            </Button>
          </View>
        }
      >
        <View className="gap-4">
          <View className="pr-6">
            <ModalHeader
              icon={ListChecksIcon}
              tone="primary"
              title="스케줄 관리 방법"
              description="진행 상황을 어떻게 관리할지 선택해주세요."
            />
          </View>
          <TrackingModeSelector mode={selected} isApplying={false} onSelect={setSelected} />
        </View>
      </Modal.Card>
    </Modal>
  )
}
