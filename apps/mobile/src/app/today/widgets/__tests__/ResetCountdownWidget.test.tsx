// 초기화 카운트다운 위젯. 이 파일이 지키는 것 셋.
// ① **일일은 초까지 세고 1초마다 다시 그린다**(기준은 `atMs`. 틱을 세지 않는다)
// ② **일일 · 주간 둘이고 월간은 없다**(월간은 대개 멀어 지금 급한 것이 아니다)
// ③ **임박을 색으로 말하지 않는다**(값이 무엇이든 글자 스타일이 같다. 색이 확정되지 않았다)

import { act, within } from '@testing-library/react-native'

import { flattenStyle, renderAtom, 기본테마 } from '../../../../components/__tests__/render-atom'
import { resolveCardInset } from '../../../../theme/theme-vars'
import { ResetCountdownWidget } from '../ResetCountdownWidget'
import { 태블릿_창, 폰_창으로 } from './tablet-window'
import { 뷰모델, 초기화 } from './widget-fixture'
import type { TodayViewModel } from '@maple-routine/core/features/today/view-model'

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

// 위젯이 `Date.now` 를 읽으므로 시계를 고정한다. 픽스처의 `atMs` 가 곧 **남은 ms** 라
// (`카운트다운` 이 그렇게 만든다) **`now` 를 0 으로 두면 `atMs − 0` 이 그대로 남은 시간**이 된다.
beforeEach(() => {
  jest.useFakeTimers({ now: 0 })
})

afterEach(() => {
  jest.useRealTimers()
})

/** 셋이 서로 다른 값. 일일 12시간 34분 · 주간 2일 12시간 · 월간 13일 12시간 */
const 기본 = 뷰모델({
  resets: 초기화(
    12 * HOUR_MS + 34 * MINUTE_MS,
    2 * DAY_MS + 12 * HOUR_MS,
    13 * DAY_MS + 12 * HOUR_MS,
  ),
})

async function 위젯(data: TodayViewModel = 기본): Promise<ReturnType<typeof renderAtom>> {
  return renderAtom(<ResetCountdownWidget data={data} />)
}

const 타일 = (view: Awaited<ReturnType<typeof 위젯>>, cycle: 'daily' | 'weekly'): string[] =>
  within(view.getByTestId(`reset-tiles-${cycle}`))
    .getAllByTestId('reset-tile-value')
    .map((node) => String(node.props.children))

const 창으로 = async (창: '폰' | '세로' | '가로'): Promise<void> => (창 === '폰' ? undefined : 태블릿_창(창))

afterEach(() => 폰_창으로())

describe('숫자 타일', () => {
  // 자리마다 단위가 정해져 있어 앞의 0 을 떼지 않는다. 떼면 타일 수가 바뀌어 옆 타일이 밀린다.
  it.each([
    ['폰', '일일 초기화까지', '주간 초기화까지'],
    ['세로', '일일', '주간'],
    ['가로', '일일 초기화까지', '주간 초기화까지'],
  ] as const)('%s. 일일은 시간 · 분 · 초, 주간은 일 · 시간 · 분이고 두 자리로 적는다', async (창, 일일, 주간) => {
    await 창으로(창)
    const view = await 위젯(뷰모델({ resets: 초기화(3 * MINUTE_MS + 9000, 2 * DAY_MS + 12 * HOUR_MS, 0) }))

    expect(타일(view, 'daily')).toEqual(['00', '03', '09'])
    expect(타일(view, 'weekly')).toEqual(['02', '12', '00'])
    expect(view.getByText(일일)).toBeTruthy()
    expect(view.getByText(주간)).toBeTruthy()
  })

  // 월간은 대개 멀어 지금 급한 것이 아니다.
  it('일일 · 주간 둘이고 월간이 없다', async () => {
    const { getAllByTestId } = await 위젯()

    expect(getAllByTestId(/^reset-tiles-/).map((node) => node.props.testID)).toEqual(['reset-tiles-daily', 'reset-tiles-weekly'])
  })

  // 제목을 따로 두면 이름이 두 줄이 되어 카드가 높아진다.
  it('폰은 `초기화까지` 제목 줄을 따로 두지 않는다', async () => {
    expect((await 위젯()).queryByText('초기화까지')).toBeNull()
  })

  it('숫자 폭이 흔들리지 않게 `tabular-nums` 를 건다', async () => {
    const { getAllByTestId } = await 위젯()

    expect(getAllByTestId('reset-tile-value')[0].props.style).toMatchObject({ fontVariant: ['tabular-nums'] })
  })

  // 카드 안에서는 카드와 갈리는 색, 배경 그림 위에서는 카드 색이라야 여섯 테마에서 숫자가 읽힌다.
  it('카드 안의 타일은 `card-inset`, 배경 위의 타일은 `surface` 다', async () => {
    const 바탕 = async (창: '폰' | '세로' | '가로'): Promise<unknown> => {
      await 창으로(창)
      const view = await 위젯()
      return flattenStyle(view.getAllByTestId('reset-tile-box')[0].props.style).backgroundColor
    }

    expect(await 바탕('폰')).toBe(resolveCardInset(기본테마))
    expect(await 바탕('세로')).toBe(resolveCardInset(기본테마))
    expect(await 바탕('가로')).toBe(기본테마.surface)
  })
})

describe('임박을 색으로 말하지 않는다', () => {
  // `error` 는 실패의 색이라 임박에 빌리면 그 뜻이 흐려진다. 색이 확정될 때까지 스타일이 안 갈린다.
  it('1분 미만이어도 글자 스타일이 여유 있을 때와 같다', async () => {
    const 여유 = await 위젯()
    const 임박 = await 위젯(뷰모델({ resets: 초기화(20 * 1000, DAY_MS, DAY_MS) }))

    // 클래스는 테스트에서 스타일로 풀린다. 클래스를 견주면 둘 다 `undefined` 라 언제나 같다.
    const 스타일 = (view: typeof 여유): Record<string, unknown> => flattenStyle(view.getAllByTestId('reset-tile-value')[0].props.style)
    expect(스타일(여유).color).toBeDefined()
    expect(스타일(임박)).toEqual(스타일(여유))
  })
})

describe('1초마다 다시 그린다', () => {
  it('1초가 지나면 일일이 1초 줄어든다', async () => {
    const view = await 위젯()

    expect(타일(view, 'daily')).toEqual(['12', '34', '00'])

    await act(async () => {
      jest.advanceTimersByTime(1000)
    })

    // `atMs` 는 그대로이고 **지금** 만 흘렀다. 값이 그 차에서 나온다.
    expect(타일(view, 'daily')).toEqual(['12', '33', '59'])
  })

  // **틱을 세지 않는다.** 백그라운드에서 타이머가 눌려 몇 번을 못 세도, 절대 시각에서 빼면 다음
  // 렌더가 맞는 값을 준다. 틱 수로 세면 그만큼 조용히 뒤처진다.
  it('타이머가 눌려 한 번만 깨어나도 흐른 만큼 줄어든다', async () => {
    const view = await 위젯()

    await act(async () => {
      jest.advanceTimersByTime(10 * 60 * 1000)
    })

    expect(타일(view, 'daily')).toEqual(['12', '24', '00'])
  })

  // 위젯은 받은 `atMs` 만 안다. 다음 주기로 넘기는 것은 화면이 경계에서 다시 렌더되는 일이고,
  // 그것은 `TodayScreen.test.tsx` 의 `초기화 경계` 가 본다. 여기는 그 렌더 전 한순간의 값이다.
  it('0 밑으로 내려가지 않는다. 지난 시각을 음수로 말하지 않는다', async () => {
    const view = await 위젯(뷰모델({ resets: 초기화(2 * 1000, DAY_MS, DAY_MS) }))

    await act(async () => {
      jest.advanceTimersByTime(10 * 1000)
    })

    expect(타일(view, 'daily')).toEqual(['00', '00', '00'])
  })

  // 걷지 않으면 화면을 떠난 뒤에도 1초마다 상태를 갱신한다(경고와 누수). 남은 타이머 **수** 는
  // 테마·애니메이션 것이 섞여 못 세므로, **우리가 만든 그 id 가 걷혔는가** 를 묻는다.
  it('언마운트하면 자기 타이머를 걷는다', async () => {
    const 건다 = jest.spyOn(globalThis, 'setInterval')
    const 걷는다 = jest.spyOn(globalThis, 'clearInterval')

    const view = await 위젯()
    const 내_아이디 = 건다.mock.results.map((결과) => 결과.value)
    await act(async () => {
      view.unmount()
    })
    const 걷힌_아이디 = 걷는다.mock.calls.map(([아이디]) => 아이디)

    expect(내_아이디.length).toBeGreaterThan(0)
    expect(내_아이디.some((아이디) => 걷힌_아이디.includes(아이디))).toBe(true)

    건다.mockRestore()
    걷는다.mockRestore()
  })
})

describe('KST 기준이다', () => {
  // 뷰모델이 KST 절대 시각을 주고 이 위젯은 빼기만 한다. 기기 타임존이 끼어들 자리가 없다.
  // 그 계약을 **타임존을 바꿔도 같은 글자** 로 검사한다(`Date.now` 는 타임존과 무관한 epoch 다).
  it('기기 타임존이 달라도 같은 값을 그린다', async () => {
    const 원래 = process.env.TZ
    const 결과: string[] = []

    for (const tz of ['Asia/Seoul', 'UTC', 'America/New_York']) {
      process.env.TZ = tz
      결과.push(타일(await 위젯(), 'daily').join(':'))
    }

    process.env.TZ = 원래
    expect(new Set(결과).size).toBe(1)
  })
})
