/**
 * 튜토리얼의 첫 화면과 단계 · 문구 · 동작. 앱과 웹이 같은 표를 쓴다.
 *
 * 한 단계는 말풍선만 읽는 시작 하나와 동작 여럿이다. 동작마다 제목과 설명, 밝힐 곳과 그때의 데모 화면이 있다.
 */
import {
  accounts,
  appointments,
  bossManage,
  bossProfit,
  calculator,
  cashbook,
  inventory,
  partyTime,
  today,
  type DemoScene,
  type HuntFill,
} from './demo/scenes'

/** 튜토리얼 하나가 서는 페이지 */
export type TutorialPage = 'today' | 'boss-manage' | 'boss-profit' | 'calculator' | 'party-schedule' | 'hunt-income' | 'accounts'

/** 더보기에서 골라 볼 수 있는 튜토리얼. 이름은 그 페이지에 적힌 이름이다 */
export const TUTORIAL_LIST: readonly { readonly page: TutorialPage; readonly label: string }[] = [
  { page: 'today', label: 'today' },
  { page: 'boss-manage', label: '보스 관리' },
  { page: 'boss-profit', label: '보스 수입' },
  { page: 'calculator', label: '주간 보스 수입 계산기' },
  { page: 'party-schedule', label: '파티 스케줄' },
  { page: 'hunt-income', label: '사냥 수입' },
  { page: 'accounts', label: '계정 관리' },
]

/** 가이드를 볼지 묻는 첫 화면의 글 */
export interface TutorialIntro {
  /** 튜토리얼의 이름 */
  label: string
  text: string
}

/**
 * 버튼이 놓인 모양. 앱은 보스 수입과 계산기가 캐릭터 목록을 왼쪽에 따로 두는 태블릿이면 `tablet` 이고, 웹은 폭에 따라 `wide` · `mid` ·
 * `narrow` 로 갈린다. `mid` 는 메뉴와 창이 `wide` 와 같고, 떠 있는 단추와 인벤토리 페이지는 `narrow` 와 같다
 */
export type TutorialLayout = 'app' | 'tablet' | 'wide' | 'mid' | 'narrow'

/** 가리키는 곳의 이름. 화면이 이 이름으로 버튼이나 줄을 등록한다 */
export type TutorialAnchor =
  | 'boss-manage-row'
  | 'boss-manage-party'
  | 'boss-manage-difficulty'
  | 'boss-manage-difficulty-other'
  | 'boss-manage-save'
  | 'party-size-plus'
  | 'party-size-apply'
  | 'boss-profit-card'
  | 'boss-profit-row'
  | 'boss-profit-change'
  | 'boss-profit-uncleared'
  | 'boss-profit-drop-row'
  | 'boss-profit-drop-add'
  | 'drop-tile'
  | 'boss-profit-manage'
  | 'boss-profit-total'
  | 'menu-open'
  | 'menu-schedule'
  | 'schedule-pages'
  | 'ledger-pages'
  | 'utility-pages'
  | 'more-notices'
  | 'more-guides'
  | 'more-settings'
  | 'menu-back'
  | 'menu-utility'
  | 'menu-calculator'
  | 'menu-inventory'
  | 'calculator-menu'
  | 'calculator-import'
  | 'calculator-bosses'
  | 'calculator-character'
  | 'calculator-total'
  | 'calculator-save'
  | 'calculator-records'
  | 'calculator-record'
  | 'party-add'
  | 'party-repeat'
  | 'party-once'
  | 'party-weekly-time'
  | 'party-time-band'
  | 'party-boss-add'
  | 'party-boss-tile'
  | 'party-boss-picked'
  | 'party-boss-capsule'
  | 'party-boss-confirm'
  | 'party-boss-row'
  | 'party-time-button'
  | 'party-time-row'
  | 'party-occurrence'
  | 'sheet-save'
  | 'hunt-character'
  | 'hunt-ground'
  | 'hunt-sojae'
  | 'hunt-total'
  | 'hunt-fragment'
  | 'cashbook-add'
  | 'cashbook-income'
  | 'cashbook-loot-sale'
  | 'cashbook-sale-row'
  | 'loot-price'
  | 'inventory-fragment'
  | 'inventory-sell'
  | 'account-login'
  | 'account-add'
  | 'account-added'
  | 'api-key-issue'
  | 'api-key-input'
  | 'api-key-confirm'

export interface TutorialMove {
  /** 문서 표의 단계 번호. 빠진 단계가 있어도 바뀌지 않는다 */
  step: number
  /** 그 단계 안의 동작 번호. 역시 바뀌지 않는다 */
  action: number
  title: string
  text: string
  anchor: TutorialAnchor
  /** `press` 는 밝힌 곳을 눌러야, `look` 은 말풍선의 `다음` 을 눌러야 넘어간다 */
  advance: 'press' | 'look'
  scene: DemoScene
  /** 단계의 시작인가. 말풍선만 읽게 어디도 밝히지 않는다 */
  isStart: boolean
  /** 말풍선에 적는 튜토리얼의 이름 */
  label: string
  /** 이 단계에서 보여 주는 동작 가운데 몇 번째인가. 1 부터 센다 */
  turn: number
  /** 이 단계에서 보여 주는 동작의 수 */
  turns: number
}

interface ActionRow {
  anchor: TutorialAnchor
  advance: 'press' | 'look'
  scene: DemoScene
  /** 이 버튼이 있는 모양. 비우면 모두에 있다 */
  on?: readonly TutorialLayout[]
  /** 이 동작의 제목과 설명. 비우면 단계의 것이다. `webText` 는 버튼이나 화면이 앱과 다른 웹의 설명이다 */
  says?: readonly [title: string, text: string, webText?: string]
  /** 버튼이 앱 · 웹의 1024 미만과 다른 웹 넓은 폭의 설명 */
  wideText?: string
  /** 단계의 시작. `anchor` 옆에 서지만 밝히지 않는다 */
  isStart?: boolean
}

interface StepRow {
  title: string
  text: string
  /** 버튼의 위치가 앱과 다른 웹의 설명 */
  webText?: string
  actions: readonly ActionRow[]
}

type ActionOptions = Pick<ActionRow, 'on' | 'says' | 'wideText' | 'isStart'>

const press = (anchor: TutorialAnchor, scene: DemoScene, options: ActionOptions = {}): ActionRow => ({ anchor, advance: 'press', scene, ...options })
const look = (anchor: TutorialAnchor, scene: DemoScene, options: ActionOptions = {}): ActionRow => ({ anchor, advance: 'look', scene, ...options })
const start = (anchor: TutorialAnchor, scene: DemoScene, options: ActionOptions = {}): ActionRow => look(anchor, scene, { ...options, isStart: true })

const APP_ONLY: ActionOptions = { on: ['app', 'tablet'] }
const WIDE_ONLY: ActionOptions = { on: ['wide'] }
const MID_ONLY: ActionOptions = { on: ['mid'] }
/** 웹의 위 메뉴와 그 아래 페이지 줄이 있는 폭 */
const TOP_MENU_ONLY: ActionOptions = { on: ['wide', 'mid'] }
/** 메뉴 서랍이 없는 모양 */
const NOT_NARROW: ActionOptions = { on: ['app', 'tablet', 'wide', 'mid'] }
const NARROW_ONLY: ActionOptions = { on: ['narrow'] }
/** 웹의 중간 · 넓은 폭에서는 처음부터 보이는 것 */
const NOT_WIDE: ActionOptions = { on: ['app', 'tablet', 'narrow'] }
/** 캐릭터 목록과 보스 카드를 나란히 두는 폭에서는 처음부터 보이는 것 */
const PHONE_ONLY: ActionOptions = { on: ['app', 'narrow'] }

/** 앞 단계에서 기록하고 고친 것이 모두 든, 카드를 접은 보스 수입 */
const ALL_RECORDED = bossProfit({ open: false, dropped: true, partySize: 2, otherCleared: true })

/** 매주 반복 스케줄과 이번 주 시간을 정한 파티가 든 파티 스케줄 */
const decidedAppointments: typeof appointments = (over) => appointments({ repeated: true, saved: true, decided: true, ...over })

/** 사냥 폼을 그만큼 채운 가계부 */
const huntSheet = (hunt: HuntFill): DemoScene => cashbook({ hunted: false, sheet: 'hunt', hunt })

/** 메뉴를 하나씩 둘러볼 때의, 카드를 접은 보스 수입 */
const LEDGER = bossProfit({ open: false })
/** 웹의 좁은 폭에서 메뉴 서랍을 연 today */
const DRAWER = today({ drawer: true })

const SCHEDULE_PAGES = [
  '스케줄러에는 네 페이지가 있어요',
  '‘파티 스케줄’에서 파티 시간을, ‘컨텐츠’에서 일일 · 주간 컨텐츠를, ‘보스’에서 이번 주 보스를 확인해요. ‘보스 관리’에서는 보스마다 난이도와 파티 인원을 정해요.',
] as const
/** 웹의 넓은 폭. 인벤토리가 페이지가 아니라 떠 있는 창이다 */
const LEDGER_PAGES = [
  '수입·지출에는 네 페이지가 있어요',
  '‘보스 수입’에서 결정석과 드롭 수입을, ‘가계부’에서 날짜별 수입과 지출을 확인해요. ‘거래 내역’에서는 사고판 아이템을, ‘통계’에서는 기간별 합계를 볼 수 있어요.',
] as const
/** 웹의 1024 미만 */
const LEDGER_PAGES_WITH_INVENTORY = [
  '수입·지출에는 다섯 페이지가 있어요',
  '‘보스 수입’에서 결정석과 드롭 수입을, ‘가계부’에서 날짜별 수입과 지출을 확인해요. ‘거래 내역’에서는 사고판 아이템을, ‘통계’에서는 기간별 합계를, ‘인벤토리’에서는 아직 팔지 않은 아이템을 볼 수 있어요.',
] as const

/** 첫 화면의 설명. 둘째 글은 웹의 것이고 비우면 앱과 같다 */
const INTROS: Readonly<Record<TutorialPage, readonly [text: string, webText?: string]>> = {
  today: [
    '남은 스케줄과 이번 주 수입을 한눈에 보는 첫 화면이에요. 다른 페이지는 아래 메뉴에서 열 수 있어요.',
    '남은 스케줄과 이번 주 수입을 한눈에 보는 첫 화면이에요. 다른 페이지는 위 메뉴에서 열 수 있어요.',
  ],
  'boss-manage': ['보스마다 파티 인원과 분배 방식을 미리 정할 수 있어요.'],
  'boss-profit': ['클리어한 보스의 결정석 금액을 자동으로 기록해요.'],
  calculator: ['캐릭터마다 보스를 선택해 한 주 수입을 미리 확인할 수 있어요.'],
  'party-schedule': ['파티로 클리어할 보스 일정을 적어 두고 시작 전에 알림을 받을 수 있어요.', '파티로 클리어할 보스 일정을 적어 둘 수 있어요.'],
  'hunt-income': ['캐릭터와 사냥터를 고르면 사냥으로 획득한 메소를 계산해요.'],
  accounts: ['로그인한 넥슨 계정과 부계정을 한곳에서 관리할 수 있어요.'],
}

const STEPS: Readonly<Record<TutorialPage, readonly StepRow[]>> = {
  today: [
    {
      title: '스케줄러를 둘러볼게요',
      text: '보스와 컨텐츠, 파티 시간처럼 이번 주에 할 일을 확인하는 메뉴예요.',
      actions: [
        start('menu-schedule', today()),
        press('menu-schedule', today(), {
          ...NOT_NARROW,
          says: [
            '‘스케줄러’를 눌러 보세요',
            '화면 아래의 메뉴예요. 메뉴를 누르면 그 안에 있는 페이지가 나와요.',
            '화면 위의 메뉴예요. 메뉴를 누르면 그 안에 있는 페이지가 나와요.',
          ],
        }),
        press('menu-open', today(), {
          ...NARROW_ONLY,
          says: ['메뉴를 열어 보세요', '오른쪽 위의 ‘≡’를 누르면 모든 메뉴와 페이지가 한 번에 나와요.'],
        }),
        look('schedule-pages', appointments(), {
          ...APP_ONLY,
          says: ['스케줄러에는 세 페이지가 있어요', '‘파티 스케줄’에서 파티 시간을, ‘컨텐츠’에서 일일 · 주간 컨텐츠를, ‘보스’에서 이번 주 보스를 확인해요.'],
        }),
        look('schedule-pages', appointments(), { ...TOP_MENU_ONLY, says: SCHEDULE_PAGES }),
        look('schedule-pages', DRAWER, { ...NARROW_ONLY, says: SCHEDULE_PAGES }),
        press('menu-back', appointments(), {
          ...APP_ONLY,
          says: ['처음 메뉴로 돌아가 보세요', '←를 누르면 다른 메뉴를 고를 수 있어요.'],
        }),
      ],
    },
    {
      title: '수입·지출을 둘러볼게요',
      text: '보스와 사냥으로 번 메소와 사용한 메소를 모아 보는 메뉴예요.',
      actions: [
        start('menu-schedule', appointments({ barRoot: true }), APP_ONLY),
        start('ledger-pages', LEDGER, TOP_MENU_ONLY),
        start('ledger-pages', DRAWER, NARROW_ONLY),
        look('ledger-pages', LEDGER, {
          ...APP_ONLY,
          says: [
            '수입·지출에는 네 페이지가 있어요',
            '‘보스 수입’에서 결정석과 드롭 수입을, ‘가계부’에서 날짜별 수입과 지출을 확인해요. ‘통계’에서는 기간별 합계를, ‘인벤토리’에서는 아직 팔지 않은 아이템을 볼 수 있어요.',
          ],
        }),
        look('ledger-pages', LEDGER, { ...WIDE_ONLY, says: LEDGER_PAGES }),
        look('ledger-pages', DRAWER, { ...NARROW_ONLY, says: LEDGER_PAGES_WITH_INVENTORY }),
        look('menu-inventory', LEDGER, {
          ...WIDE_ONLY,
          says: ['인벤토리는 오른쪽 아래에 있어요', '가방을 누르면 아직 팔지 않은 아이템을 볼 수 있어요. 어느 페이지에서나 열 수 있어요.'],
        }),
        look('ledger-pages', LEDGER, { ...MID_ONLY, says: LEDGER_PAGES_WITH_INVENTORY }),
      ],
    },
    {
      title: '유틸리티를 둘러볼게요',
      text: '메이플을 하면서 필요한 시세와 계산기를 모아 둔 메뉴예요.',
      actions: [
        start('utility-pages', { screen: 'utility' }, NOT_NARROW),
        start('utility-pages', DRAWER, NARROW_ONLY),
        look('utility-pages', { screen: 'utility' }, {
          ...NOT_NARROW,
          says: ['유틸리티에는 도구 세 개가 있어요', '‘MASPI’에서 아이템 시세를, ‘판매 분배금 계산기’에서 파티원과 나눌 금액을, ‘주간 보스 수입 계산기’에서 한 주 예상 수입을 확인해요.'],
        }),
        look('utility-pages', DRAWER, {
          ...NARROW_ONLY,
          says: ['유틸리티에는 도구 세 개가 있어요', '‘MASPI’에서 아이템 시세를, ‘판매 분배금 계산기’에서 파티원과 나눌 금액을, ‘주간 보스 수입 계산기’에서 한 주 예상 수입을 확인해요.'],
        }),
      ],
    },
    {
      title: '더보기를 둘러볼게요',
      text: '새 소식을 보고 설정을 바꾸는 메뉴예요.',
      actions: [
        start('more-notices', { screen: 'more' }),
        look('more-notices', { screen: 'more' }, {
          says: ['새 소식이 여기에 모여 있어요', '메이플 루틴의 공지와 메이플스토리의 이벤트 · 캐시샵 · 공지 · 업데이트 소식을 볼 수 있어요.'],
        }),
        look('more-guides', { screen: 'more' }, {
          says: [
            '튜토리얼은 다시 볼 수 있어요',
            '‘튜토리얼 다시 보기’를 누르면 보고 싶은 튜토리얼을 고를 수 있어요. 궁금한 점이나 버그는 ‘문의 · 버그 제보’로 보낼 수 있어요.',
            '‘튜토리얼 다시 보기’에서 보고 싶은 튜토리얼을 고를 수 있어요. 궁금한 점이나 버그는 ‘문의 · 버그 제보’로 보낼 수 있어요.',
          ],
        }),
        look('more-settings', { screen: 'more' }, {
          says: [
            '설정은 톱니바퀴에 있어요',
            '캐릭터와 계정, 보스를 관리하고 알림과 테마를 바꿀 수 있어요.',
            '캐릭터와 계정, 보스를 관리하고 테마를 바꿀 수 있어요.',
          ],
        }),
      ],
    },
  ],
  'boss-manage': [
    {
      title: '파티 인원을 설정해 볼게요',
      text: '설정한 파티 인원으로 보스 수입을 자동으로 계산해요.',
      actions: [
        start('boss-manage-row', bossManage()),
        press('boss-manage-party', bossManage(), {
          says: ['파티 인원을 수정해 볼게요', '스우의 파티 인원을 수정해 볼게요. ‘솔로’를 눌러 인원을 바꿔 보세요.'],
        }),
        press('party-size-plus', bossManage({ modal: 1 }), {
          says: ['파티 인원을 늘려 보세요', '+를 눌러 파티 인원을 늘려 보세요.'],
        }),
        press('party-size-apply', bossManage({ modal: 2 }), {
          says: ['바꾼 인원을 적용해 보세요', '둘로 나누니 금액이 절반이 됐어요. ‘적용’을 누르면 ‘솔로’가 ‘파티 2인’으로 바뀌어요.'],
        }),
      ],
    },
    {
      title: '난이도마다 인원을 따로 정해요',
      text: '난이도는 기본적으로 인게임 스케줄러와 동기화돼요. 만약 실제로는 다른 난이도를 클리어한다면 난이도를 변경해 인원을 정해 보세요.',
      actions: [
        start('boss-manage-row', bossManage({ partySize: 2, dirty: true })),
        press('boss-manage-difficulty', bossManage({ partySize: 2, dirty: true }), {
          says: ['난이도를 변경해 볼게요', '방금 정한 파티 인원은 현재 난이도에만 적용돼요. 다른 난이도로 클리어한다면 ‘익스트림’을 눌러 난이도를 바꿔 보세요.'],
        }),
        press('boss-manage-difficulty-other', bossManage({ partySize: 2, dirty: true, picking: true }), {
          says: ['하드로 바꿔 보세요', '실제로 클리어하는 난이도를 고르면 그 난이도의 인원이 보여요. 여기서는 ‘하드’를 눌러 볼게요.'],
        }),
        look('boss-manage-party', bossManage({ partySize: 2, dirty: true, difficulty: 'other' }), {
          says: ['난이도마다 인원을 따로 설정할 수 있어요', '익스트림은 파티 2인으로 바꿨지만 하드는 아직 솔로예요. 스우를 하드로 클리어하면 하드에 정해 둔 인원으로 계산해요.'],
        }),
      ],
    },
    {
      title: '저장 후 다음 클리어부터 적용돼요',
      text: '이미 기록된 보스 수입은 자동으로 계산되지 않아요.',
      actions: [
        start('boss-manage-save', bossManage({ partySize: 2, dirty: true })),
        press('boss-manage-save', bossManage({ partySize: 2, dirty: true }), {
          says: ['바꾼 인원을 저장해 볼게요', '보스마다 인원을 다 적용한 뒤 ‘저장’을 눌러 보세요.'],
        }),
        look('boss-manage-row', bossManage({ partySize: 2 }), {
          says: ['이제 이 인원으로 계산해요', '앞으로 클리어하는 보스는 정해 둔 인원으로 나눈 금액이 보스 수입에 기록돼요. 매주 다시 정하지 않아도 돼요.'],
        }),
      ],
    },
  ],
  'boss-profit': [
    {
      title: '이번 주 기록을 확인해 볼게요',
      text: '보스마다 받은 금액을 확인하고 드롭 아이템도 추가해 볼게요.',
      actions: [
        start('boss-profit-card', bossProfit({ open: false })),
        press('boss-profit-card', bossProfit({ open: false }), {
          ...PHONE_ONLY,
          says: ['캐릭터를 눌러 보세요', '캐릭터를 누르면 보스마다 받은 금액을 볼 수 있어요.'],
        }),
        look('boss-profit-drop-row', bossProfit(), {
          says: ['클리어한 보스가 기록됐어요', '게임에서 보스를 클리어하면 난이도와 파티 인원에 맞는 결정석 금액이 자동으로 기록돼요.'],
        }),
        press('boss-profit-drop-add', bossProfit(), {
          says: ['드롭 아이템을 추가해 볼게요', '보스에게서 얻은 아이템도 기록할 수 있어요. ‘드롭 추가’를 눌러 보세요.'],
        }),
        press('drop-tile', bossProfit({ sheet: 'empty' }), {
          says: ['얻은 아이템을 골라 보세요', '이 보스에게서 얻을 수 있는 아이템이 보여요. 여기서는 ‘데이브레이크 펜던트’를 눌러 볼게요.'],
        }),
        press('sheet-save', bossProfit({ sheet: 'picked' }), {
          says: ['고른 아이템을 기록해 보세요', '‘추가 완료’를 누르면 이 보스의 드롭으로 기록돼요. 판매 가격은 나중에 적어도 돼요.'],
        }),
        look('boss-profit-drop-row', bossProfit({ dropped: true }), {
          says: ['드롭 아이템이 기록됐어요', '보스 이름 옆에 얻은 아이템이 보여요. 판매 가격을 적으면 그 금액도 보스 수입에 더해져요.'],
        }),
      ],
    },
    {
      title: '이번 주 파티 인원을 바꿀 수 있어요',
      text: '평소와 다른 인원으로 클리어한 주에 사용해요.',
      actions: [
        start('boss-profit-row', bossProfit({ dropped: true })),
        look('boss-profit-manage', bossProfit({ dropped: true }), {
          says: ['매주 사용하는 인원은 보스 관리에서 정해요', '여기를 누르면 보스 관리가 열려요. 보스마다 인원을 한 번 정해 두면 매주 바꾸지 않아도 돼요.'],
        }),
        press('boss-profit-change', bossProfit({ dropped: true }), {
          says: ['이번 주 인원을 바꿔 볼게요', '스우를 이번 주만 둘이서 클리어했다고 해 볼게요. ‘솔로’를 눌러 인원을 바꿔 보세요.'],
        }),
        press('party-size-plus', bossProfit({ dropped: true, modal: 1 }), {
          says: ['파티 인원을 늘려 보세요', '+를 눌러 파티 인원을 늘려 보세요.'],
        }),
        press('party-size-apply', bossProfit({ dropped: true, modal: 2 }), {
          says: ['바꾼 인원을 적용해 보세요', '둘로 나누니 금액이 절반이 됐어요. ‘적용’을 누르면 이번 주 기록이 바뀌어요.'],
        }),
        look('boss-profit-row', bossProfit({ dropped: true, partySize: 2 }), {
          says: ['이번 주 금액이 바뀌었어요', '스우의 이번 주 인원과 금액만 바뀌었어요. 다음 주에는 보스 관리에서 정한 인원으로 다시 계산해요.'],
        }),
      ],
    },
    {
      title: '클리어한 난이도로 기록해요',
      text: '등록한 난이도와 다르게 클리어해도 따로 고치지 않아도 돼요.',
      actions: [
        start('boss-profit-uncleared', bossProfit({ dropped: true, partySize: 2 })),
        look('boss-profit-uncleared', bossProfit({ dropped: true, partySize: 2 }), {
          says: ['아직 클리어하지 않은 보스예요', '인게임 스케줄러에 카링이 ‘이지’로 등록되어 있으면 미완료일 때 목록에 ‘이지’ 난이도로 표시돼요.'],
        }),
        look('boss-profit-uncleared', bossProfit({ dropped: true, partySize: 2, otherCleared: true }), {
          says: ['하드로 클리어하면 하드로 기록돼요', '인게임 스케줄러에 등록된 난이도와 다른 난이도로 클리어하면 클리어한 난이도를 기준으로 계산해요.'],
        }),
      ],
    },
    {
      title: '예상 수입은 계산기에서 봐요',
      text: '아직 클리어하지 않은 보스까지 더한 한 주 수입은 ‘주간 보스 수입 계산기’에서 미리 볼 수 있어요.',
      actions: [
        start('boss-profit-total', ALL_RECORDED),
        look('boss-profit-total', ALL_RECORDED, {
          says: ['총 수입은 클리어한 보스만 더해요', '아직 클리어하지 않은 ‘미완료’ 보스는 이 금액에 들어가지 않아요.'],
        }),
        press('menu-back', ALL_RECORDED, {
          ...APP_ONLY,
          says: ['계산기를 열러 가 볼게요', '←를 눌러 ‘유틸리티’가 있는 메뉴로 돌아가 보세요.'],
        }),
        press('menu-utility', { ...ALL_RECORDED, barRoot: true }, {
          says: ['유틸리티로 가 볼게요', '‘주간 보스 수입 계산기’는 ‘유틸리티’에 있어요.'],
        }),
        press('menu-calculator', { screen: 'utility' }, {
          says: ['주간 보스 수입 계산기를 열어 보세요', '클리어할 보스와 인원을 고르면 한 주 수입을 계산해 줘요.'],
        }),
        look('calculator-total', calculator(), {
          says: ['예상 수입은 여기에 보여요', '보스를 고를 때마다 금액이 더해져요. 보스 관리에서 정한 보스와 인원을 한 번에 가져올 수도 있어요.'],
        }),
      ],
    },
  ],
  calculator: [
    {
      title: '보스를 한 번에 가져와 볼게요',
      text: '보스를 하나씩 고르지 않아도 보스 관리의 보스와 난이도, 파티 인원을 그대로 가져올 수 있어요.',
      actions: [
        start('calculator-bosses', calculator()),
        press('calculator-menu', calculator(), {
          ...NOT_WIDE,
          says: ['가져오기 메뉴를 열어 보세요', '보스 카드의 ‘⋯’를 누르면 ‘스케줄러 데이터 가져오기’가 나와요.'],
        }),
        press('calculator-import', calculator({ menu: true }), {
          says: ['강은호의 보스를 가져와 보세요', '‘스케줄러 데이터 가져오기’를 누르면 강은호의 보스가 한 번에 채워져요.'],
        }),
        look('calculator-bosses', calculator({ filled: 1 }), {
          says: ['보스와 인원이 채워졌어요', '보스마다 난이도와 인원을 바꿔 볼 수 있어요. 여기서 바꿔도 보스 관리의 설정은 그대로예요.'],
        }),
      ],
    },
    {
      title: '다른 캐릭터의 수입도 더해 볼게요',
      text: '캐릭터마다 보스를 채우면 모든 캐릭터의 한 주 예상 수입을 함께 볼 수 있어요.',
      actions: [
        start('calculator-total', calculator({ filled: 1 })),
        press('calculator-character', calculator({ filled: 1 }), {
          says: ['다른 캐릭터를 골라 보세요', '보스는 고른 캐릭터에만 채워져요. 여기서는 ‘아델’을 눌러 볼게요.'],
        }),
        press('calculator-menu', calculator({ filled: 1, second: true }), {
          ...NOT_WIDE,
          says: ['메뉴를 한 번 더 열어 보세요', '아델은 아직 비어 있어요. ‘⋯’를 눌러 보세요.'],
        }),
        press('calculator-import', calculator({ filled: 1, second: true, menu: true }), {
          says: ['아델의 보스도 가져와 보세요', '‘스케줄러 데이터 가져오기’를 누르면 아델의 보스가 채워져요.'],
        }),
        look('calculator-total', calculator({ filled: 2, second: true }), {
          says: ['두 캐릭터의 수입이 더해졌어요', '‘주간 보스 예상 수입’은 모든 캐릭터의 금액을 더한 값이에요. 보스나 인원을 바꾸면 바로 다시 계산해요.'],
        }),
      ],
    },
    {
      title: '계산한 결과를 저장해 볼게요',
      text: '계산기는 들어올 때마다 비어 있어요. 저장해 두면 언제든 다시 볼 수 있어요.',
      actions: [
        start('calculator-total', calculator({ filled: 2, second: true })),
        press('calculator-save', calculator({ filled: 2, second: true }), {
          says: ['결과를 저장해 보세요', '‘결과 저장’을 누르면 캐릭터마다 고른 보스와 인원이 기록으로 남아요.'],
        }),
        press('calculator-records', calculator({ filled: 2, second: true, saved: true }), {
          says: ['계산 기록을 열어 보세요', '저장한 결과는 ‘계산 기록’에 모여 있어요. 버튼을 눌러 볼게요.'],
        }),
        look('calculator-record', { screen: 'calculator-records' }, {
          says: ['저장한 결과가 보여요', '기록을 누르면 저장한 보스와 인원으로 계산기가 열려요. 금액은 지금 결정석 가격으로 다시 계산해요.'],
        }),
      ],
    },
  ],
  'party-schedule': [
    {
      title: '반복 파티를 등록해 볼게요',
      text: '매주 같이 클리어하는 고정 파티는 한 번 등록해 두면 매주 스케줄에 나와요.',
      actions: [
        start('party-add', appointments()),
        press('party-add', appointments(), {
          says: ['추가 메뉴를 열어 보세요', '매주 모이는 파티는 ‘매주 반복’, 이번만 모이는 파티는 ‘한 번만’으로 등록해요.'],
        }),
        press('party-repeat', appointments({ dial: true }), {
          says: ['‘매주 반복’을 눌러 보세요', '반복 파티를 등록하는 창이 열려요.'],
        }),
        look('party-time-band', appointments({ sheet: {} }), {
          says: ['요일과 시간을 정하는 칸이에요', '고른 요일과 시간에 매주 스케줄이 생겨요.'],
        }),
        press('party-boss-add', appointments({ sheet: {} }), {
          says: ['보스 목록을 열어 보세요', '‘보스 추가’를 누르면 캐릭터마다 보스를 고를 수 있어요.'],
        }),
        press('party-boss-tile', appointments({ sheet: { step: 'bosses' } }), {
          says: ['발드릭스를 골라 보세요', '보스 관리에서 2인 이상으로 정한 보스는 ‘파티’에 모여 있어요.'],
        }),
        press('party-boss-picked', appointments({ sheet: { step: 'bosses', picked: true } }), {
          says: ['고른 발드릭스를 눌러 보세요', '고른 보스는 아래에 모여요. 보스를 누르면 난이도 목록이 열려요.'],
        }),
        look('party-boss-capsule', appointments({ sheet: { step: 'bosses', picked: true, editing: true } }), {
          says: ['난이도를 바꾸거나 제거할 수 있어요', '난이도를 누르면 그 난이도로 바뀌고, ‘제거’를 누르면 고른 보스가 빠져요.'],
        }),
        press('party-boss-confirm', appointments({ sheet: { step: 'bosses', picked: true } }), {
          says: ['고른 보스를 추가해 보세요', '‘1개 추가’를 누르면 파티에 발드릭스가 들어가요.'],
        }),
        look('party-boss-row', appointments({ sheet: { picked: true } }), {
          says: ['추가한 보스도 제거할 수 있어요', '보스 오른쪽 위의 ✕를 누르면 파티에서 빠져요.'],
        }),
        press('sheet-save', appointments({ sheet: { picked: true } }), {
          says: ['파티를 저장해 보세요', '저장하면 고른 요일과 시간에 스케줄이 생겨요.'],
        }),
        look('party-occurrence', appointments({ repeated: true }), {
          says: ['목요일에 스케줄이 생겼어요', '다음 주에도 같은 요일과 시간에 나와요.'],
        }),
      ],
    },
    {
      title: '시간이 매주 다른 파티를 등록해 볼게요',
      text: '‘매주 시간 정하기’를 켜면 보스만 등록해 두고 요일과 시간은 매주 따로 정해요.',
      actions: [
        start('party-weekly-time', appointments({ repeated: true, sheet: { kind: 'each-week' } })),
        press('party-weekly-time', appointments({ repeated: true, sheet: { kind: 'each-week' } }), {
          says: ['‘매주 시간 정하기’를 켜 보세요', '‘매주 반복’을 누르면 열리는 창에 있어요. 보스는 미리 넣어 두었으니 바로 켜 볼게요.'],
        }),
        look('party-time-band', appointments({ repeated: true, sheet: { kind: 'each-week', eachWeek: true } }), {
          says: ['요일과 시간이 흐려졌어요', '흐려진 칸은 비워 두고 저장해요. 요일과 시간은 매주 따로 정할 수 있어요.'],
        }),
        press('party-time-button', appointments({ repeated: true, saved: true }), {
          says: ['파티 시간 정하기', '시간을 정하는 버튼을 눌러 보세요.'],
        }),
        press('party-time-row', partyTime(), {
          says: ['시간을 정할 파티를 눌러 보세요', '매주 시간을 정하는 파티가 여기에 모여 있어요. 파티를 눌러 이번 주의 요일과 시간을 정해요.'],
        }),
        look('party-time-row', partyTime({ decided: true }), {
          says: ['이번 주 시간이 정해졌어요', '토요일 21시로 저장해 두었어요. 다음 주에는 요일과 시간만 다시 정하면 돼요.'],
        }),
      ],
    },
    {
      title: '한 번만 구성된 파티를 등록해 볼게요',
      text: '‘한 번만’으로 등록하면 고른 날짜에만 스케줄이 생겨요.',
      actions: [
        start('party-add', decidedAppointments()),
        press('party-add', decidedAppointments(), {
          says: ['추가 메뉴를 열어 보세요', '이번에는 ‘한 번만’으로 등록해 볼게요.'],
        }),
        press('party-once', decidedAppointments({ dial: true }), {
          says: ['‘한 번만’을 눌러 보세요', '반복 파티와 같은 방법으로 등록해요. 요일 대신 날짜를 고르는 것만 달라요.'],
        }),
        look('party-occurrence', decidedAppointments({ once: true }), {
          says: ['금요일에 스케줄이 생겼어요', '금요일 22시로 저장해 두었어요. 이번 한 번만 나오고 다음 주에는 반복되지 않아요.'],
        }),
      ],
    },
  ],
  'hunt-income': [
    {
      title: '사냥으로 획득한 재화를 계산해 볼게요',
      text: '캐릭터와 사냥터, 사냥한 시간을 선택하면 획득한 메소를 자동으로 계산해요.',
      actions: [
        start('hunt-character', huntSheet('empty')),
        press('hunt-character', huntSheet('empty'), {
          says: ['캐릭터를 골라 보세요', '캐릭터를 고르면 그 캐릭터의 메소 획득량을 자동으로 불러와요.'],
        }),
        press('hunt-ground', huntSheet('character'), {
          says: ['사냥터를 골라 보세요', '캐릭터 레벨에 맞는 사냥터를 고를 수 있어요.'],
        }),
        press('hunt-sojae', huntSheet('ground'), {
          says: ['사냥한 시간을 적어 보세요', '1소재는 30분이에요. 2시간을 사냥했다면 4소재로 적어요. 지금은 칸을 누르면 채워져요.'],
        }),
        look('hunt-total', huntSheet('sojae'), {
          says: ['획득한 메소가 계산됐어요', '사냥터와 캐릭터 레벨, 메소 획득량으로 계산한 값이라 실제로 번 메소와 조금 다를 수 있어요.'],
        }),
      ],
    },
    {
      title: '아직 팔지 않은 조각을 보관해 볼게요',
      text: '사냥에서 얻은 솔 에르다 조각과 코어는 팔기 전에도 기록할 수 있어요.',
      actions: [
        start('hunt-fragment', cashbook({ hunted: false, sheet: 'hunt' })),
        look('hunt-fragment', cashbook({ hunted: false, sheet: 'hunt' }), {
          says: ['개수만 적고 가격은 비워 보세요', '가격을 비우면 수입에 더하지 않고 인벤토리에 보관해요. 바로 팔았다면 가격도 함께 적어 보세요.'],
        }),
        press('sheet-save', cashbook({ hunted: false, sheet: 'hunt' }), {
          says: ['사냥 기록을 저장해 보세요', '사냥으로 번 메소는 가계부에 적히고, 조각은 인벤토리에 보관돼요.'],
        }),
      ],
    },
    {
      title: '보관한 조각을 판매해 볼게요',
      text: '게임에서 조각을 팔았을 때 개수와 가격을 적으면 그날의 수입이 돼요.',
      actions: [
        start('cashbook-add', cashbook()),
        press('cashbook-add', cashbook(), {
          says: ['기록을 추가해 보세요', '＋를 누르면 수입과 지출 가운데 고를 수 있어요.'],
          wideText: '‘기록 추가’를 누르면 수입과 지출 가운데 고를 수 있어요.',
        }),
        press('cashbook-income', cashbook({ dial: true }), {
          says: ['‘수입’을 골라 보세요', '사냥과 아이템 판매로 번 메소는 수입에 적어요.'],
        }),
        press('cashbook-loot-sale', cashbook({ sheet: 'category' }), {
          says: ['‘사냥 전리품 판매’를 골라 보세요', '조각과 코어, 사냥에서 얻은 소비 · 이벤트 아이템을 판 기록을 여기에 적어요.'],
        }),
        press('loot-price', cashbook({ sheet: 'sale' }), {
          says: ['판 개수와 가격을 적어 보세요', '일부만 팔았다면 판 만큼만 적어요. 지금은 가격 칸을 누르면 값이 채워지고 저장까지 돼요.'],
        }),
        look('cashbook-sale-row', cashbook({ sold: true }), {
          says: ['판매 수입이 더해졌어요', '수수료를 뺀 금액이 수입에 더해져요. 팔지 않은 조각은 인벤토리에 그대로 있어요.'],
        }),
      ],
    },
    {
      title: '인벤토리에서도 판매해 볼게요',
      text: '보관한 조각과 코어는 인벤토리에서 바로 판매할 수도 있어요.',
      actions: [
        start('menu-inventory', cashbook({ sold: true, subMenu: true })),
        press('menu-inventory', cashbook({ sold: true, subMenu: true }), {
          says: ['인벤토리를 열어 보세요', '보관한 조각과 코어, 아직 팔지 않은 드롭 아이템이 모여 있어요.'],
        }),
        press('inventory-fragment', inventory(), {
          says: ['보관한 조각을 눌러 보세요', '팔고 남은 조각이에요. 캐릭터마다 따로 보관돼요.'],
        }),
        look('inventory-sell', inventory({ menu: true }), {
          says: ['‘판매’를 고르면 판매 화면이 열려요', '앞에서 본 것처럼 개수와 가격을 적으면 돼요. 판 만큼 보관한 개수가 줄어요.'],
        }),
      ],
    },
  ],
  accounts: [
    {
      title: '넥슨 ID 로그인이 필요해요',
      text: '부계정은 넥슨 ID로 로그인한 상태에서만 등록할 수 있어요. API 키로 로그인했다면 등록할 수 없어요.',
      actions: [
        start('account-login', accounts({ login: false })),
        look('account-login', accounts({ login: false }), {
          says: ['먼저 넥슨 ID로 로그인해 보세요', '넥슨 ID로 로그인하지 않으면 이 버튼이 보여요. 로그인하면 여기에 ‘API 키 추가’가 생겨요.'],
        }),
      ],
    },
    {
      title: '부계정을 등록해 볼게요',
      text: '다른 넥슨 계정의 API 키를 등록하면 그 계정의 캐릭터도 함께 관리할 수 있어요.',
      actions: [
        start('account-add', accounts()),
        press('account-add', accounts(), {
          says: ['‘API 키 추가’를 눌러 보세요', '부계정은 API 키로 등록해요. 로그인한 계정까지 모두 5개를 등록할 수 있어요.'],
        }),
        look('api-key-issue', accounts({ sheet: 'empty' }), {
          says: ['API 키는 Open API 페이지에서 발급받아요', '부계정으로 로그인한 뒤 서비스 단계로 발급해 보세요. 개발 단계의 키는 등록할 수 없어요. 자세한 순서는 ‘API 키 발급 방법 보기’에 있어요.'],
        }),
        press('api-key-input', accounts({ sheet: 'empty' }), {
          says: ['발급받은 키를 넣어 보세요', '복사한 키를 여기에 붙여 넣어요. 지금은 칸을 누르면 예시 키가 채워져요.'],
        }),
        press('api-key-confirm', accounts({ sheet: 'filled' }), {
          says: ['‘확인’을 눌러 보세요', '키를 확인한 뒤 부계정이 등록돼요.'],
        }),
        look('account-added', accounts({ added: true }), {
          says: ['부계정이 등록됐어요', '등록한 계정을 누르면 메이플 ID 이름을 바꾸거나 API 키를 변경 · 삭제할 수 있어요.'],
        }),
      ],
    },
  ],
}

const isAppLayout = (layout: TutorialLayout): boolean => layout === 'app' || layout === 'tablet'

function labelOf(page: TutorialPage): string {
  return TUTORIAL_LIST.find((item) => item.page === page)!.label
}

/** 가이드를 볼지 묻는 첫 화면의 제목과 설명. */
export function tutorialIntroOf(page: TutorialPage, layout: TutorialLayout): TutorialIntro {
  const [text, webText] = INTROS[page]
  return { label: labelOf(page), text: isAppLayout(layout) ? text : (webText ?? text) }
}

/**
 * 보여 줄 동작. 단계를 펼쳐 한 줄로 잇고 그 배치에 없는 동작을 뺀 것이다.
 *
 * @example tutorialMovesOf('boss-manage', 'app')
 */
export function tutorialMovesOf(page: TutorialPage, layout: TutorialLayout): TutorialMove[] {
  const label = labelOf(page)
  return STEPS[page].flatMap(({ title, text, webText, actions }, step) =>
    actions.flatMap((action, index): Omit<TutorialMove, 'turn' | 'turns'>[] => {
      if (action.on?.includes(layout) === false) return []
      const [heading, body, webBody] = action.says ?? [title, text, webText]
      const wideBody = layout === 'wide' ? action.wideText : undefined
      return [
        {
          step: step + 1,
          action: index + 1,
          title: heading,
          text: isAppLayout(layout) ? body : (wideBody ?? webBody ?? body),
          anchor: action.anchor,
          advance: action.advance,
          scene: action.scene,
          isStart: action.isStart === true,
          label,
        },
      ]
    }).map((move, index, inStep) => ({ ...move, turn: index + 1, turns: inStep.length })),
  )
}
