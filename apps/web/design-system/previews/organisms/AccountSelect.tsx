import { summarizeAccount } from '@maple-routine/core/features/character-manage/derivations'

import { AccountSelect } from '../../../src/components/organisms/AccountSelect'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID } from '../../demo'

const noop = () => undefined

const MAPLE_IDS = [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID] as const

/** 둘째 메이플 ID 는 고른 캐릭터가 없어 배지가 선다 */
const INACTIVE = new Set([DEMO_SECOND_MAPLE_ID])

export const cards = {
  AccountSelect: {
    height: 120,
    render: () => {
      const accounts = MAPLE_IDS.flatMap((accountId) => {
        const summary = summarizeAccount({ accountId, characters: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId) })
        return summary === null ? [] : [summary]
      })
      const portraits = Object.fromEntries(
        accounts.map((account) => [
          account.accountId,
          DEMO_CHARACTERS.find((character) => character.ocid === account.representative.ocid)?.imageUrl ?? null,
        ]),
      )
      return (
        <div className="flex gap-4">
          {MAPLE_IDS.map((accountId) => (
            <div key={accountId} className="w-[320px] rounded-[14px] bg-field px-3 pt-3 pb-2">
              <AccountSelect accounts={accounts} selectedAccountId={accountId} portraitByAccountId={portraits} inactiveMapleIds={INACTIVE} onSelect={noop} />
            </div>
          ))}
        </div>
      )
    },
  },
} satisfies Cards
