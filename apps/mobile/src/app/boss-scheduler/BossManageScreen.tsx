/**
 * 보스 관리 화면. 추적 편집(수동)과 파티 인원 설정을 하는 푸시 화면.
 *
 * 행은 보스 스케줄러 카드와 같은 그림 카드다. 그림과 크롭은 스케줄러 카드와 같은 조회에서 받고 계산을 갖지 않는다.
 */
import { useState, type ComponentProps } from 'react'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { Pressable, View } from 'react-native'

import {
  applyBossTrackingDraft,
  changedBossManageDraft,
  EMPTY_BOSS_MANAGE_DRAFT,
  hasBossManageChanges,
  storedPartySetting,
  trackedBossDifficulty,
  withBossPartyDraft,
  withBossTrackingDraft,
  withoutSavedBossManageDraft,
  type BossManageDraft,
} from '@maple-routine/core/features/boss-scheduler/manage-draft'
import {
  bossManageSections,
  countsTowardWeeklyLimit,
  registeredBossDifficulties,
  toggledBossTracking,
} from '@maple-routine/core/features/boss-scheduler/manage-list'
import { partySizeKey, useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import type { SelectionPage } from '@maple-routine/core/features/character-selection/store'
import { useCharacterSelection } from '@maple-routine/core/features/character-selection/use-selection'
import { getCurrentPage } from '../../navigation/current-page'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { hasLoadedCharacters } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { partySizeForShares } from '@maple-routine/core/lib/boss/party-shares'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import { PartySizeModal } from '../../components/organisms/PartySizeModal/PartySizeModal'
import { activeDifficultiesNow, bossPortraitAssetIdOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { countManualWeeklyBosses, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { bossCycleOf, type BossEntry } from '@maple-routine/core/lib/boss/bosses'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../constants/style/text-styles'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossDifficulty } from '@maple-routine/core/types'

import { Button, CheckBox, Switch, Text } from '../../components/atoms'
import { FadedIllustration, IllustratedCard } from '../../components/molecules/FadedIllustration/FadedIllustration'
import { CharacterRail, type CharacterRailEntry } from '../../components/organisms/CharacterRail/CharacterRail'
import { CharacterUnavailableNotice } from '../../components/organisms/CharacterUnavailable/CharacterUnavailableNotice'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { DifficultyExpander } from '../../components/molecules/DifficultyExpander/DifficultyExpander'
import { GroupHeader } from '../../components/molecules/GroupHeader/GroupHeader'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { useOpenTab } from '../../hooks/useOpenTab'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { useUnsavedChangesGuard, type DraftSaveOutcome } from '../../hooks/useUnsavedChangesGuard'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { PartyShareSummary } from '../../components/molecules/PartyShareSummary/PartyShareSummary'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { SettingsActionBar } from '../settings/SettingsActionBar'
import { useScreenTutorial } from '../tutorial/use-screen-tutorial'
import { ManageCharacterList } from './ManageCharacterList'

/** 주인이 다른 편집 표를 읽을 때 대신 주는 빈 표. 렌더마다 새 객체를 만들지 않는다. */
const NO_DIFFICULTY_EDITS: Record<string, BossDifficulty> = {}

/** 주인이 있는 초안. 주인이 고른 캐릭터와 다르면 쓰지 않는다. */
type OwnedBossManageDraft = BossManageDraft & { ocid: string | null }

const NO_DRAFT: OwnedBossManageDraft = { ocid: null, ...EMPTY_BOSS_MANAGE_DRAFT }

// 수동 모드는 행 탭이 추적 토글이다. 추적 중인 행에만 난이도 고르개와 파티 요약이 선다.
// 자동 모드는 추적 없이 파티만 설정하고, 미등록 보스도 미리 설정할 수 있다.
// 누른 것은 초안에 들고 아래 `저장` 이 한 번에 저장한다. 누를 때마다 저장하면 그만큼 서버 동기화가 깨어난다.
// 카드 한 줄에 왼쪽부터 고르개 · 보스명, 오른쪽 끝에 파티 요약 · 체크박스를 둔다.

export function BossManageScreen(): React.JSX.Element {
  // 스케줄은 캐시에서, 기기 값(파티 인원 · 수동 추적)은 스토어에서 온다. 스케줄러를 거치지 않고 직접 진입해도 훅이 받는다.
  const { status, characters: storeCharacters, trackedOcids } = useBossSchedule()
  const {
    partySizes,
    partyShares,
    manualTrackedByOcid,
    saveBossManageDraft,
  } = useBossSchedulerStore()
  const gradeContext = useMvpGradeContext()
  // 보스 스케줄러 위에 열렸으면 그 칸을 함께 쓴다. 보스 수입 · 설정 · today 빠른 이동에서 열면 화면 안에만 들어 첫
  // 캐릭터로 연다. 칸은 열릴 때 한 번 정한다. 이 화면은 루트 스택에 쌓여서 그동안 지금 페이지가 바뀌지 않는다.
  const [selectionPage] = useState<SelectionPage | null>(() => (getCurrentPage() === 'Boss' ? 'boss' : null))
  const { selectedOcid, select } = useCharacterSelection(selectionPage)
  const { mode } = useTrackingModeStore()
  // 스위치는 `모든 보스 보기`(기본 꺼짐)다. `거른다` 를 뜻하는 스위치는 끄면 더 보인다가 되어
  // 방향이 뒤집혀 읽힌다.
  const [showAllBosses, setShowAllBosses] = useState(false)
  // 행의 파티 요약(연필 · 배지)으로 여는 파티 모달. 인원과 비율을 함께 고친다.
  const [partyModal, setPartyModal] = useState<{ entry: BossEntry; difficulty: BossDifficulty } | null>(null)
  /**
   * 자동 모드에서 행마다 어느 난이도의 파티 인원을 편집 중인지. 멤버십이 아니라 저장하지 않는다.
   *
   * `ocid` 가 이 표의 주인이다. 보스 key 만으로 키를 잡으면 캐릭터를 옮겼을 때 같은 보스의 행에
   * 앞 캐릭터의 선택이 그대로 남는다.
   */
  const [difficultyEdit, setDifficultyEdit] = useState<{
    ocid: string | null
    byBoss: Record<string, BossDifficulty>
  }>({ ocid: null, byBoss: {} })
  /**
   * 저장 전에 바꾼 추적 난이도와 파티 설정. `ocid` 가 이 초안의 주인이다. 받기가 고른 캐릭터를 바꿔도 앞 캐릭터의 초안이 새
   * 캐릭터의 행에 얹히지 않는다.
   */
  const [draft, setDraft] = useState<OwnedBossManageDraft>(NO_DRAFT)
  // 스토어가 내는 것은 기준 순서(레벨 내림차순)이고 화면 순서는 캐릭터 관리에서 정한 배열이다.
  // 스케줄러 화면과 같은 함수를 통과시켜야 두 화면의 레일이 같은 차례로 선다.
  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])

  // 스케줄러와 같은 실시간 원천을 그린다. 값도 같아야 한다.
  const fetchedAt = useRealtimeFetchedAt()

  // 칸을 함께 쓰는 스케줄러와 **같은 규칙**으로 고른다. 폴백을 화면마다 두면 같은 칸인데 화면마다 다른 캐릭터가 된다.
  // 넘기는 목록이 화면 순서여야 한다. 폴백이 그 첫 번째다.
  const selected = resolveSelectedCharacter(selectedOcid, characters)
  // 조회 불가 안내가 캐릭터 관리로 보내는 길. 빈 상태 CTA 와 같은 목적지다.
  const openTab = useOpenTab()
  const navigation = useScreenNavigation()

  /**
   * 지금 캐릭터의 편집 표. 주인이 다르면 빈 표다.
   *
   * 캐릭터를 옮기는 것이 편집을 끝내는 행위다. 안 버리면 앞 캐릭터가 고른 난이도가 보스 key 만으로
   * 이 캐릭터의 행에 남고, 그 난이도가 스테퍼로 흘러가 잡지도 않는 난이도의 파티 인원이 저장된다.
   */
  const autoDifficultyByBoss =
    difficultyEdit.ocid === (selected?.ocid ?? null) ? difficultyEdit.byBoss : NO_DIFFICULTY_EDITS

  // 등록 난이도(보스 key → 난이도). 난이도 기본 선택(등록 난이도 우선)에 쓴다.
  const registeredDifficultyByBoss =
    selected === null ? new Map<string, BossDifficulty>() : registeredBossDifficulties(selected)

  const stored = {
    items: selected !== null ? (manualTrackedByOcid?.[selected.ocid] ?? []) : [],
    partySizes,
    partyShares,
  }
  // 주인이 다른 초안은 쓰지 않는다.
  const ownDraft = draft.ocid !== null && draft.ocid === selected?.ocid ? draft : NO_DRAFT
  const changes = changedBossManageDraft(ownDraft, stored)
  const isDirty = hasBossManageChanges(changes)

  // 화면은 저장된 목록에 초안을 얹어 그린다. 저장 함수가 같은 함수로 얹어 쓴다.
  const trackedBossItems = applyBossTrackingDraft(stored.items, ownDraft.tracking).filter((item) => item.kind === 'boss')

  function trackedDifficultyOf(bossKey: string): BossDifficulty | null {
    return trackedBossItems.find((candidate) => candidate.bossKey === bossKey)?.difficulty ?? null
  }

  function defaultDifficultyFor(bossKey: string, difficulties: BossDifficulty[]): BossDifficulty | null {
    return registeredDifficultyByBoss.get(bossKey) ?? difficulties[0] ?? null
  }

  // 12는 주간 한도이고 시즌 보스는 예외다. 카운트 규칙은 `lib/boss/boss-matching` 한 곳에만 있다. 아직 저장하지 않은 초안까지 센다.
  // 저장된 목록으로 세면 화면에서는 13개를 고를 수 있고 `저장` 을 누른 뒤에야 막힌다.
  const weeklyTrackedCount = countManualWeeklyBosses(trackedBossItems)

  /**
   * 초안의 추적 난이도를 바꾸는 함수. `null` 은 추적 안 함이다.
   *
   * 바꾸기 전 난이도를 들지 않는다. 렌더할 때의 낡은 값과 견주면 칩을 연달아 누를 때 변경이 조용히 사라진다. 저장된 값과 같아진
   * 보스는 초안에서 뺀다. 남겨 두면 나중에 받은 값이 그 보스를 바꿨을 때 옛 초안이 바꾼 것으로 다시 잡힌다.
   */
  function setTrackingDraft(bossKey: string, difficulty: BossDifficulty | null): void {
    if (selected === null) return
    const ocid = selected.ocid
    const storedItems = stored.items
    setDraft((current) => withBossTrackingDraft(current.ocid === ocid ? current : { ...NO_DRAFT, ocid }, storedItems, bossKey, difficulty))
  }

  function handleToggleTracked(bossKey: string, difficulties: BossDifficulty[]): void {
    const next = toggledBossTracking({
      bossKey,
      tracked: trackedDifficultyOf(bossKey),
      stored: trackedBossDifficulty(stored.items, bossKey),
      registered: registeredDifficultyByBoss.get(bossKey) ?? null,
      difficulties,
      trackedCount: weeklyTrackedCount,
    })
    // 한도 초과는 행을 막지 않고 눌렀을 때 토스트로 알린다. `showInfo` 다. 실패가 아니라 규칙
    // 안내이고, `error` 는 자동 소멸이 없어 사용자가 직접 닫아야 한다.
    if (next.kind === 'limit') useToastStore.getState().showInfo(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
    if (next.kind === 'set') setTrackingDraft(bossKey, next.difficulty)
  }

  /** 지금 보이는 파티 설정. 초안에 있으면 초안이다. 고친 값이 어디에도 안 보이면 `적용` 이 먹지 않은 것으로 읽힌다. */
  function partySettingOf(key: string): { partySize: number; shares: BossPartyShareColumns } {
    return ownDraft.party[key] ?? storedPartySetting(stored, key)
  }

  const modalKey =
    partyModal === null ? null : partySizeKey(selected?.ocid ?? '', partyModal.entry.key, partyModal.difficulty)
  // 모달이 뜰 때의 값. 고치는 중인 값은 모달이 들고 있다가 적용할 때 한 번에 돌려준다.
  const modalSetting = modalKey === null ? null : partySettingOf(modalKey)

  /** 적용을 누른 자리. 저장하지 않고 초안에 넣는다. 저장은 아래 `저장` 이 한다. */
  function applyParty(next: { partySize: number; shares: BossPartyShareColumns }): void {
    const target = partyModal
    setPartyModal(null)
    if (target === null || selected === null) return
    const ocid = selected.ocid
    const key = partySizeKey(ocid, target.entry.key, target.difficulty)
    const setting = {
      bossKey: target.entry.key,
      difficulty: target.difficulty,
      // 비율을 쓰면 두 쪽이라 2 다. 배지·필터가 그 수를 본다.
      partySize: partySizeForShares(
        {
          myShare: next.shares.crystalMyShare,
          sharesTotal: next.shares.crystalSharesTotal,
          splitFeePercent: null,
        },
        next.partySize,
      ),
      shares: next.shares,
    }
    setDraft((current) => withBossPartyDraft(current.ocid === ocid ? current : { ...NO_DRAFT, ocid }, stored, key, setting))
  }

  /** 바꾼 것을 한 번에 저장하는 함수. 실패하면 초안이 그대로 남는다. */
  async function saveDraft(): Promise<DraftSaveOutcome> {
    if (selected === null || !isDirty) return { saved: true }
    const ocid = selected.ocid
    const saving = changes
    const result = await saveBossManageDraft(ocid, saving)
    const dropSaved = (saved: BossManageDraft): void => {
      setDraft((current) => (current.ocid === ocid ? { ocid, ...withoutSavedBossManageDraft(current, saved) } : current))
    }
    switch (result.status) {
      case 'saved':
        dropSaved(saving)
        return { saved: true }
      case 'limitReached':
        return {
          saved: false,
          report: () => useToastStore.getState().showInfo(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`),
        }
      case 'trackingFailed':
        return { saved: false, report: () => useToastStore.getState().showError('추적 목록을 저장하지 못했습니다') }
      case 'partyFailed':
        return { saved: false, report: () => useToastStore.getState().showError('파티원 수를 저장하지 못했습니다') }
      case 'rejected':
        // 다른 기기 때문에 거절됐고 저장이 거절 문구를 띄웠다. 같은 초안을 다시 눌러도 같은 답이라 초안을 버린다.
        dropSaved(saving)
        return { saved: true }
    }
  }

  const guard = useUnsavedChangesGuard({ dirty: isDirty, save: saveDraft, discard: () => setDraft(NO_DRAFT) })

  useScreenTutorial('boss-manage', { ready: hasLoadedCharacters(trackedOcids, storeCharacters) && partyModal === null })

  return (
    <>
      <BossManageView
        fetchedAt={fetchedAt}
        loading={status === 'idle' || status === 'loading'}
        characters={characters}
        selected={selected}
        mode={mode}
        showAllBosses={showAllBosses}
        weeklyTrackedCount={weeklyTrackedCount}
        difficultyOf={(bossKey, difficulties) =>
          mode === 'manual' ? trackedDifficultyOf(bossKey) : (autoDifficultyByBoss[bossKey] ?? defaultDifficultyFor(bossKey, difficulties))
        }
        partySettingOf={(bossKey, difficulty) => partySettingOf(partySizeKey(selected?.ocid ?? '', bossKey, difficulty))}
        canSave={isDirty}
        saving={guard.saving}
        onBack={() => navigation.goBack()}
        onSelectCharacter={(ocid) => {
          // 고른 캐릭터는 스케줄러와 함께 쓴다. 답을 받기 전에 바꾸면 스케줄러까지 다른 캐릭터로 넘어간다.
          if (ocid === selected?.ocid) return
          guard.confirm(() => {
            void select(ocid)
          })
        }}
        onToggleShowAllBosses={() => setShowAllBosses((prev) => !prev)}
        onToggleTracked={handleToggleTracked}
        onSelectDifficulty={(bossKey, difficulty) =>
          mode === 'manual'
            ? setTrackingDraft(bossKey, difficulty)
            : setDifficultyEdit({ ocid: selected?.ocid ?? null, byBoss: { ...autoDifficultyByBoss, [bossKey]: difficulty } })
        }
        onOpenParty={(entry, difficulty) => setPartyModal({ entry, difficulty })}
        onSave={guard.save}
        onOpenCharacterManage={() => openTab('Settings', { openPicker: true })}
      />

      {partyModal !== null && modalSetting !== null && selected !== null && (
        <PartySizeModal
          bossName={partyModal.entry.name}
          portraitAssetId={bossPortraitAssetIdOf(partyModal.entry.key)}
          difficulties={activeDifficultiesNow(partyModal.entry.key)}
          difficulty={partyModal.difficulty}
          partySize={modalSetting.partySize}
          maxPartySize={getMaxPartySize(partyModal.entry.key, partyModal.difficulty)}
          shares={modalSetting.shares}
          crystalPriceMeso={currentCrystalPriceMeso(
            partyModal.entry.key,
            partyModal.difficulty,
            // 보스 표에 없는 key 는 주기를 모른다. 관리 화면 목록은 보스 표에서 오므로 주간으로 둔다.
            bossCycleOf(partyModal.entry.key) ?? 'weekly',
            new Date(),
          )}
          // 설정은 앞으로 적힐 기록의 약속이라 이번 주 등급을 보인다.
          autoFee={gradeContext === null ? null : autoFeeFrom(gradeContext, selected.ocid, getCurrentKstDateKey(new Date()))}
          // 난이도는 행의 고르개가 정한다. 그래서 모달은 난이도를 배지로만 보인다.
          onApply={applyParty}
          // 적용을 안 눌렀으면 고친 값은 버린다.
          onClose={() => setPartyModal(null)}
        />
      )}

      {guard.dialog !== null && <NoticeModal {...guard.dialog} />}
    </>
  )
}

export interface BossManageViewProps {
  fetchedAt: ComponentProps<typeof PageHeaderTitleRow>['fetchedAt']
  /** 첫 조회가 끝나기 전 */
  loading: boolean
  characters: readonly BossCharacterView[]
  selected: BossCharacterView | null
  mode: ReturnType<typeof useTrackingModeStore.getState>['mode']
  showAllBosses: boolean
  /** 추적하는 주간 보스의 수. 아직 저장하지 않은 것까지 센다 */
  weeklyTrackedCount: number
  /** 행의 난이도. 수동은 추적하는 난이도이고 추적하지 않으면 `null`, 자동은 화면에서 고른 난이도다 */
  difficultyOf: (bossKey: string, difficulties: BossDifficulty[]) => BossDifficulty | null
  partySettingOf: (bossKey: string, difficulty: BossDifficulty) => { partySize: number; shares: BossPartyShareColumns }
  canSave: boolean
  saving: boolean
  /** 난이도 고르개를 펼친 채로 시작하는 보스 */
  openedBossKey?: string
  onBack: () => void
  onSelectCharacter: (ocid: string) => void
  onToggleShowAllBosses: () => void
  onToggleTracked: (bossKey: string, difficulties: BossDifficulty[]) => void
  onSelectDifficulty: (bossKey: string, difficulty: BossDifficulty) => void
  onOpenParty: (entry: BossEntry, difficulty: BossDifficulty) => void
  onSave: () => void
  onOpenCharacterManage: () => void
}

/** 값을 받아 그리기만 하는 보스 관리 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function BossManageView(props: BossManageViewProps): React.JSX.Element {
  const faq = useFaqSheet('boss-manage')
  const { characters, selected, mode, showAllBosses, weeklyTrackedCount } = props
  // 고르개를 펼친 행. 펼친 배지가 바로 오른쪽 이름 위에 겹치므로 그동안 그 행의 이름과 파티 요약을 감춘다.
  const [expandedBossKey, setExpandedBossKey] = useState<string | null>(null)
  // 고정 바가 덮는 높이. 그만큼 목록 아래를 비워야 마지막 행이 바 뒤에 숨지 않는다.
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  // 태블릿은 보스 줄이 두 열이다. 가로는 레일 대신 캐릭터 목록이 왼쪽에 서고 보스 목록은 오른쪽 판에 담긴다.
  const kind = useScreenLayout((layout) => layout.kind)
  const isTablet = isTabletLayout({ kind })
  const isWide = kind === 'wide'

  // 링 없는 초상화 레일. 이름과 레벨만 싣는다(`rings: []`).
  const railEntries: CharacterRailEntry[] = characters.map((character) => ({
    ocid: character.ocid,
    characterName: character.characterName,
    level: character.level ?? null,
    imageUrl: character.imageUrl ?? null,
    // 동기화가 이 캐릭터를 조회하지 못했다. 링의 진행도는 마지막으로 본 값이라 지우지 않고
    // 표식만 얹는다.
    unavailable: character.error?.kind === 'characterUnavailable',
    rings: [],
  }))

  const isWeeklyLimitReached = mode === 'manual' && weeklyTrackedCount >= WEEKLY_BOSS_CLEAR_LIMIT

  // 목록은 보스 표에서 지금 기간에 유효한 것이다. 월간 위 주간 · 시즌 보스는 챌린저스 월드만 · 자동 모드의 등록한 보스만 보기는
  // 웹 보스 관리 창과 같은 `bossManageSections` 가 정한다. 표는 켜는 동안 서버 응답으로 덮일 수 있어 칸을 구독해 다시 그린다.
  useGameTable('bosses')
  const visibleSections =
    selected === null ? [] : bossManageSections(selected, { mode, showAllBosses })

  const isSaveDisabled = !props.canSave || props.saving

  // 인원과 비율을 적고 모달로 보내는 줄. 스테퍼는 수 하나만 올리고 내릴 수 있어 비율이 들어갈
  // 자리가 없다.
  function renderPartySummary(entry: BossEntry, difficulty: BossDifficulty): React.JSX.Element {
    const { partySize, shares: columns } = props.partySettingOf(entry.key, difficulty)
    return (
      <TutorialAnchor name="boss-manage-party" of={entry.key}>
        <PartyShareSummary
          label={entry.name}
          partySize={partySize}
          crystal={{
            myShare: columns.crystalMyShare,
            sharesTotal: columns.crystalSharesTotal,
            splitFeePercent: columns.splitFeePercent,
            excluded: columns.crystalExcluded === true,
          }}
          side="end"
          onPress={() => props.onOpenParty(entry, difficulty)}
        />
      </TutorialAnchor>
    )
  }

  // 목록에서 무엇을 보는가를 고르는 장치라 콘텐츠다. 끄면 무엇이 걸러지는지 설명을 함께 적는다.
  // 글자가 스위치 안이라 줄의 글자를 눌러도 토글된다. 스위치만 표적이면 44x24 하나뿐이다.
  // `n/12` 카운터는 `주간` 섹션 헤더가 싣는다.
  const showAllBossesSwitch = selected !== null && mode === 'auto' && (
    <Switch
      on={showAllBosses}
      label="모든 보스 보기"
      onToggle={props.onToggleShowAllBosses}
      className="justify-between gap-3 rounded-[14px] bg-surface px-3.5 py-3"
    >
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-text">모든 보스 보기</Text>
        <Text className="text-xs text-text-muted">끄면 스케줄러에 등록한 보스만 보여요</Text>
      </View>
    </Switch>
  )

  return (
    <View className="flex-1">
      <ScreenScroll
        // 설정에서 여는 하위 페이지라 하단바가 없다.
        hasTabBar={false}
        header={
          // 헤더는 제목 줄 하나다. 레일도 토글도 콘텐츠로 내려갔다. 헤더에 담는 것은 ← · 제목 · 기준 시각이다.
          <PageHeader>
            <PageHeaderTitleRow fetchedAt={props.fetchedAt} className="gap-2">
              <BackButton onPress={props.onBack} />
              {/* 물음표는 제목과 한 덩어리다. 뒤로 버튼과의 간격(gap-2)을 따르지 않게 묶는다. */}
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">보스 관리</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* 캐릭터를 고르는 장치라 콘텐츠다. **여기에는 진행 링이 없다**(`rings: []`) - 이 화면의
            일은 캐릭터를 고르는 것이지 진행을 보는 것이 아니다.

            좌우 여백을 주지 않는다. 레일이 자기 안쪽 스크롤로 그 16 을 든다. */}
        {selected !== null && !isWide && (
          <CharacterRail entries={railEntries} selectedOcid={selected.ocid} onSelect={props.onSelectCharacter} />
        )}

        {showAllBossesSwitch !== false && !isWide && <View className="px-4">{showAllBossesSwitch}</View>}

        {/* 잰 바 높이만큼 목록 아래를 비운다. 가로 태블릿은 이 상자가 두 열의 줄이 된다. 상자를 따로 두면 화면을 돌릴 때 보스 줄이
            다시 마운트되어 펼친 고르개가 어긋난다. */}
        <View
          testID="screen-BossManage"
          className={isWide && selected !== null ? 'flex-row items-start gap-4 px-4' : undefined}
          style={{ paddingBottom: isWide ? actionBarHeightPx + 16 : actionBarHeightPx }}
        >
          {isWide && selected !== null && (
            <ManageCharacterList characters={characters} selectedOcid={selected.ocid} onSelect={props.onSelectCharacter} />
          )}

          {/* 조회가 끝나기 전(idle·loading)에는 빈 상태 문구로 위장하지 않는다. */}
          {selected === null && props.loading ? (
            <View className="px-4 pb-4">
              <LoadingState size="page" message="불러오고 있어요" />
            </View>
          ) : selected === null ? (
            <View className="px-4 pb-4">
              <Text className="text-sm text-text-muted">
                캐릭터를 먼저 선택해주세요. 설정의 ‘캐릭터 관리’에서 추가할 수 있어요.
              </Text>
            </View>
          ) : selected.error?.kind === 'characterUnavailable' ? (
            // 편집할 목록이 **빈 것이 아니라 모르는 것**이다. 체크박스를 세우면 사용자가 지금
            // 추적을 고르고 있다고 믿는데, 그 선택은 조회가 돌아와야 뜻을 갖는다.
            <View className={isWide ? 'min-w-0 flex-1' : 'px-4 pb-4 pt-8'}>
              <CharacterUnavailableNotice
                onOpenCharacterManage={props.onOpenCharacterManage}
              />
            </View>
          ) : (
            // 묶음 사이 16 은 네 목록 화면이 같다. 카드 사이와 같으면 제목이 위 묶음의 끝에 붙어 보인다.
            <View className={isWide ? 'min-w-0 flex-1 gap-4 rounded-[14px] bg-surface p-4' : 'gap-4 px-4 pb-4'}>
              {isWide && showAllBossesSwitch}
              {visibleSections.map((section) => (
                <View key={section.cycle} className="gap-2">
                  {/* 스케줄러와 같은 묶음 제목이다. 두 화면의 섹션 머리가 갈리면 같은 목록으로 안 읽힌다.
                      시즌 배지는 없다. 그것은 진행이고 이 화면은 편집이다. 수에 `추적` 을 붙여 스케줄러의 처치 수와 가른다. */}
                  <GroupHeader
                    testID={`boss-section-header-${section.cycle}`}
                    label={section.cycle === 'weekly' ? '주간' : '월간'}
                    count={
                      mode === 'manual' && section.cycle === 'weekly'
                        ? `추적 ${weeklyTrackedCount}/${WEEKLY_BOSS_CLEAR_LIMIT}`
                        : null
                    }
                  />
                  <ColumnGrid testID="boss-manage-columns" columns={isTablet ? 2 : 1}>
                  {section.entries.map((entry) => {
                // 지금 기간에 유효한 난이도만. 시작 전인 난이도와 끝난 난이도는 안 선다.
                const difficulties = activeDifficultiesNow(entry.key)
                // 고르개 · 파티 요약이 서는 난이도: 수동은 추적 난이도, 자동은 행 난이도.
                const activeDifficulty = props.difficultyOf(entry.key, difficulties)
                const isTracked = mode === 'manual' && activeDifficulty !== null

                // 한도가 찼을 때 미선택 행은 흐리게만 둔다. 비활성화하면 이유를 알릴 수 없다.
                const isLimitBlocked =
                  mode === 'manual' &&
                  !isTracked &&
                  isWeeklyLimitReached &&
                  countsTowardWeeklyLimit(entry.key)

                const opened = props.openedBossKey === entry.key
                const expanded = opened || expandedBossKey === entry.key
                const art = bossPortraitArt(entry.portraitAssetId)

                return (
                  <TutorialAnchor key={entry.key} name="boss-manage-row" of={entry.key} testID={`boss-manage-row-${entry.key}`}>
                    <IllustratedCard className="h-14 overflow-hidden">
                      <FadedIllustration source={art.image} crop={art.crop} />

                      {/* 수동 모드는 카드 전체가 추적 토글이다. 내용 뒤에 깔고, 내용은 고르개 · 파티 요약 밖의 누름을
                          이 토글로 흘려보낸다. 고르개를 토글 안에 넣으면 스크린리더가 둘을 한 덩어리로 읽는다. */}
                      {mode === 'manual' && (
                        <Pressable
                          role="checkbox"
                          aria-checked={isTracked}
                          aria-label={entry.name}
                          onPress={() => props.onToggleTracked(entry.key, difficulties)}
                          className="absolute inset-0"
                        />
                      )}

                      <View pointerEvents="box-none" className="h-full flex-row items-center justify-between gap-2 px-[14px]">
                        <View pointerEvents="box-none" className="min-w-0 flex-1 flex-row items-center gap-2">
                          {activeDifficulty !== null && (
                            <TutorialAnchor name="boss-manage-difficulty" of={entry.key}>
                              <DifficultyExpander
                                label={entry.name}
                                difficulties={difficulties}
                                value={activeDifficulty}
                                onChange={(difficulty) => props.onSelectDifficulty(entry.key, difficulty)}
                                key={String(opened)}
                                defaultOpen={opened}
                                onOpenChange={(open) =>
                                  setExpandedBossKey((current) =>
                                    open ? entry.key : current === entry.key ? null : current,
                                  )
                                }
                              />
                            </TutorialAnchor>
                          )}
                          {!expanded && (
                            <View pointerEvents="none" className="min-w-0 shrink">
                              <Text
                                numberOfLines={1}
                                className="text-sm font-semibold text-text"
                                style={ILLUSTRATION_TEXT_SHADOW_STYLE}
                              >
                                {entry.name}
                              </Text>
                            </View>
                          )}
                        </View>
                        <View pointerEvents="box-none" className="shrink-0 flex-row items-center gap-2">
                          {activeDifficulty !== null && !expanded && renderPartySummary(entry, activeDifficulty)}
                          {/* 켜졌는지는 토글의 체크 상태가 읽힌다. 상자는 보이기만 한다. 그림 카드는 라이트에서도 바탕이
                              어두워 꺼진 상자를 카드 글자색으로 채운다. */}
                          {mode === 'manual' && (
                            <View aria-hidden pointerEvents="none">
                              <CheckBox checked={isTracked} onMedia />
                            </View>
                          )}
                        </View>
                      </View>
                    </IllustratedCard>

                    {/* 컨텐츠 관리의 잠긴 행과 같은 흐림이다. 글자만 흐리면 그림이 그대로 밝아 흐린 행으로 안 읽힌다.
                        누름은 아래 토글로 지나가 한도 안내를 띄운다. */}
                    {isLimitBlocked && (
                      <View
                        testID="boss-manage-limit-scrim"
                        aria-hidden
                        pointerEvents="none"
                        className="absolute inset-0 rounded-[14px] bg-scrim"
                      />
                    )}
                  </TutorialAnchor>
                )
                  })}
                  </ColumnGrid>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScreenScroll>

      <SettingsActionBar testID="boss-manage-action-bar" onHeight={setActionBarHeightPx}>
        <TutorialAnchor name="boss-manage-save">
          <Button
            testID="boss-manage-save"
            variant="primary"
            onPress={props.onSave}
            disabled={isSaveDisabled}
            busy={props.saving}
            // `disabled` 프롭은 색을 바꾸지 않는다. 그대로 두면 꺼진 버튼이 멀쩡한 색으로 보인다.
            className={`w-full items-center${isSaveDisabled ? ' opacity-50' : ''}`}
          >
            저장
          </Button>
        </TutorialAnchor>
      </SettingsActionBar>
    </View>
  )
}
