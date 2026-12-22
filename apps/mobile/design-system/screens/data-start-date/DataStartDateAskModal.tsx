/**
 * 업데이트 뒤 한 번 묻는 기록 시작일 창의 브라우저 판. MVP 등급 창과 같은 틀(배지 · 제목 · 설명 · 아래 `확인`)이고 닫기 X 가 없다
 */
import { DATA_START_DESCRIPTION, DATA_START_TITLE } from '@maple-routine/core/features/data-start-date/copy'

import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { CalendarIcon } from '../../parts/atoms/Icon'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { Modal } from '../../parts/organisms/Modal'
import { DataStartDateRow } from './DataStartDateRow'
import type { DataStartDateScene } from './DataStartDateScreen'

function noop(): void {}

/**
 * 업데이트 뒤 기록 시작일 창
 * @example <DataStartDateAskModal scene={{ selected: '2025-05-29', range: { min: '2025-05-29', max: '2026-11-26' } }} />
 */
export function DataStartDateAskModal(props: { readonly scene: DataStartDateScene }): React.JSX.Element {
  return (
    <Modal onClose={noop} testId="data-start-date" align="center">
      <Modal.Card
        footer={
          <View className="mt-4">
            <Button variant="primary" onPress={noop} className="w-full items-center">
              확인
            </Button>
          </View>
        }
      >
        <View className="gap-4">
          <ModalHeader icon={CalendarIcon} tone="primary" title={DATA_START_TITLE} description={DATA_START_DESCRIPTION} />
          <DataStartDateRow dateKey={props.scene.selected} range={props.scene.range} onChange={noop} tone="bg-card-inset" />
        </View>
      </Modal.Card>
    </Modal>
  )
}
