// 캐릭터 그룹 계산. 두 `null` 을 가르는 케이스를 함께 본다.
//
// 이 파일이 지키는 것은 계산이지 화면이 아니다. "값을 안 매긴 드롭은 합에 안 들어간다"와
// "금액을 모르는 행의 0은 합산 편의값이지 표시값이 아니다"가 서로 다른 층이라는 사실이 여기서
// 시작해 `ItemRevenuePopover`·`BossProfitBossRow` 테스트로 이어진다.
import { dropRowKey } from '@maple-routine/core/features/boss-profit/store'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/store'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import itemsData from '@maple-routine/core/__fixtures__/game-data/items.json'

import {
  buildCharacterGroups,
  collectAllValuableDrops,
  collectGroupDrops,
  collectGroupValuableDrops,
  collectPayableDrops,
  collectRevenueDrops,
  crystalLimitLines,
  groupTotalMeso,
  monthlyCrystalMesoOf,
  sumPayout,
  summarizeWorldCrystals,
} from '@maple-routine/core/features/boss-profit/character-groups'
import type { CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { 다른주간보스, PERIOD, 월간보스, 보스행, 주간보스, 주차소계 } from './harness'

function group(rows: BossProfitRow[]): CharacterGroup {
  return { ocid: 'ocid-1', characterName: '지내우시', imageUrl: null, bossRows: rows, weeklySubtotals: [] }
}

const priced: RecordedDrop[] = [
  { dropRecordId: null,
    category: 'equipment',
    itemKey: 'loose_control_machine_mark',
    itemName: '루즈 컨트롤 머신 마크',
    quantity: 1,
    priceState: 'entered',
    priceMeso: 15_000_000_000,
    priceShare: 3,
  },
]

describe('groupTotalMeso: 아이템 수익 합산', () => {
  it('보스 행 결정석 합에 그 행의 드롭 수익을 더한다', () => {
    const drops = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: priced }

    expect(groupTotalMeso(group([보스행()]), drops)).toBe(6_800_000_000 + 5_000_000_000)
  })

  it('다른 행의 드롭은 세지 않는다. 키가 (ocid, boss, difficulty, periodKey) 다', () => {
    const drops = { [dropRowKey('ocid-1', 다른주간보스, 'chaos', PERIOD)]: priced }

    expect(groupTotalMeso(group([보스행()]), drops)).toBe(6_800_000_000)
  })

  it('스킵·미입력은 더하지 않는다', () => {
    const drops = {
      [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [
        { dropRecordId: null, category: 'equipment' as const, itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링', quantity: 1 },
        { dropRecordId: null, category: 'equipment' as const, itemKey: 'giant_terror', itemName: '거대한 공포', quantity: 1, priceState: 'excluded' as const },
      ],
    }

    expect(groupTotalMeso(group([보스행()]), drops)).toBe(6_800_000_000)
  })
})

// 미완료 행에도 드롭을 적을 수 있다(처치 직후 `complete_flag` 갱신 전에 적으라고 열어 둔 자리다).
// 그런데 그 행은 금액 자리에 `미완료` 배지를 세워 돈을 아예 안 그린다. 합만 그것을 더하면 **카드
// 어디에도 없는 돈이 총액에 선다**(사용자 보고).
const 고가드롭: RecordedDrop = {
  dropRecordId: null,
  category: 'equipment',
  itemKey: itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key,
  itemName: itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key,
  quantity: 1,
}

describe('미완료 행의 드롭은 돈으로 안 센다', () => {
  const 미완료 = 보스행({ isComplete: false, payoutMeso: null, defeatedOn: null })
  const 미완료드롭 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: priced }

  it('미완료 행의 드롭은 합에 안 든다', () => {
    expect(groupTotalMeso(group([미완료]), 미완료드롭)).toBe(0)
  })

  it('완료로 바뀌면 같은 기록이 그대로 금액에 들어온다', () => {
    expect(groupTotalMeso(group([보스행()]), 미완료드롭)).toBe(6_800_000_000 + 5_000_000_000)
  })

  it('한 그룹에 섞여 있으면 완료된 행의 것만 더한다', () => {
    const drops = {
      [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: priced,
      [dropRowKey('ocid-1', 다른주간보스, 'chaos', PERIOD)]: priced,
    }
    const 완료 = 보스행({ bossKey: 다른주간보스, difficulty: 'chaos', payoutMeso: 1_000_000_000 })

    expect(groupTotalMeso(group([미완료, 완료]), drops)).toBe(1_000_000_000 + 5_000_000_000)
  })

  it('`collectPayableDrops` 는 미완료 행의 드롭을 빼고 모은다', () => {
    expect(collectPayableDrops(group([미완료]), 미완료드롭)).toEqual([])
    expect(collectPayableDrops(group([보스행()]), 미완료드롭)).toEqual(priced)
  })

  // 기록이 있는가 를 묻는 자리(today 의 `hasRecords`)가 이것을 쓴다. 적은 것을 못 찾게 되면 안 된다.
  it('`collectGroupDrops` 는 안 가른다. 기록 전부를 그대로 낸다', () => {
    expect(collectGroupDrops(group([미완료]), 미완료드롭)).toEqual(priced)
  })

  // 카드 겉면(골드 링·글로우·우상단 배지)이 이것을 본다. 미완료 행이 금액 자리에 `미완료` 를
  // 세우는데 같은 드롭이 카드를 두르면, 카드가 펼쳐 봐도 없는 것을 겉면에서 주장한다.
  it('미완료 행의 고가 드롭은 카드 겉면을 못 만든다', () => {
    const 고가 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [고가드롭] }

    expect(collectGroupValuableDrops(group([미완료]), 고가)).toEqual([])
    expect(collectAllValuableDrops([group([미완료])], 고가)).toEqual([])
  })

  it('완료된 행의 고가 드롭은 그대로 선다', () => {
    const 고가 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [고가드롭] }

    expect(collectGroupValuableDrops(group([보스행()]), 고가)).toEqual([고가드롭])
  })
})

// 드롭 가격의 "미입력 ≠ 0원"과 **다른 `null`** 이다. 여기 0은 합산 편의값이고, 그 행의 화면에는
// 금액 대신 `미완료`·`가격 미확정` 배지가 선다(`BossProfitBossRow` 테스트가 그쪽을 지킨다).
describe('sumPayout: 금액을 모르는 행', () => {
  it('미완료 placeholder 와 가격 미확정 행은 0으로 접힌다', () => {
    const rows = [
      보스행({ isComplete: false, payoutMeso: null }),
      보스행({ bossKey: 다른주간보스, priceMeso: null, payoutMeso: null }),
    ]

    expect(sumPayout(rows)).toBe(0)
  })

  it('그 행들이 섞여 있어도 아는 금액은 온전히 더한다', () => {
    const rows = [보스행(), 보스행({ bossKey: 다른주간보스, payoutMeso: null })]

    expect(sumPayout(rows)).toBe(6_800_000_000)
  })
})

// 월간 탭의 카드 금액은 **월간 보스 줄 + 주차별 합계**다(사용자 선택). 화면에 보이는 줄을 더하면
// 카드가 되어야 한다. 월간 보스 줄이 열람용으로 보이게 된 뒤로는 소계가 그 돈을 품으면 줄들의
// 합이 카드보다 커진다.
describe('월간 탭의 금액은 월간 보스 줄 + 주차 소계다', () => {
  it('주차 소계에 보스 행을 더한다', () => {
    const 월간행 = 보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', payoutMeso: 9_000_000_000 })
    const 소계 = 주차소계({ totalMeso: 20_000_000_000 })

    expect(groupTotalMeso({ ...group([월간행]), weeklySubtotals: [소계] }, {})).toBe(29_000_000_000)
  })

  it('그 행에 붙은 드롭도 함께 더한다', () => {
    const 월간행 = 보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', payoutMeso: 0 })
    const drops = {
      [dropRowKey(월간행.ocid, 월간행.bossKey, 월간행.difficulty, 월간행.periodKey)]: [
        { dropRecordId: null, category: 'equipment' as const, itemKey: null, itemName: '반지', quantity: 1, priceState: 'entered' as const, priceMeso: 5_000_000_000, priceShare: 1 },
      ],
    }

    expect(
      groupTotalMeso({ ...group([월간행]), weeklySubtotals: [주차소계({ totalMeso: 1_000 })] }, drops),
    ).toBe(5_000_001_000)
  })

  // 미완료 행은 카드 겉면에 아무것도 못 만든다. 주간 탭과 같은 규칙이다.
  it('미완료 월간 행은 안 더한다', () => {
    const 미완료 = 보스행({
      bossKey: 월간보스,
      cycle: 'monthly',
      periodKey: '2026-08',
      isComplete: false,
      partySize: null,
      payoutMeso: 0,
    })

    expect(
      groupTotalMeso({ ...group([미완료]), weeklySubtotals: [주차소계({ totalMeso: 1_000 })] }, {}),
    ).toBe(1_000)
  })
})

// 수익 내역 상자의 목록과 아이템 줄이 읽는 드롭. 카드 금액과 같은 원천이어야 셋이 맞는다. 월간 보스
// 드롭은 보스 행에도 남고 그 보스가 선 주차 소계로도 옮겨 담기므로, 둘을 합치면 두 번 센다.
describe('collectRevenueDrops: 상자가 읽는 드롭은 카드 금액과 같은 원천이다', () => {
  const 반지 = (priceMeso: number): RecordedDrop => ({ dropRecordId: null,
    category: 'equipment',
    itemKey: null,
    itemName: '반지',
    quantity: 1,
    priceState: 'entered',
    priceMeso,
    priceShare: 1,
  })

  it('주차 소계가 없으면(주간 탭) 완료된 보스 행의 드롭이다', () => {
    const drops = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: priced }

    expect(collectRevenueDrops(group([보스행()]), drops)).toEqual(priced)
  })

  it('주차 소계가 있으면(월간 탭) 소계의 드롭에 월간 보스 행의 드롭을 더한다', () => {
    const 월간행 = 보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', payoutMeso: 0 })
    const 월간드롭 = 반지(5_000_000_000)
    const 주간드롭 = 반지(1_000_000)
    const drops = { [dropRowKey(월간행.ocid, 월간행.bossKey, 월간행.difficulty, 월간행.periodKey)]: [월간드롭] }
    // 소계는 이제 월간 보스 드롭을 안 담는다. 담으면 상자가 그것을 두 번 센다.
    const weeklySubtotals = [주차소계({ periodKey: '2026-08-06', drops: [주간드롭] })]

    expect(collectRevenueDrops({ ...group([월간행]), weeklySubtotals }, drops)).toEqual([주간드롭, 월간드롭])
  })
})

// 주간 탭의 행에는 그 주에 선 월간 보스가 들어 있다. 주간 90 한도와 월간 결정석 수는 한도가 갈리는
// 별개 값이라, 월드마다 따로 세되 서로 섞이면 안 된다.
describe('summarizeWorldCrystals: 주간 몫과 월간 몫', () => {
  const 월간행 = (overrides: Partial<BossProfitRow> = {}): BossProfitRow =>
    보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', ...overrides })

  it('월간 보스를 잡아도 주간 몫의 분자는 그대로다', () => {
    const summaries = summarizeWorldCrystals([group([보스행({ world: '스카니아', worldKey: 'scania' }), 월간행({ world: '스카니아', worldKey: 'scania' })])])

    expect(summaries).toEqual([{ accountId: null, world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 1 }])
  })

  it('월간 수도 행의 월드로 가른다', () => {
    const summaries = summarizeWorldCrystals([
      group([보스행({ world: '스카니아', worldKey: 'scania' })]),
      {
        ...group([보스행({ ocid: 'ocid-2', world: '루나', worldKey: 'luna' }), 월간행({ ocid: 'ocid-2', world: '루나', worldKey: 'luna' })]),
        ocid: 'ocid-2',
      },
    ])

    expect(summaries).toEqual([
      { accountId: null, world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 0 },
      { accountId: null, world: '루나', worldKey: 'luna', cleared: 1, monthlyCleared: 1 },
    ])
  })

  it('안 잡은 월간 보스는 월간 수에 안 든다', () => {
    const summaries = summarizeWorldCrystals([group([보스행({ world: '스카니아', worldKey: 'scania' }), 월간행({ world: '스카니아', worldKey: 'scania', isComplete: false })])])

    expect(summaries).toEqual([{ accountId: null, world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 0 }])
  })

  it('월간 수는 캐릭터마다 보스명 하나로 센다', () => {
    const summaries = summarizeWorldCrystals([
      group([
        보스행({ world: '스카니아', worldKey: 'scania' }),
        월간행({ world: '스카니아', worldKey: 'scania', difficulty: 'normal' }),
        월간행({ world: '스카니아', worldKey: 'scania', difficulty: 'hard' }),
      ]),
    ])

    expect(summaries).toEqual([{ accountId: null, world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 1 }])
  })

  // 팔지 않은 결정석이라 판 수에 안 든다. 그래서 판 수는 한도를 넘지 않는다.
  it('`제외` 와 한도를 넘긴 처치는 판 수에서, `제외` 인 월간 보스는 월간 수에서 빠진다', () => {
    const summaries = summarizeWorldCrystals([
      group([
        보스행({ world: '스카니아', worldKey: 'scania' }),
        보스행({ bossKey: 다른주간보스, world: '스카니아', worldKey: 'scania', crystalExcluded: true }),
        보스행({ bossKey: 'lucid', world: '스카니아', worldKey: 'scania', overCrystalLimit: true }),
        월간행({ world: '스카니아', worldKey: 'scania', crystalExcluded: true }),
      ]),
    ])

    expect(summaries).toEqual([{ accountId: null, world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 0 }])
  })
})

// 같은 월드라도 메이플 ID 가 다르면 한도가 따로다. 메이플 ID 를 모르는 캐릭터는 어느 한도에도 안 든다.
describe('summarizeWorldCrystals: 메이플 ID 를 넘기면 메이플 ID 와 월드마다 센다', () => {
  it('같은 월드도 메이플 ID 가 다르면 따로 세고, 메이플 ID 를 모르는 캐릭터는 뺀다', () => {
    const summaries = summarizeWorldCrystals(
      [
        group([보스행({ world: '스카니아', worldKey: 'scania' })]),
        { ...group([보스행({ ocid: 'ocid-2', world: '스카니아', worldKey: 'scania' })]), ocid: 'ocid-2' },
        { ...group([보스행({ ocid: 'ocid-3', world: '스카니아', worldKey: 'scania' })]), ocid: 'ocid-3' },
      ],
      undefined,
      { [보스행().ocid]: 'maple-main', 'ocid-2': 'maple-sub' },
    )

    expect(summaries).toEqual([
      { accountId: 'maple-main', world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 0 },
      { accountId: 'maple-sub', world: '스카니아', worldKey: 'scania', cleared: 1, monthlyCleared: 0 },
    ])
  })
})

// 한도를 세는 단위는 월드 이름 글자가 아니라 월드 key 다.
describe('summarizeWorldCrystals: 월드 key 로 가른다', () => {
  it('적어 둔 이름의 띄어쓰기가 달라도 월드 key 가 같으면 한 한도로 세고, 보이는 이름은 월드 표 이름이다', () => {
    const summaries = summarizeWorldCrystals([
      group([보스행({ world: '챌린저스 2', worldKey: 'challengers_2' })]),
      { ...group([보스행({ ocid: 'ocid-2', world: '챌린저스2', worldKey: 'challengers_2' })]), ocid: 'ocid-2' },
    ])

    expect(summaries).toEqual([{ accountId: null, world: '챌린저스2', worldKey: 'challengers_2', cleared: 2, monthlyCleared: 0 }])
  })

  // 챌린저스 넷은 엠블럼만 같이 쓰고 판매 한도는 월드마다 따로다(사용자 결정).
  it('챌린저스와 챌린저스2 는 다른 한도다', () => {
    const summaries = summarizeWorldCrystals([
      group([보스행({ world: '챌린저스', worldKey: 'challengers' })]),
      { ...group([보스행({ ocid: 'ocid-2', world: '챌린저스2', worldKey: 'challengers_2' })]), ocid: 'ocid-2' },
    ])

    expect(summaries.map((summary) => summary.worldKey)).toEqual(['challengers', 'challengers_2'])
  })

  it('월드 이름이 있어도 월드 key 가 없는 행은 어느 한도에도 안 든다', () => {
    expect(summarizeWorldCrystals([group([보스행({ world: '스카니아', worldKey: null })])])).toEqual([])
  })
})

// 게임이 2026-11-19 주부터 한도를 메이플 ID 마다 센다. 챌린저스 월드만 따로다(사용자 확인 2026-11-12).
// 그 전 주는 그 주의 규칙(월드마다)대로 센다. 지금 규칙으로 세면 지난 주가 한도를 넘긴 것으로 보인다.
describe('crystalLimitLines: 한도 줄', () => {
  const 새규칙주 = '2026-11-19'
  const 옛규칙주 = '2026-11-12'
  const 캐릭터 = (ocid: string, rows: BossProfitRow[]): CharacterGroup => ({ ...group(rows), ocid })
  const 한메이플ID = (groups: CharacterGroup[]) =>
    summarizeWorldCrystals(groups, undefined, Object.fromEntries(groups.map((one) => [one.ocid, 'maple-main'])))
  const 네월드 = () =>
    한메이플ID([
      캐릭터('ocid-2', [보스행({ ocid: 'ocid-2', world: '챌린저스2', worldKey: 'challengers_2' })]),
      캐릭터('ocid-1', [보스행({ world: '스카니아', worldKey: 'scania' })]),
      캐릭터('ocid-3', [
        보스행({ ocid: 'ocid-3', world: '루나', worldKey: 'luna' }),
        보스행({ ocid: 'ocid-3', bossKey: 다른주간보스, world: '루나', worldKey: 'luna' }),
      ]),
      캐릭터('ocid-4', [보스행({ ocid: 'ocid-4', world: '스페셜', worldKey: 'special' })]),
    ])
  const 요약 = (lines: ReturnType<typeof crystalLimitLines>) =>
    lines.map((line) => ({ accountId: line.accountId, key: line.key, name: line.name, cleared: line.cleared }))

  // 일반 월드 줄이 먼저다. 처치 순서로 차례를 정하면 2칸 위젯의 링이 주마다 다른 줄을 그린다.
  it('11-19 주부터 챌린저스가 아닌 월드(이벤트 월드 포함)를 한 줄로 합치고, 챌린저스 월드는 따로 센다', () => {
    expect(요약(crystalLimitLines(네월드(), 새규칙주))).toEqual([
      { accountId: 'maple-main', key: 'general', name: '일반 월드', cleared: 4 },
      { accountId: 'maple-main', key: 'challengers_2', name: '챌린저스', cleared: 1 },
    ])
  })

  it('한도 줄은 그 줄에 든 월드를 함께 든다. 팝오버가 월드마다 판 수를 적는다', () => {
    const [일반] = crystalLimitLines(네월드(), 새규칙주)

    expect(일반?.worlds.map((world) => [world.worldKey, world.cleared])).toEqual([
      ['scania', 1],
      ['luna', 2],
      ['special', 1],
    ])
  })

  it('그 전 주는 월드마다 한 줄이고 줄 이름은 월드 이름이다', () => {
    expect(요약(crystalLimitLines(네월드(), 옛규칙주))).toEqual([
      { accountId: 'maple-main', key: 'challengers_2', name: '챌린저스2', cleared: 1 },
      { accountId: 'maple-main', key: 'scania', name: '스카니아', cleared: 1 },
      { accountId: 'maple-main', key: 'luna', name: '루나', cleared: 2 },
      { accountId: 'maple-main', key: 'special', name: '스페셜', cleared: 1 },
    ])
  })

  it('메이플 ID 가 다르면 같은 일반 월드라도 줄이 따로다', () => {
    const summaries = summarizeWorldCrystals(
      [
        group([보스행({ world: '스카니아', worldKey: 'scania' })]),
        캐릭터('ocid-2', [보스행({ ocid: 'ocid-2', world: '루나', worldKey: 'luna' })]),
      ],
      undefined,
      { [보스행().ocid]: 'maple-main', 'ocid-2': 'maple-sub' },
    )

    expect(요약(crystalLimitLines(summaries, 새규칙주))).toEqual([
      { accountId: 'maple-main', key: 'general', name: '일반 월드', cleared: 1 },
      { accountId: 'maple-sub', key: 'general', name: '일반 월드', cleared: 1 },
    ])
  })
})

// 이전으로 남겨진 ocid 는 동기화가 안 돌고 이번 주 기록도 없어 행이 0개다. 행에서만 카드를
// 만들면 그 캐릭터가 화면에서 통째로 사라져, 빠진 것 과 0원인 것 이 같아진다.
describe('buildCharacterGroups 의 조회 불가 카드', () => {
  const 조회불가 = { ocid: 'stranded', characterName: '지내우시', imageUrl: null }

  it('행이 없어도 카드를 세운다', () => {
    const groups = buildCharacterGroups([], [], [조회불가])

    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ ocid: 'stranded', characterName: '지내우시', bossRows: [] })
  })

  it('이미 행이 있는 캐릭터는 두 번 안 만든다', () => {
    const groups = buildCharacterGroups([보스행()], [], [
      { ocid: 보스행().ocid, characterName: '아무개', imageUrl: null },
    ])

    expect(groups).toHaveLength(1)
    expect(groups[0].bossRows).toHaveLength(1)
  })

  // 행이 있는 카드가 먼저 서야 화면 순서가 지금과 안 갈린다. 순서는 `orderByTracked` 가 다시
  // 세우지만, 그 함수는 추적 목록에 없는 캐릭터의 차례를 이 배열 순서로 둔다.
  it('행에서 만든 카드 뒤에 붙는다', () => {
    const groups = buildCharacterGroups([보스행()], [], [조회불가])

    expect(groups.map((group) => group.ocid)).toEqual([보스행().ocid, 'stranded'])
  })

})

// 주간 탭의 행에는 그 주에 선 월간 보스가 섞여 있고, 월간 탭의 그룹은 주차 소계(주간 결정석)와
// 월간 보스 행을 함께 든다. 수익 내역 상자의 결정석 줄이 그 둘을 한 숫자로 말하고 있었다.
describe('monthlyCrystalMesoOf: 결정석에서 월간 몫만', () => {
  it('월간 보스 행의 결정석만 센다', () => {
    const rows = [보스행(), 보스행({ bossKey: 월간보스, cycle: 'monthly', payoutMeso: 2_000_000_000 })]

    expect(monthlyCrystalMesoOf(group(rows))).toBe(2_000_000_000)
  })

  it('월간 보스가 없으면 0 이다. 그 값이 상자에서 한 줄짜리 결정석을 부른다', () => {
    expect(monthlyCrystalMesoOf(group([보스행()]))).toBe(0)
  })

  // 금액을 모르는 행(미완료 · 가격 미확정)의 `null` 은 `sumPayout` 과 같은 규칙으로 0 이다.
  // 여기서 달리 접으면 주간 몫(총합 빼기 이 값)이 그만큼 틀어진다.
  it('금액이 null 인 월간 행은 0 으로 센다', () => {
    const rows = [보스행({ bossKey: 월간보스, cycle: 'monthly', payoutMeso: null, isComplete: false })]

    expect(monthlyCrystalMesoOf(group(rows))).toBe(0)
  })

  // 월간 탭 그룹. 주차 소계에 든 주간 결정석은 행이 아니라 소계에 있어 이 함수가 안 본다.
  it('주차 소계는 안 본다. 소계의 몫은 주간 결정석이다', () => {
    const 월간탭그룹: CharacterGroup = {
      ...group([보스행({ bossKey: 월간보스, cycle: 'monthly', payoutMeso: 2_000_000_000 })]),
      weeklySubtotals: [주차소계({ totalMeso: 9_000_000_000 })],
    }

    expect(monthlyCrystalMesoOf(월간탭그룹)).toBe(2_000_000_000)
  })
})
