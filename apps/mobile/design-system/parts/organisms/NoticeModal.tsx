/**
 * 알리거나 확인을 받는 모달 organism 의 브라우저 판. 머리 줄 · 내용 · 옵션 · 주 버튼 · 부 버튼 또는 링크의 자리와 간격은 앱과 같고, 닫을 수
 * 있는가는 `onClose` 하나가 정한다
 */
import type { NoticeModalProps } from '../../../src/components/organisms/NoticeModal/NoticeModal'
import { Pressable, View } from '../../native'
import { Button } from '../atoms/Button'
import { ExternalLinkIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'
import { ModalHeader } from '../molecules/ModalHeader'
import { Modal } from './Modal'

const noop = (): void => {}

export function NoticeModal(props: NoticeModalProps): React.JSX.Element {
  const { testId, onClose } = props
  const closesOutside = onClose === undefined || props.closeDisabled === true ? noop : onClose

  return (
    <Modal onClose={closesOutside} testId={testId} align="center">
      <Modal.Card
        close={onClose === undefined ? undefined : { onPress: onClose, disabled: props.closeDisabled, testID: `${testId}-close` }}
        footer={
          <View className="mt-4 gap-1">
            <Button
              testID={`${testId}-primary`}
              variant="primary"
              onPress={props.action.onPress}
              busy={props.action.busy}
              disabled={props.action.disabled}
              className={`w-full items-center${props.action.disabled === true ? ' opacity-50' : ''}`}
            >
              {props.action.label}
            </Button>
            {props.secondaryAction !== undefined && (
              <Button
                testID={`${testId}-secondary`}
                variant={props.secondaryAction.danger === true ? 'dangerText' : 'text'}
                size="sm"
                onPress={props.secondaryAction.onPress}
                busy={props.secondaryAction.busy}
                disabled={props.secondaryAction.disabled}
                className={`self-center${props.secondaryAction.disabled === true ? ' opacity-50' : ''}`}
              >
                {props.secondaryAction.label}
              </Button>
            )}
            {props.link !== undefined && (
              <Pressable
                testID={`${testId}-link`}
                role="link"
                onPress={props.link.onPress}
                className="flex-row items-center gap-1 self-center px-3.5 py-1.5"
              >
                <Text className="text-xs font-semibold text-primary-ink">{props.link.label}</Text>
                <ExternalLinkIcon className="h-3 w-3 text-primary-ink" aria-hidden />
              </Pressable>
            )}
          </View>
        }
      >
        <View className="gap-4">
          {/* 제목이 닫기 X 밑으로 들어가지 않게 X 자리만큼 비운다 */}
          <View testID={`${testId}-header`} className={onClose === undefined ? undefined : 'pr-6'}>
            <ModalHeader
              icon={props.icon}
              bare={props.icon === undefined}
              tone={props.tone}
              title={props.title}
              description={props.description}
              testId={testId}
              titleTestId={props.titleTestId}
            />
          </View>
          {props.content !== undefined && <View testID={`${testId}-content`}>{props.content}</View>}
          {props.option !== undefined && <View testID={`${testId}-option`}>{props.option}</View>}
        </View>
      </Modal.Card>
    </Modal>
  )
}
