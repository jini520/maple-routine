/**
 * 저장된 키로 조회가 막힌 것을 알리는 모달의 브라우저 판. 무효 키와 넥슨 로그인 만료는 닫을 수 없는 `확인` 하나의 알림이고, 호출 한도(429)는
 * 다시 시도 모달이다. 버튼은 일을 하지 않고, `다른 키 입력` 이 여는 키 입력 시트는 열지 않는다.
 *
 * 앱은 인증 스토어의 알림을 읽고, 무효 키의 가는 곳과 429 키가 어느 계정의 키인지를 스토어에 물어 정한다. 브라우저 판은 셋 다 장면 값으로
 * 받는다
 */
import type { InvalidKeyDestination } from '@maple-routine/core/features/auth/key-problem'
import type { ApiKeyNotice, ApiKeyNoticeKind } from '@maple-routine/core/features/auth/state'

import { CircleUserRoundIcon, KeyRoundIcon } from '../../parts/atoms/Icon'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { RateLimitNoticeModal } from './RateLimitNoticeModal'

/** 키 알림 장면 하나의 값. 앱의 인증 스토어가 든 알림과, 그 알림을 두고 스토어가 답한 값이다 */
export interface ApiKeyNoticeModalScene {
  /** 알림. `null` 이면 아무것도 그리지 않는다. `attempt` 는 429 만 쓰고, 2 부터 `다른 키 입력` 이 주 버튼이다 */
  readonly notice: Pick<ApiKeyNotice, 'kind' | 'attempt'> | null
  /** 무효 키 알림의 확인 뒤 가는 곳. 본문이 이것으로 갈린다. `null` 이면 아직 정해지지 않아 무효 키 알림을 그리지 않는다 */
  readonly destination: InvalidKeyDestination | null
  /** 429 키가 메인 키(`main`)인지 부계정 키(`sub`)인지. `null` 이면 어느 계정의 키인지 몰라 `다시 시도` 만 둔다 */
  readonly keyRole: 'main' | 'sub' | null
}

interface NoticeCopy {
  icon: typeof KeyRoundIcon
  title: string
  body: string
}

// 다음에 무슨 일이 일어나는지 먼저 말한다. 확인을 누르면 화면이 바뀌기 때문이다
const INVALID_KEY_BODY: Record<InvalidKeyDestination, string> = {
  accounts: '이 키의 캐릭터를 추적에서 빼고 계정 관리로 이동합니다.',
  characterSetup: '이 키의 캐릭터를 추적에서 빼고 캐릭터 설정으로 이동합니다.',
  signIn: '키 입력 화면으로 이동합니다.',
}

const NOTICE_COPY: Record<Exclude<ApiKeyNoticeKind, 'rateLimited'>, NoticeCopy> = {
  invalid: {
    icon: KeyRoundIcon,
    title: 'API 키가 더 이상 유효하지 않습니다',
    body: INVALID_KEY_BODY.signIn,
  },
  signInRequired: {
    icon: CircleUserRoundIcon,
    title: '넥슨 로그인이 만료됐습니다',
    body: '다시 로그인해주세요.',
  },
}

function noop(): void {}

/**
 * 키 알림 모달. 알림의 종류가 무효 키 · 로그인 만료 · 호출 한도 가운데 무엇인지에 따라 그린다
 * @example <ApiKeyNoticeModal scene={{ notice: { kind: 'rateLimited', attempt: 2 }, destination: null, keyRole: 'main' }} />
 */
export function ApiKeyNoticeModal(props: { readonly scene: ApiKeyNoticeModalScene }): React.JSX.Element | null {
  const { notice, keyRole } = props.scene

  if (notice === null) return null

  if (notice.kind === 'rateLimited') {
    return (
      <RateLimitNoticeModal attempt={notice.attempt ?? 1} canEnterOtherKey={keyRole !== null} onRetry={noop} onEnterOtherKey={noop} />
    )
  }

  // 가는 곳은 무효 키 알림의 것일 때만 쓴다
  const destination = notice.kind === 'invalid' ? props.scene.destination : null
  if (notice.kind === 'invalid' && destination === null) return null

  return (
    <NoticeModal
      icon={NOTICE_COPY[notice.kind].icon}
      tone="error"
      title={NOTICE_COPY[notice.kind].title}
      description={destination !== null ? INVALID_KEY_BODY[destination] : NOTICE_COPY[notice.kind].body}
      action={{ label: '확인', onPress: noop }}
      // 닫을 수 없어 `onClose` 를 넘기지 않는다
      testId="api-key-notice-overlay"
    />
  )
}
