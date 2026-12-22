/**
 * 저장하면 비활성화되는 메이플 ID 를 보이고 확인받는 모달. 저장으로 캐릭터가 하나도 남지 않는 메이플 ID 의 기록은 모든 화면에서 숨는다.
 *
 * @see docs/features/character.md 캐릭터 관리
 */
import { View } from 'react-native'

import { DEACTIVATE_MAPLE_ID_COPY } from '@maple-routine/core/features/character-manage/copy'
import type { AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import { keepWords } from '@maple-routine/core/lib/keep-words'

import { EyeOffIcon } from '../../components/atoms'
import { AccountRow } from '../../components/organisms/AccountSelect/AccountSelect'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'

export function DeactivateMapleIdModal(props: {
  accounts: readonly AccountSummaryView[]
  portraitByAccountId: Record<string, string | null>
  onSave: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <NoticeModal
      icon={EyeOffIcon}
      tone="primary"
      title={DEACTIVATE_MAPLE_ID_COPY.title}
      description={keepWords(DEACTIVATE_MAPLE_ID_COPY.description)}
      content={
        <View className="gap-1.5">
          {props.accounts.map((account) => (
            <View key={account.accountId} className="rounded-[10px] bg-card-inset px-3 py-2.5">
              <AccountRow summary={account} portraitUrl={props.portraitByAccountId[account.accountId] ?? null} />
            </View>
          ))}
        </View>
      }
      action={{ label: DEACTIVATE_MAPLE_ID_COPY.action, onPress: props.onSave }}
      onClose={props.onClose}
      testId="deactivate-maple-id"
    />
  )
}
