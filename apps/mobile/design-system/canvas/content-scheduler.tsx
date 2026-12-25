/**
 * Figma `App/컨텐츠 스케줄러` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 부품 · 창과 시트 섹션마다 캔버스 화면 하나이고, 화면 섹션은
 * 테마 여섯으로 그린 장면과 라이트 · 다크로 그린 상태로 나눈다. 캔버스 화면은 줄이 테마이고 열이 장면이라 그린 테마가 다른 장면을 한 판에
 * 두지 못하기 때문이다. 값은 Figma 화면에 그려 둔 그대로이고, 컨텐츠 이름과 최대 횟수는 게임 데이터 fixture 에서 읽는다
 */
import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { dailyContentStatus } from '@maple-routine/core/features/content-scheduler/content-status'
import type { ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import type { ScheduleSyncError } from '@maple-routine/core/features/schedule-sync/errors'
import { findContent } from '@maple-routine/core/lib/scheduler/contents'
import type { ManualTrackedItem } from '@maple-routine/core/storage/manual-tracked-content'
import type { DailyContent } from '@maple-routine/core/types'
import type { ReactNode } from 'react'

import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import {
  ADELE,
  CHEONGMYO,
  DEMO_CHARACTERS,
  DEMO_MAPLE_ID,
  DEMO_MAPLE_ID_NAMES,
  DEMO_SECOND_MAPLE_ID,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  SENA,
  TAYO,
  type DemoCharacter,
} from '../demo'
import { Badge } from '../parts/atoms/Badge'
import { CharacterRail } from '../parts/organisms/CharacterRail'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { ContentCardFrame } from '../screens/content-scheduler/ContentCardFrame'
import { ContentManageScreen, ContentManageTile, manageRailEntries } from '../screens/content-scheduler/ContentManageScreen'
import { ContentScreen, contentRailEntries, mapleIdRailEntries, type ContentSchedulerScene } from '../screens/content-scheduler/ContentScreen'
import { ScrollAt, StackScreen, TabScreen } from './frame'
import type { CanvasPage, PartItem, Scene } from './layout'

/** 화면의 지금. today 와 같은 목요일 18:30 이다 */
const CONTENT_NOW = Date.parse('2026-11-26T18:30:00+09:00')
/** 머리 아래 갱신 시각 줄의 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'

function noop(): void {}

/** 컨텐츠 하나의 스케줄러 값. 이름 · 종류 · 최대 횟수는 fixture 의 그 컨텐츠 줄이고, 게임 내 스케줄러에 등록한 것이다 */
function content(contentKey: string, values: { nowCount?: number; questState?: 0 | 1 | 2 } = {}): DailyContent {
  const entry = findContent(contentKey)
  if (entry === null) throw new Error(`컨텐츠 표에 없는 key: ${contentKey}`)
  return {
    contentKey,
    apiName: entry.content_name,
    kind: entry.type,
    isRegistered: true,
    nowCount: values.nowCount ?? 0,
    maxCount: entry.max_count,
    questState: entry.type === 'quest' ? (values.questState ?? 0) : null,
  }
}

/** Figma 일일 탭의 일일 퀘스트 여덟 */
const DAILY_QUESTS: readonly string[] = [
  'daily_quest_cernium',
  'daily_quest_arcs',
  'daily_quest_odium',
  'daily_quest_dowonkyung',
  'daily_quest_arteria',
  'daily_quest_carcion',
  'daily_quest_tallahart',
  'daily_quest_geardrak',
]

/** 일일 퀘스트 여덟. 앞의 `left` 개는 진행 중이고 나머지는 끝났다. Figma 레일 고리의 일일 진행이 캐릭터마다 이 수다 */
function dailyQuests(left: number): DailyContent[] {
  return DAILY_QUESTS.map((contentKey, index) => content(contentKey, { questState: index < left ? 1 : 2 }))
}

/** 메이플 ID 가 함께 쓰는 일일 컨텐츠. Figma 공유 탭의 주계정 값이다 */
const SHARED_DAILY: readonly DailyContent[] = [content('monster_park', { nowCount: 5 })]

/** 메이플 ID 가 함께 쓰는 주간 컨텐츠. Figma 공유 탭의 주계정 값이고, 에픽 던전은 최대 횟수까지 돌아야 끝난 것이다 */
const SHARED_WEEKLY: readonly DailyContent[] = [
  content('monster_park_extreme', { questState: 1 }),
  content('maple_union_weekly_dragon', { questState: 2 }),
  content('epic_dungeon_high_mountain', { nowCount: findContent('epic_dungeon_high_mountain')?.max_count ?? 0 }),
  content('epic_dungeon_angler_company'),
  content('epic_dungeon_nightmare_paradise'),
  content('epic_dungeon_aurum_regis'),
]

/**
 * 캐릭터 하나의 주간 컨텐츠. Figma 주간 탭이 그린 열두 개이고, `played` 가 아니면 이번 주에 아직 아무것도 안 했다. 플래그 레이스는 점수가
 * 있으면 끝난 것이라 점수 1 을 둔다. 화면에는 점수가 서지 않는다
 */
function weeklyContents(played: boolean): DailyContent[] {
  const of = (contentKey: string, values: { nowCount?: number; questState?: 0 | 1 | 2 }) => content(contentKey, played ? values : {})
  return [
    of('guild_weekly_mission_points', { nowCount: 7 }),
    of('guild_underground_waterway', { nowCount: 2400 }),
    of('guild_flag_race', { nowCount: 1 }),
    of('erda_spectrum', { nowCount: 1 }),
    of('hungry_muto', { nowCount: 1 }),
    of('midnight_chaser', {}),
    of('spirit_saviour', {}),
    of('enheim_defense', {}),
    of('protect_esfera', {}),
    of('weekly_quest_faithful_investigation_reward', { questState: 1, nowCount: 2 }),
    of('weekly_quest_critias', {}),
    of('mu_lung_dojo', { nowCount: 61 }),
  ]
}

/** 스케줄러가 받은 캐릭터 하나. 조회할 수 없는 캐릭터는 앱처럼 내용을 비운다 */
function view(character: DemoCharacter, daily: readonly DailyContent[], weekly: readonly DailyContent[], error: ScheduleSyncError | null = null): ContentCharacterView {
  const known = error?.kind !== 'characterUnavailable'
  return {
    ocid: character.ocid,
    characterName: character.name,
    worldKey: character.worldKey,
    level: character.level,
    imageUrl: character.imageUrl,
    dailyContents: known ? [...daily, ...SHARED_DAILY] : [],
    weeklyContents: known ? [...weekly, ...SHARED_WEEKLY] : [],
    isStale: false,
    syncedAt: FETCHED_AT,
    error,
  }
}

/** 데모 캐릭터 여섯. 남은 일일 퀘스트 수는 Figma 레일 고리의 일일 진행이고, 주간은 아델만 했다 */
const CHARACTERS: readonly ContentCharacterView[] = [
  view(ADELE, dailyQuests(2), weeklyContents(true)),
  view(KANG_EUNHO, dailyQuests(0), weeklyContents(false)),
  view(JINGYEOK_CANNON, dailyQuests(2), weeklyContents(false)),
  view(SENA, dailyQuests(3), weeklyContents(false)),
  view(CHEONGMYO, dailyQuests(3), weeklyContents(false)),
  view(TAYO, dailyQuests(2), weeklyContents(false)),
]

/** 메이플 ID 소속. 데모 캐릭터마다 정해 둔 메이플 ID 이고 차례는 주계정 · 부계정이다 */
const MAPLE_IDS: MapleIdOwners = {
  ofOcid: Object.fromEntries(DEMO_CHARACTERS.map((character) => [character.ocid, character.mapleId])),
  order: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID],
}

/** 자동 모드의 장면 값. Figma 의 스케줄러 장면은 머리에 `관리` 가 없어 게임 내 스케줄러를 따르는 자동 모드다 */
const SCHEDULE: ContentSchedulerScene = {
  status: 'loaded',
  characters: CHARACTERS,
  trackedOcids: DEMO_CHARACTERS.map((character) => character.ocid),
  mode: 'auto',
  manualTrackedByOcid: {},
  activeTab: 'daily',
  mapleIds: MAPLE_IDS,
}

/** 아델이 수동 모드에서 추적하는 컨텐츠. Figma 컨텐츠 관리 장면에서 체크한 줄이다 */
const TRACKED: readonly ManualTrackedItem[] = [
  ...DAILY_QUESTS.map((contentKey) => ({ contentKey, kind: 'daily' as const })),
  ...weeklyContents(false).flatMap((item) => (item.contentKey === null ? [] : [{ contentKey: item.contentKey, kind: 'weekly' as const }])),
  { contentKey: 'monster_park', kind: 'daily' },
  ...['monster_park_extreme', 'epic_dungeon_high_mountain', 'epic_dungeon_angler_company', 'epic_dungeon_nightmare_paradise', 'epic_dungeon_aurum_regis'].map(
    (contentKey) => ({ contentKey, kind: 'weekly' as const }),
  ),
]

/** 컨텐츠 관리의 장면 값. 수동 모드에서만 열리는 화면이다 */
const MANAGE: ContentSchedulerScene = { ...SCHEDULE, mode: 'manual', manualTrackedByOcid: { [ADELE.ocid]: [...TRACKED] } }

/** 장면의 시각 상자. 주간 기간이 화면의 지금으로 서게 한다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={CONTENT_NOW}>{children}</SceneClockContext.Provider>
}

/** 컨텐츠 스케줄러 탭 화면 한 장 */
function contentScene(name: string, scene: ContentSchedulerScene, fetchedAt: string | null = FETCHED_AT): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Content">
          <ScrollAt position="top">
            <ContentScreen scene={scene} fetchedAt={fetchedAt} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 컨텐츠 관리 한 장. 루트 스택에 쌓이는 하위 페이지라 하단 바가 없다 */
function manageScene(name: string, activeTab: ContentTab): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <ScrollAt position="top">
            <ContentManageScreen scene={{ ...MANAGE, activeTab }} />
          </ScrollAt>
        </StackScreen>
      </AtNow>
    ),
  }
}

/** 아델만 바꾼 장면 값 */
function withAdele(daily: readonly DailyContent[], weekly: readonly DailyContent[], error: ScheduleSyncError | null = null): ContentSchedulerScene {
  return {
    ...SCHEDULE,
    characters: CHARACTERS.map((character) => (character.ocid === ADELE.ocid ? view(ADELE, daily, weekly, error) : character)),
  }
}

/** 화면 전용 부품 하나를 그 크기의 상자에 담은 칸 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

/** 몬스터파크를 다 돈 값. Figma `ContentCard` 의 두 변형이 그린 값이다 */
const MONSTER_PARK = dailyContentStatus(content('monster_park', { nowCount: findContent('monster_park')?.max_count ?? 0 }), ADELE.level)

function monsterParkCard(withBar: boolean): ReactNode {
  return (
    <ContentCardFrame
      name={MONSTER_PARK.name}
      art={contentArtOf('monster_park')}
      progress={withBar ? MONSTER_PARK.progress : null}
      trailing={<Badge variant="third">{MONSTER_PARK.badge?.label}</Badge>}
    />
  )
}

/** Figma `ContentManageTile` 이 그린 줄. 길드 주간 미션 포인트다 */
const MISSION_POINTS = findContent('guild_weekly_mission_points')

function missionPointsTile(tracked: boolean): ReactNode {
  return MISSION_POINTS === null ? null : <ContentManageTile entry={MISSION_POINTS} displayName={MISSION_POINTS.name} tracked={tracked} locked={false} />
}

const PARTS_ITEMS: readonly PartItem[] = [
  part('CharacterRail · 컨텐츠', 390, 70, () => <CharacterRail entries={contentRailEntries(SCHEDULE, CONTENT_NOW)} selectedOcid={ADELE.ocid} onSelect={noop} />),
  part('CharacterRail · 컨텐츠 관리', 390, 70, () => <CharacterRail entries={manageRailEntries(MANAGE)} selectedOcid={ADELE.ocid} onSelect={noop} />),
  part('CharacterRail · 메이플 ID', 390, 70, () => (
    <CharacterRail entries={mapleIdRailEntries(SCHEDULE, DEMO_MAPLE_ID_NAMES)} selectedOcid={DEMO_MAPLE_ID} onSelect={noop} />
  )),
  part('ContentCardFrame · 진행 막대 없음', 358, 56, () => monsterParkCard(false)),
  part('ContentCardFrame · 진행 막대', 358, 56, () => monsterParkCard(true)),
  part('ContentManageTile · 고름', 358, 56, () => missionPointsTile(true)),
  part('ContentManageTile · 안 고름', 358, 56, () => missionPointsTile(false)),
]

function FaqOf({ sheet }: { readonly sheet: 'content' | 'content-manage' }): React.JSX.Element | null {
  const faq = useFaqSheet(sheet)
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 하나의 칸. 기기 폭에 시트 높이와 아래 여백 10 을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

const LAYER_ITEMS: readonly PartItem[] = [
  layer('ContentScreen · FaqSheet', 397, () => <FaqOf sheet="content" />),
  layer('ContentManageScreen · FaqSheet', 326, () => <FaqOf sheet="content-manage" />),
]

/** App/Modal 에 놓는 창 칸. 이 페이지의 창 · 시트 칸 그대로다 */
export const MODAL_ITEMS: readonly PartItem[] = LAYER_ITEMS

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

export const page: CanvasPage = {
  name: 'App/컨텐츠 스케줄러',
  rows: [
    [
      { kind: 'parts', id: 'content-scheduler-parts', title: '컨텐츠 스케줄러 · 부품', width: 1640, items: PARTS_ITEMS },
      { kind: 'parts', id: 'content-scheduler-layers', title: '컨텐츠 스케줄러 · 창 · 시트', width: 900, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'content-scheduler-screen',
        title: '컨텐츠 스케줄러 · 화면',
        themes: ALL_THEMES,
        scenes: [
          contentScene('일일', SCHEDULE),
          contentScene('주간', { ...SCHEDULE, activeTab: 'weekly' }),
          contentScene('공유', { ...SCHEDULE, activeTab: 'shared' }),
          manageScene('컨텐츠 관리 · 일일', 'daily'),
          manageScene('컨텐츠 관리 · 주간', 'weekly'),
          manageScene('컨텐츠 관리 · 공유', 'shared'),
        ],
      },
      {
        kind: 'screens',
        id: 'content-scheduler-state',
        title: '컨텐츠 스케줄러 · 상태',
        themes: TWO_THEMES,
        scenes: [
          contentScene('일일 컨텐츠 없음', withAdele([], weeklyContents(true))),
          contentScene('조회할 수 없는 캐릭터', withAdele([], [], { kind: 'characterUnavailable' })),
          contentScene('불러오는 중', { ...SCHEDULE, status: 'loading', characters: [] }, null),
          contentScene('캐릭터 없음', { ...SCHEDULE, characters: [], trackedOcids: [] }, null),
        ],
      },
    ],
    [
      {
        kind: 'screens',
        id: 'content-scheduler-tablet',
        title: '컨텐츠 스케줄러 · 태블릿',
        themes: ALL_THEMES,
        scenes: [
          { ...contentScene('세로 일일', SCHEDULE), device: 'tablet-port' },
          { ...contentScene('세로 공유', { ...SCHEDULE, activeTab: 'shared' }), device: 'tablet-port' },
          { ...manageScene('세로 컨텐츠 관리 · 일일', 'daily'), device: 'tablet-port' },
          { ...contentScene('가로 일일', SCHEDULE), device: 'tablet-land' },
          { ...contentScene('가로 주간', { ...SCHEDULE, activeTab: 'weekly' }), device: 'tablet-land' },
          { ...manageScene('가로 컨텐츠 관리 · 일일', 'daily'), device: 'tablet-land' },
        ],
      },
    ],
  ],
}
