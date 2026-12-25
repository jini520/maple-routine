/**
 * 데모 화면의 상태. 튜토리얼의 동작마다 하나씩 들고, 앱과 웹이 이것만 보고 그 순간의 화면을 그린다.
 */

/** 인원을 고르기 전과 고른 뒤 */
export type DemoPartySize = 1 | 2

/** 인원을 고치는 보스에 게임에서 등록한 난이도(`own`)와, 바꿔 보는 다른 난이도(`other`) */
export type DemoDifficulty = 'own' | 'other'

export interface BossManageScene {
  screen: 'boss-manage'
  difficulty: DemoDifficulty
  /** 난이도 고르개를 펼쳤나 */
  picking: boolean
  partySize: DemoPartySize
  /** 인원 창을 열었으면 그 안의 인원 */
  modal: DemoPartySize | null
  /** 저장하지 않은 변경이 있나 */
  dirty: boolean
}

export interface BossProfitScene {
  screen: 'boss-profit'
  /** 캐릭터 카드를 펼쳤나 */
  open: boolean
  partySize: DemoPartySize
  modal: DemoPartySize | null
  /** 아직 잡지 않은 보스를 다른 난이도로 잡았나 */
  otherCleared: boolean
  /** 하단바가 페이지 묶음 줄로 돌아갔나 */
  barRoot: boolean
}

export interface CalculatorScene {
  screen: 'calculator'
  /** 고른 캐릭터가 둘째 캐릭터인가 */
  second: boolean
  menu: boolean
  /** 보스를 가져온 캐릭터의 수 */
  filled: 0 | 1 | 2
}

/** 파티 등록 시트. `bosses` 는 보스를 고르는 단계다 */
export interface PartySheetScene {
  step: 'form' | 'bosses'
  /** `매주 시간 정하기` 를 켰나 */
  eachWeek: boolean
  /** 보스를 골랐나 */
  picked: boolean
}

export interface AppointmentsScene {
  screen: 'appointments'
  dial: boolean
  sheet: PartySheetScene | null
  /** 시간을 정하지 않은 파티를 저장했나 */
  saved: boolean
}

export interface PartyTimeScene {
  screen: 'party-time'
  /** 시간을 정하는 시트. `filled` 는 요일과 시간을 고른 뒤다 */
  sheet: 'empty' | 'filled' | null
  decided: boolean
}

export interface CashbookScene {
  screen: 'cashbook'
  dial: boolean
  /** 수입 시트. `hunt` 는 사냥 폼, `category` 는 분류 고르개, `sale` 은 사냥 전리품 판매 폼이다 */
  sheet: 'hunt' | 'category' | 'sale' | null
  /** 가격을 넣는 입력 카드를 열었나 */
  priceCard: boolean
  /** 판매 폼에 가격이 적혔나 */
  priced: boolean
  /** 조각을 보관한 사냥 기록이 있나 */
  hunted: boolean
  /** 조각을 판 기록이 있나 */
  sold: boolean
}

export interface InventoryScene {
  screen: 'inventory'
  /** 조각 칸의 메뉴 */
  menu: boolean
  sheet: boolean
}

export type DemoScene =
  | BossManageScene
  | BossProfitScene
  | { screen: 'utility' }
  | CalculatorScene
  | AppointmentsScene
  | PartyTimeScene
  | CashbookScene
  | InventoryScene

export const bossManage = (over: Partial<BossManageScene> = {}): BossManageScene => ({
  screen: 'boss-manage',
  difficulty: 'own',
  picking: false,
  partySize: 1,
  modal: null,
  dirty: false,
  ...over,
})

export const bossProfit = (over: Partial<BossProfitScene> = {}): BossProfitScene => ({
  screen: 'boss-profit',
  open: true,
  partySize: 1,
  modal: null,
  otherCleared: false,
  barRoot: false,
  ...over,
})

export const calculator = (over: Partial<CalculatorScene> = {}): CalculatorScene => ({
  screen: 'calculator',
  second: false,
  menu: false,
  filled: 0,
  ...over,
})

export const appointments = (over: Partial<Omit<AppointmentsScene, 'sheet'>> & { sheet?: Partial<PartySheetScene> } = {}): AppointmentsScene => ({
  screen: 'appointments',
  dial: false,
  saved: false,
  ...over,
  sheet: over.sheet === undefined ? null : { step: 'form', eachWeek: false, picked: false, ...over.sheet },
})

export const partyTime = (over: Partial<PartyTimeScene> = {}): PartyTimeScene => ({ screen: 'party-time', sheet: null, decided: false, ...over })

export const cashbook = (over: Partial<CashbookScene> = {}): CashbookScene => ({
  screen: 'cashbook',
  dial: false,
  sheet: null,
  priceCard: false,
  priced: false,
  hunted: true,
  sold: false,
  ...over,
})

export const inventory = (over: Partial<InventoryScene> = {}): InventoryScene => ({ screen: 'inventory', menu: false, sheet: false, ...over })
