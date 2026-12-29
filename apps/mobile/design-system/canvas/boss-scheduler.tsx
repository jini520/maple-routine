/**
 * Figma `App/보스 스케줄러` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 부품 · 창과 시트 섹션마다 캔버스 화면 하나이고, 화면 섹션은 테마
 * 여섯으로 그린 장면과 라이트 · 다크로 그린 상태로 나눈다. 캔버스 화면은 줄이 테마이고 열이 장면이라 그린 테마가 다른 장면을 한 판에 두지
 * 못하기 때문이다. 값은 Figma 화면에 그려 둔 그대로이고, 보스 이름과 난이도는 게임 데이터 fixture 에서, 파티 인원은 데모 값에서 읽는다
 */
import { partySizeKey, type BossCharacterView } from '@maple-routine/core/features/boss-scheduler/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ScheduleSyncError } from '@maple-routine/core/features/schedule-sync/errors'
import { countClearedWeeklyBosses, matchBossContent, WEEKLY_BOSS_CLEAR_LIMIT, type MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import { activeDifficultiesNow, bossCycleOf, bossNameOf, findBoss } from '@maple-routine/core/lib/boss/bosses'
import type { ManualTrackedItem } from '@maple-routine/core/storage/manual-tracked-content'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { ReactNode } from 'react'

import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { ADELE, CHEONGMYO, DEMO_CHARACTERS, demoPartySize, JINGYEOK_CANNON, KANG_EUNHO, SENA, TAYO, type DemoCharacter } from '../demo'
import { CharacterRail } from '../parts/organisms/CharacterRail'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { BossManageRow, BossManageScreen, ShowAllBossesSwitch, UnsavedChangesNotice } from '../screens/boss-scheduler/BossManageScreen'
import { BossCard, BossPartyModal, BossScreen, bossRailEntries, type BossSchedulerScene } from '../screens/boss-scheduler/BossScreen'
import { ScrollAt, StackScreen, TabScreen, type ScrollPosition } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'

/** 화면의 지금. today 와 같은 목요일 18:30 이다 */
const BOSS_NOW = Date.parse('2026-11-26T18:30:00+09:00')
/** 머리 아래 갱신 시각 줄의 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'

function noop(): void {}

/** Figma 강은호 장면의 보스. 보스마다 지금 고를 수 있는 가장 어려운 난이도이고, 차례는 보스 표 차례다 */
const REGISTERED: readonly (readonly [string, BossDifficulty])[] = [
  ['black_mage', 'extreme'],
  ['lotus', 'extreme'],
  ['verus_hilla', 'hard'],
  ['darknell', 'hard'],
  ['chosen_seren', 'extreme'],
  ['guardian_kalos', 'extreme'],
  ['first_adversary', 'extreme'],
  ['kaling', 'extreme'],
  ['radiant_malefic_star', 'hard'],
  ['bellona', 'hard'],
  ['limbo', 'extreme'],
  ['bardrix', 'extreme'],
  ['jupiter', 'hard'],
]

/** 강은호가 이번 주기에 잡은 보스. Figma 의 완료 배지이고, 주간은 일곱이라 머리의 수가 `7/12` 다 */
const KANG_EUNHO_CLEARED: ReadonlySet<string> = new Set([
  'black_mage',
  'lotus',
  'darknell',
  'chosen_seren',
  'guardian_kalos',
  'radiant_malefic_star',
  'limbo',
  'bardrix',
])

/** 게임 내 스케줄러에 등록한 보스 하나. 이름은 fixture 의 보스 이름이다 */
function boss(bossKey: string, difficulty: BossDifficulty, isComplete: boolean): MatchedBoss {
  return matchBossContent({
    bossKey,
    apiName: bossNameOf(bossKey, bossKey),
    difficulty,
    cycle: bossCycleOf(bossKey) ?? 'weekly',
    isRegistered: true,
    isComplete,
    ownComplete: isComplete,
  })
}

/** 주간 보스를 표 차례로 앞에서 `count` 개 잡은 완료 목록. 레일 고리의 진행만 Figma 에 있는 캐릭터가 쓴다 */
function firstWeeklyCleared(count: number): ReadonlySet<string> {
  return new Set(REGISTERED.filter(([key]) => bossCycleOf(key) === 'weekly').slice(0, count).map(([key]) => key))
}

/** 스케줄러가 받은 캐릭터 하나. 조회할 수 없는 캐릭터는 앱처럼 보스를 비우고 처치 수를 모른다 */
function view(
  character: DemoCharacter,
  bosses: readonly (readonly [string, BossDifficulty])[],
  cleared: ReadonlySet<string>,
  error: ScheduleSyncError | null = null,
): BossCharacterView {
  const known = error?.kind !== 'characterUnavailable'
  const matched = known ? bosses.map(([key, difficulty]) => boss(key, difficulty, cleared.has(key))) : []
  return {
    ocid: character.ocid,
    characterName: character.name,
    worldKey: character.worldKey,
    level: character.level,
    imageUrl: character.imageUrl,
    weeklyBosses: matched.filter((one) => one.cycle === 'weekly'),
    monthlyBosses: matched.filter((one) => one.cycle === 'monthly'),
    weeklyBossClearCount: known ? countClearedWeeklyBosses(matched) : null,
    weeklyBossClearLimitCount: known ? WEEKLY_BOSS_CLEAR_LIMIT : null,
    isStale: false,
    syncedAt: FETCHED_AT,
    error,
  }
}

/**
 * 아델이 등록한 보스. 데모 파티 인원이 둘 이상인 보스만이라, Figma 의 필터 결과 없음 장면처럼 솔로 필터에서 목록이 빈다. 레일 고리는 아무것도
 * 안 잡은 0 이다
 */
const ADELE_BOSSES = REGISTERED.filter(([key]) => demoPartySize(ADELE.ocid, key) > 1)

/** 데모 캐릭터 여섯. 강은호는 Figma 의 보스 목록이고, 나머지의 잡은 수는 Figma 레일 고리의 주간 진행이다 */
const CHARACTERS: readonly BossCharacterView[] = [
  view(ADELE, ADELE_BOSSES, new Set()),
  view(KANG_EUNHO, REGISTERED, KANG_EUNHO_CLEARED),
  view(JINGYEOK_CANNON, REGISTERED, firstWeeklyCleared(3)),
  view(SENA, REGISTERED, firstWeeklyCleared(1)),
  view(CHEONGMYO, REGISTERED, firstWeeklyCleared(2)),
  view(TAYO, REGISTERED, firstWeeklyCleared(1)),
]

/** 캐릭터마다 등록한 보스의 파티 인원. 데모 값이고 솔로는 적지 않는다. 등록하지 않은 보스는 설정이 없어 솔로로 선다 */
const PARTY_SIZES: Readonly<Record<string, number>> = Object.fromEntries(
  CHARACTERS.flatMap((character) =>
    [...character.weeklyBosses, ...character.monthlyBosses].flatMap((one) => {
      const size = one.bossKey === null ? 1 : demoPartySize(character.ocid, one.bossKey)
      return size > 1 && one.bossKey !== null ? [[partySizeKey(character.ocid, one.bossKey, one.difficulty), size]] : []
    }),
  ),
)

/** 자동 모드의 장면 값. Figma 의 스케줄러 장면은 게임 내 스케줄러를 따르는 자동 모드이고, 강은호를 골랐다 */
const SCHEDULE: BossSchedulerScene = {
  status: 'loaded',
  characters: CHARACTERS,
  trackedOcids: DEMO_CHARACTERS.map((character) => character.ocid),
  mode: 'auto',
  manualTrackedByOcid: {},
  manualCompletedByOcid: {},
  partySizes: PARTY_SIZES,
  partyShares: {},
  partyFilter: 'all',
  selectedOcid: KANG_EUNHO.ocid,
}

/** 수동 모드에서 추적하는 보스 항목 */
function tracked(entries: readonly (readonly [string, BossDifficulty])[]): ManualTrackedItem[] {
  return entries.map(([bossKey, difficulty]) => ({ kind: 'boss' as const, bossKey, difficulty }))
}

/** Figma 수동 장면에서 강은호가 추적하는 주간 보스 열. 등록한 보스에서 선택받은 세렌 · 카링을 뺐다 */
const MANUAL_WEEKLY = REGISTERED.filter(([key]) => bossCycleOf(key) === 'weekly' && key !== 'chosen_seren' && key !== 'kaling')

/** 보스 관리 수동 장면의 값 */
const MANUAL: BossSchedulerScene = { ...SCHEDULE, mode: 'manual', manualTrackedByOcid: { [KANG_EUNHO.ocid]: tracked(MANUAL_WEEKLY) } }

/**
 * 주간 12개를 다 고른 장면의 값. Figma 는 열 줄만 그려서, 수동 모드가 보스 표의 보스를 모두 세우는 앱에서 맨 위 두 줄인 자쿰 · 매그너스를
 * 더 골라 열둘을 채운다. 검은 마법사는 월간이라 한도 밖이다
 */
const MANUAL_LIMIT: BossSchedulerScene = {
  ...MANUAL,
  manualTrackedByOcid: {
    [KANG_EUNHO.ocid]: tracked([['black_mage', 'extreme'], ['zakum', 'chaos'], ['magnus', 'hard'], ...MANUAL_WEEKLY]),
  },
}

/** 한 캐릭터만 바꾼 장면 값 */
function withCharacter(scene: BossSchedulerScene, changed: BossCharacterView): BossSchedulerScene {
  return { ...scene, characters: scene.characters.map((character) => (character.ocid === changed.ocid ? changed : character)), selectedOcid: changed.ocid }
}

/** 아델을 조회할 수 없게 된 장면 값 */
const ADELE_UNAVAILABLE = withCharacter(SCHEDULE, view(ADELE, ADELE_BOSSES, new Set(), { kind: 'characterUnavailable' }))

/** 받는 중이라 아직 받은 캐릭터가 없는 장면 값 */
const LOADING: BossSchedulerScene = { ...SCHEDULE, status: 'loading', characters: [] }

/** 추적하는 캐릭터가 하나도 없는 장면 값 */
const NO_CHARACTERS: BossSchedulerScene = { ...SCHEDULE, characters: [], trackedOcids: [] }

/** 장면의 시각 상자. 보스와 난이도의 유효 기간과 결정석 가격이 화면의 지금으로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={BOSS_NOW}>{children}</SceneClockContext.Provider>
}

/** 보스 스케줄러 탭 화면 한 장. `overlay` 는 하단 바까지 덮는 창이다 */
function bossScene(name: string, scene: BossSchedulerScene, position: ScrollPosition = 'top', overlay?: ReactNode, fetchedAt: string | null = FETCHED_AT): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Boss" overlay={overlay}>
          <ScrollAt position={position}>
            <BossScreen scene={scene} fetchedAt={fetchedAt} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 보스 관리 한 장. 루트 스택에 쌓이는 하위 페이지라 하단 바가 없다 */
function manageScene(
  name: string,
  scene: BossSchedulerScene,
  position: ScrollPosition = 'top',
  showAllBosses = false,
  fetchedAt: string | null = FETCHED_AT,
  dirty = false,
): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <ScrollAt position={position}>
            <BossManageScreen scene={scene} fetchedAt={fetchedAt} showAllBosses={showAllBosses} dirty={dirty} />
          </ScrollAt>
        </StackScreen>
      </AtNow>
    ),
  }
}

/** 화면 전용 부품 하나를 그 크기의 상자에 담은 칸 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

/** Figma `BossCard` 가 그린 카드. 스우 익스트림 2인이다 */
function lotusCard(status: 'complete' | 'closed' | 'blocked' | null): ReactNode {
  return <BossCard boss={{ ...boss('lotus', 'extreme', status === 'complete'), isWeeklyLimitClosed: status === 'closed' }} partySize={2} status={status} onEdit={noop} />
}

/** Figma `BossManageRow` 가 그린 줄. 스우이고 파티 6인이다 */
const LOTUS = findBoss('lotus')

function lotusRow(mode: 'auto' | 'manual', difficulty: BossDifficulty | null, limited: boolean): ReactNode {
  if (LOTUS === null) return null
  const party = { partySize: 6, shares: { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null } }
  return (
    <BossManageRow
      entry={LOTUS}
      mode={mode}
      difficulty={difficulty}
      difficulties={activeDifficultiesNow(LOTUS.key, new Date(BOSS_NOW))}
      party={party}
      limited={limited}
    />
  )
}

const PARTS_ITEMS: readonly PartItem[] = [
  part('BossCard · 상태 없음', 358, 56, () => lotusCard(null)),
  part('BossCard · 완료', 358, 56, () => lotusCard('complete')),
  part('BossCard · 마감', 358, 56, () => lotusCard('closed')),
  part('BossCard · 진행 불가', 358, 56, () => lotusCard('blocked')),
  part('CharacterRail · 보스', 390, 70, () => <CharacterRail entries={bossRailEntries(SCHEDULE, BOSS_NOW)} selectedOcid={KANG_EUNHO.ocid} onSelect={noop} />),
  part('ShowAllBossesSwitch', 358, 63, () => <ShowAllBossesSwitch on={false} />),
  part('BossManageRow · 추적', 358, 56, () => lotusRow('manual', 'extreme', false)),
  part('BossManageRow · 추적 안 함', 358, 56, () => lotusRow('manual', null, false)),
  part('BossManageRow · 자동', 358, 56, () => lotusRow('auto', 'extreme', false)),
  part('BossManageRow · 한도', 358, 56, () => lotusRow('manual', null, true)),
]

function FaqOf({ sheet }: { readonly sheet: 'boss' | 'boss-manage' }): React.JSX.Element | null {
  const faq = useFaqSheet(sheet)
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭에 시트 높이와 아래 여백 10 을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

const LAYER_ITEMS: readonly PartItem[] = [
  layer('BossScreen · FaqSheet', 659, () => <FaqOf sheet="boss" />),
  layer('BossManageScreen · FaqSheet', 749, () => <FaqOf sheet="boss-manage" />),
  layer('useUnsavedChangesGuard · NoticeModal', 262, () => <UnsavedChangesNotice />),
]

/** 파티 인원 모달을 연 보스. 모달 장면과 창 목록의 칸이 함께 쓴다 */
const PARTY_BOSS = 'verus_hilla'

/** App/Modal 에 놓는 창 칸. 창 · 시트 칸에 모달 장면에만 그린 파티 인원 모달을 더한다 */
export const MODAL_ITEMS: readonly PartItem[] = [
  ...LAYER_ITEMS,
  layer('BossScreen · BossManageScreen · PartySizeModal', 340, () => <BossPartyModal scene={SCHEDULE} bossKey={PARTY_BOSS} />),
]

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = {
  manage: manageScene('보스 관리', SCHEDULE),
  dirty: manageScene('보스 관리 · 저장 전', SCHEDULE, 'top', false, FETCHED_AT, true),
} as const

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...bossScene('세로 전체', SCHEDULE), device: 'tablet-port' },
  { ...manageScene('세로 보스 관리 · 자동', SCHEDULE), device: 'tablet-port' },
  { ...manageScene('세로 보스 관리 · 수동', MANUAL), device: 'tablet-port' },
  { ...bossScene('가로 전체', SCHEDULE), device: 'tablet-land' },
  { ...manageScene('가로 보스 관리 · 자동', SCHEDULE), device: 'tablet-land' },
  { ...manageScene('가로 보스 관리 · 수동', MANUAL), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/보스 스케줄러',
  rows: [
    [
      { kind: 'parts', id: 'boss-scheduler-parts', title: '보스 스케줄러 · 부품', width: 1640, items: PARTS_ITEMS },
      { kind: 'parts', id: 'boss-scheduler-layers', title: '보스 스케줄러 · 창 · 시트', width: 1330, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'boss-scheduler-screen',
        title: '보스 스케줄러 · 화면',
        themes: ALL_THEMES,
        scenes: [
          bossScene('전체 · 맨 위', SCHEDULE),
          bossScene('전체 · 맨 아래', SCHEDULE, 'bottom'),
          bossScene('파티 필터', { ...SCHEDULE, partyFilter: 'party' }),
          manageScene('보스 관리 · 맨 위', SCHEDULE),
          manageScene('보스 관리 · 맨 아래', SCHEDULE, 'bottom'),
          manageScene('보스 관리 · 수동', MANUAL),
        ],
      },
      {
        kind: 'screens',
        id: 'boss-scheduler-state',
        title: '보스 스케줄러 · 상태',
        themes: TWO_THEMES,
        scenes: [
          bossScene('필터 결과 없음', { ...SCHEDULE, partyFilter: 'solo', selectedOcid: ADELE.ocid }),
          bossScene('등록된 보스 없음', withCharacter(SCHEDULE, view(SENA, [], new Set()))),
          bossScene('조회할 수 없는 캐릭터', ADELE_UNAVAILABLE),
          bossScene('불러오는 중', LOADING, 'top', undefined, null),
          bossScene('캐릭터 없음', NO_CHARACTERS, 'top', undefined, null),
          bossScene('파티 인원 모달', SCHEDULE, 'top', <BossPartyModal scene={SCHEDULE} bossKey={PARTY_BOSS} />),
          manageScene('보스 관리 · 모든 보스 보기', SCHEDULE, 'top', true),
          manageScene('보스 관리 · 불러오는 중', LOADING, 'top', false, null),
          manageScene('보스 관리 · 캐릭터 없음', NO_CHARACTERS, 'top', false, null),
          manageScene('보스 관리 · 조회할 수 없는 캐릭터', ADELE_UNAVAILABLE),
          manageScene('보스 관리 · 주간 12개를 다 고른 뒤', MANUAL_LIMIT),
        ],
      },
    ],
  ],
}
