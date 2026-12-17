/**
 * 삭제를 예약한 계정으로 다시 들어온 사람에게 취소를 묻는 모달의 브라우저 판. 지울 날 한 칸 아래 `삭제 취소` 와 `로그아웃` 이 서고, 두 버튼은
 * 일을 하지 않는다. 닫는 수단이 없다.
 *
 * 앱은 로그인한 뒤 서버에 지울 날을 묻는다. 브라우저 판은 그 날을 장면 값으로 받고, 날짜 글자는 앱과 같은 core 함수로 만든다
 */
import { deletionDateText } from '@maple-routine/core/features/auth/account-deletion'

import { CalendarClockIcon } from '../../parts/atoms/Icon'
import { InsetNote } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

/** 계정 삭제 예약 장면 하나의 값. 앱이 서버에 물어 받는 것이다 */
export interface AccountDeletionPromptScene {
  /** 지울 날. 글자는 이 값의 브라우저 시간대 연 · 월 · 일이다. `null` 이면 예약이 없어 아무것도 그리지 않는다 */
  readonly deletesAt: Date | null
}

function noop(): void {}

/**
 * 계정 삭제 예약 모달
 * @example <AccountDeletionPrompt scene={{ deletesAt: new Date(2026, 11, 30) }} />
 */
export function AccountDeletionPrompt(props: { readonly scene: AccountDeletionPromptScene }): React.JSX.Element | null {
  const { deletesAt } = props.scene
  const busy = false

  if (deletesAt === null) return null

  return (
    <NoticeModal
      icon={CalendarClockIcon}
      tone="primary"
      title="삭제 예정인 계정이에요"
      content={<InsetNote>{`${deletionDateText(deletesAt)}에 삭제돼요. 계속 쓰려면 삭제를 취소해 주세요.`}</InsetNote>}
      action={{ label: '삭제 취소', onPress: noop, busy, disabled: busy }}
      secondaryAction={{ label: '로그아웃', onPress: noop, disabled: busy }}
      testId="account-deletion-prompt-overlay"
    />
  )
}
