/**
 * 데모 화면의 상태. 튜토리얼의 동작마다 하나씩 들고, 앱과 웹이 이것만 보고 그 순간의 화면을 그린다.
 */

/** 메뉴를 둘러보는 today. `drawer` 는 웹의 좁은 폭에서 메뉴 서랍을 열었나다 */
export interface TodayScene {
  screen: 'today'
  drawer: boolean
}

export interface AccountsScene {
  screen: 'accounts'
  /** 넥슨 ID 로 로그인했나. 아니면 API 키로 로그인한 사람의 화면이다 */
  login: boolean
  /** API 키를 넣는 시트. `filled` 는 키를 넣은 뒤다 */
  sheet: 'empty' | 'filled' | null
  /** 부계정을 등록했나 */
  added: boolean
}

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
  /** 아직 클리어하지 않은 보스를 다른 난이도로 클리어했나 */
  otherCleared: boolean
  /** 드롭 기록 시트. `picked` 는 아이템을 고른 뒤다 */
  sheet: 'empty' | 'picked' | null
  /** 고른 아이템을 기록했나 */
  dropped: boolean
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
  /** 저장했다는 알림이 떠 있나 */
  saved: boolean
}

/** 결과를 저장한 뒤의 계산 기록 */
export interface CalculatorRecordsScene {
  screen: 'calculator-records'
}

/** 파티 등록 시트. `bosses` 는 보스를 고르는 단계다 */
export interface PartySheetScene {
  /** 무엇을 등록하나. 앞의 둘은 `매주 반복` 의 시트다 */
  kind: 'repeat' | 'each-week' | 'once'
  step: 'form' | 'bosses'
  /** `매주 시간 정하기` 를 켰나 */
  eachWeek: boolean
  /** 보스를 골랐나. `한 번만` 은 날짜와 시간도 고른 뒤다 */
  picked: boolean
  /** 고른 보스의 난이도 캡슐을 열었나 */
  editing: boolean
}

export interface AppointmentsScene {
  screen: 'appointments'
  dial: boolean
  sheet: PartySheetScene | null
  /** `매주 반복` 스케줄을 저장했나 */
  repeated: boolean
  /** 매주 시간을 정하는 파티를 저장했나 */
  saved: boolean
  /** 그 파티의 이번 주 시간을 정했나 */
  decided: boolean
  /** `한 번만` 스케줄을 저장했나 */
  once: boolean
  /** 하단바가 페이지 묶음 줄로 돌아갔나 */
  barRoot: boolean
}

export interface PartyTimeScene {
  screen: 'party-time'
  /** 시간을 정하는 시트. `filled` 는 요일과 시간을 고른 뒤다 */
  sheet: 'empty' | 'filled' | null
  decided: boolean
}

/** 사냥 폼에 채운 값의 차례 */
export type HuntFill = 'empty' | 'character' | 'ground' | 'sojae' | 'fragments'

export interface CashbookScene {
  screen: 'cashbook'
  dial: boolean
  /** 수입 시트. `hunt` 는 사냥 폼, `category` 는 분류 고르개, `sale` 은 사냥 전리품 판매 폼이다 */
  sheet: 'hunt' | 'category' | 'sale' | null
  /** 사냥 폼을 어디까지 채웠나. 앞의 것은 모두 채워져 있다 */
  hunt: HuntFill
  /** 조각을 보관한 사냥 기록이 있나 */
  hunted: boolean
  /** 조각을 판 기록이 있나 */
  sold: boolean
  /** 접힌 페이지 메뉴를 폈나. 웹의 좁은 폭에만 있는 메뉴다 */
  subMenu: boolean
}

export interface InventoryScene {
  screen: 'inventory'
  /** 조각 칸의 메뉴 */
  menu: boolean
}

export type DemoScene =
  | TodayScene
  | { screen: 'more' }
  | AccountsScene
  | BossManageScene
  | BossProfitScene
  | { screen: 'utility' }
  | CalculatorScene
  | CalculatorRecordsScene
  | AppointmentsScene
  | PartyTimeScene
  | CashbookScene
  | InventoryScene

export const today = (over: Partial<TodayScene> = {}): TodayScene => ({ screen: 'today', drawer: false, ...over })

export const accounts = (over: Partial<AccountsScene> = {}): AccountsScene => ({ screen: 'accounts', login: true, sheet: null, added: false, ...over })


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
  sheet: null,
  dropped: false,
  barRoot: false,
  ...over,
})

export const calculator = (over: Partial<CalculatorScene> = {}): CalculatorScene => ({
  screen: 'calculator',
  second: false,
  menu: false,
  filled: 0,
  saved: false,
  ...over,
})

export const appointments = (over: Partial<Omit<AppointmentsScene, 'sheet'>> & { sheet?: Partial<PartySheetScene> } = {}): AppointmentsScene => ({
  screen: 'appointments',
  dial: false,
  repeated: false,
  saved: false,
  decided: false,
  once: false,
  barRoot: false,
  ...over,
  sheet: over.sheet === undefined ? null : { kind: 'repeat', step: 'form', eachWeek: false, picked: false, editing: false, ...over.sheet },
})

export const partyTime = (over: Partial<PartyTimeScene> = {}): PartyTimeScene => ({ screen: 'party-time', sheet: null, decided: false, ...over })

export const cashbook = (over: Partial<CashbookScene> = {}): CashbookScene => ({
  screen: 'cashbook',
  dial: false,
  sheet: null,
  hunt: 'fragments',
  hunted: true,
  sold: false,
  subMenu: false,
  ...over,
})

export const inventory = (over: Partial<InventoryScene> = {}): InventoryScene => ({ screen: 'inventory', menu: false, ...over })
