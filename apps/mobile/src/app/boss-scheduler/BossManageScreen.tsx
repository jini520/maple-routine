/**
 * 보스 관리 화면. 추적 편집(수동)과 파티 인원 설정을 하는 푸시 화면.
 *
 * 행은 보스 스케줄러 카드와 같은 그림 카드다. 그림과 크롭은 스케줄러 카드와 같은 조회에서 받고 계산을 갖지 않는다.
 */
import { useMemo, useState } from 'react'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { Pressable, View } from 'react-native'

import {
  applyBossTrackingDraft,
  changedBossManageDraft,
  EMPTY_BOSS_MANAGE_DRAFT,
  hasBossManageChanges,
  samePartySetting,
  storedPartySetting,
  trackedBossDifficulty,
  withoutSavedBossManageDraft,
  type BossManageDraft,
} from '@maple-routine/core/features/boss-scheduler/manage-draft'
import { partySizeKey, useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { BOSS_SECTION_ORDER } from '@maple-routine/core/features/boss-scheduler/displayed-bosses'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import type { SelectionPage } from '@maple-routine/core/features/character-selection/store'
import { useCharacterSelection } from '@maple-routine/core/features/character-selection/use-selection'
import { getCurrentPage } from '../../navigation/current-page'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { partySizeForShares } from '@maple-routine/core/lib/boss/party-shares'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import { PartySizeModal } from '../../components/organisms/PartySizeModal/PartySizeModal'
import { activeBossesInSection, activeDifficultiesNow, bossPortraitAssetIdOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { countManualWeeklyBosses, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { bossCycleOf, isSeasonBoss, type BossEntry } from '@maple-routine/core/lib/boss/bosses'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { isChallengersWorld } from '@maple-routine/core/lib/world/worlds'
import { getBossPortraitCrop, getBossPortraitUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../constants/style/text-styles'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossDifficulty } from '@maple-routine/core/types'

import { Button, CheckBox, Switch, Text } from '../../components/atoms'
import { FadedIllustration, IllustratedCard } from '../../components/molecules/FadedIllustration/FadedIllustration'
import { CharacterRail, type CharacterRailEntry } from '../../components/organisms/CharacterRail/CharacterRail'
import { CharacterUnavailableNotice } from '../../components/organisms/CharacterUnavailable/CharacterUnavailableNotice'
import { DifficultyExpander } from '../../components/molecules/DifficultyExpander/DifficultyExpander'
import { GroupHeader } from '../../components/molecules/GroupHeader/GroupHeader'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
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
import { SettingsActionBar } from '../settings/SettingsActionBar'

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
  const faq = useFaqSheet('boss-manage')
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
  // 고르개를 펼친 행. 펼친 배지가 바로 오른쪽 이름 위에 겹치므로 그동안 그 행의 이름과 파티 요약을 감춘다.
  const [expandedBossKey, setExpandedBossKey] = useState<string | null>(null)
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
  // 고정 바가 덮는 높이. 그만큼 목록 아래를 비워야 마지막 행이 바 뒤에 숨지 않는다.
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)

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

  // 등록 난이도 조회(보스 key → 난이도). 난이도 기본 선택(등록 난이도 우선)과 자동 모드의 "등록된 보스만
  // 보기"에 쓴다. 보스 표에 없는 보스는 이 목록에 행이 없어 넣지 않는다.
  const registeredDifficultyByBoss = new Map<string, BossDifficulty>()
  if (selected !== null) {
    for (const boss of [...selected.weeklyBosses, ...selected.monthlyBosses]) {
      if (boss.isRegistered && boss.bossKey !== null) {
        registeredDifficultyByBoss.set(boss.bossKey, boss.difficulty)
      }
    }
  }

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
  const isWeeklyLimitReached = mode === 'manual' && weeklyTrackedCount >= WEEKLY_BOSS_CLEAR_LIMIT

  function countsTowardWeeklyLimit(bossKey: string): boolean {
    return bossCycleOf(bossKey) === 'weekly' && !isSeasonBoss(bossKey)
  }

  // 시즌 보스는 챌린저스 월드 전용이라 그 월드 캐릭터에게만 보인다. 월드를 모르는 구버전 캐시는
  // 비-챌린저스로 본다. 판정은 스케줄러 화면과 같은 함수여야 한다.
  const showsSeasonBosses = isChallengersWorld(selected?.worldKey)
  // 목록은 보스 표에서 지금 기간에 유효한 것이다. 시즌이 끝난 시즌 보스는 빠진다. 주간 섹션은 주간(챌린저스
  // 월드는 시즌 주간까지), 월간 섹션은 월간이다. 난이도
  // 후보도 같은 표의 `difficulties` 를 쓴다. 표는 켜는 동안 서버 응답으로 덮일 수 있어 칸을 구독하고,
  // 덮이면 목록을 다시 만든다.
  const catalog = useGameTable('bosses')
  const listed = useMemo<Record<'weekly' | 'eventWeekly' | 'monthly', BossEntry[]>>(
    () => ({
      weekly: activeBossesInSection('weekly'),
      eventWeekly: activeBossesInSection('eventWeekly'),
      monthly: activeBossesInSection('monthly'),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 표가 바뀌었다는 신호다. 값은 `bossesInSection` 이 같은 표에서 읽는다.
    [catalog],
  )
  // **섹션 둘이고 월간이 위다.** 스케줄러 목록과 같은 순서여야 보는 화면과 편집 화면이 같아진다.
  const allSections = BOSS_SECTION_ORDER.map((cycle) => ({
    cycle,
    entries:
      cycle === 'monthly'
        ? listed.monthly
        : showsSeasonBosses
          ? [...listed.weekly, ...listed.eventWeekly]
          : listed.weekly,
  }))
  // 자동 모드 기본은 등록된 보스만이다. 등록이 하나도 없으면(신규 캐릭터) 전체 목록으로
  // 대체해 미등록 보스의 파티 인원을 미리 설정할 수 있게 한다.
  //
  // **판정은 섹션별이 아니라 목록 전체로 한다.** `registeredDifficultyByBoss.size` 가 두 섹션을
  // 합쳐 센 값이라, 검마만 등록한 캐릭터의 주간 섹션이 등록 0이니 전체 목록으로 부풀지 않는다.
  const showsRegisteredOnly =
    mode === 'auto' && !showAllBosses && registeredDifficultyByBoss.size > 0
  const visibleSections = allSections
    .map((section) => ({
      ...section,
      entries: showsRegisteredOnly
        ? section.entries.filter((entry) => registeredDifficultyByBoss.has(entry.key))
        : section.entries,
    }))
    // 섹션이 비면 헤더도 안 선다. `주간` 헤더의 `n/12` 는 수동 모드에서 고른 개수라, 고를 행이
    // 없으면 보여 줄 이유도 없다.
    .filter((section) => section.entries.length > 0)

  /**
   * 초안의 추적 난이도를 바꾸는 함수. `null` 은 추적 안 함이다.
   *
   * 바꾸기 전 난이도를 들지 않는다. 렌더할 때의 낡은 값과 견주면 칩을 연달아 누를 때 변경이 조용히 사라진다. 저장된 값과 같아진
   * 보스는 초안에서 뺀다. 남겨 두면 나중에 받은 값이 그 보스를 바꿨을 때 옛 초안이 바꾼 것으로 다시 잡힌다.
   */
  function setTrackingDraft(bossKey: string, difficulty: BossDifficulty | null): void {
    if (selected === null) return
    const ocid = selected.ocid
    const isStored = difficulty === trackedBossDifficulty(stored.items, bossKey)
    setDraft((current) => {
      const base = current.ocid === ocid ? current : { ...NO_DRAFT, ocid }
      const tracking = { ...base.tracking }
      if (isStored) delete tracking[bossKey]
      else tracking[bossKey] = difficulty
      return { ...base, tracking }
    })
  }

  function handleToggleTracked(bossKey: string, difficulties: BossDifficulty[]): void {
    if (trackedDifficultyOf(bossKey) !== null) {
      setTrackingDraft(bossKey, null)
      return
    }
    // 초안에서 끈 보스를 다시 켜면 저장된 난이도로 돌아간다. 그래야 `저장` 도 다시 꺼진다.
    const difficulty = trackedBossDifficulty(stored.items, bossKey) ?? defaultDifficultyFor(bossKey, difficulties)
    if (difficulty === null) return
    // 한도 초과는 행을 막지 않고 눌렀을 때 토스트로 알린다. `showInfo` 다. 실패가 아니라 규칙
    // 안내이고, `error` 는 자동 소멸이 없어 사용자가 직접 닫아야 한다.
    if (countsTowardWeeklyLimit(bossKey) && weeklyTrackedCount >= WEEKLY_BOSS_CLEAR_LIMIT) {
      useToastStore.getState().showInfo(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
      return
    }
    setTrackingDraft(bossKey, difficulty)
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
    const isStored = samePartySetting(setting, storedPartySetting(stored, key))
    setDraft((current) => {
      const base = current.ocid === ocid ? current : { ...NO_DRAFT, ocid }
      const party = { ...base.party }
      if (isStored) delete party[key]
      else party[key] = setting
      return { ...base, party }
    })
  }

  /** 바꾼 것을 한 번에 저장하는 함수. 실패하면 쓰지 못한 것만 초안에 남는다. */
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
        // 추적 목록과 앞의 파티 설정은 썼다. 다시 누르면 남은 것만 쓴다.
        dropSaved({
          tracking: saving.tracking,
          party: Object.fromEntries(result.savedPartyKeys.map((key) => [key, saving.party[key]])),
        })
        return { saved: false, report: () => useToastStore.getState().showError('파티원 수를 저장하지 못했습니다') }
    }
  }

  const guard = useUnsavedChangesGuard({ dirty: isDirty, save: saveDraft, discard: () => setDraft(NO_DRAFT) })
  const isSaveDisabled = !isDirty || guard.saving

  // 인원과 비율을 적고 모달로 보내는 줄. 스테퍼는 수 하나만 올리고 내릴 수 있어 비율이 들어갈
  // 자리가 없다.
  function renderPartySummary(entry: BossEntry, difficulty: BossDifficulty): React.JSX.Element {
    const ocid = selected?.ocid ?? ''
    const { partySize, shares: columns } = partySettingOf(partySizeKey(ocid, entry.key, difficulty))
    return (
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
        editMark="pencil"
        onPress={() => setPartyModal({ entry, difficulty })}
      />
    )
  }

  return (
    <View className="flex-1">
      <ScreenScroll
        // 설정에서 여는 하위 페이지라 하단바가 없다.
        hasTabBar={false}
        header={
          // 헤더는 제목 줄 하나다. 레일도 토글도 콘텐츠로 내려갔다. 헤더에 담는 것은 ← · 제목 · 기준 시각이다.
          <PageHeader>
            <PageHeaderTitleRow fetchedAt={fetchedAt} className="gap-2">
              <BackButton onPress={() => navigation.goBack()} />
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
        {selected !== null && (
          <CharacterRail
            entries={railEntries}
            selectedOcid={selected.ocid}
            onSelect={(ocid) => {
              // 고른 캐릭터는 스케줄러와 함께 쓴다. 답을 받기 전에 바꾸면 스케줄러까지 다른 캐릭터로 넘어간다.
              if (ocid === selected.ocid) return
              guard.confirm(() => {
                void select(ocid)
              })
            }}
          />
        )}

        {/* 목록에서 무엇을 보는가를 고르는 장치라 콘텐츠다. 끄면 무엇이 걸러지는지 설명을 함께 적는다.

            글자가 스위치 안이라 줄의 글자를 눌러도 토글된다. 스위치만 표적이면 44x24 하나뿐이다.
            `n/12` 카운터는 `주간` 섹션 헤더가 싣는다. */}
        {selected !== null && mode === 'auto' && (
          <View className="px-4">
            <Switch
              on={showAllBosses}
              label="모든 보스 보기"
              onToggle={() => {
                setShowAllBosses((prev) => !prev)
              }}
              className="justify-between gap-3 rounded-[14px] bg-surface px-3.5 py-3"
            >
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="text-sm font-semibold text-text">모든 보스 보기</Text>
                <Text className="text-xs text-text-muted">끄면 스케줄러에 등록한 보스만 보여요</Text>
              </View>
            </Switch>
          </View>
        )}

        {/* 잰 바 높이만큼 목록 아래를 비운다. */}
        <View testID="screen-BossManage" style={{ paddingBottom: actionBarHeightPx }}>
          {/* 조회가 끝나기 전(idle·loading)에는 빈 상태 문구로 위장하지 않는다. */}
          {selected === null && (status === 'idle' || status === 'loading') ? (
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
            <View className="px-4 pb-4 pt-8">
              <CharacterUnavailableNotice
                onOpenCharacterManage={() => openTab('Settings', { openPicker: true })}
              />
            </View>
          ) : (
            // 묶음 사이 16 은 네 목록 화면이 같다. 카드 사이와 같으면 제목이 위 묶음의 끝에 붙어 보인다.
            <View className="gap-4 px-4 pb-4">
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
                  {section.entries.map((entry) => {
                const trackedDifficulty = mode === 'manual' ? trackedDifficultyOf(entry.key) : null
                const isTracked = trackedDifficulty !== null

                // 한도가 찼을 때 미선택 행은 흐리게만 둔다. 비활성화하면 이유를 알릴 수 없다.
                const isLimitBlocked =
                  mode === 'manual' &&
                  !isTracked &&
                  isWeeklyLimitReached &&
                  countsTowardWeeklyLimit(entry.key)

                // 자동 모드의 행 난이도: 화면 전용 선택 → 등록 난이도 → 첫 난이도 순.
                // 지금 기간에 유효한 난이도만. 시작 전인 난이도와 끝난 난이도는 안 선다.
                const difficulties = activeDifficultiesNow(entry.key)
                const autoDifficulty =
                  autoDifficultyByBoss[entry.key] ?? defaultDifficultyFor(entry.key, difficulties)

                // 고르개 · 파티 요약이 서는 난이도: 수동은 추적 난이도, 자동은 행 난이도.
                const activeDifficulty = mode === 'manual' ? trackedDifficulty : autoDifficulty

                const expanded = expandedBossKey === entry.key

                return (
                  <View key={entry.key} testID={`boss-manage-row-${entry.key}`}>
                    <IllustratedCard className="h-14 overflow-hidden">
                      <FadedIllustration
                        source={getBossPortraitUrl(entry.portraitAssetId)}
                        crop={getBossPortraitCrop(entry.portraitAssetId)}
                      />

                      {/* 수동 모드는 카드 전체가 추적 토글이다. 내용 뒤에 깔고, 내용은 고르개 · 파티 요약 밖의 누름을
                          이 토글로 흘려보낸다. 고르개를 토글 안에 넣으면 스크린리더가 둘을 한 덩어리로 읽는다. */}
                      {mode === 'manual' && (
                        <Pressable
                          role="checkbox"
                          aria-checked={isTracked}
                          aria-label={entry.name}
                          onPress={() => handleToggleTracked(entry.key, difficulties)}
                          className="absolute inset-0"
                        />
                      )}

                      <View pointerEvents="box-none" className="h-full flex-row items-center justify-between gap-2 px-[14px]">
                        <View pointerEvents="box-none" className="min-w-0 flex-1 flex-row items-center gap-2">
                          {activeDifficulty !== null && (
                            <DifficultyExpander
                              label={entry.name}
                              difficulties={difficulties}
                              value={activeDifficulty}
                              onChange={(difficulty) =>
                                mode === 'manual'
                                  ? setTrackingDraft(entry.key, difficulty)
                                  : setDifficultyEdit({
                                      ocid: selected?.ocid ?? null,
                                      byBoss: { ...autoDifficultyByBoss, [entry.key]: difficulty },
                                    })
                              }
                              onOpenChange={(open) =>
                                setExpandedBossKey((current) =>
                                  open ? entry.key : current === entry.key ? null : current,
                                )
                              }
                            />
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
                  </View>
                )
                  })}
                </View>
              ))}
            </View>
          )}
        </View>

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
      </ScreenScroll>

      <SettingsActionBar testID="boss-manage-action-bar" onHeight={setActionBarHeightPx}>
        <Button
          testID="boss-manage-save"
          variant="primary"
          onPress={guard.save}
          disabled={isSaveDisabled}
          busy={guard.saving}
          // `disabled` 프롭은 색을 바꾸지 않는다. 그대로 두면 꺼진 버튼이 멀쩡한 색으로 보인다.
          className={`w-full items-center${isSaveDisabled ? ' opacity-50' : ''}`}
        >
          저장
        </Button>
      </SettingsActionBar>

      {guard.dialog !== null && <NoticeModal {...guard.dialog} />}
    </View>
  )
}
