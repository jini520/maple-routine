/**
 * 웹 디자인 시스템 카드가 쓰는 데모 값. 홍보 스크린샷을 찍은 데모 데이터(`feat-debug-demo-seed` 브랜치의 `features/demo-seed/`)와
 * 같은 캐릭터 · 메이플 ID · 가격이다. Figma 의 화면도 이 값으로 그렸다.
 */
import { summarizeAccount } from '@maple-routine/core/features/character-manage/derivations'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import type { MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { SOL_ERDA_FRAGMENT_ITEM_KEY, type InventoryItem } from '@maple-routine/core/storage/inventory'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { MapleCharacter } from '@maple-routine/core/types/character'
import type { LookAction, LookEmotion } from '@maple-routine/core/types/figure-motion'

/**
 * 그림 폴더(`demo-images/`)가 든 폴더의 주소. 묶음이 `<script src>` 로 실리면 그 주소에서 한 단계 위, 카드처럼 글로 실리면 카드
 * 문서(`components/<부품>/preview.html`)에서 두 단계 위다. 화면 캔버스는 묶음을 `blob:` 주소로 실어서 묶음 자리를 알 수 없으므로,
 * 캔버스 실행 파일(`artifact-type/`)과 같은 판 폴더에서 웹 화면 그림을 둔 `project/web/` 이다
 */
export const DESIGN_BASE = designBase()

function designBase(): string {
  const script = typeof document === 'undefined' ? null : document.currentScript
  if (script === null || !('src' in script) || script.src === '') return '../../'
  // blob: 주소는 상대 주소의 기준이 될 수 없어서 new URL 이 던진다. 캔버스 파일은 그 판 폴더의 project/ 에서만 내준다
  if (script.src.startsWith('blob:')) {
    const runtime = Array.from(document.scripts).find((element) => element.src.includes('/artifact-type/'))
    return runtime === undefined ? 'web/' : new URL('../project/web/', runtime.src).href
  }
  return new URL('../', script.src).href
}

/** 첫째 메이플 ID. 넥슨 ID 로그인 계정이다 */
export const DEMO_MAPLE_ID = '7f3c9a2e41b85d06c1e94a7b3f2d8e51'

/** 둘째 메이플 ID. API 키 부계정이다 */
export const DEMO_SECOND_MAPLE_ID = 'b21e6d8f0a4c93e7d5f18b2a6c047e39'

export const DEMO_MAPLE_ID_NAMES: Readonly<Record<string, string>> = {
  [DEMO_MAPLE_ID]: '주계정',
  [DEMO_SECOND_MAPLE_ID]: '부계정',
}

export interface DemoCharacter extends MapleCharacter {
  readonly mapleId: string
  /** 넥슨 캐릭터 그림(300×300). Figma 화면에 넣어 둔 그림을 아티팩트 `project/demo-images/` 에 올렸다 */
  readonly imageUrl: string
}

function demoImage(file: string): string {
  return `${DESIGN_BASE}demo-images/${file}`
}

export const ADELE: DemoCharacter = {
  ocid: 'e0a4f439e53c369866b55297d2f5f4eb',
  name: '아델',
  world: '스카니아',
  worldKey: 'scania',
  jobClass: '아델',
  level: 298,
  mapleId: DEMO_MAPLE_ID,
  imageUrl: demoImage('adele.png'),
}

export const KANG_EUNHO: DemoCharacter = {
  ocid: '134dff0bdeaabe4ae01ba1604b1781fa',
  name: '강은호',
  world: '스카니아',
  worldKey: 'scania',
  jobClass: '칼리',
  level: 299,
  mapleId: DEMO_MAPLE_ID,
  imageUrl: demoImage('kang-eunho.png'),
}

export const JINGYEOK_CANNON: DemoCharacter = {
  ocid: '46242ca5c9d329a50d72081dd85550fa',
  name: '진격캐넌',
  world: '루나',
  worldKey: 'luna',
  jobClass: '캐논마스터',
  level: 300,
  mapleId: DEMO_SECOND_MAPLE_ID,
  imageUrl: demoImage('jingyeok-cannon.png'),
}

export const SENA: DemoCharacter = {
  ocid: 'c1e73497d12bf5854604223622a98e86',
  name: '세나',
  world: '스카니아',
  worldKey: 'scania',
  jobClass: '엔젤릭버스터',
  level: 297,
  mapleId: DEMO_MAPLE_ID,
  imageUrl: demoImage('sena.png'),
}

export const CHEONGMYO: DemoCharacter = {
  ocid: 'f48e56b02ab46268096b26ff107d4589efe8d04e6d233bd35cf2fabdeb93fb0d',
  name: '청묘',
  world: '엘리시움',
  worldKey: 'elysium',
  jobClass: '칼리',
  level: 299,
  mapleId: DEMO_SECOND_MAPLE_ID,
  imageUrl: demoImage('cheongmyo.png'),
}

export const TAYO: DemoCharacter = {
  ocid: 'e8931bf455fca7631429ce50ffbddc04',
  name: '타요',
  world: '스카니아',
  worldKey: 'scania',
  jobClass: '키네시스',
  level: 296,
  mapleId: DEMO_MAPLE_ID,
  imageUrl: demoImage('tayo.png'),
}

/** 데모 캐릭터 여섯. 데모 데이터의 차례 그대로다 */
export const DEMO_CHARACTERS: readonly DemoCharacter[] = [ADELE, KANG_EUNHO, JINGYEOK_CANNON, SENA, CHEONGMYO, TAYO]

/** 게임 내 스케줄러에 등록한 주간 보스. 보스 스케줄러 장면과 같은 열둘이다 */
export const DEMO_WEEKLY_BOSSES: readonly (readonly [string, BossDifficulty])[] = [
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

/** 진격캐넌이 게임 내 스케줄러에 등록한 주간 보스. Figma 보스 스케줄러의 진격캐넌 카드와 보스 수입의 진격캐넌 줄이 그린 보스와 난이도다 */
export const DEMO_JINGYEOK_CANNON_BOSSES: readonly (readonly [string, BossDifficulty])[] = [
  ['lotus', 'hard'],
  ['verus_hilla', 'hard'],
  ['darknell', 'hard'],
  ['chosen_seren', 'hard'],
  ['guardian_kalos', 'normal'],
  ['first_adversary', 'easy'],
  ['kaling', 'normal'],
  ['radiant_malefic_star', 'normal'],
  ['bellona', 'normal'],
  ['limbo', 'normal'],
  ['bardrix', 'normal'],
  ['jupiter', 'hard'],
]

/** 캐릭터마다 이번 주(11월 26일 목요일)에 잡은 보스. Figma 보스 수입의 보스 줄과 가계부의 결정석 줄이 이 처치다 */
export const DEMO_WEEKLY_CLEARED: Readonly<Record<string, readonly string[]>> = {
  [KANG_EUNHO.ocid]: ['lotus', 'darknell', 'chosen_seren', 'guardian_kalos', 'radiant_malefic_star', 'limbo', 'bardrix'],
  [JINGYEOK_CANNON.ocid]: ['verus_hilla', 'darknell', 'jupiter'],
  [SENA.ocid]: ['lotus'],
  [CHEONGMYO.ocid]: ['guardian_kalos', 'bellona'],
  [TAYO.ocid]: ['bellona'],
}

/**
 * 드롭 아이템 key → 판매가(메소). 앞 다섯은 사용자가 준 값이고 나머지는 운영 서버 드롭 시세의 60일 중앙값이다(데모 데이터의
 * `prices.ts` 그대로)
 */
export const DEMO_DROP_PRICES: Readonly<Record<string, number>> = {
  oath_of_death: 75_000_000_000,
  whisper_of_origin: 64_000_000_000,
  starving_crimson_wraith: 70_000_000_000,
  genesis_badge: 25_000_000_000,
  exceptional_hammer_medal: 80_000_000_000,
  immortal_legacy: 70_377_777_777,
  complete_under_control: 21_650_000_000,
  exceptional_hammer_face_accessory: 6_300_000_000,
  source_of_suffering: 5_033_333_333,
  giant_terror: 4_300_000_000,
  cursed_spellbook_selection_box: 3_997_500_000,
  dreamy_belt: 3_933_333_333,
  restraint_ring: 3_649_999_699,
  soul_ether_4: 3_288_888_888,
  faith_whetstone: 3_100_000_000,
  magic_eyepatch: 2_900_000_000,
  continuous_ring: 2_500_000_000,
  madness_eternel_armor_box: 1_955_000_000,
  desire_eternel_armor_box: 1_800_000_000,
  commander_force_earring: 1_342_839_450,
  loose_control_machine_mark: 1_289_444_444,
  mitra_rage_selection_box: 1_084_444_444,
  life_whetstone: 866_277_778,
  soul_ether_3: 700_000_000,
  soul_ether_2: 650_000_000,
  soul_ether_1: 330_000_000,
  magical_weapon_scroll_voucher: 61_777_778,
}

/**
 * 캐릭터 · 보스마다 고정된 파티 인원. 데모 데이터의 `partySizeOf` 와 같은 시드 · 난수라 데모 데이터와 같은 값이 나온다
 *
 * @example demoPartySize(ADELE.ocid, 'seren') // 1 ~ 3
 */
export function demoPartySize(ocid: string, bossKey: string): number {
  const sizes = [1, 1, 1, 2, 2, 3]
  return sizes[Math.floor(seededRandom(`party|${ocid}|${bossKey}`)() * sizes.length)] ?? 1
}

/** 글자 하나로 시드를 정하는 mulberry32 난수. 데모 데이터의 `seededRandom` 그대로다 */
function seededRandom(seed: string): () => number {
  let state = hashOf(seed)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** FNV-1a 32비트 해시 */
function hashOf(text: string): number {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** 두 메이플 ID 의 MVP 등급. 데모 데이터는 두 ID 모두 6개월 전부터 블랙이다 */
export const DEMO_MVP_GRADE: MvpGradeKey = 'black'

/** 블랙을 단 날. 데모 데이터가 기록을 만든 가장 오래된 주(장면의 주에서 25주 전 목요일)다 */
const DEMO_MVP_START = '2026-06-04'

/** 자동 수수료가 읽는 등급 이력. 두 메이플 ID 모두 `DEMO_MVP_START` 부터 블랙이고, 대표 캐릭터는 아델이다 */
export const DEMO_FEE_CONTEXT: LoadedFeeContext = {
  histories: new Map([DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].map((accountId) => [accountId, [{ startDate: DEMO_MVP_START, grade: DEMO_MVP_GRADE }]])),
  sightings: [],
  fallbackOcid: ADELE.ocid,
}

/** MVP 등급을 묻는 창의 계정 한 줄. 그 메이플 ID 의 데모 캐릭터에서 대표 캐릭터와 얼굴을 고른다 */
export function demoMvpAccount(accountId: string): MvpAskAccount {
  const characters = DEMO_CHARACTERS.filter((character) => character.mapleId === accountId)
  const summary = summarizeAccount({ accountId, characters })
  const portrait = DEMO_CHARACTERS.find((character) => character.ocid === summary?.representative.ocid)
  return { accountId, summary, portraitUrl: portrait?.imageUrl ?? null, currentGrade: DEMO_MVP_GRADE }
}

function demoInventoryItem(itemKey: string, itemKindKey: string, quantity: number): InventoryItem {
  return {
    id: `demo-${itemKey}`,
    accountId: ADELE.mapleId,
    worldKey: ADELE.worldKey ?? '',
    itemKey,
    itemKindKey,
    quantity,
    used: 0,
    purchased: 0,
    remaining: quantity,
    ringLevel: null,
  }
}

/** 데모 데이터가 첫 캐릭터(아델)의 메이플 ID · 월드 보관함에 넣어 둔 드롭 밖의 아이템 */
export const DEMO_INVENTORY: readonly InventoryItem[] = [
  demoInventoryItem('soul_ether_1', 'consumable', 3),
  demoInventoryItem(SOL_ERDA_FRAGMENT_ITEM_KEY, 'etc', 240),
]

/**
 * 대표 캐릭터 동작 창 칸의 데모 그림 주소. 앱 화면 캔버스가 쓰는 아델의 칸 그림(152×152, `app/demo-images/adele-look-<값>.png`)을 함께
 * 쓴다. 웹 폴더에 따로 두면 화면 캔버스의 파일 한도를 넘는다
 * @param code 행동이나 표정 값
 */
export function demoLookTile(code: LookAction | LookEmotion): string {
  // 웹 그림 폴더(`project/web/`)와 나란한 앱 그림 폴더(`project/app/`)다.
  return `${DESIGN_BASE.replace(/web\/$/, 'app/')}demo-images/adele-look-${code}.png`
}
