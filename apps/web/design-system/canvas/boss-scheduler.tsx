/**
 * Figma `Web/보스 스케줄러` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 캔버스 파일 수를 줄이려고 빈 상태 섹션과 창 · 토스트가 뜬 섹션을
 * 캔버스 화면 하나씩에 묶는다. 창 · 토스트 장면은 화면 한 장(1440×1006)으로 자른 페이지 위에 배선이 세우는 창을 띄운다. 좁음 · 중간 폭의
 * 페이지는 끝에 둔다. 저장 확인은 보스 관리 창의 줄 하나와 `닫기` 를, FAQ 는 제목 옆 단추를 눌러 연다(`Pressed`). `보스 스케줄러 · 부품`
 * 섹션은 옮기지 않는다. 변형이 페이지 섹션에 모두 그려져 있고 창 · 줄 · 토스트는 웹 디자인 시스템에 카드가 있다. 보스 목록과 난이도는 Figma
 * 화면에 그려 둔 그대로이고, 보스 이름은 게임 데이터 fixture 에서, 잡은 주간 보스와 파티 인원은 데모 값에서 읽는다
 */
import { bossCardList, bossCardStatus, bossPartySize, type BossCardList } from '@maple-routine/core/features/boss-scheduler/boss-cards'
import { weeklyBossRingProgress } from '@maple-routine/core/features/boss-scheduler/displayed-bosses'
import { partySizeKey } from '@maple-routine/core/features/boss-scheduler/store'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ScheduleSyncError } from '@maple-routine/core/features/schedule-sync/errors'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { countClearedWeeklyBosses, matchBossContent, WEEKLY_BOSS_CLEAR_LIMIT, type MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import { activeDifficultiesNow, bossCycleOf, bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import type { ManualTrackedItem } from '@maple-routine/core/storage/manual-tracked-content'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { ReactNode } from 'react'

import { BossManageContent, BossManageModal, useBossManage, type BossManageSource } from '../../src/components/organisms/BossManageModal'
import { PartySizeModal } from '../../src/components/organisms/PartySizeModal'
import { ToastList } from '../../src/components/organisms/ToastStack'
import { BossManageBody } from '../../src/components/templates/BossManageBody'
import {
  BossSchedulerBody,
  type BossCardBodyView,
  type BossCardView,
  type BossRailView,
  type BossSchedulerState,
} from '../../src/components/templates/BossSchedulerBody'
import { useFrame } from '../../src/frame/use-frame'
import type { WebTheme } from '../../src/theme/theme-boot'
import {
  ADELE,
  DEMO_JINGYEOK_CANNON_BOSSES,
  DEMO_WEEKLY_BOSSES,
  DEMO_WEEKLY_CLEARED,
  demoPartySize,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  type DemoCharacter,
} from '../demo'
import { FaqWindow, noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 제목 아래 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'
/** 장면의 지금. 보스와 난이도의 유효 기간과 결정석 가격이 이 시각으로 선다 */
const NOW = new Date(SCENE_NOW)

type Registered = readonly (readonly [string, BossDifficulty])[]

/** 아델이 등록한 보스. Figma 아델 카드의 보스와 난이도다 */
const ADELE_BOSSES: Registered = [
  ['black_mage', 'hard'],
  ['lotus', 'hard'],
  ['damien', 'hard'],
  ['guardian_angel_slime', 'chaos'],
  ['lucid', 'hard'],
  ['will', 'hard'],
  ['gloom', 'chaos'],
  ['verus_hilla', 'hard'],
  ['darknell', 'hard'],
  ['chosen_seren', 'hard'],
  ['guardian_kalos', 'normal'],
  ['first_adversary', 'normal'],
  ['kaling', 'normal'],
]

/** 강은호가 등록한 보스. 데모의 주간 열둘에 Figma 의 월간 검은 마법사 익스트림이다 */
const KANG_EUNHO_BOSSES: Registered = [['black_mage', 'extreme'], ...DEMO_WEEKLY_BOSSES]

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

/** 스케줄러가 받은 캐릭터 하나. 조회할 수 없는 캐릭터는 배선처럼 보스를 비우고 처치 수를 모른다 */
function view(character: DemoCharacter, bosses: Registered, cleared: readonly string[], error: ScheduleSyncError | null = null): BossCharacterView {
  const known = error?.kind !== 'characterUnavailable'
  const matched = known ? bosses.map(([key, difficulty]) => boss(key, difficulty, cleared.includes(key))) : []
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

/** 데모 캐릭터 셋. 강은호의 월간 검은 마법사는 Figma 에서 잡은 것이다 */
const CHARACTERS: readonly BossCharacterView[] = [
  view(ADELE, ADELE_BOSSES, []),
  view(KANG_EUNHO, KANG_EUNHO_BOSSES, [...(DEMO_WEEKLY_CLEARED[KANG_EUNHO.ocid] ?? []), 'black_mage']),
  view(JINGYEOK_CANNON, DEMO_JINGYEOK_CANNON_BOSSES, DEMO_WEEKLY_CLEARED[JINGYEOK_CANNON.ocid] ?? []),
]

/** 캐릭터마다 등록한 보스의 파티 인원. 데모 값이고 솔로는 적지 않는다 */
const PARTY_SIZES: Readonly<Record<string, number>> = Object.fromEntries(
  CHARACTERS.flatMap((character) =>
    [...character.weeklyBosses, ...character.monthlyBosses].flatMap((one) => {
      const size = one.bossKey === null ? 1 : demoPartySize(character.ocid, one.bossKey)
      return size > 1 && one.bossKey !== null ? [[partySizeKey(character.ocid, one.bossKey, one.difficulty), size]] : []
    }),
  ),
)

/** 수동 모드의 추적 목록. 캐릭터마다 등록한 보스 그대로라 수동 · 자동 장면의 카드가 같다 */
const TRACKED: Record<string, ManualTrackedItem[]> = Object.fromEntries(
  CHARACTERS.map((character) => [
    character.ocid,
    [...character.weeklyBosses, ...character.monthlyBosses].flatMap((one) =>
      one.bossKey === null ? [] : [{ kind: 'boss' as const, bossKey: one.bossKey, difficulty: one.difficulty }],
    ),
  ]),
)

/** 본문이 그리는 스케줄러 값 */
interface Schedule {
  readonly characters: readonly BossCharacterView[]
  readonly mode: TrackingMode
  readonly manualTrackedByOcid: Record<string, ManualTrackedItem[]>
}

const MANUAL: Schedule = { characters: CHARACTERS, mode: 'manual', manualTrackedByOcid: TRACKED }
const AUTO: Schedule = { ...MANUAL, mode: 'auto' }

/** 보스 줄의 key. 배선(`boss-host.tsx`)과 같다 */
function bossRowKey(one: MatchedBoss): string {
  return `${one.bossKey ?? one.apiName}-${one.difficulty}`
}

/** 비었을 때의 안내. 배선의 글 그대로다 */
function emptyListBody(mode: TrackingMode): BossCardBodyView {
  if (mode === 'manual') {
    return { kind: 'empty', reason: 'list', title: '추적할 보스가 없습니다', description: '보스 관리에서 이번에 잡을 보스를 골라주세요' }
  }
  return { kind: 'empty', reason: 'list', title: '등록된 보스가 없습니다', description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다' }
}

/** 캐릭터 카드의 내용. 배선처럼 조회 불가 · 빈 목록 · 묶음 목록으로 가른다. 장면은 필터를 고르지 않아 필터 안내가 없다 */
function characterBody(character: BossCharacterView, list: BossCardList, mode: TrackingMode): BossCardBodyView {
  if (character.error?.kind === 'characterUnavailable') return { kind: 'unavailable' }
  if (list.displayedCount === 0) return emptyListBody(mode)
  return {
    kind: 'list',
    sections: list.sections.map((section) => ({
      cycle: section.cycle,
      label: section.label,
      count: section.count,
      season: section.season,
      rows: section.bosses.map((one) => ({
        key: bossRowKey(one),
        name: bossNameOf(one.bossKey, one.apiName),
        difficulty: one.difficulty,
        portraitAssetId: one.portraitAssetId,
        partySize: bossPartySize(PARTY_SIZES, character.ocid, one),
        status: bossCardStatus(one, character.level ?? null),
        editable: one.bossKey !== null,
      })),
    })),
  }
}

/** 배선처럼 캐릭터마다 카드를 만든다 */
function cards(schedule: Schedule): BossSchedulerState {
  const { characters, mode, manualTrackedByOcid } = schedule
  return {
    kind: 'cards',
    cards: characters.map(
      (character): BossCardView => ({
        key: character.ocid,
        head: {
          name: character.characterName,
          level: character.level ?? null,
          imageUrl: character.imageUrl ?? null,
          worldKey: character.worldKey ?? null,
          unavailable: character.error?.kind === 'characterUnavailable',
        },
        body: characterBody(
          character,
          bossCardList(character, { mode, manualTrackedByOcid, partySizes: PARTY_SIZES, filter: 'all', now: NOW }),
          mode,
        ),
      }),
    ),
  }
}

/** 좁은 폭의 초상화 레일. 배선처럼 주간 보스 링을 센다. 아델을 고른 레일이다 */
function railOf({ characters, mode, manualTrackedByOcid }: Schedule): BossRailView {
  return {
    entries: characters.map((character) => ({
      key: character.ocid,
      name: character.characterName,
      level: character.level ?? null,
      imageUrl: character.imageUrl ?? null,
      rings: [{ label: '주간', ...weeklyBossRingProgress(character, mode, manualTrackedByOcid) }],
    })),
    selectedKey: ADELE.ocid,
    onSelect: noop,
  }
}

/** 보스 스케줄러 페이지 한 장. `children` 은 배선처럼 본문 뒤에 띄우는 창이다 */
function BossPage({
  theme,
  state,
  caption = formatFetchedAt(FETCHED_AT),
  children,
}: {
  readonly theme: WebTheme
  readonly state: BossSchedulerState
  readonly caption?: string
  readonly children?: ReactNode
}): React.JSX.Element {
  const faq = useFaqSheet('boss')
  const phone = useFrame() === 'phone'
  return (
    <WebPage pathname="/boss" theme={theme}>
      <BossSchedulerBody faq={faq} caption={caption} filter="all" onSelectFilter={noop} state={state} rail={phone ? railOf(MANUAL) : undefined} onManage={noop} onEditBoss={noop} />
      {children}
    </WebPage>
  )
}

/** 보스 관리 창. 배선이 넘기는 캐릭터 · 스케줄 관리 방법 · 추적 목록 · 파티 설정과 저장을 데모 값으로 넣는다 */
function sourceOf(schedule: Schedule): BossManageSource {
  return {
    characters: schedule.characters,
    mode: schedule.mode,
    gradeContext: null,
    partySizes: PARTY_SIZES,
    partyShares: {},
    manualTrackedByOcid: schedule.manualTrackedByOcid,
    saveBossManageDraft: async () => ({ status: 'saved' }),
  }
}

/** 아델 카드의 `보스 관리` 로 연 창 */
function Manage({ schedule }: { readonly schedule: Schedule }): React.JSX.Element {
  return <BossManageModal ocid={ADELE.ocid} source={sourceOf(schedule)} onClose={noop} />
}

/**
 * 보스 관리 페이지 한 장. 왼쪽 카드에서 아델을 고르고 바꾼 것이 없는 장면이다. 좁은 폭은 배선처럼 스케줄러 · 보스 수입에서 여는 ‹ 페이지다
 */
function ManagePage({ theme, schedule }: { readonly theme: WebTheme; readonly schedule: Schedule }): React.JSX.Element {
  const faq = useFaqSheet('boss-manage')
  const phone = useFrame() === 'phone'
  const manage = useBossManage(ADELE.ocid, sourceOf(schedule))
  return (
    <WebPage pathname={phone ? '/boss' : '/boss/manage'} theme={theme}>
      <BossManageBody
        faq={faq}
        onBack={phone ? noop : undefined}
        state={{
          kind: 'ready',
          characters: schedule.characters.map((character) => ({
            ocid: character.ocid,
            name: character.characterName,
            level: character.level ?? null,
            imageUrl: character.imageUrl ?? null,
            worldKey: character.worldKey ?? null,
            unavailable: character.error?.kind === 'characterUnavailable',
          })),
          selectedOcid: ADELE.ocid,
          onSelect: noop,
          panel: <BossManageContent {...manage.content} />,
          save: { canSave: manage.dirty, saving: manage.saving, onSave: noop },
        }}
      />
    </WebPage>
  )
}

/** 아델 카드에서 누른 보스. 데모 파티 인원이 셋이다 */
const PARTY_BOSS = { bossKey: 'chosen_seren', difficulty: 'hard' as const }

/** 아델 카드의 보스 줄을 눌러 연 파티 인원 창. 배선이 넘기는 값을 데모 값으로 센다 */
function Party(): React.JSX.Element {
  const { bossKey, difficulty } = PARTY_BOSS
  return (
    <PartySizeModal
      bossKey={bossKey}
      bossName={bossNameOf(bossKey, bossKey)}
      difficulties={activeDifficultiesNow(bossKey, NOW)}
      difficulty={difficulty}
      partySize={PARTY_SIZES[partySizeKey(ADELE.ocid, bossKey, difficulty)] ?? 1}
      maxPartySize={getMaxPartySize(bossKey, difficulty)}
      shares={{ crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }}
      crystalPriceMeso={currentCrystalPriceMeso(bossKey, difficulty, bossCycleOf(bossKey) ?? 'weekly', NOW)}
      autoFee={null}
      onSelectDifficulty={noop}
      onApply={noop}
      onClose={noop}
    />
  )
}

/**
 * 페이지 한 장
 * @param height 캔버스에서 잰 페이지 높이
 */
function pageScene(name: string, height: number, render: (theme: WebTheme) => ReactNode): Scene {
  return { name, width: PAGE_WIDTH, height, render }
}

/**
 * 화면 한 장으로 자른 페이지 위에 창을 띄운 장면
 * @param names 그린 뒤 차례로 누를 단추
 */
function overlayScene(name: string, overlay: ReactNode, schedule: Schedule = MANUAL, names?: readonly string[]): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names}>
        <BossPage theme={theme} state={cards(schedule)}>
          {overlay}
        </BossPage>
      </Pressed>
    ),
  }
}

/** `Web/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = {
  manage: (theme) => (
    <BossPage theme={theme} state={cards(MANUAL)}>
      <Manage schedule={MANUAL} />
    </BossPage>
  ),
} satisfies Record<string, Scene['render']>

/** 아델 하나만 추적하는 스케줄러 값 */
function adeleOnly(error: ScheduleSyncError | null = null): Schedule {
  return { characters: [view(ADELE, ADELE_BOSSES, [], error)], mode: 'manual', manualTrackedByOcid: {} }
}

/** 저장 확인 장면이 누르는 단추. 보스 줄 하나를 바꾸고 저장하지 않은 채 닫는다 */
const UNSAVED_STEPS = ['카링', '닫기']

/**
 * `Web/Modal` 의 보스 스케줄러 섹션 칸. 높이는 그린 창을 잰 값이다. 저장 확인은 배선처럼 관리 창 위에 띄운 그대로 그린다
 */
const MODALS: readonly Scene[] = [
  windowScene('BossManageModal · 웹 · 수동', 720, 905, () => <Manage schedule={MANUAL} />),
  windowScene('BossManageModal · 웹 · 자동', 720, 795, () => <Manage schedule={AUTO} />),
  windowScene('PartySizeModal · 웹', 400, 374, () => <Party />),
  windowScene('BossFaqModal · 웹', 480, 595, () => <FaqWindow sheet="boss" />),
  windowScene('NoticeModal · 저장하지 않은 변경', 720, 905, () => (
    <Pressed names={UNSAVED_STEPS}>
      <Manage schedule={MANUAL} />
    </Pressed>
  )),
]

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

export const page: CanvasPage = {
  name: 'Web/보스 스케줄러',
  rows: [
    [board('web-boss-page', '보스 스케줄러 · 페이지', [pageScene('전체', 1323, (theme) => <BossPage theme={theme} state={cards(MANUAL)} />)])],
    [board('web-boss-manage-page', '보스 관리 · 페이지', [pageScene('수동 모드 · 아델 고름', 1690, (theme) => <ManagePage theme={theme} schedule={MANUAL} />)])],
    [
      board('web-boss-windows', '보스 스케줄러 · 창 · 토스트', [
        overlayScene('보스 관리 · 수동 모드에서 주간 12개를 다 고른 뒤', <Manage schedule={MANUAL} />),
        overlayScene('보스 관리 · 자동 모드', <Manage schedule={AUTO} />, AUTO),
        overlayScene('저장 확인 · 바꾼 뒤 저장하지 않고 창을 닫으면', <Manage schedule={MANUAL} />, MANUAL, UNSAVED_STEPS),
        overlayScene('파티 인원 · 스케줄러의 보스 카드를 누르면', <Party />),
        overlayScene(
          '토스트 · 주간 12개를 다 고른 뒤 흐린 보스를 누르면',
          <>
            <Manage schedule={MANUAL} />
            <ToastList
              toasts={[{ id: 'limit', variant: 'info', message: `주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`, duration: null }]}
              onDismiss={noop}
            />
          </>,
        ),
        overlayScene('FAQ · 제목 옆 물음표를 누르면', null, MANUAL, ['자주 묻는 질문']),
      ]),
    ],
    [
      board('web-boss-empty', '보스 스케줄러 · 빈 상태', [
        pageScene('캐릭터 없음 · 고른 캐릭터가 하나도 없을 때', 731, (theme) => <BossPage theme={theme} state={{ kind: 'no-characters' }} caption="" />),
        pageScene('캐릭터 카드 · 수동 모드에서 추적할 보스를 고르지 않았을 때', 779, (theme) => <BossPage theme={theme} state={cards(adeleOnly())} />),
        pageScene('조회 불가 · 넥슨 API 가 고른 캐릭터를 더 이상 조회하지 못할 때', 779, (theme) => (
          <BossPage theme={theme} state={cards(adeleOnly({ kind: 'characterUnavailable' }))} />
        )),
      ]),
    ],
    [
      board('web-boss-phone', '보스 스케줄러 · 좁은 폭', [
        narrowScene('phone', '보스 스케줄러', (theme) => <BossPage theme={theme} state={cards(MANUAL)} />, { height: 1771 }),
        narrowScene('phone', '보스 관리 페이지 · 카드의 보스 관리를 누르면', (theme) => <ManagePage theme={theme} schedule={MANUAL} />, { height: 2605 }),
      ]),
      board('web-boss-mid', '보스 스케줄러 · 중간 폭', [
        narrowScene('mid', '보스 스케줄러', (theme) => <BossPage theme={theme} state={cards(MANUAL)} />, { height: 1841 }),
        narrowScene('mid', '보스 관리', (theme) => <ManagePage theme={theme} schedule={MANUAL} />, { height: 1830 }),
      ]),
    ],
  ],
  modals: MODALS,
}
