/**
 * 계정 삭제 확인의 브라우저 판. 되돌릴 수 없는 일이라 주 버튼이 취소이고 삭제는 아래 위험 색 글자 버튼이다
 */
import { DELETE_ACCOUNT_CONFIRM_NOTE } from '@maple-routine/core/features/settings/account-copy'

import type { DeleteAccountConfirmProps } from '../../../src/app/settings/DeleteAccountConfirm'
import { AlertTriangleIcon } from '../../parts/atoms/Icon'
import { InsetNote } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

/**
 * 계정 삭제 물음. 닫혀 있으면 아무것도 그리지 않는다
 * @example <DeleteAccountConfirm isOpen isDeleting={false} onConfirm={noop} onCancel={noop} />
 */
export function DeleteAccountConfirm(props: DeleteAccountConfirmProps): React.JSX.Element | null {
  if (!props.isOpen) return null

  return (
    <NoticeModal
      icon={AlertTriangleIcon}
      tone="error"
      title="계정을 삭제할까요?"
      content={<InsetNote>{DELETE_ACCOUNT_CONFIRM_NOTE}</InsetNote>}
      action={{ label: '취소', onPress: props.onCancel, disabled: props.isDeleting }}
      secondaryAction={{
        label: '계정 삭제',
        onPress: props.onConfirm,
        danger: true,
        busy: props.isDeleting,
        disabled: props.isDeleting,
      }}
      onClose={props.onCancel}
      closeDisabled={props.isDeleting}
      testId="delete-account-confirm-overlay"
    />
  )
}
