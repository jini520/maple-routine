/**
 * 보스 관리의 브라우저 판. 보스 표에서 지금 기간에 유효한 보스를 월간 · 주간 그림 줄로 세우고, 아래에 `저장` 바를 둔 멈춘 장면이다.
 *
 * 앱은 수동 추적 · 파티 설정 · 고른 캐릭터를 저장소에서 읽고, 바꾼 것을 초안에 들었다가 저장한다. 브라우저 판은 저장된 값을 장면 값으로 받고
 * 초안이 없는 장면을 그린다. 그래서 `저장` 은 꺼진 모양이다. 하위 페이지 셸(배경 그림)은 부르는 쪽이 감싼다
 */
import { useState } from 'react'

import { applyBossTrackingDraft, EMPTY_BOSS_MANAGE_DRAFT, storedPartySetting } from '@maple-routine/core/features/boss-scheduler/manage-draft'
import { bossManageSections, countsTowardWeeklyLimit, registeredBossDifficulties } from '@maple-routine/core/features/boss-scheduler/manage-list'
import { partySizeKey } from '@maple-routine/core/features/boss-scheduler/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { countManualWeeklyBosses, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { activeDifficultiesNow, type BossEntry } from '@maple-routine/core/lib/boss/bosses'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { BossDifficulty } from '@maple-routine/core/types'

import type { CharacterRailEntry } from '../../../src/components/organisms/CharacterRail/CharacterRail'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { CheckBox } from '../../parts/atoms/CheckBox'
import { Switch } from '../../parts/atoms/Switch'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { DifficultyExpander } from '../../parts/molecules/DifficultyExpander'
import { FadedIllustration, IllustratedCard } from '../../parts/molecules/FadedIllustration'
import { GroupHeader } from '../../parts/molecules/GroupHeader'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { PartyShareSummary } from '../../parts/molecules/PartyShareSummary'
import { CharacterRail } from '../../parts/organisms/CharacterRail'
import { CharacterUnavailableNotice } from '../../parts/organisms/CharacterUnavailable'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { TutorialAnchor } from '../../tutorial-anchor'
import { SettingsActionBar } from '../settings/SettingsActionBar'
import { orderedBossCharacters, selectedBossCharacter, type BossSchedulerScene } from './BossScreen'
import { ManageCharacterList } from './ManageCharacterList'

function noop(): void {}

/**
 * 보스 관리의 줄 하나. 그 보스의 그림 카드에 난이도 고르개 · 보스 이름 · 파티 요약을 얹는다. 수동 모드는 체크 상자를 달고, 주간 한도가 차서 켤
 * 수 없는 줄은 흐리는 막을 덮는다. 앱은 이 줄을 화면 안에 그려서, 부품 섹션이 그리게 따로 내보낸다
 * @example <BossManageRow entry={entry} mode="manual" difficulty="extreme" difficulties={['normal', 'hard', 'extreme']} party={party} limited={false} />
 */
export function BossManageRow(props: {
  entry: BossEntry
  mode: TrackingMode
  /** 고르개 · 파티 요약이 서는 난이도. 수동은 추적 난이도, 자동은 행 난이도이고 `null` 이면 둘 다 없다 */
  difficulty: BossDifficulty | null
  /** 고르개가 펼치는 난이도. 지금 기간에 유효한 것이다 */
  difficulties: BossDifficulty[]
  /** 파티 요약이 그리는 인원과 비율 */
  party: { partySize: number; shares: BossPartyShareColumns }
  /** 주간 한도가 차서 켤 수 없는 줄 */
  limited: boolean
}): React.JSX.Element {
  const { entry, mode, difficulty, party } = props
  const isTracked = mode === 'manual' && difficulty !== null
  const art = bossPortraitArt(entry.portraitAssetId)

  return (
    <View testID={`boss-manage-row-${entry.key}`}>
      <IllustratedCard className="h-14 overflow-hidden">
        <FadedIllustration source={art.image} crop={art.crop} />

        <View pointerEvents="box-none" className="h-full flex-row items-center justify-between gap-2 px-[14px]">
          <View pointerEvents="box-none" className="min-w-0 flex-1 flex-row items-center gap-2">
            {difficulty !== null && (
              <TutorialAnchor name="boss-manage-difficulty" pointerEvents="box-none">
                <DifficultyExpander label={entry.name} difficulties={props.difficulties} value={difficulty} onChange={noop} />
              </TutorialAnchor>
            )}
            <View pointerEvents="none" className="min-w-0 shrink">
              <Text numberOfLines={1} className="text-sm font-semibold text-text" style={ILLUSTRATION_TEXT_SHADOW_STYLE}>
                {entry.name}
              </Text>
            </View>
          </View>
          <View pointerEvents="box-none" className="shrink-0 flex-row items-center gap-2">
            {difficulty !== null && (
              <TutorialAnchor name="boss-manage-party">
                <PartyShareSummary
                  label={entry.name}
                  partySize={party.partySize}
                  crystal={{
                    myShare: party.shares.crystalMyShare,
                    sharesTotal: party.shares.crystalSharesTotal,
                    splitFeePercent: party.shares.splitFeePercent,
                    excluded: party.shares.crystalExcluded === true,
                  }}
                  side="end"
                  onPress={noop}
                />
              </TutorialAnchor>
            )}
            {mode === 'manual' && (
              <View aria-hidden pointerEvents="none">
                <CheckBox checked={isTracked} onMedia />
              </View>
            )}
          </View>
        </View>
      </IllustratedCard>

      {/* 컨텐츠 관리의 잠긴 행과 같은 흐림이다. 글자만 흐리면 그림이 그대로 밝아 흐린 행으로 안 읽힌다 */}
      {props.limited && (
        <View testID="boss-manage-limit-scrim" aria-hidden pointerEvents="none" className="absolute inset-0 rounded-[14px] bg-scrim" />
      )}
    </View>
  )
}

/**
 * 자동 모드의 `모든 보스 보기` 스위치. 끄면 무엇이 걸러지는지 설명을 함께 적는다. 앱은 이 줄을 화면 안에 그려서, 부품 섹션이 그리게 따로
 * 내보낸다
 * @example <ShowAllBossesSwitch on={false} />
 */
export function ShowAllBossesSwitch(props: { on: boolean }): React.JSX.Element {
  return (
    <Switch on={props.on} label="모든 보스 보기" onToggle={noop} className="justify-between gap-3 rounded-[14px] bg-surface px-3.5 py-3">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-text">모든 보스 보기</Text>
        <Text className="text-xs text-text-muted">끄면 스케줄러에 등록한 보스만 보여요</Text>
      </View>
    </Switch>
  )
}

/**
 * 저장하지 않은 변경이 있을 때 떠나려 하면 뜨는 확인 창. 문구와 버튼은 앱의 저장 확인 훅(`useUnsavedChangesGuard`)이 정한다. 창 · 시트 섹션이
 * 그리게 창만 따로 내보낸다
 * @example <UnsavedChangesNotice />
 */
export function UnsavedChangesNotice(): React.JSX.Element {
  return (
    <NoticeModal
      testId="unsaved-changes"
      tone="primary"
      title="저장하지 않은 변경이 있어요"
      description="바꾼 내용을 저장할까요?"
      action={{ label: '저장', busy: false, disabled: false, onPress: noop }}
      secondaryAction={{ label: '버리기', danger: true, disabled: false, onPress: noop }}
      onClose={noop}
      closeDisabled={false}
    />
  )
}

/** 보스 관리 레일의 칸. 이 화면은 캐릭터를 고르는 곳이라 진행 고리가 없다 */
function manageRailEntries(scene: BossSchedulerScene): CharacterRailEntry[] {
  return orderedBossCharacters(scene).map((character) => ({
    ocid: character.ocid,
    characterName: character.characterName,
    level: character.level ?? null,
    imageUrl: character.imageUrl ?? null,
    unavailable: character.error?.kind === 'characterUnavailable',
    rings: [],
  }))
}

/**
 * 보스 관리 화면
 * @example <BossManageScreen scene={MANAGE} fetchedAt="2026-11-26T12:34:56" showAllBosses={false} />
 */
export function BossManageScreen(props: {
  scene: BossSchedulerScene
  /** 머리 아래 갱신 시각 줄의 받은 시각(ISO). 받은 적이 없으면 `null` */
  fetchedAt: string | null
  /** 자동 모드의 `모든 보스 보기` 스위치 */
  showAllBosses: boolean
  /** 저장하지 않은 변경이 있나. 비우면 `저장` 이 꺼진 모양이다 */
  dirty?: boolean
}): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('boss-manage')
  const now = new Date(useSceneNow())
  const { mode } = scene
  // 고정 바가 덮는 높이. 그만큼 목록 아래를 비워야 마지막 행이 바 뒤에 숨지 않는다
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  const layout = useDesignLayout()
  const isWide = layout.kind === 'wide'

  const selected = selectedBossCharacter(scene)
  const registeredDifficultyByBoss = selected === null ? new Map<string, BossDifficulty>() : registeredBossDifficulties(selected)
  const stored = {
    items: selected !== null ? (scene.manualTrackedByOcid[selected.ocid] ?? []) : [],
    partySizes: scene.partySizes,
    partyShares: scene.partyShares,
  }
  // 화면은 저장된 목록에 초안을 얹어 그린다. 멈춘 장면이라 초안이 비어 있다
  const trackedBossItems = applyBossTrackingDraft(stored.items, EMPTY_BOSS_MANAGE_DRAFT.tracking).filter((item) => item.kind === 'boss')
  const weeklyTrackedCount = countManualWeeklyBosses(trackedBossItems)
  const isWeeklyLimitReached = mode === 'manual' && weeklyTrackedCount >= WEEKLY_BOSS_CLEAR_LIMIT
  const visibleSections = selected === null ? [] : bossManageSections(selected, { mode, showAllBosses: props.showAllBosses, now })

  function trackedDifficultyOf(bossKey: string): BossDifficulty | null {
    return trackedBossItems.find((candidate) => candidate.bossKey === bossKey)?.difficulty ?? null
  }

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow fetchedAt={props.fetchedAt} className="gap-2">
              <BackButton onPress={noop} />
              {/* 물음표는 제목과 한 덩어리다. 뒤로 버튼과의 간격(gap-2)을 따르지 않게 묶는다 */}
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">보스 관리</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {selected !== null && !isWide && <CharacterRail entries={manageRailEntries(scene)} selectedOcid={selected.ocid} onSelect={noop} />}

        {selected !== null && mode === 'auto' && !isWide && (
          <View className="px-4">
            <ShowAllBossesSwitch on={props.showAllBosses} />
          </View>
        )}

        {/* 가로 태블릿은 이 상자가 캐릭터 목록과 보스 목록의 줄이 된다 */}
        <View
          testID="screen-BossManage"
          className={isWide && selected !== null ? 'flex-row items-start gap-4 px-4' : undefined}
          style={{ paddingBottom: isWide ? actionBarHeightPx + 16 : actionBarHeightPx }}
        >
          {isWide && selected !== null && (
            <ManageCharacterList characters={orderedBossCharacters(scene)} selectedOcid={selected.ocid} onSelect={noop} />
          )}
          {selected === null && (scene.status === 'idle' || scene.status === 'loading') ? (
            <View className="px-4 pb-4">
              <LoadingState size="page" message="불러오고 있어요" />
            </View>
          ) : selected === null ? (
            <View className="px-4 pb-4">
              <Text className="text-sm text-text-muted">캐릭터를 먼저 선택해주세요. 설정의 ‘캐릭터 관리’에서 추가할 수 있어요.</Text>
            </View>
          ) : selected.error?.kind === 'characterUnavailable' ? (
            <View className={isWide ? 'min-w-0 flex-1' : 'px-4 pb-4 pt-8'}>
              <CharacterUnavailableNotice onOpenCharacterManage={noop} />
            </View>
          ) : (
            <View className={isWide ? 'min-w-0 flex-1 gap-4 rounded-[14px] bg-surface p-4' : 'gap-4 px-4 pb-4'}>
              {isWide && mode === 'auto' && <ShowAllBossesSwitch on={props.showAllBosses} />}
              {visibleSections.map((section) => (
                <View key={section.cycle} className="gap-2">
                  <GroupHeader
                    testID={`boss-section-header-${section.cycle}`}
                    label={section.cycle === 'weekly' ? '주간' : '월간'}
                    count={mode === 'manual' && section.cycle === 'weekly' ? `추적 ${weeklyTrackedCount}/${WEEKLY_BOSS_CLEAR_LIMIT}` : null}
                  />
                  <ColumnGrid testID="boss-manage-columns" columns={isTabletLayout(layout) ? 2 : 1}>
                    {section.entries.map((entry) => {
                      const trackedDifficulty = mode === 'manual' ? trackedDifficultyOf(entry.key) : null
                      const difficulties = activeDifficultiesNow(entry.key, now)
                      // 자동 모드의 행 난이도는 등록 난이도, 없으면 첫 난이도다
                      const autoDifficulty = registeredDifficultyByBoss.get(entry.key) ?? difficulties[0] ?? null
                      const difficulty = mode === 'manual' ? trackedDifficulty : autoDifficulty
                      return (
                        <BossManageRow
                          key={entry.key}
                          entry={entry}
                          mode={mode}
                          difficulty={difficulty}
                          difficulties={difficulties}
                          party={difficulty === null ? storedPartySetting(stored, '') : storedPartySetting(stored, partySizeKey(selected.ocid, entry.key, difficulty))}
                          limited={mode === 'manual' && trackedDifficulty === null && isWeeklyLimitReached && countsTowardWeeklyLimit(entry.key)}
                        />
                      )
                    })}
                  </ColumnGrid>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScreenScroll>

      {/* 앱도 꺼진 버튼을 흐려 그린다 */}
      <SettingsActionBar testID="boss-manage-action-bar" onHeight={setActionBarHeightPx}>
        <TutorialAnchor name="boss-manage-save">
          <Button testID="boss-manage-save" variant="primary" onPress={noop} disabled={props.dirty !== true} className={`w-full items-center ${props.dirty === true ? '' : 'opacity-50'}`}>
            저장
          </Button>
        </TutorialAnchor>
      </SettingsActionBar>
    </View>
  )
}
