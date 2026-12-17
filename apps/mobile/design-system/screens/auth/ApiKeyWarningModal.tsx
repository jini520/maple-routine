/**
 * `API 키로 시작하기` 를 누르면 뜨는 경고의 브라우저 판. 잠긴 기능 칸과 설명 칸 아래 넥슨 로그인과 `그래도 API 키로 시작하기` 가 선다
 */
import { keepWords } from '@maple-routine/core/lib/keep-words'

import type { ApiKeyWarningModal as AppApiKeyWarningModal } from '../../../src/app/auth/ApiKeyWarningModal'
import { Pressable, View } from '../../native'
import { AlertTriangleIcon, LockIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { INSET_ROW_CLASS } from '../../parts/molecules/InsetRow'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { NexonLoginButton } from '../../parts/molecules/NexonLoginButton'
import { Modal } from '../../parts/organisms/Modal'

/**
 * API 키 경고 모달
 * @example <ApiKeyWarningModal onClose={noop} onNexonLogin={noop} onContinueWithApiKey={noop} />
 */
export function ApiKeyWarningModal(props: Parameters<typeof AppApiKeyWarningModal>[0]): React.JSX.Element {
  return (
    <Modal testId="api-key-warning" align="center" onClose={props.onClose}>
      <Modal.Card close={{ onPress: props.onClose, testID: 'api-key-warning-close' }}>
        <View className="gap-4">
          {/* 제목이 닫기 X 밑으로 들어가지 않게 X 자리만큼 비운다 */}
          <View className="pr-6">
            <ModalHeader icon={AlertTriangleIcon} tone="error" title="API 키로 시작할까요?" />
          </View>

          <View className="gap-1.5">
            <View className={`flex-row items-center gap-2.5 ${INSET_ROW_CLASS}`}>
              <LockIcon className="h-[18px] w-[18px] text-error-ink" strokeWidth={1.75} aria-hidden />
              <Text className="flex-1 text-sm text-text">{keepWords('일부 기능은 넥슨 로그인으로만 쓸 수 있어요')}</Text>
            </View>
            <View className={INSET_ROW_CLASS}>
              <Text className="text-sm text-text-muted">{keepWords('앞으로 나오는 기능도 넥슨 로그인을 기준으로 만들어요.')}</Text>
            </View>
          </View>

          <View className="gap-1">
            <NexonLoginButton onPress={props.onNexonLogin} />
            <Pressable
              role="button"
              onPress={props.onContinueWithApiKey}
              className="self-center px-3 pb-0.5 pt-2.5"
            >
              <Text className="text-xs text-text-muted">그래도 API 키로 시작하기</Text>
            </Pressable>
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
