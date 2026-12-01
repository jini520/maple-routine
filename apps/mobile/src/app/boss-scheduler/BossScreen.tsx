/**
 * 보스 스케줄러 화면. 주간·월간 보스 진행 상태를 캐릭터별로 그리는 탭.
 *
 * @see docs/features/boss-scheduler.md 완료 승격 · 시즌 판정 · 빈 상태 정책
 */
import { isBossBlocked } from '@maple-routine/core/lib/scheduler/required-level'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'

import type { BossDifficulty } from '@maple-routine/core/types'
import {
  partySizeKey,
  useBossSchedulerStore,
  type PartyFilter,
} from '@maple-routine/core/features/boss-scheduler/store'
import {
  displayedBosses,
  displayedBossSections,
  type DisplayedBoss,
} from '@maple-routine/core/features/boss-scheduler/displayed-bosses'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterSelection } from '@maple-routine/core/features/character-selection/use-selection'
import { useScheduleSyncErrorToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRefetchStaleOnFocus } from '../../hooks/useRefetchStaleOnFocus'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { getBossPortraitCrop, getBossPortraitUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { isChallengersWorld } from '@maple-routine/core/lib/world/worlds'
import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import { activeDifficultiesNow, bossNameOf, getMaxPartySize, isBossActiveIn } from '@maple-routine/core/lib/boss/bosses'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { partySizeForShares } from '@maple-routine/core/lib/boss/party-shares'

import {
  Badge,
  SlidersHorizontalIcon,
  SwordsIcon,
  Text,
  UsersIcon,
} from '../../components/atoms'
import { CharacterRail, type CharacterRailEntry } from '../../components/organisms/CharacterRail/CharacterRail'
import { CharacterUnavailableNotice } from '../../components/organisms/CharacterUnavailable/CharacterUnavailableNotice'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { GroupHeader } from '../../components/molecules/GroupHeader/GroupHeader'
import { Segment } from '../../components/molecules/Segment/Segment'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { IllustratedCard, FadedIllustration } from '../../components/molecules/FadedIllustration/FadedIllustration'
import {
  PartySizeModal,
  type PartyModalShares,
} from '../../components/organisms/PartySizeModal/PartySizeModal'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../constants/style/text-styles'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { useTopSafeAreaPx } from '../../lib/safe-area'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import { useOpenTab } from '../../hooks/useOpenTab'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'

const PARTY_FILTERS = ['all', 'solo', 'party'] as const satisfies readonly PartyFilter[]

const PARTY_FILTER_LABELS: Record<PartyFilter, string> = {
  all: '전체',
  solo: '솔로',
  party: '파티',
}

function BossCard(props: {
  boss: DisplayedBoss
  crop?: ImageCrop
  partySize?: number
  /** 요구 레벨 미달 여부. 참이면 완료 자리를 진행 불가 배지가 대신한다. */
  isBlocked?: boolean
  /** 없으면 누를 수 없는 카드다. 보스 표에 없는 보스는 파티 설정을 저장할 key 가 없다. */
  onEdit?: () => void
}): React.JSX.Element {
  const { boss, partySize } = props
  const portraitUrl = getBossPortraitUrl(boss.portraitAssetId)
  const crop = props.crop ?? getBossPortraitCrop(boss.portraitAssetId)
  // 보스 표에 없는 보스는 API 원문으로 선다.
  const bossName = bossNameOf(boss.bossKey, boss.apiName)
  const editable = props.onEdit !== undefined

  // 카드 배경·테두리·보스명은 페이지 표면이 아니라 일러스트 위 배색을 따른다.
  // bleed·페이드·text-shadow 가 어두운 배경을 전제로 맞춰져 있어서다.
  // 페이지 토큰(`bg-surface`)을 쓰면 대비가 깨진다. `IllustratedCard` 가 기준 표면을 바꾸므로 그
  // 안에서는 앱 전역 레시피(`bg-surface-2`·`text-text`)를 그대로 쓴다.
  // 카드 전면(56px)이 버튼이다. 어포던스 표식을 두지 않고 눌림 피드백만 준다.
  return (
    <Pressable
      role={editable ? 'button' : undefined}
      aria-label={editable ? `${bossName} 파티 설정` : bossName}
      disabled={!editable}
      onPress={props.onEdit}
      // NativeWind 가 `brightness-*` 를 안 내보내 축소만 남는다.
      className="rounded-[14px] active:scale-[.985]"
    >
      <IllustratedCard className="relative h-14 overflow-hidden">
        <FadedIllustration source={portraitUrl} crop={crop} />

        <View className="h-full flex-row items-center justify-between px-[14px]">
          <View className="flex-row items-center gap-2">
            <Badge variant={boss.difficulty}>
              {DIFFICULTY_NAME[boss.difficulty]}
            </Badge>
            <Text className="text-sm font-semibold text-text" style={ILLUSTRATION_TEXT_SHADOW_STYLE}>
              {bossName}
            </Text>
            {partySize !== undefined && partySize > 1 && (
              <View className="flex-row items-center gap-1 rounded-full bg-surface-2 px-2 py-1">
                <UsersIcon className="h-3 w-3 text-text" strokeWidth={2} aria-hidden />
                <Text className="text-xs font-semibold text-text">{partySize}인</Text>
              </View>
            )}
          </View>
          <View className="flex-row items-center gap-1.5">
            {/* 진행할 수 없는 보스의 완료 여부는 게임이 준 스냅샷이지 이 캐릭터가 잡을 수 있다는
                뜻이 아니다. 주간 한도를 채운 보스는 `마감`이고 **완료로 칠하지 않는다.** 안 잡은
                보스를 완료로 두면 그 거짓이 보스 수익의 결정석 금액이 된다.
                우선순위는 `진행 불가` → `마감` → `완료` 다. */}
            {props.isBlocked === true ? (
              <Badge variant="muted" className="shrink-0">진행 불가</Badge>
            ) : boss.isWeeklyLimitClosed ? (
              // **완료와 같은 상자다.** 자리를 대신하는 배지라 크기가 다르면 카드 오른쪽 끝이
              // 흔들린다. 갈리는 것은 색뿐이다.
              <Badge variant="muted" weight="bold">
                마감
              </Badge>
            ) : (
              boss.isComplete && (
                <Badge variant="secondary">완료</Badge>
              )
            )}
          </View>
        </View>
      </IllustratedCard>
    </Pressable>
  )
}

/** 비율을 안 쓰는 파티. 설정이 없는 조합이 이 값을 그린다. */
const NO_SHARES: PartyModalShares = {
  crystalMyShare: null,
  crystalSharesTotal: null,
  splitFeePercent: null,
}

export function BossScreen(): React.JSX.Element {
  const faq = useFaqSheet('boss')
  // 스케줄은 캐시에서 온다. 마운트에 만료면 받고, 앱이 돌아오면 신선해도 받는다.
  const { status, characters: storeCharacters, error, trackedOcids, manualCompletedByOcid, refresh } = useBossSchedule()
  const {
    partySizes,
    partyShares,
    manualTrackedByOcid,
    // 카드 탭 모달이 쓰는 두 액션. 난이도 교체는 수동 모드에서만 멤버십을 바꾼다.
    setPartySetting,
    setManualBossDifficulty,
    // 필터는 스토어 소유다. 보스 관리에 다녀와도 그대로다.
    partyFilter,
    setPartyFilter,
    resetPartyFilter,
  } = useBossSchedulerStore()
  const gradeContext = useMvpGradeContext()
  // 고른 캐릭터는 보스 칸에 둔다. 이 화면 위에 연 보스 관리가 같은 칸을 쓴다.
  const { selectedOcid, select } = useCharacterSelection('boss')
  const clearSelection = useCharacterSelectionStore((state) => state.clearSelection)
  // 페이지를 떠나면 이 화면이 새로 마운트되므로 언마운트가 곧 떠날 때다. 화면 밖 스토어에 든 고른 캐릭터와 필터는 새로
  // 마운트하는 것만으로는 처음으로 돌아가지 않아 여기서 돌린다.
  useEffect(
    () => () => {
      clearSelection('boss')
      resetPartyFilter()
    },
    [clearSelection, resetPartyFilter],
  )
  // **당김이 시작한 회차에만** 인디케이터가 돈다. 헤더 버튼과 자동 조회는 안 연다.
  const { mode } = useTrackingModeStore()
  const openTab = useOpenTab()
  const navigation = useScreenNavigation()
  const topSafeAreaPx = useTopSafeAreaPx()
  // 카드 탭으로 여는 파티 인원 모달. 편집 중인 난이도를 함께 든다.
  /**
   * 파티 모달. `opened` 는 **열 때의 난이도**다.
   *
   * 수동 모드에서 난이도를 고르는 것은 추적 목록을 바꾸는 일인데, 그것도 적용을 눌러야 쓴다
   * (사용자 결정). 바뀌었는지 알려면 열 때의 값이 있어야 한다.
   */
  const [partyModal, setPartyModal] = useState<
    { boss: MatchedBoss; difficulty: BossDifficulty; opened: BossDifficulty } | null
  >(null)
  /**
   * 모달이 고치는 중인 비율. **닫을 때 한 번 저장한다.**
   *
   * 슬라이더는 끌기 한 번에 값이 여러 번 바뀐다. 바뀔 때마다 쓰면 한 몸짓이 저장 아홉 번이 되고
   * 성공 토스트도 그만큼 뜬다. `null` 이면 저장된 값을 그대로 그린다.
   */
  // 동기화 전체 실패는 토스트로 알린다. 지속 상태는 새로고침 옆 표기가 이미 진다.
  useScheduleSyncErrorToast(error, { onRetry: () => void refresh() })

  // 이 화면은 탭이라 계속 살아 있고 마운트의 자동 조회는 한 번뿐이다. 돌아올 때 만료됐으면 다시 받는다.
  useRefetchStaleOnFocus(queryKeys.scheduleRound())
  // KST 자정을 넘기면 다시 그린다. 아래 기간 값이 렌더의 `new Date()` 로 정해진다.
  useResetBoundaryTick()

  // `null` 은 0명이 아니라 **저장소를 아직 안 읽었다** 다. `||` 로 묶으면 첫 페인트가 모르는
  // 빈 상태는 읽고 0명임을 **확인한 뒤에만** 그린다.
  const isEmpty = trackedOcids !== null && trackedOcids.length === 0

  // 스토어가 내는 것은 기준 순서(레벨 내림차순)이고 화면 순서는 캐릭터 관리에서 정한 배열이다.
  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])

  /**
   * 머리 아래 한 줄이 읽는 값. **실시간 데이터를 마지막으로 받은 시각 하나**다.
   *
   * 페이지마다 따로 재지 않는다. 화면 다섯이 같은 실시간 원천을 공유하므로, 따로 재면 같은 한
   * 번의 조회로 그린 데이터인데 값이 갈린다. 적는 자리는 `syncSchedules` 회차와 오늘이 든 강화
   * 조회 둘뿐이고, 기기 DB 읽기와 과거 기간 조회는 거기 안 닿는다.
   */
  const fetchedAt = useRealtimeFetchedAt()

  // 칸을 함께 쓰는 보스 관리와 **같은 규칙**으로 고른다. 폴백을 화면마다 두면 같은 칸인데 화면마다 다른 캐릭터가 된다.
  const selected = resolveSelectedCharacter(selectedOcid, characters)

  // 반환하므로 실패의 대부분이 전역 error 가 아니라 이 값으로 온다. 둘이 동시에 울릴 조합은 없다.
  // 캐릭터별 실패도 토스트다. `syncSchedules` 는 캐릭터 단위 실패를 던지지 않고 결과에 실어
  // **조회 불가는 토스트로 안 말한다.** 그 실패는 사건이 아니라 그 캐릭터를 고르고 있는 동안
  // 계속 참인 상태라, 토스트로 두면 고를 때마다·돌아올 때마다 같은 문구가 다시 뜬다. 내용 자리에
  // `CharacterUnavailableNotice` 가 서고 거기에 처방(캐릭터 관리로 이동)이 붙는다.
  const isSelectedUnavailable = selected?.error?.kind === 'characterUnavailable'
  useScheduleSyncErrorToast(isSelectedUnavailable ? null : (selected?.error ?? null), {
    onRetry: () => void refresh(),
  })

  // 카드로 그릴 목록. 판정은 `displayed-bosses` 가 갖는다. today 가 세는 남은 보스와 한 글자도
  //
  // **순서는 여기서 정하지 않는다.** `displayedBossSections` 가 정한 순서대로 그린다.
  const sections =
    selected === null
      ? []
      : displayedBossSections(selected, mode, manualTrackedByOcid, manualCompletedByOcid)

  // 솔로·파티 필터는 안 탄다. 필터는 지금 보고 싶은 것이지 진행이 아니다.
  //
  //
  // 마감은 이번 주 일이 끝난 것이라, 12마리를 추적했으면 링이 `12/12` 로 읽혀야 한다.
  // **요구 레벨 미달은 분모에서 빠지고 마감은 분자에 든다.** 미달은 이 캐릭터의 일이 아니고
  // 링은 **주간 하나**다. 월간은 종류가 하나뿐이라 몇 개 중 몇 개가 뜻을 못 갖는다.
  const bossRingProgress = (
    bosses: DisplayedBoss[],
    characterLevel: number | null,
  ): { completed: number; total: number } => {
    const progressible = bosses.filter(
      (boss) => !isBossBlocked(characterLevel, boss.bossKey, boss.difficulty),
    )
    return {
      completed: progressible.filter((boss) => boss.isComplete || boss.isWeeklyLimitClosed).length,
      total: progressible.length,
    }
  }

  const railEntries: CharacterRailEntry[] = characters.map((character) => ({
    ocid: character.ocid,
    characterName: character.characterName,
    level: character.level ?? null,
    imageUrl: character.imageUrl ?? null,
    // 동기화가 이 캐릭터를 조회하지 못했다. 링의 진행도는 마지막으로 본 값이라 지우지 않고
    // 표식만 얹는다.
    unavailable: character.error?.kind === 'characterUnavailable',
    rings: [
      {
        label: '주간',
        ...bossRingProgress(
          displayedBosses(character, 'weekly', mode, manualTrackedByOcid, manualCompletedByOcid),
          character.level ?? null,
        ),
      },
    ],
  }))

  // 월드 표의 `isChallengersWorld` 가 월드 key 로 하고 화면이 월드 이름을 다시 뜯지 않는다. 관리 페이지와 같은 함수다.
  // 챌린저스 월드면 등록 여부와 무관하게 시즌 보스 완료를 배지로 보인다. 판정은
  const seasonBosses =
    selected !== null && isChallengersWorld(selected.worldKey)
      ? selected.weeklyBosses.filter(
          (boss) =>
            boss.isSeasonBoss &&
            isBossActiveIn(boss.bossKey, getCurrentBossProfitPeriod('weekly', new Date()).periodKey, new Date(), boss.difficulty),
        )
      : []
  const isSeasonBossComplete = seasonBosses.some((boss) => boss.isComplete)

  function getPartySize(ocid: string, boss: MatchedBoss): number | undefined {
    // 보스 표에 없는 보스는 파티 설정이 없다(저장할 key 가 없다).
    return boss.bossKey === null ? undefined : partySizes[partySizeKey(ocid, boss.bossKey, boss.difficulty)]
  }

  // `boss_party_settings` 에 없는 조합은 솔로(1인)로 본다.
  // 이미 로드된 `partySizes` 맵으로만 거른다.
  // 원소 타입을 안 좁힌다. 거르기만 하는 함수라 `DisplayedBoss` 가 들어오면 그대로 나가야 한다.
  function filterByPartySize<T extends MatchedBoss>(bosses: T[], ocid: string, filter: PartyFilter): T[] {
    if (filter === 'all') return bosses
    return bosses.filter((boss) => {
      const size = getPartySize(ocid, boss) ?? 1
      return filter === 'party' ? size >= 2 : size <= 1
    })
  }

  // 필터를 건 뒤에야 **비었다** 가 성립한다. 그래서 빈 무리를 걷는 것이 여기다.
  const filteredSections =
    selected === null
      ? []
      : sections.map((section) => ({
          ...section,
          bosses: filterByPartySize(section.bosses, selected.ocid, partyFilter),
        }))
  // `주간` 헤더가 싣는 배지.
  const weeklySeasonState =
    seasonBosses.length === 0 ? null : isSeasonBossComplete ? ('complete' as const) : ('incomplete' as const)

  // 빈 무리의 헤더는 걷는다. 이름만 남으면 **여기 뭔가 있었다** 로 읽힌다. 필터가 그 무리를 전부
  // 가렸을 때도 같다. 헤더가 걷히면 거기 얹힌 `n/12`·시즌 배지도 함께 사라진다.
  const visibleSections = filteredSections.filter((section) => section.bosses.length > 0)
  const displayedCount = sections.reduce((sum, section) => sum + section.bosses.length, 0)
  const filteredCount = filteredSections.reduce((sum, section) => sum + section.bosses.length, 0)

  function renderBossCards(bosses: DisplayedBoss[], ocid: string): React.JSX.Element {
    const characterLevel = selected?.level ?? null

    return (
      <View className="gap-2">
        {bosses.map((boss) => (
          <BossCard
            key={`${boss.bossKey ?? boss.apiName}-${boss.difficulty}`}
            boss={boss}
            partySize={getPartySize(ocid, boss)}
            isBlocked={isBossBlocked(characterLevel, boss.bossKey, boss.difficulty)}
            onEdit={boss.bossKey === null ? undefined : () => openPartyModal(boss)}
          />
        ))}
      </View>
    )
  }

  // 자동 모드에서는 카드가 그대로라 스토어만으로는 지금 무엇을 편집 중인지 알 수 없다.
  // 카드를 탭하면 열리는 파티 인원·난이도 모달. 편집 중인 난이도를 **모달이 따로 든다.**
  function openPartyModal(boss: MatchedBoss): void {
    setPartyModal({ boss, difficulty: boss.difficulty, opened: boss.difficulty })
  }

  // 모달은 보스 key 가 있는 카드에서만 열린다.
  const modalBossKey = partyModal?.boss.bossKey ?? null
  // 모달이 뜰 때의 값. 고치는 중인 값은 모달이 들고 있다가 적용할 때 한 번에 돌려준다.
  const modalShares =
    selected !== null && modalBossKey !== null && partyModal !== null
      ? partyShares[partySizeKey(selected.ocid, modalBossKey, partyModal.difficulty)] ?? NO_SHARES
      : NO_SHARES

  /**
   * 적용을 누른 자리. 여기서 처음 쓴다. 끌기 한 번이 저장 아홉 번이 되지 않는 까닭이다.
   *
   * 난이도가 먼저다. 수동 모드에서 그것이 추적 목록을 바꾸는데, 파티 설정은 (보스 · 난이도)에
   * 붙어 있어 목록에 없는 난이도에 먼저 쓰면 갈 곳 없는 줄이 생긴다.
   */
  async function applyParty(next: { partySize: number; shares: PartyModalShares }): Promise<void> {
    const target = partyModal
    setPartyModal(null)
    if (target === null || selected === null || modalBossKey === null) return

    if (mode === 'manual' && target.difficulty !== target.opened) {
      try {
        await setManualBossDifficulty(selected.ocid, modalBossKey, target.difficulty)
      } catch {
        useToastStore.getState().showError('추적 목록을 저장하지 못했습니다')
        return
      }
    }

    try {
      await setPartySetting(selected.ocid, modalBossKey, target.difficulty, {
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
      })
    } catch {
      useToastStore.getState().showError('파티원 수를 저장하지 못했습니다')
    }
  }

  /**
   * 난이도를 골랐다. **편집 대상만 옮긴다.** 수동 모드에서 이것이 추적 목록을 바꾸는 일이지만
   * 쓰는 것은 `applyParty` 다.
   */
  function handleModalDifficulty(difficulty: BossDifficulty): void {
    if (partyModal === null) return
    setPartyModal({ ...partyModal, difficulty })
  }

  // 이 화면은 피커를 열지 않는다. 빈 상태 CTA 가 **설정 탭을 피커가 열린 채로** 연다.
  function goToCharacterManage(): void {
    openTab('Settings', { openPicker: true })
  }

  // 머리의 `보스 관리` 버튼과 수동 모드 빈 상태 CTA 가 함께 쓴다.
  function goToBossManage(): void {
    navigation.navigate('BossManage')
  }

  // 빈 상태 문구는 모드(수동/자동)별로 나눈다. 수동 모드만 CTA를 준다. 자동 모드가
  // 지시하는 곳("게임에서 등록")은 앱 밖이라 데려다줄 수 없다.
  //
  // **주기별로 나누던 축은 사라졌다**(정정). 목록이 하나라
  // 판정도 하나이고, 무리별로 물으면 검마를 안 잡는 캐릭터마다 **추적할 월간 보스가 없습니다** 가
  // 뜬다. 그것은 빈 상태가 아니라 **그냥 그 캐릭터의 목록**이다.
  function bossEmptyProps(): React.ComponentProps<typeof EmptyState> {
    if (mode === 'manual') {
      return {
        icon: SwordsIcon,
        title: '추적할 보스가 없습니다',
        description: '보스 관리에서 이번에 잡을 보스를 골라주세요',
        action: { label: '보스 관리', onClick: goToBossManage },
      }
    }
    return {
      icon: SwordsIcon,
      title: '등록된 보스가 없습니다',
      description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다',
    }
  }

  // 필터가 가린 상태라 CTA 는 필터를 되돌린다.
  function filterEmptyProps(): React.ComponentProps<typeof EmptyState> {
    return {
      icon: SlidersHorizontalIcon,
      title: '이 조건에 해당하는 보스가 없습니다',
      description: '솔로·파티 필터를 해제하면 전체 보스를 볼 수 있습니다',
      action: { label: '필터 초기화', onClick: () => setPartyFilter('all') },
    }
  }

  if (isEmpty) {
    // 헤더 셸을 안 쓰는 가지라 상단 안전영역을 여기서 먹는다. 높이는 `flex-1` 이다.
    return (
      <View testID="screen-Boss" className="flex-1 p-4" style={{ paddingTop: topSafeAreaPx }}>
        {/* 헤더 셸을 안 쓰는 가지에서도 제목 줄은 같은 프리미티브다. 빈 상태와 목록 상태를
            오갈 때 제목이 튀면 가장 눈에 띈다. */}
        <PageHeaderTitleRow>
          <Text className="text-lg font-bold text-text">보스 스케줄러</Text>
          <FaqButton sheet={faq} />
        </PageHeaderTitleRow>

        <View className="flex-1 items-center justify-center">
          <EmptyState
            size="page"
            icon="leaf"
            title="표시할 캐릭터가 없습니다"
            description="캐릭터를 선택하면 주간·월간 보스 스케줄을 확인할 수 있습니다"
            action={{ label: '캐릭터 선택하기', onClick: goToCharacterManage }}
          />
        </View>
      </View>
    )
  }

  return (
    <View testID="screen-Boss" className="flex-1">
      <ScreenScroll
        // 당김은 헤더 버튼과 **같은 재조회**를 부른다. 컨텐츠 스케줄러와 배선이 같아야 한다.
        onRefresh={refresh}
        header={
          // 제목과 무리 필터 둘이다. 레일도 로딩 카드도 콘텐츠에 남는다.
          //
          // 필터가 **줄 안**에서 조건부다. 밖으로 빼면 캐릭터가 없는 동안 제목만 선 줄과 둘이
          // 선 줄의 높이가 갈린다. 이 줄은 `min-h-8` 이 바닥을 잡아 그럴 일이 없다.
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={fetchedAt}
              trailing={
                <View className="flex-row items-center gap-3">
                  {/* 두 모드 모두 선다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이다.
                      글자는 `관리` 로 짧다. 스크린 리더는 버튼 이름만 읽어서 무엇의 관리인지 이름에 남긴다. */}
                  <Pressable role="button" aria-label="보스 관리" className="shrink-0" onPress={goToBossManage}>
                    <Text className="text-xs font-semibold text-text-muted">관리</Text>
                  </Pressable>
                  {characters.length > 0 && selected !== null && (
                    // 컨텐츠 스케줄러와 같은 중간 크기다. 같은 그룹의 하위 탭이라 바로 오가는데, 크기가 다르면 오갈 때 탭이 커졌다 작아진다.
                    <Segment
                      size="md"
                      className="self-start"
                      options={PARTY_FILTERS}
                      selected={partyFilter}
                      onSelect={setPartyFilter}
                      labelOf={(filter) => PARTY_FILTER_LABELS[filter]}
                    />
                  )}
                </View>
              }
            >
              <Text className="shrink text-lg font-bold text-text">보스 스케줄러</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <NexonMaintenanceBanner testID="boss-maintenance-banner" />
        {/* 캐릭터를 고르는 장치라 콘텐츠다. 조건이 **줄 밖**에 있다. 안에 두면 캐릭터가 없는
            동안 빈 줄이 셸의 자식 간격을 두 번 먹는다.

            좌우 여백을 주지 않는다. 레일이 자기 안쪽 스크롤로 그 16 을 든다.

            아래 여백은 **감싸는 뷰**가 든다. 레일 아래에 오는 것이 셋이라서다 - 카드 덩어리 ·
            첫 조회 중의 로딩 카드 · 조회할 수 없는 캐릭터를 골랐을 때의 안내. 레일 안에 넣으면
            관리 화면 둘까지 같이 벌어진다. */}
        {characters.length > 0 && selected !== null && (
          <View className="pb-1">
            <CharacterRail
              entries={railEntries}
              selectedOcid={selected.ocid}
              onSelect={(ocid) => {
                void select(ocid)
              }}
            />
          </View>
        )}

        {/* 캐시된 `characters` 가 있으면 재검증 중에도 계속 보여준다. 셸 승계 카드는
            보여줄 데이터가 아예 없을 때만 그린다. */}
        {(status === 'idle' || status === 'loading') && characters.length === 0 && (
          <View className="px-4">
            <LoadingState size="page" message="불러오고 있어요" />
          </View>
        )}
          
        {/* 조회할 수 없는 캐릭터를 고르면 내용 자리가 통째로 이 안내다. 그 캐릭터의 보스 목록은
            **빈 것이 아니라 모르는 것**이라, 빈 상태로 그리면 다 잡았다 로 읽힌다. */}
        {characters.length > 0 && isSelectedUnavailable && (
          <View className="px-4">
            <CharacterUnavailableNotice
              onOpenCharacterManage={() => openTab('Settings', { openPicker: true })}
            />
          </View>
        )}

        {characters.length > 0 && selected !== null && !isSelectedUnavailable && (
          <View testID="pull-content" className="gap-4 px-4 pb-4">
            {/* 빈 상태 둘은 **목록 하나**를 보고 판정한다. 무리별로 물으면 검마를 안 잡는
                캐릭터마다 추적할 월간 보스가 없습니다 가 뜬다. */}
            {/* 목록이 무리 제목으로 시작해서 위에 비워 둘 높이가 없다. 빈 상태도 그 제목이 서는 자리에 선다.
                컨텐츠 스케줄러와 같은 규칙이다. */}
            {displayedCount === 0 && (mode === 'manual' || !selected.isStale) && <EmptyState {...bossEmptyProps()} />}

            {displayedCount > 0 && filteredCount === 0 && <EmptyState {...filterEmptyProps()} />}

            {/* 순서는 `displayedBossSections` 것이고 **비어 있는 무리는 이미 걷혔다**
                (`visibleSections`). 헤더만 남아 여기 뭔가 있었다로 읽히지 않게 한다. */}
            {visibleSections.map((section) => (
              <View key={section.cycle} className="gap-2">
                {/* 컨텐츠 스케줄러와 같은 묶음 제목이다. 넥슨이 주는 처치 수는 주간 한도뿐이라 `월간` 에는 수가 없다.
                    시즌 배지는 진행 수가 아니라 시즌 보스를 잡았는지라 흐린 수로 바꾸지 않고 줄 끝에 배지로 둔다. */}
                <GroupHeader
                  testID={`boss-section-header-${section.cycle}`}
                  label={section.cycle === 'weekly' ? '주간' : '월간'}
                  count={
                    section.cycle === 'weekly' &&
                    selected.weeklyBossClearCount !== null &&
                    selected.weeklyBossClearLimitCount !== null
                      ? `${selected.weeklyBossClearCount}/${selected.weeklyBossClearLimitCount}`
                      : null
                  }
                  trailing={
                    section.cycle === 'weekly' && weeklySeasonState !== null ? (
                      <Badge variant={weeklySeasonState === 'complete' ? 'secondary' : 'primary'}>
                        {`season ${weeklySeasonState === 'complete' ? '완료' : '미완료'}`}
                      </Badge>
                    ) : null
                  }
                />
                {section.bosses.length > 0 && renderBossCards(section.bosses, selected.ocid)}
              </View>
            ))}
          </View>
        )}
      </ScreenScroll>

      {partyModal !== null && selected !== null && modalBossKey !== null && (
        <PartySizeModal
          bossName={bossNameOf(modalBossKey, partyModal.boss.apiName)}
          portraitAssetId={partyModal.boss.portraitAssetId}
          // 표에서 빠진 key 는 후보를 알 수 없다. 지금 난이도 하나만 그려 세그먼트가 사라지지 않게 한다.
          difficulties={
            activeDifficultiesNow(modalBossKey).length > 0
              ? activeDifficultiesNow(modalBossKey)
              : [partyModal.difficulty]
          }
          difficulty={partyModal.difficulty}
          partySize={partySizes[partySizeKey(selected.ocid, modalBossKey, partyModal.difficulty)] ?? 1}
          maxPartySize={getMaxPartySize(modalBossKey, partyModal.difficulty)}
          shares={modalShares}
          crystalPriceMeso={currentCrystalPriceMeso(modalBossKey, partyModal.difficulty, partyModal.boss.cycle, new Date())}
          // 설정은 앞으로 적힐 기록의 약속이라 이번 주 등급을 보인다.
          autoFee={gradeContext === null ? null : autoFeeFrom(gradeContext, selected.ocid, getCurrentKstDateKey(new Date()))}
          onSelectDifficulty={handleModalDifficulty}
          onApply={(next) => void applyParty(next)}
          // 적용을 안 눌렀으면 고친 값은 버린다.
          onClose={() => setPartyModal(null)}
        />
      )}
    </View>
  )
}
