/**
 * 튜토리얼이 가리키는 곳과 문구. 앱과 웹이 같은 표를 쓴다.
 */

/** 튜토리얼 하나가 서는 페이지. `party-time` 은 파티를 저장해 시간을 정하는 버튼이 생긴 파티 스케줄이다 */
export type TutorialPage = 'boss-manage' | 'boss-profit' | 'calculator' | 'party-schedule' | 'party-time' | 'hunt-income'

/** 볼 사람을 따로 판정하는 단위 */
export type TutorialTopic = 'party-size' | 'difficulty' | 'forecast' | 'weekly-time' | 'loot'

/** 가리키는 곳의 이름. 화면이 이 이름으로 버튼이나 줄을 등록한다 */
export type TutorialAnchor =
  | 'boss-manage-party'
  | 'boss-manage-difficulty'
  | 'boss-manage-save'
  | 'boss-profit-card'
  | 'boss-profit-change'
  | 'boss-profit-manage'
  | 'boss-profit-difficulty'
  | 'boss-profit-total'
  | 'calculator-menu'
  | 'calculator-import'
  | 'calculator-characters'
  | 'party-add'
  | 'party-repeat'
  | 'party-weekly-time'
  | 'party-bosses'
  | 'party-time-button'
  | 'hunt-fragment-price'

export interface TutorialStep {
  /** 그 페이지의 몇 번째 단계인가. 빠진 단계가 있어도 바뀌지 않는다 */
  number: number
  anchor: TutorialAnchor
  title: string
  text: string
  /** 버튼의 위치가 앱과 다른 웹의 설명 */
  webText?: string
  /** `press` 는 가리킨 버튼을 직접 눌러야, `next` 는 말풍선의 `다음` 을 눌러야 넘어간다 */
  advance: 'press' | 'next'
}

interface StepRow extends Omit<TutorialStep, 'number'> {
  /** 이 가운데 하나라도 볼 사람이면 보여 준다 */
  topics: readonly TutorialTopic[]
}

const PARTY: readonly TutorialTopic[] = ['party-size']
const DIFFICULTY: readonly TutorialTopic[] = ['difficulty']
const PARTY_OR_DIFFICULTY: readonly TutorialTopic[] = ['party-size', 'difficulty']
const FORECAST: readonly TutorialTopic[] = ['forecast']
const WEEKLY_TIME: readonly TutorialTopic[] = ['weekly-time']
const LOOT: readonly TutorialTopic[] = ['loot']

const STEPS: Readonly<Record<TutorialPage, readonly StepRow[]>> = {
  'boss-manage': [
    {
      anchor: 'boss-manage-party',
      topics: PARTY,
      title: '파티 인원은 한 번만 정해요',
      text: '여기서 정한 인원이 매주 그대로 쓰여요',
      advance: 'next',
    },
    {
      anchor: 'boss-manage-difficulty',
      topics: DIFFICULTY,
      title: '난이도마다 따로 정해요',
      text: '잡은 난이도에 정해 둔 인원으로 계산해요. 다른 난이도로도 잡는다면 난이도를 바꿔 그 인원도 정해 주세요',
      advance: 'next',
    },
    {
      anchor: 'boss-manage-save',
      topics: PARTY_OR_DIFFICULTY,
      title: '저장한 뒤부터 적용돼요',
      text: '이미 기록된 보스 수입의 인원은 바뀌지 않아요',
      advance: 'next',
    },
  ],
  'boss-profit': [
    {
      anchor: 'boss-profit-card',
      topics: PARTY_OR_DIFFICULTY,
      title: '캐릭터 카드 펼치기',
      text: '카드를 누르면 이번 주 보스가 보여요',
      advance: 'press',
    },
    {
      anchor: 'boss-profit-change',
      topics: PARTY,
      title: '‘변경’은 이번 주만 바꿔요',
      text: '이번 주만 다른 인원으로 잡았을 때 써요',
      advance: 'next',
    },
    {
      anchor: 'boss-profit-manage',
      topics: PARTY,
      title: '매주 쓰는 인원은 보스 관리에서',
      text: '보스 관리에서 한 번 정하면 매주 바꾸지 않아도 돼요',
      advance: 'next',
    },
    {
      anchor: 'boss-profit-difficulty',
      topics: DIFFICULTY,
      title: '잡은 난이도로 기록해요',
      text: '잡기 전에는 게임에 등록한 난이도가 보여요. 다른 난이도로 잡으면 그 난이도의 가격과 인원으로 계산해요',
      advance: 'next',
    },
    {
      anchor: 'boss-profit-total',
      topics: FORECAST,
      title: '예상 수입은 계산기에서 봐요',
      text: '여기에는 이미 잡은 보스만 더해요. 유틸리티의 ‘주간 보스 수입 계산기’를 열어 주세요',
      advance: 'next',
    },
  ],
  calculator: [
    {
      anchor: 'calculator-menu',
      topics: FORECAST,
      title: '보스를 한 번에 가져와요',
      text: '‘⋯’을 눌러 주세요',
      advance: 'press',
    },
    {
      anchor: 'calculator-import',
      topics: FORECAST,
      title: '보스를 한 번에 가져와요',
      text: '보스 관리의 보스와 난이도, 인원이 그대로 채워져요',
      advance: 'press',
    },
    {
      anchor: 'calculator-characters',
      topics: FORECAST,
      title: '캐릭터마다 가져와 주세요',
      text: '다른 캐릭터를 고르고 한 번 더 가져오면 합계에 더해져요',
      advance: 'next',
    },
  ],
  'party-schedule': [
    {
      anchor: 'party-add',
      topics: WEEKLY_TIME,
      title: '매주 시간이 달라지는 파티',
      text: '＋를 눌러 주세요',
      advance: 'press',
    },
    {
      anchor: 'party-repeat',
      topics: WEEKLY_TIME,
      title: '매주 시간이 달라지는 파티',
      text: '‘매주 반복’을 눌러 주세요',
      advance: 'press',
    },
    {
      anchor: 'party-weekly-time',
      topics: WEEKLY_TIME,
      title: '‘매주 시간 정하기’를 켜요',
      text: '요일과 시간을 비워 두고 파티만 저장할 수 있어요',
      advance: 'press',
    },
    {
      anchor: 'party-bosses',
      topics: WEEKLY_TIME,
      title: '보스를 넣고 저장해요',
      text: '저장하면 ＋ 위에 시간을 정하는 버튼이 생겨요',
      webText: '저장하면 ＋ 왼쪽에 ‘시간 미정’ 버튼이 생겨요',
      advance: 'next',
    },
  ],
  'party-time': [
    {
      anchor: 'party-time-button',
      topics: WEEKLY_TIME,
      title: '매주 여기서 시간을 정해요',
      text: '파티를 누르고 그 주의 요일과 시간을 골라 주세요',
      advance: 'next',
    },
  ],
  'hunt-income': [
    {
      anchor: 'hunt-fragment-price',
      topics: LOOT,
      title: '가격을 비우면 보관돼요',
      text: '아직 팔지 않은 조각과 코어는 개수만 적어 주세요',
      advance: 'next',
    },
    {
      anchor: 'hunt-fragment-price',
      topics: LOOT,
      title: '팔았을 때 정산해요',
      text: '＋ > 수입 > ‘사냥 전리품 판매’에서 판 개수와 가격을 적어 주세요',
      advance: 'next',
    },
    {
      anchor: 'hunt-fragment-price',
      topics: LOOT,
      title: '인벤토리에서도 정산해요',
      text: '보관한 조각이나 코어를 누르고 ‘판매’를 골라 주세요',
      advance: 'next',
    },
  ],
}

/** 그 페이지의 튜토리얼이 다루는 주제. */
export function tutorialTopicsOf(page: TutorialPage): TutorialTopic[] {
  return [...new Set(STEPS[page].flatMap((step) => step.topics))]
}

/**
 * 보여 줄 단계.
 *
 * @param topics 볼 사람으로 판정한 주제
 * @param omit 이 화면에 필요 없는 단계의 가리키는 곳. 웹의 넓은 폭은 보스 줄이 처음부터 보여 카드를 펼칠 일이 없다
 */
export function tutorialStepsOf(
  page: TutorialPage,
  topics: readonly TutorialTopic[],
  omit: readonly TutorialAnchor[],
): TutorialStep[] {
  return STEPS[page].flatMap(({ topics: mine, ...step }, index) =>
    mine.some((topic) => topics.includes(topic)) && !omit.includes(step.anchor) ? [{ ...step, number: index + 1 }] : [],
  )
}
