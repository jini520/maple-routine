// 웹의 버튼 글자 · 체크 상자와 스위치 줄의 이름 · 배지 · 세그먼트의 두께. 600 이 기본이고 700 은 `docs/foundation/design-system/typography.md` 의 `배지의 두께` 에 적은 것만 쓴다.
//
// 앱은 배지와 버튼이 부품 하나라 두께가 갈릴 수 없다. 웹은 자리마다 클래스를 적어서, 같은 배지가 앱보다 굵거나 웹 안에서 갈려도 화면을
// 나란히 놓기 전에는 드러나지 않는다.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

const SRC = join(__dirname, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path)
    return entry.name.endsWith('.tsx') ? [path] : []
  })
}

interface Styled {
  readonly tag: string
  readonly names: readonly string[]
  /** `role` 이 체크 상자나 스위치인 요소이거나 그 안에 있는가 */
  readonly inToggle: boolean
}

function isInToggle(node: ts.Node): boolean {
  const attributes = ts.isJsxElement(node) ? node.openingElement.attributes.properties : []
  if (attributes.some((attribute) => /^role="(checkbox|switch)"$/.test(attribute.getText()))) return true
  return node.parent === undefined ? false : isInToggle(node.parent)
}

/** 파일의 `className` 마다 단 요소와 그 안의 클래스. 같은 파일의 상수로 뺀 클래스는 풀어 넣는다 */
function classNames(path: string): Styled[] {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const constants = new Map<string, ts.Expression>()
  const attributes: { readonly element: ts.JsxOpeningLikeElement; readonly value: ts.Node }[] = []
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer !== undefined) constants.set(node.name.text, node.initializer)
    if (ts.isJsxAttribute(node) && node.name.getText() === 'className' && node.initializer !== undefined) attributes.push({ element: node.parent.parent, value: node.initializer })
    ts.forEachChild(node, collect)
  }
  collect(source)

  const textOf = (node: ts.Node, seen: readonly string[]): string => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) return node.text
    if (ts.isIdentifier(node)) {
      const value = constants.get(node.text)
      const literal = value !== undefined && (ts.isStringLiteralLike(value) || ts.isTemplateExpression(value) || ts.isConditionalExpression(value))
      return literal && !seen.includes(node.text) ? textOf(value, [...seen, node.text]) : ''
    }
    const parts: string[] = []
    ts.forEachChild(node, (child) => void parts.push(textOf(child, seen)))
    return parts.join(' ')
  }
  return attributes.map(({ element, value }) => ({ tag: element.tagName.getText(), names: textOf(value, []).split(/\s+/), inToggle: isInToggle(element) }))
}

/** 14 이하의 글자가 700 인가. 16 이상은 주 버튼과 제목이다 */
function isSmallBold(names: readonly string[]): boolean {
  return names.includes('font-bold') && !names.some((name) => /^text-(base|lg|xl|\dxl)$/.test(name))
}

/** 조건에 맞는 `className` 이 든 파일과 그 수 */
function filesWith(matches: (styled: Styled) => boolean): Record<string, number> {
  const files = sourceFiles(SRC)
  expect(files.length).toBeGreaterThan(100)
  return Object.fromEntries(
    files.flatMap((file) => {
      const count = classNames(file).filter((styled) => isSmallBold(styled.names) && matches(styled)).length
      return count === 0 ? [] : [[relative(SRC, file), count]]
    }),
  )
}

/** 700 인 알약이 든 파일과 그 수. 앞은 `배지의 두께` 표의 배지이고, 뒤는 모양이 알약이지만 배지도 버튼도 아닌 것이다 */
const BOLD_PILLS: Readonly<Record<string, number>> = {
  // 난이도
  'components/atoms/DifficultyBadge.tsx': 1,
  // `CLEAR` · `season 완료`
  'components/atoms/ClearBadge.tsx': 1,
  'components/templates/BossSchedulerBody.tsx': 1,
  // `조회 불가` · `동기화 실패`
  'components/organisms/ProfitCards.tsx': 1,
  'components/organisms/RemainingScheduleWidget.tsx': 1,
  'components/organisms/RepresentativeWidget.tsx': 1,
  'components/organisms/TodayGreeting.tsx': 1,
  // `오늘` · `지금` · `열려 있음` · `등록됨`
  'components/organisms/AppointmentBoard.tsx': 1,
  'components/molecules/GradeTimelineRow.tsx': 1,
  'components/organisms/CalculatorModals.tsx': 1,
  'components/organisms/BossPicker.tsx': 1,
  // 정한 시각 · 입력한 가격
  'components/molecules/PartyTimeRow.tsx': 1,
  'components/organisms/DropPriceModal.tsx': 1,
  // 건수 · 아이콘에 걸친 `lv4` · 개수 · 드롭 가격 · 안내의 차례 번호
  'components/atoms/CountBadge.tsx': 1,
  'components/molecules/DropIndicator.tsx': 1,
  'components/molecules/InventoryCell.tsx': 1,
  'components/organisms/BossDropModal.tsx': 3,
  'components/organisms/LandingHero.tsx': 1,
  'components/organisms/PhoneFirstSyncWindow.tsx': 1,

  // 고른 메뉴
  'components/organisms/WebMenuDrawer.tsx': 2,
  'components/organisms/WebTopBar.tsx': 2,
  // 고른 날 · 요일 · 레벨
  'components/molecules/LevelRangeGrid.tsx': 1,
  'components/molecules/WeekdayTile.tsx': 1,
  'components/organisms/CalendarGrid.tsx': 1,
}

/** 700 인 버튼 글자가 든 파일과 그 수. 알약은 위 표가 본다. 모두 버튼의 이름이 아니라 고른 상태와 값이다 */
const BOLD_BUTTONS: Readonly<Record<string, number>> = {
  // 고른 메뉴 · 탭 · 레벨
  'components/molecules/SubTabs.tsx': 2,
  'components/organisms/WebMenuDrawer.tsx': 1,
  'components/molecules/InventoryKindTabs.tsx': 1,
  'components/organisms/BossDropModal.tsx': 1,
  // 누르면 내역이 열리는 행 금액
  'components/organisms/BossProfitRows.tsx': 1,
}

/** 체크 상자 · 스위치 줄에서 700 인 글자가 든 파일과 그 수 */
const BOLD_TOGGLES: Readonly<Record<string, number>> = {
  // 지울 기록 수 · 더할 조각 수 · 창고에서 쓰는 조각 수
  'components/organisms/AccountConfirms.tsx': 1,
  'components/organisms/HexaMatrixForm.tsx': 2,
  // `쉬는 시간`. 앱도 700 이다
  'components/organisms/FigureMotionModal.tsx': 1,
}

// 새 알약을 700 으로 그리거나 이 표의 배지를 600 으로 바꾸면 실패한다. 앱의 같은 배지를 먼저 보고 문서의 표와 함께 고친다.
it('700 인 알약은 적어 둔 것뿐이다', () => {
  expect(filesWith(({ names }) => names.includes('rounded-full'))).toEqual(BOLD_PILLS)
})

// 버튼 · 링크에 직접 단 클래스만 본다. 버튼 안의 이름 · 값 · 배지는 줄의 글자라 역할이 따로 있다.
it('14 이하의 버튼 글자가 700 인 곳은 적어 둔 것뿐이다', () => {
  expect(filesWith(({ tag, names }) => ['button', 'a', 'Link'].includes(tag) && !names.includes('rounded-full'))).toEqual(BOLD_BUTTONS)
})

it('체크 상자와 스위치 줄에서 700 인 글자는 적어 둔 것뿐이다', () => {
  expect(filesWith(({ inToggle, names }) => inToggle && !names.includes('rounded-full'))).toEqual(BOLD_TOGGLES)
})
