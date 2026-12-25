/**
 * 컨텐츠 관리의 브라우저 판. 고른 주기 탭의 템플릿 전체를 묶음별 체크 줄로 세우고, 아래에 `저장` 바를 둔 멈춘 장면이다.
 *
 * 앱은 수동 추적 · 고른 캐릭터와 탭 · 메이플 ID 소속을 저장소에서 읽고, 켜고 끈 것을 초안에 들었다가 저장한다. 브라우저 판은 저장된 값을 장면
 * 값으로 받고 초안이 없는 장면을 그린다. 그래서 `저장` 은 꺼진 모양이다. 하위 페이지 셸(배경 그림)은 부르는 쪽이 감싼다
 */
import { useState } from 'react'

import { contentManageGroups } from '@maple-routine/core/features/content-scheduler/content-lists'
import {
  applyContentManageDraft,
  EMPTY_CONTENT_MANAGE_DRAFT,
  isContentTracked,
  isSharedDraftTracked,
} from '@maple-routine/core/features/content-scheduler/manage-draft'
import { ocidsOfMapleId, resolveSelectedMapleId, sharedMapleIdsOf, sharedTemplate } from '@maple-routine/core/features/content-scheduler/shared-contents'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { contentCountTag, isGuildContent } from '@maple-routine/core/lib/scheduler/content-category'
import type { ContentEntry } from '@maple-routine/core/lib/scheduler/contents'

import { schedulerCardColumns } from '../../../src/app/content-scheduler/scheduler-board-layout'
import type { CharacterRailEntry } from '../../../src/components/organisms/CharacterRail/CharacterRail'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Button } from '../../parts/atoms/Button'
import { CheckBox } from '../../parts/atoms/CheckBox'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { GroupHeader } from '../../parts/molecules/GroupHeader'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { Segment } from '../../parts/molecules/Segment'
import { CharacterRail } from '../../parts/organisms/CharacterRail'
import { CharacterUnavailableNotice } from '../../parts/organisms/CharacterUnavailable'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SettingsActionBar } from '../settings/SettingsActionBar'
import { ContentCardFrame } from './ContentCardFrame'
import { mapleIdRailEntries, orderedCharacters, type ContentSchedulerScene } from './ContentScreen'

/** 주기 탭. 값은 스케줄러가 쓰는 주기이고 화면에는 라벨이 선다 */
const CONTENT_TABS = ['daily', 'weekly', 'shared'] as const
const CONTENT_TAB_LABELS: Record<(typeof CONTENT_TABS)[number], string> = {
  daily: '일일',
  weekly: '주간',
  shared: '공유',
}

function noop(): void {}

/**
 * 컨텐츠 관리 레일의 칸. 이 화면은 캐릭터를 고르는 곳이라 진행 고리가 없다. 부품 섹션의 `CharacterRail · 컨텐츠 관리` 도 이것으로 그린다
 * @example <CharacterRail entries={manageRailEntries(scene)} selectedOcid={ocid} onSelect={noop} />
 */
export function manageRailEntries(scene: ContentSchedulerScene): CharacterRailEntry[] {
  return orderedCharacters(scene).map((character) => ({
    ocid: character.ocid,
    characterName: character.characterName,
    level: character.level ?? null,
    imageUrl: character.imageUrl ?? null,
    unavailable: character.error?.kind === 'characterUnavailable',
    rings: [],
  }))
}

/**
 * 컨텐츠 관리의 줄 하나. 스케줄러에서 보던 그 컨텐츠의 그림 카드에 참고 태그와 체크 상자를 얹고, 길드에 들지 않아 잠긴 줄은 흐리는 막을
 * 덮는다. 앱은 이 줄을 화면 안에 그려서, 부품 섹션이 그리게 따로 내보낸다
 * @example <ContentManageTile entry={entry} displayName="주간 미션 포인트" tracked locked={false} />
 */
export function ContentManageTile(props: {
  entry: ContentEntry
  /** 표의 `displayName` */
  displayName: string
  tracked: boolean
  /** 길드에 들지 않아 켤 수 없는 줄 */
  locked: boolean
}): React.JSX.Element {
  const tag = contentCountTag(props.entry)
  return (
    <View>
      <Pressable role="checkbox" aria-checked={props.tracked} disabled={props.locked} onPress={noop} className="rounded-[14px]">
        <ContentCardFrame
          name={props.displayName}
          art={contentArtOf(props.entry.key)}
          trailing={
            <>
              {tag !== null && <Badge variant="muted">{tag}</Badge>}
              {/* 그림 카드는 라이트에서도 바탕이 어두워 꺼진 상자를 카드 글자색으로 채운다 */}
              <CheckBox checked={props.tracked} onMedia />
            </>
          }
        />
      </Pressable>

      {props.locked && (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center rounded-[14px] bg-scrim px-4">
          <Text className="text-sm font-semibold text-text">길드 가입 시 진행 가능</Text>
        </View>
      )}
    </View>
  )
}

/**
 * 컨텐츠 관리 화면. 탭은 `scene.activeTab` 이다
 * @example <ContentManageScreen scene={MANAGE} />
 */
export function ContentManageScreen(props: { scene: ContentSchedulerScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('content-manage')
  const nowMs = useSceneNow()
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)
  const { activeTab, mapleIds } = scene
  // 고정 바가 덮는 높이. 그만큼 목록 아래를 비워야 마지막 행이 바 뒤에 숨지 않는다
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  const cardColumns = schedulerCardColumns(useDesignLayout())

  const characters = orderedCharacters(scene)
  const selected = resolveSelectedCharacter(scene.selectedOcid ?? null, characters)

  const isSharedTab = activeTab === 'shared'
  const sharedMapleIds = sharedMapleIdsOf(characters, mapleIds, mapleIdNames)
  const shownMapleId = resolveSelectedMapleId(scene.selectedMapleId ?? null, sharedMapleIds, selected?.ocid ?? null, mapleIds)
  const sharedOcids = shownMapleId === null || mapleIds === null ? [] : ocidsOfMapleId(characters, mapleIds.ofOcid, shownMapleId)
  const sharedLists = sharedOcids.map((ocid) => scene.manualTrackedByOcid[ocid] ?? [])

  const storedItems = selected !== null ? (scene.manualTrackedByOcid[selected.ocid] ?? []) : []
  // 화면은 저장된 목록에 초안을 얹어 그린다. 멈춘 장면이라 초안이 비어 있다
  const trackedKeys = new Set(
    isSharedTab
      ? sharedTemplate().flatMap((entry) => (isSharedDraftTracked({}, sharedLists, entry.key) ? [entry.key] : []))
      : applyContentManageDraft(storedItems, EMPTY_CONTENT_MANAGE_DRAFT).flatMap((item) => (item.kind === activeTab ? [item.contentKey] : [])),
  )

  // `null` 일 때만 가입한 길드가 없는 것이다. `undefined` 는 모르는 것이라 잠그지 않는다
  const hasNoGuild = selected?.guildName === null

  // 이미 추적 중인 항목은 잠그지 않는다. 길드를 나가도 해제할 수 있어야 한다
  function isGuildBlocked(entry: ContentEntry): boolean {
    if (activeTab === 'shared') return false
    return !trackedKeys.has(entry.key) && !isContentTracked(storedItems, activeTab, entry.key) && hasNoGuild && isGuildContent(entry)
  }

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow
              className="justify-between"
              trailing={
                selected !== null ? (
                  <Segment
                    size="md"
                    className="self-start"
                    options={CONTENT_TABS}
                    selected={activeTab}
                    onSelect={noop}
                    labelOf={(value) => CONTENT_TAB_LABELS[value]}
                  />
                ) : undefined
              }
            >
              <View className="flex-row items-center gap-2">
                <BackButton onPress={noop} />
                {/* 물음표는 제목과 한 덩어리다. 뒤로 버튼과의 간격(gap-2)을 따르지 않게 묶는다 */}
                <View className="flex-row items-center">
                  <Text className="text-lg font-bold text-text">컨텐츠 관리</Text>
                  <FaqButton sheet={faq} />
                </View>
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {selected !== null && isSharedTab && shownMapleId !== null && (
          <CharacterRail entries={mapleIdRailEntries(scene, mapleIdNames)} selectedOcid={shownMapleId} onSelect={noop} />
        )}

        {selected !== null && !isSharedTab && <CharacterRail entries={manageRailEntries(scene)} selectedOcid={selected.ocid} onSelect={noop} />}

        <View testID="screen-ContentManage" style={{ paddingBottom: actionBarHeightPx }}>
          {selected === null && (scene.status === 'idle' || scene.status === 'loading') ? (
            <View className="px-4 pb-4">
              <LoadingState size="page" message="불러오고 있어요" />
            </View>
          ) : selected === null ? (
            <View className="px-4 pb-4">
              <Text className="text-sm text-text-muted">캐릭터를 먼저 선택해주세요. 설정의 ‘캐릭터 관리’에서 추가할 수 있어요.</Text>
            </View>
          ) : isSharedTab && mapleIds === null ? (
            <View className="px-4 pb-4">
              <LoadingState size="page" message="불러오고 있어요" />
            </View>
          ) : selected.error?.kind === 'characterUnavailable' && !isSharedTab ? (
            <View className="px-4 pb-4">
              <CharacterUnavailableNotice onOpenCharacterManage={noop} />
            </View>
          ) : (
            <View className="gap-4 px-4 pb-4">
              {contentManageGroups(activeTab, getCurrentBossProfitPeriod('weekly', new Date(nowMs)).periodKey).map((group) => {
                const trackedCount = group.items.filter((item) => trackedKeys.has(item.entry.key)).length
                return (
                  <View key={group.category} className="gap-2">
                    <GroupHeader label={group.label} count={`추적 ${trackedCount}/${group.items.length}`} />
                    <ColumnGrid testID="content-manage-columns" columns={cardColumns}>
                      {group.items.map(({ entry, displayName }) => (
                        <ContentManageTile
                          key={entry.key}
                          entry={entry}
                          displayName={displayName}
                          tracked={trackedKeys.has(entry.key)}
                          locked={isGuildBlocked(entry)}
                        />
                      ))}
                    </ColumnGrid>
                  </View>
                )
              })}
            </View>
          )}
        </View>
      </ScreenScroll>

      {/* 초안이 없는 장면이라 `저장` 은 꺼진 모양이다. 앱도 꺼진 버튼을 흐려 그린다 */}
      <SettingsActionBar testID="content-manage-action-bar" onHeight={setActionBarHeightPx}>
        <Button testID="content-manage-save" variant="primary" onPress={noop} disabled className="w-full items-center opacity-50">
          저장
        </Button>
      </SettingsActionBar>
    </View>
  )
}
