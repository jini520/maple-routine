// 닫을 수 있는 가운데 모달은 모두 패널 오른쪽 위 닫기 X 로 닫는다. 물러나기만 하는 길(`나중에` · `취소`)을 다시 글자 버튼으로
// 그리면 같은 물러나기가 모달마다 다른 자리에 서고, 하는 일이 있는 글자 버튼(`기록 삭제` · `알림 없이 저장`)과 한 줄에 섞인다.
// 큰 버튼이 `취소` 인 되돌릴 수 없는 확인은 `NoticeModal` 의 `action` 으로 넘기므로 첫 검사에 걸리지 않고, X 도 함께 선다.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(__dirname, '..')

function sources(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name === '__tests__' || name === 'node_modules') continue
    if (statSync(path).isDirectory()) out.push(...sources(path))
    else if (/\.tsx$/.test(name) && !/\.(test|spec)\.tsx$/.test(name)) out.push(path)
  }
  return out
}

/** 물러나기 글자 버튼을 그리는 모양. `NoticeModal` 의 부 버튼 · 그 값으로 쓰는 상수 · 직접 그린 `Button` 글자 */
const DISMISS_TEXT_BUTTON = [
  /secondaryAction=\{\{\s*label:\s*'(나중에|취소)'/,
  /label:\s*'나중에'/,
  />\s*(나중에|취소)\s*<\/Button>/,
]

/** 아무것도 하지 않는 핸들러. `NoticeModal` 에 넘기면 X 가 서는데 눌러도 닫히지 않는다 */
const NOOP_ON_CLOSE = /onClose[=:]\s*\{?\s*\(\)\s*=>\s*\{\s*\}/

/** 소스 안의 JSX 요소 하나(`<이름 … />` 또는 `<이름 …>`)의 여는 태그 글자. 중괄호 안의 `>` 는 건너뛴다 */
function openingTags(text: string, name: string): string[] {
  const out: string[] = []
  const start = new RegExp(`<${name.replace('.', '\\.')}[\\s>]`, 'g')
  for (let match = start.exec(text); match !== null; match = start.exec(text)) {
    let depth = 0
    let end = match.index + name.length + 1
    for (; end < text.length; end += 1) {
      const ch = text[end]
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
      else if (ch === '>' && depth === 0) break
    }
    out.push(text.slice(match.index, end + 1))
  }
  return out
}

const files = [...sources(join(SRC, 'app')), ...sources(join(SRC, 'components'))]

describe('가운데 모달의 물러나기', () => {
  it('나중에 · 취소 를 글자 버튼으로 그리지 않는다', () => {
    expect(files.length).toBeGreaterThan(100)

    const offenders: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      if (DISMISS_TEXT_BUTTON.some((pattern) => pattern.test(text))) offenders.push(relative(SRC, file))
    }
    expect(offenders).toEqual([])
  })

  // 잠금은 `onClose` 를 넘기지 않는다. 아무것도 안 하는 핸들러를 넘기면 누를 수 없는 X 가 선다.
  it('NoticeModal 에 아무것도 안 하는 onClose 를 넘기지 않는다', () => {
    const offenders: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      if (openingTags(text, 'NoticeModal').some((tag) => NOOP_ON_CLOSE.test(tag))) offenders.push(relative(SRC, file))
    }
    expect(offenders).toEqual([])
  })

  // `NoticeModal` 이 아닌 가운데 모달은 패널을 직접 그린다. 바깥 탭으로 닫히는 모달이면 패널에도 X 가 있어야 한다.
  it('바깥 탭으로 닫히는 모달은 직접 그린 Modal.Card 에 close 를 넘긴다', () => {
    const offenders: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      const modals = openingTags(text, 'Modal')
      const cards = openingTags(text, 'Modal.Card')
      if (modals.length === 0 || cards.length === 0) continue
      const closable = modals.some((tag) => /onClose=/.test(tag) && !NOOP_ON_CLOSE.test(tag))
      if (closable && cards.some((tag) => !/\sclose=/.test(tag))) offenders.push(relative(SRC, file))
    }
    expect(offenders).toEqual([])
  })
})
