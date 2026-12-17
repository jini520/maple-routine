/**
 * 계정 관리에서 넣은 키가 검증이나 서버 등록에 걸렸을 때 띄우는 모달. 제목과 주 버튼은 같고, 안내만 걸린 이유마다 다르다.
 *
 * 닫으면 키 입력 시트로 돌아간다. 시트는 그대로 서 있어 키를 다시 넣는다.
 */
import { View } from 'react-native'

import { KeyRoundIcon } from '../../components/atoms'
import { InsetNote, InsetRow } from '../../components/molecules/InsetRow/InsetRow'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import type { UnregistrableReason } from '@maple-routine/core/features/account-manage/store'
import { openInAppBrowser } from '../../native/in-app-browser'
import { GUIDE_URL } from '@maple-routine/core/constants/links'
import {
  UNREGISTRABLE_KEY_NOTES,
  UNREGISTRABLE_KEY_TITLE,
  unregistrableNeedsGuide,
} from '@maple-routine/core/features/account-manage/copy'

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
      link={needsGuide ? { label: 'API 키 발급 방법 보기', onPress: () => openInAppBrowser(GUIDE_URL) } : undefined}
      onClose={props.onClose}
      testId="unregistrable-key"
    />
  )
}
