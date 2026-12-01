// 총 수익 헤드라인 옆 결정석 칩.
import { act, fireEvent, within } from '@testing-library/react-native'

import { WEEKLY_CRYSTAL_SALE_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/store'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { CrystalSummaryChip } from '../HeadlineChips'
import type { CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { 다른주간보스, 보스행, 월간보스 } from './harness'

function group(rows: BossProfitRow[]): CharacterGroup {
  return {
    ocid: rows[0].ocid,
    characterName: rows[0].characterName,
    imageUrl: null,
    bossRows: rows,
    weeklySubtotals: [],
  }
}

// 이 파일의 주간 탭 케이스는 따로 적지 않으면 한도를 월드마다 세던 2026-11-19 전 주를 연다.
const 옛규칙주 = '2026-11-12'

describe('CrystalSummaryChip', () => {
  const 월간행 = (overrides: Partial<BossProfitRow> = {}): BossProfitRow =>
    보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-07', ...overrides })

  it('월드를 아는 캐릭터가 없으면 아예 그리지 않는다. 대비할 한도가 없다', async () => {
    // 프로바이더는 남으므로 트리 전체가 아니라 **칩이 없는 것**을 본다.
    const { queryByLabelText } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={[group([보스행(), 월간행()])]} />)

    expect(queryByLabelText(/결정석/)).toBeNull()
  })

  it('단일 월드는 펼칠 것이 없어 버튼이 아니다', async () => {
    const { getByLabelText, queryByLabelText } = await renderOverlay(
      <CrystalSummaryChip weekKey={옛규칙주} groups={[group([보스행({ world: '스카니아', worldKey: 'scania' })])]} />,
    )

    expect(getByLabelText(`주간 결정석 판매 1개, 월간 결정석 0개`)).toBeTruthy()
    expect(queryByLabelText('월드별 결정석 판매 현황 닫기')).toBeNull()
  })

  // 한 칩에 두 몫을 싣는다. 월간 보스를 안 잡은 주에도 월간 몫은 `0개` 로 선다(사용자 지정).
  it('칩 하나가 주간 몫과 월간 몫을 함께 읽힌다', async () => {
    const { getByLabelText } = await renderOverlay(
      <CrystalSummaryChip weekKey={옛규칙주} groups={[group([보스행({ world: '스카니아', worldKey: 'scania' }), 월간행({ world: '스카니아', worldKey: 'scania' })])]} />,
    )

    // 월간 보스를 잡은 주에도 주간 몫의 분자는 그대로다. 월간 결정석은 90 한도 밖이다.
    expect(getByLabelText(`주간 결정석 판매 1개, 월간 결정석 1개`)).toBeTruthy()
  })

  // 한도는 줄마다 따로라 칸에는 판 수의 합만 적는다. 분모를 줄 수만큼 키우면 어느 줄의 한도도 아닌 큰 수가 된다(사용자 선택).
  it('한도 줄이 둘이면 판 수의 합만 적고 눌러 분해를 펼칠 수 있다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' })]),
      group([보스행({ ocid: 'ocid-2', bossKey: 다른주간보스, world: '루나', worldKey: 'luna' })]),
    ]
    const { getByLabelText, queryByTestId, getByTestId } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} />)

    const chip = getByLabelText(`주간 결정석 판매 2개, 월간 결정석 0개`)
    expect(queryByTestId('world-crystal-breakdown')).toBeNull()

    await act(async () => {
      fireEvent.press(chip)
    })

    expect(getByTestId('world-crystal-breakdown')).toBeTruthy()
    // 바깥 탭으로 닫는 판이 함께 뜬다.
    expect(getByLabelText('월드별 결정석 판매 현황 닫기')).toBeTruthy()
  })

  // 칩에 두 몫이 있으니 펼친 상자도 월드마다 두 몫을 풀어 말한다(사용자 지정).
  it('펼치면 월드마다 한 줄에 주간과 월간을 함께 보인다. 월간 수도 행의 월드로 가른다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' })]),
      group([
        보스행({ ocid: 'ocid-2', bossKey: 다른주간보스, world: '루나', worldKey: 'luna' }),
        월간행({ ocid: 'ocid-2', world: '루나', worldKey: 'luna' }),
      ]),
    ]
    const { getByLabelText, getByTestId } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} />)

    await act(async () => {
      fireEvent.press(getByLabelText(/주간 결정석 판매/))
    })

    const 상자 = within(getByTestId('world-crystal-breakdown'))
    // 줄은 결정석 그림이 주간 · 월간을 말하므로 숫자만 적고, 읽는 이름이 두 몫을 풀어 말한다.
    expect(상자.getByLabelText(`스카니아 주간 결정석 1 / ${WEEKLY_CRYSTAL_SALE_LIMIT}, 월간 결정석 0개`)).toBeTruthy()
    expect(상자.getByLabelText(`루나 주간 결정석 1 / ${WEEKLY_CRYSTAL_SALE_LIMIT}, 월간 결정석 1개`)).toBeTruthy()
  })

  // 주간 탭의 월간 몫은 그 주 목록에 선 것이 아니라 **그 주가 끝날 때까지의 그 달 누적**이다(사용자
  // 지정). 행에는 재료가 없어 화면이 기록에서 센 값을 넘긴다. 넘기면 그 값이 행으로 센 것을 대신한다.
  it('월간 누적이 넘어오면 그 수로 선다', async () => {
    const { getByLabelText } = await renderOverlay(
      <CrystalSummaryChip
        weekKey={옛규칙주}
        groups={[group([보스행({ world: '스카니아', worldKey: 'scania' })])]}
        monthlyByWorld={{ '|scania': { accountId: null, worldKey: 'scania', world: '스카니아', count: 3 } }}
      />,
    )

    expect(getByLabelText(`주간 결정석 판매 1개, 월간 결정석 3개`)).toBeTruthy()
  })

  // 그 주 목록에 한 줄도 없는 월드라도 그 달에 잡은 월간 보스가 있으면 펼친 줄에 선다. 칩의 수는
  // 펼친 줄의 합이라 그 월드가 빠지면 둘이 어긋난다.
  it('누적에만 있는 월드도 펼친 줄에 선다', async () => {
    const { getByLabelText, getByTestId } = await renderOverlay(
      <CrystalSummaryChip
        weekKey={옛규칙주}
        groups={[group([보스행({ world: '스카니아', worldKey: 'scania' })])]}
        monthlyByWorld={{
          '|scania': { accountId: null, worldKey: 'scania', world: '스카니아', count: 1 },
          '|luna': { accountId: null, worldKey: 'luna', world: '루나', count: 2 },
        }}
      />,
    )

    await act(async () => {
      fireEvent.press(getByLabelText(/월간 결정석 3개/))
    })

    const 상자 = within(getByTestId('world-crystal-breakdown'))
    expect(상자.getByLabelText(/주간 결정석 0 \/ \d+, 월간 결정석 2개$/)).toBeTruthy()
  })

  // 월간 탭에는 **월간 결정석만** 선다(사용자 선택). 주간 90 은 주마다의 한도라 한 달의 합에는 뜻이 없다.
  describe('월간 탭', () => {
    it('월간 결정석 개수만 싣는다', async () => {
      const { getByLabelText, queryByText } = await renderOverlay(
        <CrystalSummaryChip
          variant="monthly"
          weekKey={null}
          groups={[
            group([월간행({ world: '스카니아', worldKey: 'scania' })]),
            group([월간행({ ocid: 'ocid-2', world: '스카니아', worldKey: 'scania' })]),
          ]}
        />,
      )

      expect(getByLabelText('월간 결정석 2개')).toBeTruthy()
      expect(queryByText(new RegExp(`/ ${WEEKLY_CRYSTAL_SALE_LIMIT}`))).toBeNull()
    })

    it('월드가 둘이면 월드마다 월간 몫만 펼친다', async () => {
      const { getByLabelText, getByTestId } = await renderOverlay(
        <CrystalSummaryChip
          variant="monthly"
          weekKey={null}
          groups={[
            group([월간행({ world: '스카니아', worldKey: 'scania' })]),
            group([월간행({ ocid: 'ocid-2', world: '루나', worldKey: 'luna' })]),
          ]}
        />,
      )

      await act(async () => {
        fireEvent.press(getByLabelText('월간 결정석 2개'))
      })

      const 상자 = within(getByTestId('world-crystal-breakdown'))
      expect(상자.getByLabelText('스카니아 월간 결정석 1개')).toBeTruthy()
      expect(상자.getByLabelText('루나 월간 결정석 1개')).toBeTruthy()
    })

    it('월드를 아는 월간 행이 없으면 안 선다', async () => {
      const { queryByLabelText } = await renderOverlay(
        <CrystalSummaryChip variant="monthly" weekKey={null} groups={[group([월간행()])]} />,
      )

      expect(queryByLabelText(/결정석/)).toBeNull()
    })
  })

  // 닫는 층과 내용이 **같은 창**에 있어야 한다. RN 의 `Modal` 은 앱 루트 뷰와 다른 네이티브 창이라
  // 항상 그 위이고 `zIndex` 로는 못 이긴다. 닫기 층만 창에 넣고 내용을 트리에 두면 투명한 닫기
  // 층이 상자 위에 깔려, 상자 안을 누르는 것이 전부 닫기로 먹힌다.
  //
  // 그래서 부모를 한 번 타고 올라가 **그 안에서** 닫기 층을 찾는다. 둘이 갈려 있으면 여기서 못 찾는다.
  it('팝오버 내용이 닫는 층과 같은 창에 있다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' })]),
      group([보스행({ ocid: 'ocid-2', bossKey: 다른주간보스, world: '루나', worldKey: 'luna' })]),
    ]
    const { getByLabelText, getByTestId } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} />)

    await act(async () => {
      fireEvent.press(getByLabelText(/주간 결정석 판매/))
    })

    const 창 = getByTestId('world-crystal-breakdown').parent
    expect(창).not.toBeNull()
    expect(within(창!).getByLabelText('월드별 결정석 판매 현황 닫기')).toBeTruthy()
  })

  // 칩의 월간 수는 펼친 월드별 줄의 합이다(사용자 지정). 주간 몫과 같은 규칙이라 월드를 모르는 행은
  // 칩에도 안 든다. 그래서 칩 수가 카드 링의 합보다 작을 수 있다(사용자 감수).
  it('월드를 모르는 월간 보스 행은 칩의 월간 수에 안 든다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' }), 월간행({ world: '스카니아', worldKey: 'scania' })]),
      group([보스행({ ocid: 'ocid-2', world: '스카니아', worldKey: 'scania' }), 월간행({ ocid: 'ocid-2', world: null, worldKey: null })]),
    ]
    const { getByLabelText } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} />)

    expect(getByLabelText(`주간 결정석 판매 2개, 월간 결정석 1개`)).toBeTruthy()
  })

  it('칩의 월간 수는 펼친 월드별 줄의 합과 같다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' }), 월간행({ world: '스카니아', worldKey: 'scania' })]),
      group([보스행({ ocid: 'ocid-2', bossKey: 다른주간보스, world: '루나', worldKey: 'luna' }), 월간행({ ocid: 'ocid-2', world: '루나', worldKey: 'luna' })]),
      group([월간행({ ocid: 'ocid-3', world: null, worldKey: null })]),
    ]
    const { getByLabelText, getByTestId } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} />)

    await act(async () => {
      fireEvent.press(getByLabelText(`주간 결정석 판매 2개, 월간 결정석 2개`))
    })

    const 상자 = within(getByTestId('world-crystal-breakdown'))
    expect(상자.getAllByLabelText(/주간 결정석 1 \/ \d+, 월간 결정석 1개$/)).toHaveLength(2)
  })

  it('월드는 아는데 처치가 0이면 0개 를 그대로 보여준다', async () => {
    const { getByLabelText } = await renderOverlay(
      <CrystalSummaryChip weekKey={옛규칙주} groups={[group([보스행({ world: '스카니아', worldKey: 'scania', isComplete: false })])]} />,
    )

    expect(getByLabelText(`주간 결정석 판매 0개, 월간 결정석 0개`)).toBeTruthy()
  })

  // 같은 월드라도 메이플 ID 가 다르면 한도 줄이 따로다. 팝오버는 메이플 ID 마다 묶고, 묶음 위에 메이플 ID 이름을 적는다.
  it('메이플 ID 가 둘 이상이면 팝오버를 메이플 ID 마다 묶고 이름을 적는다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' })]),
      group([보스행({ ocid: 'ocid-2', bossKey: 다른주간보스, world: '스카니아', worldKey: 'scania' })]),
    ]
    const mapleIds = { ofOcid: { [보스행().ocid]: 'da9b2f21-main', 'ocid-2': '4f1c08ab-sub' }, order: ['da9b2f21-main', '4f1c08ab-sub'] }
    const { getByLabelText, getByTestId } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} mapleIds={mapleIds} />)

    await act(async () => {
      fireEvent.press(getByLabelText('주간 결정석 판매 2개, 월간 결정석 0개'))
    })

    const 상자 = within(getByTestId('world-crystal-breakdown'))
    expect(상자.getByText('메이플ID-da9b2f21')).toBeTruthy()
    expect(상자.getByText('메이플ID-4f1c08ab')).toBeTruthy()
    expect(상자.getByLabelText(`메이플ID-4f1c08ab 스카니아 주간 결정석 1 / ${WEEKLY_CRYSTAL_SALE_LIMIT}, 월간 결정석 0개`)).toBeTruthy()
  })

  it('메이플 ID 가 하나면 묶음 이름을 적지 않는다', async () => {
    const groups = [
      group([보스행({ world: '스카니아', worldKey: 'scania' })]),
      group([보스행({ ocid: 'ocid-2', bossKey: 다른주간보스, world: '루나', worldKey: 'luna' })]),
    ]
    const mapleIds = { ofOcid: { [보스행().ocid]: 'da9b2f21-main', 'ocid-2': 'da9b2f21-main' }, order: ['da9b2f21-main'] }
    const { getByLabelText, getByTestId } = await renderOverlay(<CrystalSummaryChip weekKey={옛규칙주} groups={groups} mapleIds={mapleIds} />)

    await act(async () => {
      fireEvent.press(getByLabelText(/주간 결정석 판매/))
    })

    expect(within(getByTestId('world-crystal-breakdown')).queryByText('메이플ID-da9b2f21')).toBeNull()
  })
})

// 2026-11-19 주부터 한도를 메이플 ID 마다 센다(챌린저스 월드만 따로). 팝오버는 한도 줄마다 칸 하나에 머리와 월드 줄을 둔다.
// 한도는 줄 전체의 것이라 월드 줄에는 분모를 두지 않는다(사용자 선택 2026-11-12).
describe('CrystalSummaryChip: 2026-11-19 주부터', () => {
  const 새규칙주 = '2026-11-19'
  const 캐릭터 = (ocid: string, world: string, worldKey: string, bossKey = 다른주간보스): CharacterGroup =>
    group([보스행({ ocid, bossKey, world, worldKey })])
  const 소속 = (entries: Record<string, string>, order: string[]) => ({ ofOcid: entries, order })

  async function 펼친상자(element: React.ReactElement): Promise<ReturnType<typeof within>> {
    const { getByLabelText, getByTestId } = await renderOverlay(element)
    await act(async () => {
      fireEvent.press(getByLabelText(/주간 결정석 판매 \d+개/))
    })
    return within(getByTestId('world-crystal-breakdown'))
  }

  // 메이플 ID 를 하나만 써도 월드마다 판 수를 보여 주는 곳이 이 팝오버뿐이다.
  it('메이플 ID 가 하나여도 월드가 둘이면 열리고, 한도는 제목 줄에 하나만 적는다', async () => {
    const 상자 = await 펼친상자(
      <CrystalSummaryChip
        weekKey={새규칙주}
        groups={[캐릭터('ocid-1', '스카니아', 'scania'), 캐릭터('ocid-2', '루나', 'luna')]}
        mapleIds={소속({ 'ocid-1': 'da9b2f21-main', 'ocid-2': 'da9b2f21-main' }, ['da9b2f21-main'])}
      />,
    )

    expect(상자.getByLabelText(`주간 결정석 판매 2 / ${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toBeTruthy()
    expect(상자.getAllByText(`/${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toHaveLength(1)
    expect(상자.getByLabelText('스카니아 주간 결정석 1개, 월간 결정석 0개')).toBeTruthy()
    expect(상자.getByLabelText('루나 주간 결정석 1개, 월간 결정석 0개')).toBeTruthy()
    // 한도 줄이 하나면 줄 이름이 가를 것이 없다.
    expect(상자.queryByText('일반 월드')).toBeNull()
  })

  it('한도 줄이 둘(일반 월드 · 챌린저스)이면 칸마다 머리에 줄 이름과 한도를 적는다', async () => {
    const 상자 = await 펼친상자(
      <CrystalSummaryChip
        weekKey={새규칙주}
        groups={[캐릭터('ocid-1', '챌린저스2', 'challengers_2'), 캐릭터('ocid-2', '스카니아', 'scania'), 캐릭터('ocid-3', '루나', 'luna')]}
        mapleIds={소속({ 'ocid-1': 'da9b2f21-main', 'ocid-2': 'da9b2f21-main', 'ocid-3': 'da9b2f21-main' }, ['da9b2f21-main'])}
      />,
    )

    expect(상자.getByLabelText(`일반 월드 주간 결정석 판매 2 / ${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toBeTruthy()
    expect(상자.getByLabelText(`챌린저스 주간 결정석 판매 1 / ${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toBeTruthy()
    expect(상자.getByLabelText('챌린저스2 주간 결정석 1개, 월간 결정석 0개')).toBeTruthy()
    // 제목 줄에는 한도가 없다. 어느 줄의 한도인지 말할 수 없다.
    expect(상자.queryByLabelText(`주간 결정석 판매 3 / ${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toBeNull()
  })

  it('메이플 ID 가 둘이면 한도 줄이 하나인 메이플 ID 는 이름 줄에 한도를 적는다', async () => {
    const 상자 = await 펼친상자(
      <CrystalSummaryChip
        weekKey={새규칙주}
        groups={[캐릭터('ocid-1', '스카니아', 'scania'), 캐릭터('ocid-2', '루나', 'luna'), 캐릭터('ocid-3', '스카니아', 'scania')]}
        mapleIds={소속(
          { 'ocid-1': 'da9b2f21-main', 'ocid-2': 'da9b2f21-main', 'ocid-3': '4f1c08ab-sub' },
          ['da9b2f21-main', '4f1c08ab-sub'],
        )}
      />,
    )

    expect(상자.getByLabelText(`메이플ID-da9b2f21 주간 결정석 판매 2 / ${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toBeTruthy()
    expect(상자.getByLabelText(`메이플ID-4f1c08ab 주간 결정석 판매 1 / ${WEEKLY_CRYSTAL_SALE_LIMIT}`)).toBeTruthy()
    expect(상자.getByLabelText('메이플ID-4f1c08ab 스카니아 주간 결정석 1개, 월간 결정석 0개')).toBeTruthy()
  })
})
