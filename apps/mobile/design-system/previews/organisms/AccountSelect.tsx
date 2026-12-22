import { summarizeAccount, type AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'

import { cardWidth, type Cards } from '../../card'
import { DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID } from '../../demo'
import { View } from '../../native'
import { AccountSelect } from '../../parts/organisms/AccountSelect'

/** 데모 메이플 ID 둘의 드롭다운 줄 값 */
const ACCOUNTS: AccountSummaryView[] = [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].flatMap((accountId) => {
  const summary = summarizeAccount({ accountId, characters: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId) })
  return summary === null ? [] : [summary]
})

/** 메이플 ID 마다 대표 캐릭터의 얼굴 */
const PORTRAITS = Object.fromEntries(
  ACCOUNTS.map((account) => [account.accountId, DEMO_CHARACTERS.find((character) => character.ocid === account.representative.ocid)?.imageUrl ?? null]),
)

/** 둘째 메이플 ID 는 고른 캐릭터가 없어 배지가 선다 */
const INACTIVE = new Set([DEMO_SECOND_MAPLE_ID])

/** 메이플 ID 고르개가 선 카드의 폭 */
const SCENE_WIDTH = 300

function Scene(props: { open: boolean }): React.JSX.Element {
  return (
    <View className="rounded-[14px] bg-surface p-3" style={{ width: SCENE_WIDTH }}>
      <AccountSelect
        accounts={ACCOUNTS}
        selectedAccountId={DEMO_MAPLE_ID}
        portraitByAccountId={PORTRAITS}
        inactiveMapleIds={INACTIVE}
        onSelect={() => undefined}
        initialOpen={props.open}
      />
    </View>
  )
}

export const cards: Cards = {
  AccountSelect: {
    height: 260,
    width: cardWidth(SCENE_WIDTH * 2 + 24),
    render: () => (
      <View className="flex-row items-start gap-6">
        <Scene open={false} />
        <Scene open />
      </View>
    ),
  },
}
