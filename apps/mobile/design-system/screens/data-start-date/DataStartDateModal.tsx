/**
 * 설정의 기록 시작일 창의 브라우저 판. 스케줄 관리 방법 창과 같은 틀(닫기 · 배지 · 제목 · 설명 · `적용`)이다.
 *
 * 앱은 고른 날이 지금 시작일과 같으면 `적용` 을 끈다. 브라우저 판은 장면의 고른 날을 지금 시작일(`current`)과 견준다
 */
import { DATA_START_LABEL, DATA_START_SETTINGS_DESCRIPTION } from '@maple-routine/core/features/data-start-date/copy'

import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { CalendarIcon } from '../../parts/atoms/Icon'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { Modal } from '../../parts/organisms/Modal'
import { DataStartDateRow } from './DataStartDateRow'
import type { DataStartDateScene } from './DataStartDateScreen'

function noop(): void {}

/**
 * 설정의 기록 시작일 창
 * @example <DataStartDateModal onClose={noop} current="2025-05-29" scene={{ selected: '2025-05-29', range }} />
 */
export function DataStartDateModal(props: {
  readonly onClose: () => void
  /** 지금 시작일. 앱은 기록 시작일 스토어의 값이고, 없으면 18개월 하한이다 */
  readonly current: string
  readonly scene: DataStartDateScene
}): React.JSX.Element {
  const disabled = props.scene.selected === props.current
  return (
    <Modal onClose={props.onClose} testId="data-start-date-modal-overlay" align="center">
      <Modal.Card
        close={{ onPress: props.onClose }}
        footer={
          <View className="mt-4">
            <Button variant="primary" disabled={disabled} onPress={noop} className={`w-full items-center${disabled ? ' opacity-50' : ''}`}>
              적용
            </Button>
          </View>
        }
      >
        <View className="gap-4">
          <View className="pr-6">
            <ModalHeader icon={CalendarIcon} tone="primary" title={DATA_START_LABEL} description={DATA_START_SETTINGS_DESCRIPTION} />
          </View>
          <DataStartDateRow dateKey={props.scene.selected} range={props.scene.range} onChange={noop} tone="bg-card-inset" />
        </View>
      </Modal.Card>
    </Modal>
  )
}
