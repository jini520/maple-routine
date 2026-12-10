/**
 * 넣은 키가 개발 단계라 안 받았다는 것을 알리는 모달의 브라우저 판. 넣은 키와 필요한 키 두 칸 아래 `다시 입력하기` 와 발급 안내 링크가 서고,
 * 버튼 · 링크 · 닫기는 일을 하지 않는다.
 *
 * 앱은 인증 스토어의 개발 단계 차단 여부를 읽는다. 브라우저 판은 그 값을 장면 값으로 받는다
 */
import { View } from '../../native'
import { KeyRoundIcon } from '../../parts/atoms/Icon'
import { InsetRow } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

/** 개발 단계 키 장면 하나의 값. 앱의 인증 스토어가 드는 것이다 */
export interface DevelopmentStageKeyModalScene {
  /** 넣은 키를 개발 단계라 막았나. 아니면 아무것도 그리지 않는다 */
  readonly blocked: boolean
}

function noop(): void {}

/** 넣은 키와 필요한 키를 마주 세우는 두 칸. 붙어 있어야 두 낱말이 같은 축의 두 값으로 읽힌다 */
function KeyStageRows(): React.JSX.Element {
  return (
    <View className="gap-1.5">
      <InsetRow label="넣으신 키" value="개발 단계" valueClassName="text-xs text-text-muted" />
      <InsetRow label="필요한 키" value="서비스 단계" valueClassName="text-xs font-bold text-primary-ink" />
    </View>
  )
}

/**
 * 개발 단계 키 모달. 막지 않았으면 아무것도 그리지 않는다
 * @example <DevelopmentStageKeyModal scene={{ blocked: true }} />
 */
export function DevelopmentStageKeyModal(props: { readonly scene: DevelopmentStageKeyModalScene }): React.JSX.Element | null {
  if (!props.scene.blocked) {
    return null
  }

  return (
    <NoticeModal
      icon={KeyRoundIcon}
      tone="primary"
      title="이 키로는 연결할 수 없습니다"
      titleTestId="development-stage-key-title"
      content={<KeyStageRows />}
      description="넥슨 오픈 API에서 단계를 ‘서비스 단계’로 골라 키를 새로 발급받은 뒤 입력해주세요."
      action={{ label: '다시 입력하기', onPress: noop }}
      link={{ label: '발급 방법 자세히 보기', onPress: noop }}
      onClose={noop}
      testId="development-stage-key-overlay"
    />
  )
}
