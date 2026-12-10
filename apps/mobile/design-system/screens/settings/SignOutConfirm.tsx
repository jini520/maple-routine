/**
 * 로그아웃 확인의 브라우저 판. 되돌릴 수 있는 일이라 주 버튼이 로그아웃이다
 */
import { SIGN_OUT_CONFIRM_NOTE } from '@maple-routine/core/features/settings/account-copy'

import type { SignOutConfirmProps } from '../../../src/app/settings/SignOutConfirm'
import { CircleUserRoundIcon } from '../../parts/atoms/Icon'
import { InsetNote } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

/**
 * 로그아웃 물음. 닫혀 있으면 아무것도 그리지 않는다
 * @example <SignOutConfirm isOpen isSigningOut={false} onConfirm={noop} onCancel={noop} />
 */
export function SignOutConfirm(props: SignOutConfirmProps): React.JSX.Element | null {
  if (!props.isOpen) return null

  return (
    <NoticeModal
      icon={CircleUserRoundIcon}
      tone="primary"
      title="로그아웃할까요?"
      content={<InsetNote>{SIGN_OUT_CONFIRM_NOTE}</InsetNote>}
      action={{ label: '로그아웃', onPress: props.onConfirm, busy: props.isSigningOut, disabled: props.isSigningOut }}
      onClose={props.onCancel}
      closeDisabled={props.isSigningOut}
      testId="sign-out-confirm-overlay"
    />
  )
}
