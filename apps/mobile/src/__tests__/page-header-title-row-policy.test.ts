// 제목 줄 정책 가드.
//
// **제목을 그리는 화면은 전부 `PageHeaderTitleRow` 로 그 줄을 그린다.** 이 정책이 문서에만 있으면
// 다음 화면에서 조용히 어긋난다. 새 화면을 만드는 사람은 옆 화면을 복붙하고, 그때 복붙되는 것이
// 하필 줄을 손으로 그린 옛 화면일 수 있다. 그러면 그 화면만 제목이 4px 위에 서고, 그 어긋남은
// 탭을 오갈 때만 보인다(그래서 리뷰에서 안 잡힌다. 이 정정을 낳은 관측이 정확히 그것이다).
//
// 이 저장소가 sticky 가드 디버그 도구 가드에서 쓴 방식과 같다:
// **결정을 문서가 아니라 실패하는 테스트로 지킨다.**
//
// ## 경계는 **화면인가** 다
//
// 같은 글자 스타일을 모달(`TrackingModeModal`·`DisconnectConfirm`)과 진입 화면
// (`ApiKeyForm`·`CharacterSetupScreen`)도 쓰는데, **그 제목은 페이지 헤더가
// 아니다**. 모달은 자기 판의 머리이고 진입 화면에는 헤더 줄 자체가 없다(범위표의
// `제외`와 같은 경계다).
//
// 파일 이름(`*Screen.tsx`)이 그 경계와 거의 겹쳐서 그것으로 가르되, 진입 화면 셋만 이름과
// 경계가 어긋나 아래 목록으로 뺀다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const APP = join(__dirname, '..', 'app')

/** 화면 파일만. 모달·단계·행 조각은 대상이 아니다(위 경계). */
function screenFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      if (entry !== '__tests__' && entry !== '__snapshots__') out.push(...screenFiles(path))
    } else if (entry.endsWith('Screen.tsx')) {
      out.push(path)
    }
  }
  return out
}

/** 주석은 대상이 아니다. 이 정책의 기록이 여러에 산다(sticky 가드와 같은 사정). */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
}

/** 화면 제목의 글자. `text-lg font-semibold text-text`(`design-system.md` 타이포). */
// 카드 합계 금액도 같은 클래스다. 합계는 숫자 정렬을 함께 주므로 그것으로 가른다.
const TITLE_CLASS = /text-lg font-bold text-text"(?! style=\{TABULAR_NUMS\})/

/**
 * 앱을 열기 전 화면 셋. 탭바가 없고 뒤로 가기만 있는 진입 화면 틀(`EntryScroll`)이라 **페이지 헤더 줄 자체가 없고**, 제목은
 * 본문의 첫 줄이다. 이름이 `*Screen.tsx` 인 것은 라우트 이름을 따른 것뿐이다.
 */
const ENTRY_SCREENS = new Set([
  join('auth', 'SignInScreen.tsx'),
  join('character-setup', 'CharacterSetupScreen.tsx'),
  join('data-start-date', 'DataStartDateScreen.tsx'),
])

const files = screenFiles(APP)
  .map((path) => ({
    name: path.slice(APP.length + 1),
    source: stripComments(readFileSync(path, 'utf8')),
  }))
  .filter((file) => !ENTRY_SCREENS.has(file.name))

describe('제목 줄은 프리미티브 하나로 그린다', () => {
  it('검사 대상 화면을 실제로 찾는다', () => {
    // 경로가 틀려 0개를 훑고도 초록이 되는 것이 이 부류 가드의 흔한 실패다.
    expect(files.length).toBeGreaterThan(15)
    expect(files.filter((file) => TITLE_CLASS.test(file.source)).length).toBeGreaterThan(15)
  })

  it('제목을 그리는 화면은 모두 `PageHeaderTitleRow` 를 쓴다', () => {
    const offenders = files
      .filter((file) => TITLE_CLASS.test(file.source) && !file.source.includes('<PageHeaderTitleRow'))
      .map((file) => file.name)

    expect(offenders).toEqual([])
  })

  // 줄을 손으로 그린 흔적이 프리미티브 **옆에** 남는 경우를 잡는다. 한 화면에 제목이 둘인
  // 자리(빈 상태 가지 + 헤더)에서 하나만 옮기면 나머지가 그대로 어긋난다.
  it('제목 개수와 제목 줄 개수가 화면마다 같다', () => {
    const count = (source: string, pattern: RegExp): number => source.match(pattern)?.length ?? 0
    const mismatched = files
      .filter((file) => TITLE_CLASS.test(file.source))
      .map((file) => ({
        name: file.name,
        titles: count(file.source, new RegExp(TITLE_CLASS.source, 'g')),
        rows: count(file.source, /<PageHeaderTitleRow/g),
      }))
      .filter((file) => file.titles !== file.rows)

    expect(mismatched).toEqual([])
  })
})

// 갱신 시각 줄의 **자리**를 화면이 고르면 화면마다 다른 자리를 고른다. 실제로 그랬다.
// 예비 칸이 `PageHeader` 바닥에 있어 총 높이만 맞고 그 사이 내용이 16 위로 끌려 올라갔고,
// 셸을 안 쓰는 헤더 넷과 빈 상태 가지 셋은 그 자리를 아예 못 받았다. 이제 프리미티브가 그린다.
describe('갱신 시각 줄은 제목 줄 프리미티브가 그린다', () => {
  it('화면이 `DataFreshness` 를 직접 그리지 않는다', () => {
    const offenders = files.filter((file) => file.source.includes('<DataFreshness')).map((f) => f.name)

    expect(offenders).toEqual([])
  })

  // 프롭이 걷혔다. 남아 있으면 그 화면만 줄을 두 번 그리거나 타입이 깨진다.
  it('`ownsFreshnessLine` 을 아무도 안 쓴다', () => {
    const offenders = files.filter((file) => file.source.includes('ownsFreshnessLine')).map((f) => f.name)

    expect(offenders).toEqual([])
  })
})

// 헤더의 경계 가드.
//
// 헤더에 담는 것은 셋뿐이다 - 제목 · 기준 시각 · 다른 페이지로 가는 것(뒤로 · 이동 링크).
// 가르는 기준은 **여기를 떠나는가** 다. 떠나면 헤더, 여기 머무르며 보는 것을 바꾸면 콘텐츠다.
//
// 이 정책이 문서에만 있으면 다음 화면에서 조용히 어긋난다. 새 화면을 만드는 사람은 옆 화면을
// 복붙하는데, 그때 복붙되는 것이 하필 레일을 헤더에 넣은 화면일 수 있다.
describe('헤더에 담는 것은 제목 줄뿐이다', () => {
  /** `<PageHeader …>` 부터 짝이 되는 `</PageHeader>` 까지. 없으면 빈 배열. */
  function headerBlocks(source: string): string[] {
    const out: string[] = []
    let from = 0
    for (;;) {
      const open = source.indexOf('<PageHeader', from)
      if (open === -1) return out
      // `<PageHeaderTitleRow` 는 다른 태그다.
      if (/^<PageHeader[A-Za-z]/.test(source.slice(open))) {
        from = open + 1
        continue
      }
      const close = source.indexOf('</PageHeader>', open)
      if (close === -1) return out
      out.push(source.slice(open, close))
      from = close + 1
    }
  }

  /** 헤더 안에 서면 안 되는 것들. **이 화면에서 무엇을 보는가**를 고르는 장치다. */
  const CONTENT_IN_HEADER = [
    '<CharacterRail',
    '<LoadingState',
    '<PeriodTab',
    '<ValuableDrought',
  ]

  it('검사 대상 헤더를 실제로 찾는다', () => {
    const blocks = files.flatMap((file) => headerBlocks(file.source))

    expect(blocks.length).toBeGreaterThan(10)
  })

  it('헤더 안에 콘텐츠 장치가 없다', () => {
    const offenders = files.flatMap((file) =>
      headerBlocks(file.source)
        .flatMap((block) => CONTENT_IN_HEADER.filter((tag) => block.includes(tag)))
        .map((tag) => `${file.name}: ${tag}`),
    )

    expect(offenders).toEqual([])
  })

  // 탭·필터·토글은 태그 이름이 제각각이라 이름으로 못 잡는다. 대신 **제목 줄 밖의 `Pressable`**
  // 로 잡는다. 뒤로와 페이지 이동 링크는 제목 줄 **안**에 있으므로 여기 안 걸린다.
  it('제목 줄 밖에 누를 것을 두지 않는다', () => {
    const offenders = files
      .flatMap((file) =>
        headerBlocks(file.source).map((block) => ({
          name: file.name,
          outside: block.replace(/<PageHeaderTitleRow[\s\S]*<\/PageHeaderTitleRow>/, ''),
        })),
      )
      .filter((entry) => /<Pressable|role="switch"|role="button"/.test(entry.outside))
      .map((entry) => entry.name)

    expect([...new Set(offenders)]).toEqual([])
  })
})
