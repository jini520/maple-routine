import { sortAccountSummaries, summarizeAccount, type AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'

import { CharacterSetupColumns } from '../../../src/components/organisms/CharacterSetupColumns'
import type { Cards } from '../../card'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, JINGYEOK_CANNON, KANG_EUNHO, type DemoCharacter } from '../../demo'

const noop = () => undefined

const ACCOUNTS: AccountSummaryView[] = sortAccountSummaries(
  [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].flatMap((accountId) => {
    const summary = summarizeAccount({ accountId, characters: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId) })
    return summary === null ? [] : [summary]
  }),
)

const PORTRAITS = Object.fromEntries(
  ACCOUNTS.map((account) => [account.accountId, DEMO_CHARACTERS.find((character) => character.ocid === account.representative.ocid)?.imageUrl ?? null]),
)

/** 고른 캐릭터. 첫 메이플 ID 의 나머지가 오른쪽 후보 */
const SELECTED: DemoCharacter[] = [ADELE, KANG_EUNHO, JINGYEOK_CANNON]

const ON_FIRST_ID = DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_MAPLE_ID)

/** 두 메이플 ID 의 캐릭터 관리. 캐릭터 관리 창 카드도 같은 값을 쓴다 */
export const MANAGE: CharacterManageController = {
  accounts: ACCOUNTS,
  accountGroups: {},
  inactiveMapleIds: new Set(),
  deactivatedBySave: [],
  portraitByAccountId: PORTRAITS,
  selectedAccountId: DEMO_MAPLE_ID,
  isAccountsLoading: false,
  accountsError: null,
  accountsCredentialType: 'login',
  selectedOcids: SELECTED.map((character) => character.ocid),
  selectedViews: SELECTED.map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    jobClass: character.jobClass,
    worldKey: character.worldKey,
    imageUrl: character.imageUrl,
    unavailable: false,
  })),
  representativeOcid: ADELE.ocid,
  candidates: ON_FIRST_ID.filter((character) => !SELECTED.includes(character)).map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    imageUrl: character.imageUrl,
    world: character.world,
    worldKey: character.worldKey,
    jobClass: character.jobClass,
  })),
  selectableCount: ON_FIRST_ID.length,
  isRosterLoading: false,
  rosterError: null,
  isDirty: true,
  selectAccount: noop,
  addCharacter: noop,
  replaceSelection: noop,
  removeCharacter: noop,
  moveCharacter: noop,
  setRepresentative: noop,
  retryAccounts: noop,
  retryRoster: noop,
}

export const cards = {
  CharacterSetupColumns: {
    height: 860,
    render: () => (
      <div className="flex flex-col gap-8">
        <CharacterSetupColumns manage={MANAGE} onBackToSignIn={noop} />
        <CharacterSetupColumns manage={{ ...MANAGE, candidates: [], selectableCount: 0, isRosterLoading: true }} onBackToSignIn={noop} />
        <CharacterSetupColumns manage={{ ...MANAGE, accounts: [], selectedAccountId: null, candidates: [], selectableCount: 0 }} onBackToSignIn={noop} />
      </div>
    ),
  },
} satisfies Cards
