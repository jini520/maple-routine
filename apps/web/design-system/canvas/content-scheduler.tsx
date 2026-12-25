/**
 * Figma `Web/컨텐츠 스케줄러` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 섹션마다 캔버스 화면 하나다. 페이지 · 빈 상태 섹션은 본문이고,
 * 컨텐츠 관리 · 저장 확인 섹션은 화면 한 장(1440×1006)으로 자른 페이지 위에 컨텐츠 관리 창을 띄운다. 좁음 · 중간 폭의 페이지는 끝에 둔다.
 * 저장 확인은 장면을 그린 뒤 줄 하나와 `닫기` 를 눌러 연다(`Pressed`). `카드 배경 그림` 과 `컨텐츠 스케줄러 · 부품` 섹션은 옮기지 않는다.
 * 그림은 게임 데이터 표가 가리키는 서버 그림을 줄이 그대로 깔고, 부품의 변형은 페이지 섹션에 모두 그려져 있다. 값은 Figma 화면에 그려 둔
 * 그대로이고, 컨텐츠 이름과 최대 횟수는 게임 데이터 fixture 에서 읽는다
 */
import { dailyContentProgress, weeklyContentProgress, weeklyLimitClosedKeys } from '@maple-routine/core/features/content-scheduler/content-completion'
import { characterContentList, sharedContentList, type ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { displayedDailyContents, displayedWeeklyContents } from '@maple-routine/core/features/content-scheduler/displayed-contents'
import { sharedContentsOf, sharedMapleIdsOf } from '@maple-routine/core/features/content-scheduler/shared-contents'
import type { ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { findContent } from '@maple-routine/core/lib/scheduler/contents'
import type { ManualTrackedItem } from '@maple-routine/core/storage/manual-tracked-content'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { DailyContent } from '@maple-routine/core/types'
import type { ReactNode } from 'react'

import { ContentManageModal, ContentManagePageView, useContentManage, type ContentManageSource } from '../../src/components/organisms/ContentManageModal'
import {
  ContentSchedulerBody,
  type ContentCardBodyView,
  type ContentCardView,
  type ContentRailView,
  type ContentSchedulerState,
} from '../../src/components/templates/ContentSchedulerBody'
import { useFrame } from '../../src/frame/use-frame'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID_NAMES, JINGYEOK_CANNON, KANG_EUNHO, type DemoCharacter } from '../demo'
import { noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 제목 아래 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'
/** 장면의 지금이 든 주간 기간 */
const WEEKLY_PERIOD_KEY = getCurrentBossProfitPeriod('weekly', new Date(SCENE_NOW)).periodKey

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

/** 그란디스 일일 퀘스트 여덟. Figma 아델 카드의 차례다 */
const GRANDIS: readonly string[] = [
  'daily_quest_cernium',
  'daily_quest_arcs',
  'daily_quest_odium',
  'daily_quest_dowonkyung',
  'daily_quest_arteria',
  'daily_quest_carcion',
  'daily_quest_tallahart',
  'daily_quest_geardrak',
]

/** 아케인 리버 일일 퀘스트 여섯. Figma 강은호 카드의 차례다 */
const ARCANE: readonly string[] = [
  'daily_quest_road_of_vanishing',
  'daily_quest_chew_chew',
  'daily_quest_lacheln',
  'daily_quest_arcana',
  'daily_quest_morass',
  'daily_quest_esfera',
]

/** 아델의 그란디스 일일 퀘스트. 세르니움 · 호텔 아르크스는 진행 중이고 나머지는 끝났다 */
const ADELE_DAILY = GRANDIS.map((contentKey, index) => content(contentKey, { questState: index < 2 ? 1 : 2 }))
/** 강은호의 아케인 리버 일일 퀘스트. 앞의 셋은 끝났고 아르카나 · 모라스는 진행 중이며 에스페라는 시작하지 않았다 */
const KANG_DAILY = ARCANE.map((contentKey, index) => content(contentKey, { questState: index < 3 ? 2 : index < 5 ? 1 : 0 }))
/** 진격캐넌의 아케인 리버 일일 퀘스트. 앞의 셋을 끝냈다 */
const CANNON_DAILY = ARCANE.slice(0, 3).map((contentKey) => content(contentKey, { questState: 2 }))

/** 아델의 주간 컨텐츠. Figma 주간 탭의 아델 카드다. 플래그 레이스는 점수가 있으면 끝난 것이라 점수 1 을 둔다 */
const ADELE_WEEKLY: readonly DailyContent[] = [
  content('guild_weekly_mission_points', { nowCount: 7 }),
  content('guild_underground_waterway', { nowCount: 2400 }),
  content('guild_flag_race', { nowCount: 1 }),
  content('erda_spectrum', { nowCount: 1 }),
  content('hungry_muto', { nowCount: 1 }),
  content('midnight_chaser'),
  content('spirit_saviour'),
  content('enheim_defense'),
  content('protect_esfera'),
  content('weekly_quest_faithful_investigation_reward', { questState: 1, nowCount: 2 }),
  content('weekly_quest_critias'),
  content('mu_lung_dojo', { nowCount: 61 }),
]
const KANG_WEEKLY: readonly DailyContent[] = [content('mu_lung_dojo', { nowCount: 61 })]
const CANNON_WEEKLY: readonly DailyContent[] = [content('erda_spectrum', { nowCount: 1 }), content('hungry_muto', { nowCount: 1 })]

/** 에픽 던전 하나를 다 돈 값. 에픽 던전은 최대 횟수까지 돌아야 끝난 것이다 */
function epicDone(contentKey: string): DailyContent {
  return content(contentKey, { nowCount: findContent(contentKey)?.max_count ?? 0 })
}

/** 메이플 ID 가 함께 쓰는 일일 컨텐츠. Figma 공유 탭의 몬스터파크다 */
const SHARED_DAILY: readonly DailyContent[] = [content('monster_park', { nowCount: 5 })]
/** 주계정이 함께 쓰는 주간 컨텐츠. Figma 공유 탭의 주계정 카드다 */
const MAIN_SHARED_WEEKLY: readonly DailyContent[] = [
  content('monster_park_extreme', { questState: 1 }),
  content('maple_union_weekly_dragon', { questState: 2 }),
  content('maple_union_pc_cafe_weekly_dragon'),
  epicDone('epic_dungeon_high_mountain'),
  content('epic_dungeon_angler_company'),
  content('epic_dungeon_nightmare_paradise'),
  content('epic_dungeon_aurum_regis'),
]
/** 부계정이 함께 쓰는 주간 컨텐츠. Figma 공유 탭의 부계정 카드다 */
const SECOND_SHARED_WEEKLY: readonly DailyContent[] = [
  content('monster_park_extreme', { questState: 2 }),
  content('maple_union_weekly_dragon', { questState: 2 }),
  content('maple_union_pc_cafe_weekly_dragon'),
  epicDone('epic_dungeon_high_mountain'),
  content('epic_dungeon_angler_company'),
]

/** 스케줄러가 받은 캐릭터 하나 */
function view(character: DemoCharacter, daily: readonly DailyContent[], weekly: readonly DailyContent[], sharedWeekly: readonly DailyContent[]): ContentCharacterView {
  return {
    ocid: character.ocid,
    characterName: character.name,
    worldKey: character.worldKey,
    level: character.level,
    imageUrl: character.imageUrl,
    dailyContents: [...daily, ...SHARED_DAILY],
    weeklyContents: [...weekly, ...sharedWeekly],
    isStale: false,
    syncedAt: FETCHED_AT,
    error: null,
  }
}

/** 추적 캐릭터 셋. 데모 캐릭터의 차례다 */
const CHARACTERS: readonly ContentCharacterView[] = [
  view(ADELE, ADELE_DAILY, ADELE_WEEKLY, MAIN_SHARED_WEEKLY),
  view(KANG_EUNHO, KANG_DAILY, KANG_WEEKLY, MAIN_SHARED_WEEKLY),
  view(JINGYEOK_CANNON, CANNON_DAILY, CANNON_WEEKLY, SECOND_SHARED_WEEKLY),
]

/** 메이플 ID 소속. 데모 캐릭터마다 정해 둔 메이플 ID 이고 차례는 주계정 · 부계정이다 */
const MAPLE_IDS: MapleIdOwners = {
  ofOcid: Object.fromEntries(DEMO_CHARACTERS.map((character) => [character.ocid, character.mapleId])),
  order: [...new Set(DEMO_CHARACTERS.map((character) => character.mapleId))],
}

function tracked(kind: 'daily' | 'weekly', items: readonly DailyContent[]): ManualTrackedItem[] {
  return items.flatMap((item) => (item.contentKey === null ? [] : [{ contentKey: item.contentKey, kind }]))
}

/** 수동 모드의 추적 목록. 카드에 그린 줄과 Figma 컨텐츠 관리 창에서 켠 줄이다. 공유 컨텐츠는 그 메이플 ID 의 캐릭터 하나가 켠다 */
const TRACKED: Readonly<Record<string, ManualTrackedItem[]>> = {
  [ADELE.ocid]: [
    ...tracked('daily', ADELE_DAILY),
    ...tracked('weekly', ADELE_WEEKLY),
    ...tracked('daily', SHARED_DAILY),
    ...tracked('weekly', MAIN_SHARED_WEEKLY),
  ],
  [KANG_EUNHO.ocid]: [...tracked('daily', KANG_DAILY), ...tracked('weekly', KANG_WEEKLY)],
  [JINGYEOK_CANNON.ocid]: [
    ...tracked('daily', CANNON_DAILY),
    ...tracked('weekly', CANNON_WEEKLY),
    ...tracked('daily', SHARED_DAILY),
    ...tracked('weekly', SECOND_SHARED_WEEKLY),
  ],
}

/** 본문이 그리는 스케줄러 값 */
interface Schedule {
  readonly characters: readonly ContentCharacterView[]
  readonly mode: TrackingMode
  readonly manualTrackedByOcid: Readonly<Record<string, ManualTrackedItem[]>>
}

const MANUAL: Schedule = { characters: CHARACTERS, mode: 'manual', manualTrackedByOcid: TRACKED }

const TAB_LABELS: Record<ContentTab, string> = { daily: '일일', weekly: '주간', shared: '공유' }
const TAB_TARGETS: Record<ContentTab, string> = { daily: '매일 챙길', weekly: '주간', shared: '공유' }

/** 비었을 때의 안내. 배선(`content-host.tsx`)의 글 그대로다 */
function emptyBody(tab: ContentTab, mode: TrackingMode): ContentCardBodyView {
  if (mode === 'manual') {
    return { kind: 'empty', title: `추적할 ${TAB_LABELS[tab]} 컨텐츠가 없습니다`, description: `컨텐츠 관리에서 ${TAB_TARGETS[tab]} 항목을 골라주세요` }
  }
  return { kind: 'empty', title: `등록된 ${TAB_LABELS[tab]} 컨텐츠가 없습니다`, description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다' }
}

function listBody(list: ContentList, tab: ContentTab, mode: TrackingMode): ContentCardBodyView {
  return list.itemCount > 0 ? { kind: 'list', list } : emptyBody(tab, mode)
}

/** 배선처럼 캐릭터(공유 탭은 메이플 ID)마다 카드를 만든다. 메이플 ID 이름은 디자인 시스템 준비가 스토어에 넣는 데모 이름이다 */
function cardsOf(schedule: Schedule, tab: ContentTab): ContentCardView[] {
  const { characters, mode, manualTrackedByOcid } = schedule
  if (tab === 'shared') {
    return sharedMapleIdsOf(characters, MAPLE_IDS, DEMO_MAPLE_ID_NAMES).map((entry) => {
      const list = sharedContentList(sharedContentsOf({ characters, ofOcid: MAPLE_IDS.ofOcid, manualTrackedByOcid }, entry.mapleId, mode, WEEKLY_PERIOD_KEY))
      const members = characters.filter((character) => MAPLE_IDS.ofOcid[character.ocid] === entry.mapleId)
      return {
        key: entry.mapleId,
        head: { kind: 'mapleId', name: entry.name, members: members.map((member) => member.characterName) },
        body: list.groups.length === 0 ? emptyBody(tab, mode) : { kind: 'list', list },
      }
    })
  }
  return characters.map((character) => ({
    key: character.ocid,
    head: {
      kind: 'character',
      name: character.characterName,
      level: character.level ?? null,
      imageUrl: character.imageUrl ?? null,
      worldKey: character.worldKey ?? null,
      unavailable: false,
    },
    body: listBody(
      characterContentList(character, tab, { manualItems: manualTrackedByOcid[character.ocid] ?? [], mode, weeklyPeriodKey: WEEKLY_PERIOD_KEY }),
      tab,
      mode,
    ),
  }))
}

/** 좁은 폭의 초상화 레일. 배선처럼 일일 · 주간 링을 세고, 공유 탭은 링이 없는 메이플 ID 칸이다. 아델을 고른 레일이다 */
function railOf(tab: ContentTab): ContentRailView {
  if (tab === 'shared') {
    return {
      entries: sharedMapleIdsOf(CHARACTERS, MAPLE_IDS, DEMO_MAPLE_ID_NAMES).map((entry) => ({
        key: entry.mapleId,
        name: entry.name,
        level: null,
        imageUrl: entry.representative.imageUrl ?? null,
        rings: [],
      })),
      selectedKey: ADELE.mapleId,
      onSelect: noop,
    }
  }
  return {
    entries: CHARACTERS.map((character) => {
      const input = { dailyContents: character.dailyContents, weeklyContents: character.weeklyContents, manualItems: TRACKED[character.ocid] ?? [] }
      const level = character.level ?? null
      return {
        key: character.ocid,
        name: character.characterName,
        level,
        imageUrl: character.imageUrl ?? null,
        rings: [
          { label: '일일', ...dailyContentProgress(displayedDailyContents(input, 'manual', WEEKLY_PERIOD_KEY), level) },
          {
            label: '주간',
            ...weeklyContentProgress(displayedWeeklyContents(input, 'manual', WEEKLY_PERIOD_KEY), level, weeklyLimitClosedKeys(character.weeklyContents)),
          },
        ],
      }
    }),
    selectedKey: ADELE.ocid,
    onSelect: noop,
  }
}

/** 컨텐츠 스케줄러 페이지 한 장. `children` 은 배선처럼 본문 뒤에 띄우는 창이다 */
function ContentPage({
  theme,
  tab,
  state,
  mode = 'manual',
  caption = formatFetchedAt(FETCHED_AT),
  children,
}: {
  readonly theme: WebTheme
  readonly tab: ContentTab
  readonly state: ContentSchedulerState
  readonly mode?: TrackingMode
  readonly caption?: string
  readonly children?: ReactNode
}): React.JSX.Element {
  const faq = useFaqSheet('content')
  const phone = useFrame() === 'phone'
  return (
    <WebPage pathname="/content" theme={theme}>
      <ContentSchedulerBody
        faq={faq}
        caption={caption}
        tab={tab}
        onSelectTab={noop}
        state={state}
        rail={phone ? railOf(tab) : undefined}
        onManage={mode === 'manual' ? noop : undefined}
      />
      {children}
    </WebPage>
  )
}

/** 컨텐츠 관리 창. 배선이 넘기는 캐릭터 · 추적 목록 · 메이플 ID 소속과 저장을 데모 값으로 넣는다 */
const SOURCE: ContentManageSource = {
  characters: CHARACTERS,
  mapleIds: MAPLE_IDS,
  manualTrackedByOcid: TRACKED,
  saveManualContentDraft: async () => undefined,
  saveManualSharedDraft: async () => undefined,
}

/** 아델 카드의 `컨텐츠 관리` 로 연 창. 공유 탭은 배선처럼 그 메이플 ID 의 대표 캐릭터로 연다 */
function Manage({ tab }: { readonly tab: ContentTab }): React.JSX.Element {
  return <ContentManageModal ocid={ADELE.ocid} mapleId={ADELE.mapleId} initialTab={tab} source={SOURCE} onClose={noop} />
}

/** 좁은 폭에서 창 대신 여는 컨텐츠 관리 페이지. 레일은 배선처럼 링을 뺀다 */
function ManagePage({ theme, tab }: { readonly theme: WebTheme; readonly tab: ContentTab }): React.JSX.Element {
  const faq = useFaqSheet('content-manage')
  const manage = useContentManage(ADELE.ocid, ADELE.mapleId, tab, SOURCE)
  const rail = railOf(tab)
  return (
    <WebPage pathname="/content" theme={theme}>
      <ContentManagePageView
        faq={faq}
        tab={tab}
        onSelectTab={noop}
        rail={{ ...rail, entries: rail.entries.map((entry) => ({ ...entry, rings: [] })) }}
        manage={manage}
        onBack={noop}
      />
    </WebPage>
  )
}

function cards(schedule: Schedule, tab: ContentTab): ContentSchedulerState {
  return { kind: 'cards', cards: cardsOf(schedule, tab) }
}

/**
 * 탭 하나를 그린 페이지
 * @param height 캔버스에서 잰 그 탭의 페이지 높이
 */
function tabScene(name: string, tab: ContentTab, height: number): Scene {
  return { name, width: PAGE_WIDTH, height, render: (theme) => <ContentPage theme={theme} tab={tab} state={cards(MANUAL, tab)} /> }
}

/**
 * 화면 한 장으로 자른 페이지 위에 컨텐츠 관리 창을 띄운 장면
 * @param names 그린 뒤 차례로 누를 단추
 */
function manageScene(name: string, tab: ContentTab, names?: readonly string[]): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names}>
        <ContentPage theme={theme} tab={tab} state={cards(MANUAL, tab)}>
          <Manage tab={tab} />
        </ContentPage>
      </Pressed>
    ),
  }
}

/** 아델 하나만 추적하고 일일 컨텐츠가 빈 스케줄러 값 */
function adeleOnly(mode: TrackingMode): Schedule {
  const adele = { ...CHARACTERS[0], dailyContents: mode === 'auto' ? [] : CHARACTERS[0].dailyContents }
  return { characters: [adele], mode, manualTrackedByOcid: {} }
}

/**
 * 빈 상태 한 장
 * @param height 캔버스에서 잰 페이지 높이
 */
function emptyScene(name: string, height: number, render: (theme: WebTheme) => ReactNode): Scene {
  return { name, width: PAGE_WIDTH, height, render }
}

/** 저장 확인 장면이 누르는 단추. 주간 탭의 줄 하나를 바꾸고 저장하지 않은 채 닫는다 */
const UNSAVED_STEPS = ['타락한 세계수 주간 임무', '닫기']

/**
 * `Web/Modal` 의 컨텐츠 스케줄러 섹션 칸. 높이는 그린 창을 잰 값이다. 저장 확인은 배선처럼 관리 창 위에 띄운 그대로 그린다
 */
const MODALS: readonly Scene[] = [
  windowScene('ContentManageModal · 웹 · 일일', 720, 905, () => <Manage tab="daily" />),
  windowScene('ContentManageModal · 웹 · 주간', 720, 848, () => <Manage tab="weekly" />),
  windowScene('ContentManageModal · 웹 · 공유', 720, 724, () => <Manage tab="shared" />),
  windowScene('NoticeModal · 저장하지 않은 변경', 720, 848, () => (
    <Pressed names={UNSAVED_STEPS}>
      <Manage tab="weekly" />
    </Pressed>
  )),
]

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

export const page: CanvasPage = {
  name: 'Web/컨텐츠 스케줄러',
  rows: [
    [board('web-content-page', '컨텐츠 스케줄러 · 페이지', [tabScene('일일', 'daily', 1159), tabScene('주간', 'weekly', 1295), tabScene('공유', 'shared', 1041)])],
    [
      board('web-content-manage', '컨텐츠 스케줄러 · 컨텐츠 관리', [
        manageScene('컨텐츠 관리 · 일일', 'daily'),
        manageScene('컨텐츠 관리 · 주간', 'weekly'),
        manageScene('컨텐츠 관리 · 공유', 'shared'),
      ]),
    ],
    [
      board('web-content-confirm', '컨텐츠 스케줄러 · 저장 확인', [
        manageScene('저장 확인 · 바꾼 뒤 저장하지 않고 창을 닫으면', 'weekly', UNSAVED_STEPS),
      ]),
    ],
    [
      board('web-content-empty', '컨텐츠 스케줄러 · 빈 상태', [
        emptyScene('캐릭터 없음 · 고른 캐릭터가 하나도 없을 때', 731, (theme) => (
          <ContentPage theme={theme} tab="daily" state={{ kind: 'no-characters' }} caption="" />
        )),
        emptyScene('수동 모드 · 추적할 컨텐츠를 고르지 않았을 때', 779, (theme) => (
          <ContentPage theme={theme} tab="daily" state={cards(adeleOnly('manual'), 'daily')} />
        )),
        emptyScene('자동 모드 · 게임 스케줄러에 등록한 컨텐츠가 없을 때', 762, (theme) => (
          <ContentPage theme={theme} tab="daily" mode="auto" state={cards(adeleOnly('auto'), 'daily')} />
        )),
      ]),
    ],
    [
      board('web-content-phone', '컨텐츠 스케줄러 · 좁은 폭', [
        narrowScene('phone', '일일', (theme) => <ContentPage theme={theme} tab="daily" state={cards(MANUAL, 'daily')} />, { height: 1432 }),
        narrowScene('phone', '주간', (theme) => <ContentPage theme={theme} tab="weekly" state={cards(MANUAL, 'weekly')} />, { height: 1767 }),
        narrowScene('phone', '공유', (theme) => <ContentPage theme={theme} tab="shared" state={cards(MANUAL, 'shared')} />, { height: 1490 }),
      ]),
      board('web-content-manage-phone', '컨텐츠 스케줄러 · 좁은 폭 · 컨텐츠 관리 페이지', [
        narrowScene('phone', '컨텐츠 관리 · 일일', (theme) => <ManagePage theme={theme} tab="daily" />, { height: 2003 }),
        narrowScene('phone', '컨텐츠 관리 · 공유', (theme) => <ManagePage theme={theme} tab="shared" />, { height: 1533 }),
      ]),
      board('web-content-mid', '컨텐츠 스케줄러 · 중간 폭', [
        narrowScene('mid', '일일', (theme) => <ContentPage theme={theme} tab="daily" state={cards(MANUAL, 'daily')} />, { height: 1295 }),
        narrowScene('mid', '주간', (theme) => <ContentPage theme={theme} tab="weekly" state={cards(MANUAL, 'weekly')} />, { height: 1431 }),
        narrowScene('mid', '공유', (theme) => <ContentPage theme={theme} tab="shared" state={cards(MANUAL, 'shared')} />, { height: 1204 }),
      ]),
    ],
  ],
  modals: MODALS,
}
