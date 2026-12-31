// 캐릭터 칸의 이름을 몇 줄로 어떻게 나눌지. 폭은 기기에서 잰 값을 받는다.
import { CELL_REFERENCE_TEXT, nameLinesOf, nameMeasureTexts } from '../name-lines'

/** 글자마다 폭을 더하는 가짜 잣대. 영문 `M` 은 한글보다 넓고, 소문자는 좁다 */
const CHAR_WIDTH: Record<string, number> = { M: 9.5, i: 3 }
function widthOf(text: string): number {
  return Array.from(text).reduce((sum, char) => sum + (CHAR_WIDTH[char] ?? (/[가-힣]/.test(char) ? 9 : 6)), 0)
}
/** 한글 네 글자 폭 */
const CELL = widthOf(CELL_REFERENCE_TEXT)

/** 잴 글자 목록 밖을 물으면 실패한다. 화면은 그 목록만 재어 둔다 */
function strictWidthOf(name: string): (text: string) => number {
  const measured = new Set(nameMeasureTexts(name))
  return (text) => {
    if (!measured.has(text)) throw new Error(`재지 않은 글자: ${text}`)
    return widthOf(text)
  }
}

function lines(name: string) {
  return nameLinesOf(name, CELL, strictWidthOf(name))
}

it('기준 글자는 한글 네 글자다', () => {
  expect(Array.from(CELL_REFERENCE_TEXT)).toHaveLength(4)
  expect(CELL_REFERENCE_TEXT).toMatch(/^[가-힣]+$/)
})

describe('한 줄', () => {
  it.each(['세나', '강은호', '진격캐넌'])('한글 네 글자까지는 한 줄이다: %s', (name) => {
    expect(lines(name)).toEqual({ lines: [name], clipped: false })
  })

  // 넘치는지는 글자 수가 아니라 잰 폭으로 판단한다(사용자 지정).
  it('영문은 한글보다 좁아 다섯 글자도 한 줄에 든다', () => {
    expect(lines('abcde')).toEqual({ lines: ['abcde'], clipped: false })
  })

  it('좁은 글자는 열두 글자도 한 줄에 든다', () => {
    expect(lines('iiiiiiiiiiii')).toEqual({ lines: ['iiiiiiiiiiii'], clipped: false })
  })

  it('이름이 비면 빈 한 줄이다', () => {
    expect(nameLinesOf('', CELL, () => 0)).toEqual({ lines: [''], clipped: false })
  })
})

describe('반에서 나눈 두 줄', () => {
  it.each([
    ['가나다라마', ['가나다', '라마']],
    ['가나다라마바', ['가나다', '라마바']],
    ['abcdefg', ['abcd', 'efg']],
    ['abcdefghijkl', ['abcdef', 'ghijkl']],
  ])('%s 는 글자 수의 반에서 나눈다', (name, expected) => {
    expect(lines(name)).toEqual({ lines: expected, clipped: false })
  })

  // 둘째 줄이 첫째 줄보다 넓어도 둘 다 칸에 들면 반에서 나눈다.
  it('둘째 줄이 넓어도 칸에 들면 반에서 나눈다', () => {
    expect(lines('iiiMMM')).toEqual({ lines: ['iii', 'MMM'], clipped: false })
  })
})

// 메이플스토리 닉네임에서 가장 넓은 것이 `M` 열두 글자다(사용자). 세 줄로 늘리지 않는다.
describe('반으로 나눠도 넘칠 때', () => {
  it('첫째 줄을 칸에 드는 만큼 채우고 나머지를 둘째 줄에서 자른다', () => {
    expect(lines('MMMMMMMMMMMM')).toEqual({ lines: ['MMM', 'MMMMMMMMM'], clipped: true })
  })

  it('첫 글자부터 칸보다 넓어도 첫째 줄에 한 글자는 둔다', () => {
    const wide = (text: string) => Array.from(text).length * 50

    expect(nameLinesOf('MMMMMMMMMMMM', CELL, wide).lines[0]).toBe('M')
  })
})

// Yoga 는 글자 상자의 폭을 오른쪽 끝과 왼쪽 끝을 각각 픽셀에 맞춘 float 의 차로 낸다. 그래서 같은 픽셀 수의 폭도 상자가
// 놓인 가로 자리에 따라 소수 끝자리가 다르다. 기준 글자를 목록에서, 이름을 보드 뒤쪽 열에서 처음 재면 이름이 조금 넓게 나온다.
describe('잰 자리에 따라 소수 끝자리만 다를 때', () => {
  /** 3배 화면의 10pt 한글 네 글자(104px)를 x=25 에서 잰 폭 */
  const CELL_AT_LIST = 34.66666793823242
  /** 같은 104px 를 보드 넷째 열(x=925)에서 잰 폭 */
  const FOUR_AT_BOARD = 34.66668701171875
  /** 3배 화면의 한 픽셀 */
  const PIXEL = 1 / 3

  /** 네 글자는 `fourWidth`, 그보다 짧은 앞부분 · 뒷부분은 한글 한 글자 폭씩 */
  function measuredAt(fourWidth: number): (text: string) => number {
    return (text) => {
      const length = Array.from(text).length
      return length === 4 ? fourWidth : (CELL_AT_LIST / 4) * length
    }
  }

  it('칸과 같은 픽셀 수인 한글 네 글자 이름은 한 줄이다', () => {
    expect(nameLinesOf('지내우시', CELL_AT_LIST, measuredAt(FOUR_AT_BOARD))).toEqual({ lines: ['지내우시'], clipped: false })
  })

  it('칸보다 한 픽셀 넓으면 반에서 나눈다', () => {
    expect(nameLinesOf('지내우시', CELL_AT_LIST, measuredAt(CELL_AT_LIST + PIXEL)).lines).toEqual(['지내', '우시'])
  })
})
