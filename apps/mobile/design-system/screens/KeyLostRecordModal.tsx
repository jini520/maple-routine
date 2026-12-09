/**
 * 키가 없는 부계정의 흐린 기록을 누르면 뜨는 모달의 브라우저 판. 키 등록과 기록 삭제는 일을 하지 않는다
 */
import type { KeyLostRecordModal as AppKeyLostRecordModal } from '../../src/app/KeyLostRecordModal'
import { KeyRoundIcon } from '../parts/atoms/Icon'
import { NoticeModal } from '../parts/organisms/NoticeModal'

const noop = (): void => {}

export function KeyLostRecordModal(props: Parameters<typeof AppKeyLostRecordModal>[0]): React.JSX.Element {
  return (
    <NoticeModal
      icon={KeyRoundIcon}
      tone="primary"
      title="키가 없는 계정의 기록이에요"
      description="이 계정의 API 키가 없거나 유효하지 않아 합계에서 뺐어요."
      action={{ label: 'API 키 등록', onPress: noop }}
      secondaryAction={{ label: '기록 삭제', onPress: noop, danger: true }}
      onClose={props.onClose}
      testId="key-lost-record-modal"
    />
  )
}
