// 남은 스케줄 위젯. **주기 탭**이다. 이 파일이 지키는 것 여섯.
// ① **탭이 목록의 전부를 정한다**(그 주기의 수치만· 펼침도 그 주기만)
// ② **수치는 N개이고 강조는 굵기 하나뿐**(테마 색 금지. 칠하면 강조가 캐릭터 수만큼 반복된다)
// ③ **0 은 언제나 `CLEAR`**. `완료했다`가 아니라 **이 주기에 지금 할 게 없다** 라, 대상이 애초에
//    없던 캐릭터도 같은 배지다(그래서 분모를 안 센다)
// ④ **목록은 캐릭터 전부**. 완료해도 안 빠지고, 순서는 **보고 있는 주기**가 정한다
// ⑤ **합계를 안 그린다**. 제목 줄은 이름과 세그먼트 둘뿐이다
// ⑥ **펼친 본문은 웹 위젯의 칸과 같은 모양**이다. 묶음마다 `남은 수/전체`, 남은 퀘스트는 이름표 · 남은 보스는 난이도 고리 초상, 끝낸 것은
//    체크를 놓은 그림이라 다 끝낸 `CLEAR` 행도 펼칠 것이 있다. 그림이 없는 퀘스트는 이름 글자, 지하 수로는 `지하수로` 와 점수다
//
// jsdom 도 jest 도 레이아웃을 계산하지 않으므로 **픽셀** 로는 못 묻는다. 그래서 **치수를 정하는
// 구조**(숫자 칸의 바닥 폭· `tabular-nums`)를 계약으로 적는다.

import { act, fireEvent, within } from '@testing-library/react-native'
import { processColor } from 'react-native'

import { renderAtom, flattenStyle, 기본테마 } from '../../../../components/__tests__/render-atom'
import { difficultyBadgeStyle } from '../../../../components/atoms'
import { useScheduleAlertOpenStore } from '@maple-routine/core/features/schedule-alert/open-request'
import { RemainingScheduleWidget } from '../RemainingScheduleWidget'
import { 태블릿_창, 폰_창으로 } from './tablet-window'
import { 뷰모델, 보스, 스케줄목록, 스케줄행, 빈_뷰모델, 퀘스트, 퀘스트들 } from './widget-fixture'
import type { ScheduleRowView } from '@maple-routine/core/features/today/view-model'
import { questColorsOf } from '@maple-routine/tokens/quest-color'

type 위젯화면 = Awaited<ReturnType<typeof renderAtom>>

async function 위젯(schedule: ScheduleRowView[]): Promise<위젯화면> {
  return renderAtom(<RemainingScheduleWidget data={뷰모델({ schedule })} />)
}

/** 세그먼트는 `aria-label` 로 잡는다. 글자를 누르면 눌리는 것이 `Pressable` 인지가 안 보인다. */
async function 탭(view: 위젯화면, 주기: '일일' | '주간' | '월간'): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByLabelText(주기))
  })
}

async function 펼치기(view: 위젯화면, 번째 = 0): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getAllByTestId('schedule-toggle')[번째] as never)
  })
}

afterEach(() => {
  useScheduleAlertOpenStore.setState({ cycle: null })
})

describe('미완료 스케줄 알림이 연 주기', () => {
  it('알림이 남긴 주기로 세그먼트가 서고 요청을 비운다', async () => {
    useScheduleAlertOpenStore.setState({ cycle: 'weekly' })
    const view = await 위젯([스케줄행()])

    expect(view.getByLabelText('주간').props.accessibilityState?.selected).toBe(true)
    expect(useScheduleAlertOpenStore.getState().cycle).toBeNull()
  })

  it('보고 있는 중에 알림이 오면 그 주기로 옮기고 펼친 행을 접는다', async () => {
    const view = await 위젯([스케줄행()])
    await 펼치기(view)
    await act(async () => {
      useScheduleAlertOpenStore.getState().open('monthly')
    })

    expect(view.getByLabelText('월간').props.accessibilityState?.selected).toBe(true)
    expect(view.queryByTestId('schedule-detail')).toBeNull()
  })
})

describe('주기 탭', () => {
  it('제목 줄에 세그먼트 셋이 서고 **합계는 없다**', async () => {
    // 행 하나가 10(4+3+2+1)이라 둘이면 옛 합계는 20 이었다.
    const view = await 위젯(스케줄목록(2))

    expect(view.getByText('남은 스케줄')).toBeTruthy()
    expect(view.getByLabelText('일일')).toBeTruthy()
    expect(view.getByLabelText('주간')).toBeTruthy()
    expect(view.getByLabelText('월간')).toBeTruthy()
    expect(view.queryByText('20')).toBeNull()
  })

  it('기본은 일일이다. 일퀘 수만 서고 다른 주기의 수치는 안 보인다', async () => {
    const view = await 위젯([스케줄행()])

    expect(view.getByLabelText('일일').props.accessibilityState?.selected).toBe(true)
    expect(view.getByText('퀘스트')).toBeTruthy()
    expect(view.getByText('4')).toBeTruthy()
    // 일일엔 보스 묶음이 없다. 주간 보스 2 도 검마 1 도 이 탭의 값이 아니다.
    expect(view.queryByText('보스')).toBeNull()
    expect(view.queryByText('3')).toBeNull()
  })

  it('주간 탭만 묶음이 둘이다. 퀘스트와 보스가 나란히 선다', async () => {
    const view = await 위젯([스케줄행()])

    await 탭(view, '주간')

    expect(view.getByText('퀘스트')).toBeTruthy()
    expect(view.getByText('3')).toBeTruthy()
    expect(view.getByText('보스')).toBeTruthy()
    expect(view.getByText('2')).toBeTruthy()
    expect(view.getAllByText('개')).toHaveLength(2)
  })

  it('주간 탭에서 값이 0 인 묶음은 그 행에서 빠진다', async () => {
    const view = await 위젯([스케줄행({ checklist: { weeklyBosses: [] } })])

    await 탭(view, '주간')

    expect(view.getByText('퀘스트')).toBeTruthy()
    expect(view.queryByText('보스')).toBeNull()
  })

  // 라벨은 **어느 탭에서나** 붙는다. 값이 있는 묶음이 자기 이름과 함께 선다.
  it('월간 탭은 `보스 N개`다. `검마`라는 낱말은 안 쓴다', async () => {
    const view = await 위젯([스케줄행()])

    await 탭(view, '월간')

    expect(view.getByText('보스')).toBeTruthy()
    expect(view.getByText('1')).toBeTruthy()
    expect(view.queryByText('검마')).toBeNull()
    expect(view.queryByText('퀘스트')).toBeNull()
  })
})

describe('수치는 `묶음 이름 N개`다', () => {
  it('탭마다 다른 모양이 없다. 값이 있는 묶음이 자기 이름과 함께 선다', async () => {
    const view = await 위젯([스케줄행()])

    expect(view.getAllByText('퀘스트')).toHaveLength(1)

    await 탭(view, '주간')

    expect(view.getAllByText('퀘스트')).toHaveLength(1)
    expect(view.getAllByText('보스')).toHaveLength(1)

    await 탭(view, '월간')

    expect(view.getAllByText('보스')).toHaveLength(1)
    expect(view.queryByText('퀘스트')).toBeNull()
  })

  it('숫자 뒤에 `개`가 붙고, 굵은 것은 숫자뿐이다', async () => {
    const view = await 위젯([스케줄행()])

    const 숫자 = flattenStyle(view.getByText('4').props.style)
    const 단위 = flattenStyle(view.getByText('개').props.style)

    expect(숫자.fontSize).toBe(단위.fontSize)
    expect(String(숫자.fontWeight)).toBe('700')
    expect(숫자.fontWeight).not.toBe(단위.fontWeight)
  })

  it('숫자에 `tabular-nums` 와 **바닥 폭**이 걸린다. 천장은 없다', async () => {
    const view = await 위젯([스케줄행()])

    const 숫자 = flattenStyle(view.getByText('4').props.style)
    expect(숫자.fontVariant).toEqual(['tabular-nums'])
    expect(숫자.minWidth).toBe(14)
    expect(숫자.width).toBeUndefined()
  })
})

describe('0 은 언제나 CLEAR', () => {
  it('그 탭이 0 이면 수치 자리에 `CLEAR` 가 선다', async () => {
    const view = await 위젯([스케줄행({ checklist: { daily: [] } })])

    expect(view.getByTestId('schedule-clear')).toBeTruthy()
    expect(view.queryByTestId('schedule-stats')).toBeNull()
  })

  it('CLEAR 는 **그 탭의 말**이다. 다른 주기에 남아 있어도 상관없다', async () => {
    const view = await 위젯([스케줄행({ checklist: { daily: [] } })])

    expect(view.getByTestId('schedule-clear')).toBeTruthy()

    await 탭(view, '주간')

    expect(view.queryByTestId('schedule-clear')).toBeNull()
    expect(view.getByTestId('schedule-stats')).toBeTruthy()
  })

  // 레벨 미달로 대상이 아닌 보스도 여기서는 0 이다. **가르지 않는다**.
  // 그래서 이 배지의 뜻이 `완료했다`가 아니라 **이 주기에 지금 할 게 없다** 로 정해졌다.
  it('대상이 애초에 없던 캐릭터도 같은 배지를 받는다', async () => {
    const view = await 위젯([스케줄행({ checklist: { monthlyBosses: [] } })])

    await 탭(view, '월간')

    expect(view.getByTestId('schedule-clear')).toBeTruthy()
  })

  it('동기화 실패는 어느 탭에서나 그 사실을 말한다. CLEAR 가 아니다', async () => {
    const view = await 위젯([스케줄행({ syncIssue: 'failed' as const })])

    expect(view.getByTestId('schedule-issue')).toBeTruthy()
    expect(view.queryByTestId('schedule-clear')).toBeNull()

    await 탭(view, '월간')

    expect(view.getByTestId('schedule-issue')).toBeTruthy()
    expect(view.queryByTestId('schedule-clear')).toBeNull()
  })
})

describe('목록은 캐릭터 전부다', () => {
  it('그 탭을 끝낸 캐릭터도 목록에 남는다. 사람 수가 늘 같다', async () => {
    const view = await 위젯([
      스케줄행({ ocid: 'a' }),
      스케줄행({ ocid: 'b', checklist: { daily: [] } }),
      스케줄행({ ocid: 'c', checklist: { daily: [퀘스트('레헬른', null, true)] } }),
    ])

    expect(view.getAllByTestId('schedule-row')).toHaveLength(3)
    expect(view.getAllByText('CLEAR')).toHaveLength(2)
  })

  // 순서는 **보고 있는 주기**가 정한다. 뷰모델은 관리 순서까지만 세워 준다.
  it('그 주기에 남은 개수 많은 순으로 선다. 탭을 바꾸면 다시 선다', async () => {
    const view = await 위젯([
      스케줄행({ ocid: 'a', characterName: '가', checklist: { daily: 퀘스트들('하나'), weekly: 퀘스트들('하나', '둘', '셋') } }),
      스케줄행({ ocid: 'b', characterName: '나', checklist: { daily: 퀘스트들('하나', '둘', '셋'), weekly: [] } }),
      스케줄행({ ocid: 'c', characterName: '다', checklist: { daily: 퀘스트들('하나', '둘'), weekly: 퀘스트들('하나') } }),
    ])

    const 이름들 = (): unknown[] =>
      view.getAllByTestId('schedule-name').map((name) => name.props.children)

    expect(이름들()).toEqual(['나', '다', '가'])

    await 탭(view, '주간')

    expect(이름들()).toEqual(['가', '다', '나'])
  })

  it('동수면 캐릭터 관리 순서다. 뷰모델이 준 차례가 곧 그 기준이다', async () => {
    const view = await 위젯([
      스케줄행({ ocid: 'c', characterName: '다', checklist: { daily: 퀘스트들('하나', '둘') } }),
      스케줄행({ ocid: 'a', characterName: '가', checklist: { daily: 퀘스트들('하나', '둘') } }),
      스케줄행({ ocid: 'b', characterName: '나', checklist: { daily: 퀘스트들('하나', '둘') } }),
    ])

    expect(view.getAllByTestId('schedule-name').map((name) => name.props.children)).toEqual([
      '다',
      '가',
      '나',
    ])
  })

  // 남은 개수를 **모르는** 것이라 개수 비교에 참여시키지 않는다. 위로 올리면 **제일 밀린 캐릭터**
  // 자리를 모르는 값이 거짓으로 차지한다.
  it('동기화 실패는 어느 탭에서나 맨 아래다. CLEAR 보다도 아래다', async () => {
    const view = await 위젯([
      스케줄행({ ocid: '실패', characterName: '실패한캐릭터', syncIssue: 'failed' as const }),
      스케줄행({ ocid: 'clear', characterName: '끝낸캐릭터', checklist: { daily: [], weekly: [] } }),
      스케줄행({ ocid: 'a', characterName: '남은캐릭터', checklist: { daily: 퀘스트들('하나') } }),
    ])

    const 이름들 = (): unknown[] =>
      view.getAllByTestId('schedule-name').map((name) => name.props.children)

    expect(이름들()).toEqual(['남은캐릭터', '끝낸캐릭터', '실패한캐릭터'])

    await 탭(view, '월간')

    expect(이름들()[2]).toBe('실패한캐릭터')
  })

  it('`외 N명` 접기 없이 캐릭터를 전부 그린다', async () => {
    const view = await 위젯(스케줄목록(6))

    expect(view.getAllByTestId('schedule-row')).toHaveLength(6)
    expect(view.queryByText(/외 .*명/)).toBeNull()
  })

  it('추적 캐릭터가 없으면 그 사실을 말한다', async () => {
    const { getByText, queryByTestId } = await renderAtom(
      <RemainingScheduleWidget data={빈_뷰모델} />,
    )

    expect(getByText('추적 중인 캐릭터가 없습니다')).toBeTruthy()
    expect(queryByTestId('schedule-row')).toBeNull()
  })
})

describe('펼침도 그 탭의 것만이다', () => {
  it('처음에는 전부 접혀 있다', async () => {
    const view = await 위젯(스케줄목록(3))

    expect(view.queryByTestId('schedule-detail')).toBeNull()
  })

  it('일일 탭에서 펼치면 일퀘 이름만 선다. 보스는 안 딸려 온다', async () => {
    const view = await 위젯([스케줄행()])

    await 펼치기(view)

    for (const name of ['소멸의 여로', '츄츄 아일랜드', '레헬른', '아르카나']) {
      expect(view.getByText(name)).toBeTruthy()
    }
    expect(view.queryByTestId('schedule-detail-boss')).toBeNull()
  })

  it('주간 탭에서 펼치면 주간퀘와 주간 보스가 함께 선다. 검마는 아니다', async () => {
    const view = await 위젯([스케줄행()])

    await 탭(view, '주간')
    await 펼치기(view)

    expect(view.getByText('에르다 스펙트럼')).toBeTruthy()
    expect(view.getAllByTestId('schedule-detail-boss')).toHaveLength(2)
    expect(view.getByLabelText('하드 스우')).toBeTruthy()
    expect(view.queryByLabelText('하드 검은마법사')).toBeNull()
    expect(view.queryByText('소멸의 여로')).toBeNull()
  })

  it('월간 탭에서 펼치면 검마 하나다. 주간 보스와 같은 난이도 고리 초상이다', async () => {
    const view = await 위젯([스케줄행()])

    await 탭(view, '월간')
    await 펼치기(view)

    expect(view.getAllByTestId('schedule-detail-boss')).toHaveLength(1)
    expect(view.getByLabelText('하드 검은마법사')).toBeTruthy()
    expect(view.getByText('하드')).toBeTruthy()
    expect(view.queryByText('검은마법사')).toBeNull()
  })

  it('탭을 바꾸면 펼친 행이 닫힌다. 두 층이 다른 주기를 말하면 안 된다', async () => {
    const view = await 위젯([스케줄행()])

    await 펼치기(view)
    expect(view.getByTestId('schedule-detail')).toBeTruthy()

    await 탭(view, '주간')

    expect(view.queryByTestId('schedule-detail')).toBeNull()
  })

  it('열린 행을 다시 누르면 닫힌다', async () => {
    const view = await 위젯([스케줄행()])

    await 펼치기(view)
    expect(view.getByTestId('schedule-detail')).toBeTruthy()

    await 펼치기(view)
    expect(view.queryByTestId('schedule-detail')).toBeNull()
  })

  // 여섯이 다 열리면 타일이 1,000px 을 넘고, 타일 안 스크롤은 이 금지한다.
  it('한 번에 하나만 열린다', async () => {
    const view = await 위젯(스케줄목록(3))

    await 펼치기(view, 0)
    await 펼치기(view, 1)

    expect(view.getAllByTestId('schedule-detail')).toHaveLength(1)
  })

  // 다 끝낸 행도 끝낸 것을 보려고 연다(사용자 지정). 담긴 항목이 없는 행은 보여 줄 것이 없고, 실패는 **모른다**.
  it('끝낸 것이 있는 CLEAR 행은 펼쳐진다. 항목이 없는 행과 실패 행은 누를 수 없고 셰브런도 없다', async () => {
    const view = await 위젯([
      스케줄행({ ocid: 'open' }),
      스케줄행({ ocid: 'done', checklist: { daily: [퀘스트('레헬른', null, true)] } }),
      스케줄행({ ocid: 'empty', checklist: { daily: [] } }),
      스케줄행({ ocid: 'issue', syncIssue: 'failed' as const }),
    ])

    expect(view.queryAllByTestId('schedule-toggle')).toHaveLength(2)
    expect(view.queryAllByTestId('schedule-chevron')).toHaveLength(2)
  })

  // 표에 없는 컨텐츠는 key 가 없어 이름이 키 후보다. 같은 이름이 둘이면 같은 키가 둘이 되어 React 가 경고를 낸다.
  it('이름이 겹쳐도 줄이 둘 다 선다', async () => {
    const view = await 위젯([스케줄행({ checklist: { weekly: 퀘스트들('타락한 세계수', '타락한 세계수') } })])

    await 탭(view, '주간')
    await 펼치기(view)

    expect(view.getAllByText('타락한 세계수')).toHaveLength(2)
  })
})

describe('펼친 본문은 묶음마다 남은 수/전체와 끝낸 것이다', () => {
  /** 일퀘 넷 중 둘을 끝낸 행 */
  const 반쯤 = (): ScheduleRowView =>
    스케줄행({
      checklist: {
        daily: [
          퀘스트('소멸의 여로', 'daily_quest_road_of_vanishing'),
          퀘스트('츄츄 아일랜드', 'daily_quest_chew_chew'),
          퀘스트('레헬른', 'daily_quest_lacheln', true),
          퀘스트('아르카나', 'daily_quest_arcana', true),
        ],
      },
    })

  it('묶음 이름 옆에 `남은 수/전체` 가 선다. 접힌 머리의 수와 같다', async () => {
    const view = await 위젯([반쯤()])

    await 펼치기(view)

    const 분수 = view.getByTestId('schedule-fraction')
    expect(within(분수).getByText('2')).toBeTruthy()
    expect(within(분수).getByText('/4')).toBeTruthy()
    expect(within(view.getByTestId('schedule-stats')).getByText('2')).toBeTruthy()
  })

  // 등록 밖 처치로 주간 보스가 열셋이어도 그 주에 더 잡을 수 있는 것은 열한 마리다. 어느 보스를 거를지 모르므로 이름은 열둘을 둔다.
  it('주간 보스 묶음은 주간 한도로 자른 `남은 수/전체` 이고 이름은 후보를 모두 둔다', async () => {
    const 후보 = ['zakum', 'magnus', 'papulatus', 'von_bon', 'pierre', 'crimson_queen', 'vellum', 'lotus', 'damien', 'guardian_angel_slime', 'lucid', 'will']
    const view = await 위젯([
      스케줄행({
        checklist: {
          weekly: [],
          weeklyBosses: [...후보.map((key) => 보스(key, key, 'hard')), 보스('더스크', 'gloom', 'hard', true)],
          weeklyBossTally: { remaining: 11, total: 12 },
        },
      }),
    ])

    await 탭(view, '주간')
    await 펼치기(view)

    const 분수 = view.getByTestId('schedule-fraction')
    expect(within(분수).getByText('11')).toBeTruthy()
    expect(within(분수).getByText('/12')).toBeTruthy()
    expect(within(view.getByTestId('schedule-stats')).getByText('11')).toBeTruthy()
    expect(view.getAllByTestId('schedule-detail-boss')).toHaveLength(12)
  })

  // 할 일이 퀘스트부터라 퀘스트 묶음이 위다. 접힌 행의 수치도 같은 차례다.
  it('퀘스트 묶음이 보스 묶음보다 먼저다', async () => {
    const view = await 위젯([스케줄행()])

    await 탭(view, '주간')
    await 펼치기(view)

    const [첫묶음, 다음묶음] = view.getAllByTestId('schedule-section')
    expect(within(첫묶음 as never).getByText('퀘스트')).toBeTruthy()
    expect(within(다음묶음 as never).getByText('보스')).toBeTruthy()
  })

  it('남은 퀘스트는 지역 아이콘과 이름을 담은 이름표다. 표에 없는 컨텐츠는 상자 없이 이름 글자다', async () => {
    const view = await 위젯([
      스케줄행({ checklist: { daily: [퀘스트('소멸의 여로', 'daily_quest_road_of_vanishing'), 퀘스트('지어낸 퀘스트')] } }),
    ])

    await 펼치기(view)

    const 줄들 = view.getAllByTestId('schedule-detail-quest')
    expect(줄들).toHaveLength(2)
    expect(within(줄들[0] as never).getByText('소멸의 여로')).toBeTruthy()
    expect(within(줄들[0] as never).getByTestId('schedule-quest-icon-image')).toBeTruthy()
    expect(within(줄들[1] as never).getByText('지어낸 퀘스트')).toBeTruthy()
    expect(within(줄들[1] as never).queryByTestId('schedule-quest-icon')).toBeNull()
  })

  it('이름표의 바탕과 글자는 아이콘의 색이다. 색을 모르는 퀘스트는 테마 색 이름표다', async () => {
    const view = await 위젯([스케줄행({ checklist: { daily: [퀘스트('레헬른', 'daily_quest_lacheln'), 퀘스트('지어낸 퀘스트')] } })])

    await 펼치기(view)

    const [아는것, 모르는것] = view.getAllByTestId('schedule-detail-quest')
    const 색 = questColorsOf('daily_quest_lacheln')![기본테마.mode]
    expect(flattenStyle(아는것!.props.style).backgroundColor).toBe(색.background)
    expect(flattenStyle(within(아는것 as never).getByText('레헬른').props.style).color).toBe(색.ink)
    expect(flattenStyle(모르는것!.props.style).backgroundColor).toBe(기본테마.surface2)
    expect(flattenStyle(within(모르는것 as never).getByText('지어낸 퀘스트').props.style).color).toBe(기본테마.text)
  })

  // 빈 상자로는 무엇을 끝냈는지 알 수 없다. 이름표가 좁아 이름 앞의 `[길드]` 는 뗀다.
  it('그림이 없는 퀘스트는 상자 없이 `[길드]` 를 뗀 이름 글자다. 끝냈으면 앞에 체크를 놓고 글자를 흐리게 한다', async () => {
    const view = await 위젯([
      스케줄행({
        checklist: {
          weekly: [
            퀘스트('[길드] 플래그 레이스', 'guild_flag_race'),
            퀘스트('에르다 스펙트럼', 'erda_spectrum', true),
            퀘스트('[길드] 주간 미션 포인트', 'guild_weekly_mission_points', true),
          ],
        },
      }),
    ])

    await 탭(view, '주간')
    await 펼치기(view)

    const [남은것] = view.getAllByTestId('schedule-detail-quest')
    expect(within(남은것 as never).getByText('플래그 레이스')).toBeTruthy()
    expect(within(남은것 as never).queryByTestId('schedule-quest-icon')).toBeNull()
    expect(within(남은것 as never).queryByTestId('schedule-done-check')).toBeNull()
    expect(view.getAllByTestId('schedule-done-icon')).toHaveLength(1)
    const 끝낸글자 = view.getByTestId('schedule-done-text')
    expect(within(끝낸글자).getByTestId('schedule-done-check')).toBeTruthy()
    expect(flattenStyle(within(끝낸글자).getByText('주간 미션 포인트').props.style).color).toBe(기본테마.textMuted)
    expect(view.getByLabelText('주간 미션 포인트 완료')).toBeTruthy()
  })

  // 점수에 상한이 없어 끝냈는지보다 몇 점인지가 볼 값이다. 점수는 스케줄러 카드와 같은 `n점` 이다.
  describe('지하 수로는 그림 없이 `지하수로` 와 점수다', () => {
    const 수로 = (done: boolean, score: number): ScheduleRowView =>
      스케줄행({ checklist: { weekly: [퀘스트('[길드] 지하 수로', 'guild_underground_waterway', done, score)] } })

    it('남았으면 `지하수로 0점` 이다', async () => {
      const view = await 위젯([수로(false, 0)])
      await 탭(view, '주간')
      await 펼치기(view)

      const [줄] = view.getAllByTestId('schedule-detail-quest')
      expect(within(줄 as never).getByText('지하수로')).toBeTruthy()
      expect(within(줄 as never).getByText('0점')).toBeTruthy()
      expect(within(줄 as never).queryByTestId('schedule-quest-icon')).toBeNull()
      expect(view.queryByText('[길드] 지하 수로')).toBeNull()
    })

    it('끝냈으면 앞에 체크를 놓은 흐린 `지하수로 n점` 이다', async () => {
      const view = await 위젯([수로(true, 52480)])
      await 탭(view, '주간')
      await 펼치기(view)

      expect(view.queryByTestId('schedule-done-icon')).toBeNull()
      const 끝낸글자 = view.getByTestId('schedule-done-text')
      expect(within(끝낸글자).getByTestId('schedule-done-check')).toBeTruthy()
      expect(flattenStyle(within(끝낸글자).getByText('지하수로').props.style).color).toBe(기본테마.textMuted)
      expect(within(끝낸글자).getByText('52480점')).toBeTruthy()
      expect(view.getByLabelText('지하수로 52480점 완료')).toBeTruthy()
    })
  })

  // 이름까지 적으면 끝낸 것이 남은 것만큼 자리를 차지해 할 일을 찾는 눈이 거기에 걸린다.
  it('끝낸 퀘스트는 이름 글자 없이 체크를 놓은 아이콘이다. 이름은 읽어 주는 글에 있다', async () => {
    const view = await 위젯([반쯤()])

    await 펼치기(view)

    const 끝낸것 = view.getAllByTestId('schedule-done-icon')
    expect(끝낸것).toHaveLength(2)
    for (const icon of 끝낸것) expect(within(icon).getByTestId('schedule-done-check')).toBeTruthy()
    expect(view.queryByText('레헬른')).toBeNull()
    expect(view.getByLabelText('레헬른 완료')).toBeTruthy()
    expect(view.getByLabelText('아르카나 완료')).toBeTruthy()
    expect(view.queryByText(/^완료/)).toBeNull()
  })

  it('묶음을 다 끝냈으면 분수 대신 CLEAR 다. 다른 묶음은 그대로 분수다', async () => {
    const view = await 위젯([스케줄행({ checklist: { weekly: [퀘스트('에르다 스펙트럼', 'erda_spectrum', true)] } })])

    await 탭(view, '주간')
    await 펼치기(view)

    const [퀘스트묶음, 보스묶음] = view.getAllByTestId('schedule-section')
    expect(within(퀘스트묶음 as never).getByText('CLEAR')).toBeTruthy()
    expect(within(퀘스트묶음 as never).queryByTestId('schedule-fraction')).toBeNull()
    expect(within(보스묶음 as never).getByTestId('schedule-fraction')).toBeTruthy()
  })

  it('남은 보스는 이름 글자 없이 난이도 고리와 배지를 두른 초상이다', async () => {
    const view = await 위젯([스케줄행({ checklist: { weeklyBosses: [보스('스우', 'lotus', 'hard')] } })])

    await 탭(view, '주간')
    await 펼치기(view)

    const 남은보스 = view.getByTestId('schedule-detail-boss')
    expect(within(남은보스).getByTestId('boss-ring-border', { includeHiddenElements: true })).toBeTruthy()
    expect(within(남은보스).getByText('하드')).toBeTruthy()
    expect(within(남은보스).getByLabelText('하드 스우')).toBeTruthy()
    expect(view.queryByText('스우')).toBeNull()
  })

  // 난이도가 색으로만 보이는 곳이라, 색이 배지와 다르거나 읽어 주는 글에 난이도가 없으면 무엇을 끝냈는지 알 수 없다.
  it('끝낸 보스는 배지 없이 난이도 고리만 두르고 체크를 놓은 초상이다', async () => {
    const view = await 위젯([스케줄행({ checklist: { weeklyBosses: [보스('파풀라투스', 'papulatus', 'chaos', true)] } })])

    await 탭(view, '주간')
    await 펼치기(view)

    const 끝낸보스 = view.getByTestId('schedule-done-icon')
    const 고리 = within(끝낸보스).getByTestId('schedule-done-ring', { includeHiddenElements: true })
    expect(고리.props.stroke.payload).toBe(processColor(difficultyBadgeStyle('chaos').border.borderColor as string))
    expect(within(끝낸보스).getByTestId('schedule-done-check')).toBeTruthy()
    expect(within(끝낸보스).getByLabelText('카오스 파풀라투스 완료')).toBeTruthy()
    expect(view.queryByText('카오스')).toBeNull()
    expect(view.queryByText('파풀라투스')).toBeNull()
  })
})

describe('다 끝낸 행', () => {
  /** 일퀘를 모두 끝낸 행 */
  const 다끝냄 = (ocid: string): ScheduleRowView =>
    스케줄행({
      ocid,
      checklist: { daily: [퀘스트('소멸의 여로', 'daily_quest_road_of_vanishing', true), 퀘스트('레헬른', 'daily_quest_lacheln', true)] },
    })

  it('CLEAR 행도 펼쳐 끝낸 것을 본다', async () => {
    const view = await 위젯([다끝냄('done')])

    expect(view.getByTestId('schedule-clear')).toBeTruthy()

    await 펼치기(view)

    expect(view.getByTestId('schedule-detail')).toBeTruthy()
    expect(view.getAllByTestId('schedule-done-icon')).toHaveLength(2)
    expect(view.queryByTestId('schedule-fraction')).toBeNull()
  })

  // 웹의 옅은 초록 자리다. 앱 테마에는 초록 토큰이 없어 보조색이고, 같은 색 계열의 `CLEAR` 배지와 함께 끝낸 행이 갈린다.
  it('그 탭에 남은 것이 0 인 행의 칸은 보조색 옅은 바탕이다. 항목이 아예 없던 행도 같다', async () => {
    const view = await 위젯([
      스케줄행({ ocid: 'left' }),
      다끝냄('done'),
      스케줄행({ ocid: 'empty', checklist: { daily: [] } }),
    ])

    const [남은칸, 끝낸칸, 빈칸] = view.getAllByTestId('schedule-row-cell').map((cell) => flattenStyle(cell.props.style).backgroundColor)
    expect(끝낸칸).toBe(기본테마.secondaryTint)
    expect(빈칸).toBe(기본테마.secondaryTint)
    expect(남은칸).not.toBe(기본테마.secondaryTint)
  })

  it('실패 행은 CLEAR 칸이 아니다. 남은 수를 모른다', async () => {
    const view = await 위젯([스케줄행({ syncIssue: 'failed' as const, checklist: { daily: [] } })])

    expect(flattenStyle(view.getByTestId('schedule-row-cell').props.style).backgroundColor).not.toBe(기본테마.secondaryTint)
  })
})

// 웹 위젯 머리와 같은 자리다. 같은 캐릭터를 앱과 웹에서 같은 모양으로 읽는다.
describe('행 머리의 월드 엠블럼', () => {
  it('월드를 알면 이름 앞에 엠블럼이 선다', async () => {
    const view = await 위젯([스케줄행({ worldKey: 'scania' })])

    expect(view.getByTestId('schedule-emblem')).toBeTruthy()
  })

  it('월드를 모르면 엠블럼 자리를 비우지 않고 이름이 당겨 선다', async () => {
    const view = await 위젯([스케줄행({ worldKey: null })])

    expect(view.queryByTestId('schedule-emblem')).toBeNull()
  })
})

// 얼굴에도 표식이 붙는다. 배지는 오른쪽 끝에 있어 이름과 얼굴만 보고 훑는 눈에는 안 들어온다.
describe('조회 불가 행의 얼굴', () => {
  it('조회 불가면 얼굴에 표식이 붙는다', async () => {
    const view = await 위젯([스케줄행({ syncIssue: 'unavailable' as const })])

    expect(view.getByTestId('portrait-unavailable')).toBeTruthy()
  })

  // 동기화 실패는 마지막으로 확인한 값을 보여주는 상태다. 영구 실패와 같은 표식을 주면 안 된다.
  it('동기화 실패에는 안 붙는다', async () => {
    const view = await 위젯([스케줄행({ syncIssue: 'failed' as const })])

    expect(view.queryByTestId('portrait-unavailable')).toBeNull()
  })
})

// 캐릭터 관리와 같은 폴백이다. 두 자리가 갈리면 같은 캐릭터가 화면마다 다르게 없어진다.
describe('그림이 없는 얼굴', () => {
  it('`?` 대신 흰 실루엣이다', async () => {
    const view = await 위젯([스케줄행({ imageUrl: null })])

    expect(view.getByTestId('schedule-face-fallback')).toBeTruthy()
    expect(view.queryByText('?')).toBeNull()
  })
})

// 폭이 넉넉해 캐릭터마다 칸 하나에 펼친 채 둔다. 폰처럼 눌러 펼치지 않는다.
describe('태블릿', () => {
  afterEach(() => 폰_창으로())

  const 줄마다_칸_폭 = (view: 위젯화면): unknown[][] =>
    view
      .getAllByTestId('schedule-column-line')
      .map((line) => within(line).getAllByTestId('schedule-column').map((column) => flattenStyle(column.props.style).width))

  // 위젯 안쪽 폭 1040 − 28 에 칸 셋과 사이 8 둘이 든다.
  it('가로는 한 줄에 셋이고, 넷부터는 옆으로 넘기지 않고 다음 줄로 내린다', async () => {
    await 태블릿_창('가로')
    const view = await 위젯(스케줄목록(7))

    expect(줄마다_칸_폭(view)).toEqual([[332, 332, 332], [332, 332, 332], [332]])
  })

  // 위젯 안쪽 폭 772 − 28 에 칸 둘과 사이 8 이 든다.
  it('세로는 한 줄에 둘이다', async () => {
    await 태블릿_창('세로')
    const view = await 위젯(스케줄목록(3))

    expect(줄마다_칸_폭(view)).toEqual([[368, 368], [368]])
  })

  it('캐릭터가 한 줄에 놓을 수보다 적으면 있는 칸끼리 폭을 나눠 다 쓴다', async () => {
    await 태블릿_창('가로')

    expect(줄마다_칸_폭(await 위젯(스케줄목록(2)))).toEqual([[502, 502]])
    expect(줄마다_칸_폭(await 위젯(스케줄목록(1)))).toEqual([[1012]])
  })

  it.each(['세로', '가로'] as const)('%s 는 누르지 않아도 모든 캐릭터의 퀘스트와 보스가 보인다', async (방향) => {
    await 태블릿_창(방향)
    const view = await 위젯(스케줄목록(3))
    await 탭(view, '주간')

    expect(view.queryByTestId('schedule-toggle')).toBeNull()
    for (const column of view.getAllByTestId('schedule-column')) {
      expect(within(column).getAllByText(/^(퀘스트|보스)$/).map((node) => node.props.children)).toEqual(['퀘스트', '보스'])
    }
  })

  it('칸도 다 끝냈으면 `CLEAR`, 못 읽었으면 그 사실만 말한다', async () => {
    await 태블릿_창('가로')
    const view = await 위젯([
      스케줄행({ ocid: 'a' }),
      스케줄행({ ocid: 'b', checklist: { daily: [퀘스트('레헬른', 'daily_quest_lacheln', true)] } }),
      스케줄행({ ocid: 'c', syncIssue: 'failed' }),
    ])
    const [남음, 끝냄, 실패] = view.getAllByTestId('schedule-column')

    expect(within(남음).queryByTestId('schedule-clear')).toBeNull()
    expect(within(끝냄).getByTestId('schedule-clear')).toBeTruthy()
    expect(within(실패).getByTestId('schedule-issue')).toBeTruthy()
    expect(within(실패).queryByTestId('schedule-detail')).toBeNull()
  })
})
