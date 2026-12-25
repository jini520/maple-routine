/**
 * 튜토리얼의 단계 · 문구 · 동작. 앱과 웹이 같은 표를 쓴다.
 *
 * 한 단계가 제목과 설명 하나이고, 그 안의 동작마다 밝힐 곳과 그때의 데모 화면이 있다.
 */
import {
  appointments,
  bossManage,
  bossProfit,
  calculator,
  cashbook,
  inventory,
  partyTime,
  type DemoScene,
} from './demo/scenes'

/** 튜토리얼 하나가 서는 페이지 */
export type TutorialPage = 'boss-manage' | 'boss-profit' | 'calculator' | 'party-schedule' | 'hunt-income'

/** 더보기에서 골라 볼 수 있는 튜토리얼. 이름은 그 페이지에 적힌 이름이다 */
export const TUTORIAL_LIST: readonly { readonly page: TutorialPage; readonly label: string }[] = [
  { page: 'boss-manage', label: '보스 관리' },
  { page: 'boss-profit', label: '보스 수입' },
  { page: 'calculator', label: '주간 보스 수입 계산기' },
  { page: 'party-schedule', label: '파티 스케줄' },
  { page: 'hunt-income', label: '사냥 수입' },
]

/** 볼 사람을 따로 판정하는 단위. `party-setting` 은 보스 관리에서 인원을 정해 저장하는 것이고 두 페이지에 있다 */
export type TutorialTopic = 'party-size' | 'party-setting' | 'difficulty' | 'forecast' | 'weekly-time' | 'loot'

/** 버튼이 놓인 모양. 웹은 폭에 따라 `wide`(중간 폭도 든다)와 `narrow` 로 갈린다 */
export type TutorialLayout = 'app' | 'wide' | 'narrow'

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
  | 'boss-profit-manage'
  | 'boss-profit-total'
  | 'menu-back'
  | 'menu-utility'
  | 'menu-calculator'
  | 'menu-inventory'
  | 'calculator-menu'
  | 'calculator-import'
  | 'calculator-bosses'
  | 'calculator-character'
  | 'calculator-total'
  | 'party-add'
  | 'party-repeat'
  | 'party-weekly-time'
  | 'party-time-band'
  | 'party-boss-add'
  | 'party-boss-tile'
  | 'party-boss-confirm'
  | 'party-time-button'
  | 'party-time-row'
  | 'sheet-save'
  | 'hunt-fragment'
  | 'cashbook-add'
  | 'cashbook-income'
  | 'cashbook-loot-sale'
  | 'cashbook-sale-row'
  | 'loot-price'
  | 'input-card-confirm'
  | 'inventory-fragment'
  | 'inventory-sell'
  | 'inventory-sale-form'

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
}

interface ActionRow {
  anchor: TutorialAnchor
  advance: 'press' | 'look'
  scene: DemoScene
  /** 이 버튼이 있는 모양. 비우면 모두에 있다 */
  on?: readonly TutorialLayout[]
  /** 단계와 다른 주제 */
  topic?: TutorialTopic
  /** 이 주제를 함께 보여 주지 않으면 누르지 않고 밝히기만 한다 */
  pressWith?: TutorialTopic
}

interface StepRow {
  topic: TutorialTopic
  title: string
  text: string
  /** 버튼의 위치가 앱과 다른 웹의 설명 */
  webText?: string
  actions: readonly ActionRow[]
}

type ActionOptions = Pick<ActionRow, 'on' | 'topic' | 'pressWith'>

const press = (anchor: TutorialAnchor, scene: DemoScene, options: ActionOptions = {}): ActionRow => ({ anchor, advance: 'press', scene, ...options })
const look = (anchor: TutorialAnchor, scene: DemoScene, options: ActionOptions = {}): ActionRow => ({ anchor, advance: 'look', scene, ...options })

const APP_ONLY: ActionOptions = { on: ['app'] }
/** 웹의 중간 · 넓은 폭에서는 처음부터 보이는 것 */
const NOT_WIDE: ActionOptions = { on: ['app', 'narrow'] }

const SAVE_TITLE = '저장한 뒤부터 적용돼요'
const SAVE_TEXT = '이미 기록된 보스 수입의 인원은 바뀌지 않아요'
const SAVE_PARTY: readonly ActionRow[] = [
  press('boss-manage-save', bossManage({ partySize: 2, dirty: true })),
  look('boss-manage-row', bossManage({ partySize: 2 })),
]

const STEPS: Readonly<Record<TutorialPage, readonly StepRow[]>> = {
  'boss-manage': [
    {
      topic: 'party-setting',
      title: '파티 인원은 한 번만 정해요',
      text: '여기서 정한 인원이 매주 그대로 쓰여요',
      actions: [
        press('boss-manage-party', bossManage()),
        press('party-size-plus', bossManage({ modal: 1 })),
        press('party-size-apply', bossManage({ modal: 2 })),
      ],
    },
    {
      topic: 'difficulty',
      title: '난이도마다 따로 정해요',
      text: '잡은 난이도에 정해 둔 인원으로 계산해요. 다른 난이도로도 잡는다면 난이도를 바꿔 그 인원도 정해 주세요',
      actions: [
        press('boss-manage-difficulty', bossManage({ partySize: 2, dirty: true })),
        press('boss-manage-difficulty-other', bossManage({ partySize: 2, dirty: true, picking: true })),
        look('boss-manage-party', bossManage({ partySize: 2, dirty: true, difficulty: 'other' })),
      ],
    },
    { topic: 'party-setting', title: SAVE_TITLE, text: SAVE_TEXT, actions: SAVE_PARTY },
  ],
  'boss-profit': [
    {
      topic: 'party-size',
      title: '‘변경’은 이번 주만 바꿔요',
      text: '이번 주만 다른 인원으로 잡았을 때 써요',
      actions: [
        press('boss-profit-card', bossProfit({ open: false }), NOT_WIDE),
        press('boss-profit-change', bossProfit()),
        press('party-size-plus', bossProfit({ modal: 1 })),
        press('party-size-apply', bossProfit({ modal: 2 })),
        look('boss-profit-row', bossProfit({ partySize: 2 })),
      ],
    },
    {
      topic: 'party-size',
      title: '매주 쓰는 인원은 보스 관리에서',
      text: '보스 관리에서 한 번 정하면 매주 바꾸지 않아도 돼요',
      actions: [
        press('boss-profit-manage', bossProfit({ partySize: 2 }), { pressWith: 'party-setting' }),
        press('boss-manage-party', bossManage(), { topic: 'party-setting' }),
        press('party-size-plus', bossManage({ modal: 1 }), { topic: 'party-setting' }),
        press('party-size-apply', bossManage({ modal: 2 }), { topic: 'party-setting' }),
      ],
    },
    { topic: 'party-setting', title: SAVE_TITLE, text: SAVE_TEXT, actions: SAVE_PARTY },
    {
      topic: 'difficulty',
      title: '잡은 난이도로 기록해요',
      text: '잡기 전에는 게임에 등록한 난이도가 보여요. 다른 난이도로 잡으면 그 난이도의 가격과 인원으로 계산해요',
      actions: [
        look('boss-profit-uncleared', bossProfit({ partySize: 2 })),
        look('boss-profit-uncleared', bossProfit({ partySize: 2, otherCleared: true })),
      ],
    },
    {
      topic: 'forecast',
      title: '예상 수입은 계산기에서 봐요',
      text: '여기에는 이미 잡은 보스만 더해요. 유틸리티의 ‘주간 보스 수입 계산기’를 열어 주세요',
      actions: [
        look('boss-profit-total', bossProfit({ open: false, partySize: 2, otherCleared: true })),
        press('menu-back', bossProfit({ open: false, partySize: 2, otherCleared: true }), APP_ONLY),
        press('menu-utility', bossProfit({ open: false, partySize: 2, otherCleared: true, barRoot: true })),
        press('menu-calculator', { screen: 'utility' }),
        look('calculator-total', calculator()),
      ],
    },
  ],
  calculator: [
    {
      topic: 'forecast',
      title: '보스를 한 번에 가져와요',
      text: '보스 관리의 보스와 난이도, 인원이 그대로 채워져요',
      actions: [
        press('calculator-menu', calculator(), NOT_WIDE),
        press('calculator-import', calculator({ menu: true })),
        look('calculator-bosses', calculator({ filled: 1 })),
      ],
    },
    {
      topic: 'forecast',
      title: '캐릭터마다 가져와 주세요',
      text: '다른 캐릭터를 고르고 한 번 더 가져오면 합계에 더해져요',
      actions: [
        press('calculator-character', calculator({ filled: 1 })),
        press('calculator-menu', calculator({ filled: 1, second: true }), NOT_WIDE),
        press('calculator-import', calculator({ filled: 1, second: true, menu: true })),
        look('calculator-total', calculator({ filled: 2, second: true })),
      ],
    },
  ],
  'party-schedule': [
    {
      topic: 'weekly-time',
      title: '매주 시간이 달라지는 파티',
      text: '＋에서 ‘매주 반복’을 눌러 주세요',
      actions: [press('party-add', appointments()), press('party-repeat', appointments({ dial: true }))],
    },
    {
      topic: 'weekly-time',
      title: '‘매주 시간 정하기’를 켜요',
      text: '요일과 시간을 비워 두고 파티만 저장할 수 있어요',
      actions: [
        press('party-weekly-time', appointments({ sheet: {} })),
        look('party-time-band', appointments({ sheet: { eachWeek: true } })),
      ],
    },
    {
      topic: 'weekly-time',
      title: '보스를 넣고 저장해요',
      text: '저장하면 ＋ 위에 시간을 정하는 버튼이 생겨요',
      webText: '저장하면 ＋ 왼쪽에 ‘시간 미정’ 버튼이 생겨요',
      actions: [
        press('party-boss-add', appointments({ sheet: { eachWeek: true } })),
        press('party-boss-tile', appointments({ sheet: { eachWeek: true, step: 'bosses' } })),
        press('party-boss-confirm', appointments({ sheet: { eachWeek: true, step: 'bosses', picked: true } })),
        press('sheet-save', appointments({ sheet: { eachWeek: true, picked: true } })),
      ],
    },
    {
      topic: 'weekly-time',
      title: '매주 여기서 시간을 정해요',
      text: '파티를 누르고 그 주의 요일과 시간을 골라 주세요',
      actions: [
        press('party-time-button', appointments({ saved: true })),
        press('party-time-row', partyTime()),
        press('party-time-band', partyTime({ sheet: 'empty' })),
        press('sheet-save', partyTime({ sheet: 'filled' })),
        look('party-time-row', partyTime({ decided: true })),
      ],
    },
  ],
  'hunt-income': [
    {
      topic: 'loot',
      title: '가격을 비우면 보관돼요',
      text: '아직 팔지 않은 조각과 코어는 개수만 적어 주세요',
      actions: [
        look('hunt-fragment', cashbook({ hunted: false, sheet: 'hunt' })),
        press('sheet-save', cashbook({ hunted: false, sheet: 'hunt' })),
      ],
    },
    {
      topic: 'loot',
      title: '팔았을 때 정산해요',
      text: '＋ > 수입 > ‘사냥 전리품 판매’에서 판 개수와 가격을 적어 주세요',
      actions: [
        press('cashbook-add', cashbook()),
        press('cashbook-income', cashbook({ dial: true })),
        press('cashbook-loot-sale', cashbook({ sheet: 'category' })),
        press('loot-price', cashbook({ sheet: 'sale' })),
        press('input-card-confirm', cashbook({ sheet: 'sale', priceCard: true }), APP_ONLY),
        press('sheet-save', cashbook({ sheet: 'sale', priced: true })),
        look('cashbook-sale-row', cashbook({ sold: true })),
      ],
    },
    {
      topic: 'loot',
      title: '인벤토리에서도 정산해요',
      text: '보관한 조각이나 코어를 누르고 ‘판매’를 골라 주세요',
      actions: [
        press('menu-inventory', cashbook({ sold: true })),
        press('inventory-fragment', inventory()),
        press('inventory-sell', inventory({ menu: true })),
        look('inventory-sale-form', inventory({ sheet: true })),
      ],
    },
  ],
}

/** 그 페이지의 튜토리얼이 다루는 주제. */
export function tutorialTopicsOf(page: TutorialPage): TutorialTopic[] {
  return [...new Set(STEPS[page].flatMap((step) => step.actions.map((action) => action.topic ?? step.topic)))]
}

/**
 * 보여 줄 동작. 단계를 펼쳐 한 줄로 이은 것이다.
 *
 * @param topics 볼 사람으로 판정한 주제
 */
export function tutorialMovesOf(page: TutorialPage, topics: readonly TutorialTopic[], layout: TutorialLayout): TutorialMove[] {
  return STEPS[page].flatMap(({ topic, title, text, webText, actions }, step) =>
    actions.flatMap((action, index): TutorialMove[] => {
      if (!topics.includes(action.topic ?? topic) || action.on?.includes(layout) === false) return []
      const pointsOnly = action.pressWith !== undefined && !topics.includes(action.pressWith)
      return [
        {
          step: step + 1,
          action: index + 1,
          title,
          text: layout === 'app' ? text : (webText ?? text),
          anchor: action.anchor,
          advance: pointsOnly ? 'look' : action.advance,
          scene: action.scene,
        },
      ]
    }),
  )
}
