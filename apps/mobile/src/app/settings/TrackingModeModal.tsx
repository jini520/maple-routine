/**
 * 스케줄 관리 방법(자동/수동) 전환 모달. **선택 → 확인 2단계**.
 */
import { useState } from 'react'
import { View } from 'react-native'

import { SAVE_FAILED } from '@maple-routine/core/features/manual-save/copy'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { TRACKING_MODE_SEED_FAILED_TOAST } from '@maple-routine/core/features/tracking-mode/copy'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'

import { Button, ListChecksIcon } from '../../components/atoms'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
import { reloadTabStores } from './reload-tab-stores'
import { TrackingModeSelector } from './TrackingModeSelector'

export interface TrackingModeModalProps {
  onClose: () => void
}

export function TrackingModeModal(props: TrackingModeModalProps): React.JSX.Element {
  const { mode, setMode } = useTrackingModeStore()
  // 옵션 탭은 고르는 것일 뿐이다. 고른 값을 여기서 들고 있다가 "적용"에서
  // 한 번만 setMode를 부른다. 탭이 곧 적용이면 잘못 누른 것을 되돌릴 자리가 없다.
  const [selected, setSelected] = useState<TrackingMode>(mode)
  const [isApplying, setIsApplying] = useState(false)
  const isUnchanged = selected === mode

  async function handleApply(): Promise<void> {
    if (isUnchanged) return
    setIsApplying(true)
    // setMode는 서버가 저장을 받은 뒤에만 resolve된다. 그 전에 닫으면 사용자가 방금 고른 모드가 아직
    // 준비 안 된 상태를 보게 되므로 await 후 닫는다.
    let unseeded: number
    try {
      ;({ unseeded } = await setMode(selected))
    } catch (error) {
      // 서버가 받지 않으면 모드가 그대로다. 창을 지키고 알린다. 다른 기기 때문에 거절된 저장만 닫는다.
      if (isSaveRejected(error)) {
        props.onClose()
        return
      }
      useToastStore.getState().showError(SAVE_FAILED)
      setIsApplying(false)
      return
    }
    // 시드는 저장소를 채우지만 수동 모드의 표시 목록을 정하는 것은 스토어
    // 메모리의 사본(`manualTrackedByOcid`)이고, RN 탭 화면은 마운트된 채 남아 스스로 다시 읽지
    // 않는다. 이 줄이 없으면 자동 → 수동 직후 세 탭이 "모드는 수동인데 멤버십은 빈 맵"을 그린다
    // (보스 탭의 "추적할 주간 보스가 없습니다", 새로고침해야 나옴). **시드 뒤여야 한다**. 먼저
    // 읽히면 그 회차가 옛 멤버십을 담는다.
    reloadTabStores(['content', 'boss'])
    props.onClose()
    // 못 채운 캐릭터가 있어도 모드는 이미 수동이라 닫는다.
    if (unseeded > 0) useToastStore.getState().showError(TRACKING_MODE_SEED_FAILED_TOAST)
  }

  return (
    <Modal
      // 시드(setMode) 진행 중에는 오버레이 클릭으로 닫히지 않게 한다. "캐릭터 관리 저장 진행률
      // 모달"과 동일 원칙(저장 도중엔 닫을 수 없다).
      onClose={() => {
        if (!isApplying) props.onClose()
      }}
      testId="tracking-mode-modal-overlay"
      align="center"
    >
      <Modal.Card
        close={{ onPress: props.onClose, disabled: isApplying, testID: 'tracking-mode-modal-close' }}
        footer={
          // 모드 전환은 파괴적 동작이 아니라 진행 동작이라 위험 색이 아니다.
          <View className="mt-4">
            <Button
              variant="primary"
              // 바뀐 것이 없으면 누를 것도 없다. 닫기는 닫기 X · 오버레이가 맡는다.
              disabled={isUnchanged || isApplying}
              busy={isApplying}
              onPress={() => {
                void handleApply()
              }}
              className={`w-full items-center${isUnchanged || isApplying ? ' opacity-50' : ''}`}
            >
              적용
            </Button>
          </View>
        }
      >
        <View className="gap-4">
          {/* 제목이 닫기 X 밑으로 들어가지 않게 X 자리만큼 비운다. */}
          <View className="pr-6">
            <ModalHeader
              icon={ListChecksIcon}
              tone="primary"
              title="스케줄 관리 방법"
              description="진행 상황을 어떻게 관리할지 선택해주세요."
            />
          </View>
          <TrackingModeSelector mode={selected} isApplying={isApplying} onSelect={setSelected} />
        </View>
      </Modal.Card>
    </Modal>
  )
}
