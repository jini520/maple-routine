/**
 * 설정의 기록 시작일 창. 스케줄 관리 방법 창과 같은 틀(닫기 · 배지 · 제목 · 설명 · `적용`)이고, 고른 날이 지금 시작일과 같으면 `적용` 이
 * 꺼진다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useState } from 'react'
import { View } from 'react-native'

import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import { DATA_START_LABEL, DATA_START_SETTINGS_DESCRIPTION } from '@maple-routine/core/features/data-start-date/copy'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { Button, CalendarIcon } from '../../components/atoms'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
import { DataStartDateRow } from './DataStartDateRow'

export function DataStartDateModal(props: { onClose: () => void }): React.JSX.Element {
  const saved = useDataStartDateStore((state) => state.startDateKey)
  // 값이 없는 기기는 18개월 하한부터 받으므로 하한이 지금 시작일이다.
  const [current] = useState(() => saved ?? historyFloorDateKey(getCurrentKstDateKey(new Date())))
  const choice = useDataStartChoice(current)
  const [applying, setApplying] = useState(false)
  const disabled = choice.selected === current || choice.range === null || applying

  async function handleApply(): Promise<void> {
    setApplying(true)
    try {
      await useDataStartDateStore.getState().apply(choice.selected, new Date())
      props.onClose()
    } catch (error) {
      // 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다.
      if (isSaveRejected(error)) props.onClose()
      else useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setApplying(false)
    }
  }

  return (
    <Modal
      onClose={() => {
        if (!applying) props.onClose()
      }}
      testId="data-start-date-modal-overlay"
      align="center"
    >
      <Modal.Card
        close={{ onPress: props.onClose, disabled: applying }}
        footer={
          <View className="mt-4">
            <Button
              variant="primary"
              disabled={disabled}
              busy={applying}
              onPress={() => void handleApply()}
              className={`w-full items-center${disabled ? ' opacity-50' : ''}`}
            >
              적용
            </Button>
          </View>
        }
      >
        <View className="gap-4">
          {/* 제목이 닫기 X 밑으로 들어가지 않게 X 자리만큼 비운다. */}
          <View className="pr-6">
            <ModalHeader icon={CalendarIcon} tone="primary" title={DATA_START_LABEL} description={DATA_START_SETTINGS_DESCRIPTION} />
          </View>
          <DataStartDateRow dateKey={choice.selected} range={choice.range} onAskRange={choice.askRange} onChange={choice.setSelected} tone="bg-card-inset" />
        </View>
      </Modal.Card>
    </Modal>
  )
}
