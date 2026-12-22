/**
 * 설정 하위 페이지 `캐릭터 관리` 의 브라우저 판. `←` + 제목, 캐릭터 관리 본문, 아래에 고정된 `저장` 바다.
 *
 * 앱은 본문의 상태를 core `useCharacterManage` 가 메이플 ID 목록 · 로스터 · 추적 목록에서 짓는다. 브라우저 판은 데모 캐릭터와 고른 것을
 * 장면 값으로 받아 같은 모양의 상태를 짓는다. 메이플 ID 는 캐릭터에 처음 나온 차례이고 대표는 core 가 고르는 가장 높은 레벨이며, 후보는
 * 연 메이플 ID 에서 아직 안 고른 캐릭터를 레벨이 높은 차례로 세운다. 저장 진행률이 있으면 저장 진행 창을 띄운다
 */
import { useState } from 'react'

import { summarizeAccount, type AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { inactiveMapleIdsOf } from '@maple-routine/core/features/maple-id/inactive'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'

import type { DemoCharacter } from '../../demo'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { UsersIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { CharacterManageBody } from '../../parts/organisms/CharacterManage'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { TaskProgressModal } from '../../parts/organisms/TaskProgressModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { SettingsActionBar } from './SettingsActionBar'

/** 캐릭터 관리 장면 하나의 값. 앱의 `useCharacterManage` 가 드는 것이다 */
export interface SettingsCharactersScene {
  /** 메이플 ID 들의 캐릭터 전부. 캐릭터의 `mapleId` 가 소속이다 */
  readonly characters: readonly DemoCharacter[]
  /** 위 층(선택된 캐릭터)의 ocid. 위 층 차례다 */
  readonly selectedOcids: readonly string[]
  readonly representativeOcid: string | null
  /** 캐릭터 추가 칸에서 연 메이플 ID */
  readonly selectedAccountId: string
  /** 메이플 ID 에서 넥슨 계정 묶음 라벨(`넥슨 ID 계정` · `API 키 1 계정`)로. 넥슨 계정이 하나면 비운다 */
  readonly accountGroups?: Readonly<Record<string, string>>
  /** 저장하지 않고 고친 것이 있나. 있으면 `저장` 이 켜진다 */
  readonly isDirty?: boolean
  /** 저장 진행률. 있으면 저장 진행 창이 선다 */
  readonly saveProgress?: { readonly completed: number; readonly total: number } | null
}

function noop(): void {}

/**
 * 장면 값으로 지은 캐릭터 관리 상태. 앱의 `useCharacterManage` 가 돌려주는 모양이다
 * @param scene 캐릭터 관리 장면
 * @example <CharacterManageBody manage={characterManageOf(scene)} place="picker" />
 */
export function characterManageOf(scene: SettingsCharactersScene): CharacterManageController {
  const mapleIds = [...new Set(scene.characters.map((character) => character.mapleId))]
  const accounts = mapleIds.flatMap((accountId): AccountSummaryView[] => {
    const summary = summarizeAccount({ accountId, characters: scene.characters.filter((character) => character.mapleId === accountId) })
    return summary === null ? [] : [summary]
  })
  const imageOf = (ocid: string): string | null => scene.characters.find((character) => character.ocid === ocid)?.imageUrl ?? null
  const roster = scene.characters.filter((character) => character.mapleId === scene.selectedAccountId)
  const candidates = roster
    .filter((character) => !scene.selectedOcids.includes(character.ocid))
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

  return {
    accounts,
    accountGroups: { ...scene.accountGroups },
    portraitByAccountId: Object.fromEntries(accounts.map((account) => [account.accountId, imageOf(account.representative.ocid)])),
    inactiveMapleIds: inactiveMapleIdsOf(
      scene.selectedOcids,
      (ocid) => scene.characters.find((character) => character.ocid === ocid)?.mapleId ?? null,
      mapleIds,
    ),
    deactivatedBySave: [],
    selectedAccountId: scene.selectedAccountId,
    isAccountsLoading: false,
    accountsError: null,
    // 데모 사용자는 넥슨 ID 로 로그인했다. 메이플 ID 가 없을 때의 문구만 가른다
    accountsCredentialType: 'login',
    selectedOcids: [...scene.selectedOcids],
    selectedViews: scene.selectedOcids.flatMap((ocid) => {
      const character = scene.characters.find((one) => one.ocid === ocid)
      return character === undefined
        ? []
        : [
            {
              ocid,
              name: character.name,
              level: character.level,
              jobClass: character.jobClass,
              worldKey: character.worldKey,
              imageUrl: character.imageUrl,
              unavailable: false,
            },
          ]
    }),
    representativeOcid: scene.representativeOcid,
    candidates,
    selectableCount: roster.length,
    isRosterLoading: false,
    rosterError: null,
    isDirty: scene.isDirty === true,
    selectAccount: noop,
    addCharacter: noop,
    replaceSelection: noop,
    removeCharacter: noop,
    moveCharacter: noop,
    setRepresentative: noop,
    retryAccounts: noop,
    retryRoster: noop,
  }
}

/**
 * 캐릭터 관리 화면
 * @example <SettingsCharactersScreen scene={{ characters: DEMO_CHARACTERS, selectedOcids, representativeOcid: ADELE.ocid, selectedAccountId: DEMO_MAPLE_ID }} />
 */
export function SettingsCharactersScreen(props: { readonly scene: SettingsCharactersScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('settings-characters')
  const manage = characterManageOf(scene)
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  const saveProgress = scene.saveProgress ?? null

  const isSaveDisabled = !manage.isDirty || manage.selectedOcids.length === 0

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">캐릭터 관리</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <NexonMaintenanceBanner testID="characters-maintenance-banner" />
        <View className="gap-4 px-4 pb-4" testID="screen-SettingsCharacters" style={{ paddingBottom: actionBarHeightPx }}>
          <CharacterManageBody manage={manage} place="picker" />
        </View>
      </ScreenScroll>

      <SettingsActionBar testID="character-manage-action-bar" onHeight={setActionBarHeightPx}>
        <Button variant="primary" onPress={noop} disabled={isSaveDisabled} className={`w-full items-center${isSaveDisabled ? ' opacity-50' : ''}`}>
          저장
        </Button>
      </SettingsActionBar>

      {saveProgress !== null && <CharacterSaveProgress completed={saveProgress.completed} total={saveProgress.total} />}
    </View>
  )
}

/**
 * 저장하는 동안 뜨는 진행 창. 창 섹션이 그리게 창만 따로 내보낸다
 * @param props.completed 저장한 캐릭터 수
 * @param props.total 저장할 캐릭터 수
 * @example <CharacterSaveProgress completed={2} total={4} />
 */
export function CharacterSaveProgress(props: { readonly completed: number; readonly total: number }): React.JSX.Element {
  return <TaskProgressModal icon={UsersIcon} title="캐릭터 정보를 저장하고 있어요" unit="개" done={props.completed} total={props.total} />
}
