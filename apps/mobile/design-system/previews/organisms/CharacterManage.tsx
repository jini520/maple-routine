import { summarizeAccount, type AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'

import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, KANG_EUNHO, type DemoCharacter } from '../../demo'
import { View } from '../../native'
import { CharacterManageBody } from '../../parts/organisms/CharacterManage'

function noop(): void {}

/** 위 층에 고른 캐릭터. 대표는 첫 캐릭터다 */
const SELECTED: readonly DemoCharacter[] = [ADELE, KANG_EUNHO]

const ACCOUNTS: AccountSummaryView[] = [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].flatMap((accountId) => {
  const summary = summarizeAccount({ accountId, characters: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId) })
  return summary === null ? [] : [summary]
})

/** 첫 메이플 ID 에서 아직 안 고른 캐릭터. 로스터처럼 레벨 내림차순이다 */
const CANDIDATES = DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_MAPLE_ID && !SELECTED.includes(character))
  .sort((a, b) => b.level - a.level)
  .map((character) => ({
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    imageUrl: character.imageUrl,
    world: character.world,
    worldKey: character.worldKey,
    jobClass: character.jobClass,
  }))

const MANAGE: CharacterManageController = {
  accounts: ACCOUNTS,
  accountGroups: {},
  portraitByAccountId: Object.fromEntries(
    ACCOUNTS.map((account) => [account.accountId, DEMO_CHARACTERS.find((character) => character.ocid === account.representative.ocid)?.imageUrl ?? null]),
  ),
  inactiveMapleIds: new Set(),
  deactivatedBySave: [],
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
  candidates: CANDIDATES,
  selectableCount: DEMO_CHARACTERS.filter((character) => character.mapleId === DEMO_MAPLE_ID).length,
  isRosterLoading: false,
  rosterError: null,
  isDirty: false,
  selectAccount: noop,
  addCharacter: noop,
  replaceSelection: noop,
  removeCharacter: noop,
  moveCharacter: noop,
  setRepresentative: noop,
  retryAccounts: noop,
  retryRoster: noop,
}

export const cards: Cards = {
  CharacterManage: {
    height: 480,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx),
    render: () => (
      <View style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx }}>
        <CharacterManageBody manage={MANAGE} place="picker" />
      </View>
    ),
  },
}
