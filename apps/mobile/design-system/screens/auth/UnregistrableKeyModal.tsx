/**
 * 계정 관리에서 넣은 키가 검증이나 서버 등록에 걸렸을 때 띄우는 모달의 브라우저 판. 제목과 주 버튼은 같고 안내만 걸린 이유마다 다르다.
 * 발급 안내 링크는 눌러도 주소를 열지 않는다
 */
import {
  UNREGISTRABLE_KEY_NOTES,
  UNREGISTRABLE_KEY_TITLE,
  unregistrableNeedsGuide,
} from '@maple-routine/core/features/account-manage/copy'
import type { UnregistrableReason } from '@maple-routine/core/features/account-manage/store'

import { View } from '../../native'
import { KeyRoundIcon } from '../../parts/atoms/Icon'
import { InsetNote, InsetRow } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

function noop(): void {}

/**
 * 등록할 수 없는 키 모달
 * @example <UnregistrableKeyModal reason="developmentStage" onClose={noop} />
 */
export function UnregistrableKeyModal(props: { reason: UnregistrableReason; onClose: () => void }): React.JSX.Element {
  const needsGuide = unregistrableNeedsGuide(props.reason)
  return (
    <NoticeModal
      icon={KeyRoundIcon}
      tone="error"
      title={UNREGISTRABLE_KEY_TITLE}
      titleTestId="unregistrable-key-title"
      content={
        props.reason === 'developmentStage' ? (
          <View className="gap-1.5">
            <InsetRow label="넣으신 키" value="개발 단계" valueClassName="text-xs text-text-muted" />
            <InsetRow label="필요한 키" value="서비스 단계" valueClassName="text-xs font-bold text-primary-ink" />
          </View>
        ) : (
          <InsetNote>{UNREGISTRABLE_KEY_NOTES[props.reason]}</InsetNote>
        )
      }
      action={{ label: '다시 입력하기', onPress: props.onClose }}
      link={needsGuide ? { label: 'API 키 발급 방법 보기', onPress: noop } : undefined}
      onClose={props.onClose}
      testId="unregistrable-key"
    />
  )
}
