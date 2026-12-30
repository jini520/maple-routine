/**
 * 업데이트 뒤 한 번 묻는 기록 시작일 창. MVP 등급 창과 같은 틀(배지 · 제목 · 설명 · 아래 `확인`)이고 닫기 X 가 없다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useState } from 'react'
import { View } from 'react-native'

import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import { DATA_START_DESCRIPTION, DATA_START_TITLE } from '@maple-routine/core/features/data-start-date/copy'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { Button, CalendarIcon } from '../../components/atoms'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
import { DataStartDateRow } from './DataStartDateRow'

export function DataStartDateAskModal(): React.JSX.Element {
  const choice = useDataStartChoice(null)
  const [busy, setBusy] = useState(false)

  async function confirm(): Promise<void> {
    setBusy(true)
    try {
      await useDataStartDateStore.getState().apply(choice.selected, new Date())
    } catch (error) {
      // 다른 기기 때문에 거절된 저장은 스토어가 창을 닫았고 저장이 이미 알렸다.
      if (!isSaveRejected(error)) useToastStore.getState().showError('저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    // 닫기 X 가 없다. 그대로 `확인` 을 누르면 기본값인 18개월 하한이 적혀 보이는 기록이 바뀌지 않는다.
    <Modal onClose={() => {}} testId="data-start-date" align="center">
      <Modal.Card
        footer={
          <View className="mt-4">
            <Button
              variant="primary"
              busy={busy}
              disabled={choice.range === null && !choice.failed}
              onPress={() => void confirm()}
              className="w-full items-center"
            >
              확인
            </Button>
          </View>
        }
      >
        <View className="gap-4">
          <ModalHeader icon={CalendarIcon} tone="primary" title={DATA_START_TITLE} description={DATA_START_DESCRIPTION} />
          <DataStartDateRow dateKey={choice.selected} range={choice.range} onAskRange={choice.askRange} onChange={choice.setSelected} tone="bg-card-inset" />
        </View>
      </Modal.Card>
    </Modal>
  )
}
