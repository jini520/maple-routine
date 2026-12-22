/** 저장하면 비활성화되는 메이플 ID 를 확인받는 모달의 브라우저 판 */
import { DEACTIVATE_MAPLE_ID_COPY } from '@maple-routine/core/features/character-manage/copy'
import { keepWords } from '@maple-routine/core/lib/keep-words'

import type { DeactivateMapleIdModal as AppDeactivateMapleIdModal } from '../../../src/app/settings/DeactivateMapleIdModal'
import { View } from '../../native'
import { EyeOffIcon } from '../../parts/atoms/Icon'
import { AccountRow } from '../../parts/organisms/AccountSelect'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

export function DeactivateMapleIdModal(props: Parameters<typeof AppDeactivateMapleIdModal>[0]): React.JSX.Element {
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
