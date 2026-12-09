import type { ReactNode } from 'react'

import type { Cards } from '../../card'
import { Button } from '../../parts/atoms/Button'
import { Text } from '../../parts/atoms/Text'
import { Modal, ModalSurface } from '../../parts/organisms/Modal'

const noop = (): void => undefined

/** 모달 층이 덮는 장면 상자. 앱의 화면 한 장 자리 */
function Scene(props: { label: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-xl" style={{ width: 320, height: 240 }}>
        {props.children}
      </div>
    </div>
  )
}

export const cards: Cards = {
  Modal: {
    height: 300,
    width: 1060,
    render: () => (
      <div className="flex flex-row items-start gap-6">
        <Scene label="Modal.Card · align top · close · footer">
          <Modal onClose={noop}>
            <Modal.Card close={{ onPress: noop }} footer={<Button variant="primary" onPress={noop} className="mt-4 w-full items-center">확인</Button>}>
              <Text className="text-sm text-text">카드 내용</Text>
            </Modal.Card>
          </Modal>
        </Scene>
        <Scene label="Modal.Panel · align center · 바탕은 호출부">
          <Modal onClose={noop} align="center">
            <Modal.Panel>
              <Text className="text-sm text-text">패널 내용</Text>
            </Modal.Panel>
          </Modal>
        </Scene>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-text-muted">ModalSurface · padding p-4</span>
          <div style={{ width: 320 }}>
            <ModalSurface padding="p-4" close={{ onPress: noop }}>
              <Text className="text-sm text-text">카드 내용</Text>
            </ModalSurface>
          </div>
        </div>
      </div>
    ),
  },
}
