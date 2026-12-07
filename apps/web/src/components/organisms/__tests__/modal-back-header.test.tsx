// 뒤로가 있는 창의 머리. `‹` 가 제목 · X 와 한 줄에 서고, 웹 어디서나 같은 뒤로 부품을 쓰는지 본다.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'

import { OnboardingWindow } from '../OnboardingWindow'
import { SignInWindow, type SignInStep } from '../SignInWindow'

const noop = () => {}
const SRC = join(__dirname, '..', '..', '..')
const BACK = 'aria-label="뒤로"'

/** 표시가 든 단추를 품은 가장 가까운 요소의 마크업. 머리 줄이다 */
function rowAround(html: string, marker: string): string {
  const buttonStart = html.lastIndexOf('<', html.indexOf(marker))
  const tag = /<(\/?)([a-z0-9]+)[^>]*?(\/?)>/g
  const stack: number[] = []
  for (let m = tag.exec(html); m !== null && m.index < buttonStart; m = tag.exec(html)) {
    if (m[3] === '/') continue
    if (m[1] === '/') stack.pop()
    else stack.push(m.index)
  }
  const start = stack.at(-1) ?? 0
  tag.lastIndex = start
  let depth = 0
  for (let m = tag.exec(html); m !== null; m = tag.exec(html)) {
    if (m[3] === '/') continue
    depth += m[1] === '/' ? -1 : 1
    if (depth === 0) return html.slice(start, tag.lastIndex)
  }
  return html.slice(start)
}

function signIn(step: SignInStep) {
  return renderToStaticMarkup(
    <SignInWindow
      step={step}
      nexonLoginEnabled
      onOpenFaq={noop}
      onClose={noop}
      onBack={noop}
      onNexonLogin={noop}
      onStartWithApiKey={noop}
      onContinueWithApiKey={noop}
      apiKeyForm={<form />}
    />,
  )
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

describe('뒤로가 있는 창의 머리', () => {
  // 창마다 뒤로를 찾는 자리가 다르면 같은 일을 하는 단추를 매번 찾아야 한다. 앱 시트의 `‹ 제목` 과 같은 한 줄이다.
  it('로그인 경고 · 키 입력은 `‹` · 제목 · X 가 한 줄이다', () => {
    const warning = rowAround(signIn('warning'), BACK)
    const key = rowAround(signIn('key'), BACK)

    expect(warning).toContain('API 키로 시작할까요?</h2>')
    expect(warning).toContain('aria-label="닫기"')
    expect(key).toContain('API 키로 시작하기</h2>')
    expect(key).toContain('aria-label="닫기"')
  })

  it('온보딩 창은 `‹` · 제목 · `자주 묻는 질문` 이 한 줄이고 설명만 그 아래다', () => {
    const html = renderToStaticMarkup(
      <OnboardingWindow title="관리할 캐릭터를 선택해주세요" description="설명 한 줄" onBack={noop} onOpenFaq={noop} action={{ label: '계속하기', onClick: noop }}>
        <div />
      </OnboardingWindow>,
    )
    const row = rowAround(html, BACK)

    expect(row).toContain('관리할 캐릭터를 선택해주세요</h2>')
    expect(row).toContain('자주 묻는 질문')
    expect(row).not.toContain('설명 한 줄')
  })

  it('`‹` 는 바탕 원 없는 24 꺾쇠다', () => {
    const button = /<button[^>]*aria-label="뒤로"[^>]*>.*?<\/button>/.exec(signIn('key'))?.[0] ?? ''

    expect(button).toContain('lucide-chevron-left')
    expect(button).toContain('width="24"')
    expect(button).not.toContain('rounded-full')
  })

  // 창마다 뒤로를 따로 그리면 꺾쇠 크기 · 화살표 모양이 창마다 갈린다. 뒤로는 한 부품에서만 그린다. 페이지 제목 줄의
  // ←(`PageTitleRow`)는 창이 아니라 이 규칙 밖이다.
  it('창은 뒤로 단추를 직접 그리지 않고 `ModalBackButton` 을 쓴다', () => {
    const offenders = sourceFiles(SRC)
      .filter((path) => /(Modals?|Window)\.tsx$/.test(path))
      .filter((path) => {
        const source = readFileSync(path, 'utf8')
        const arrow = /import \{[^}]*\b(ChevronLeft|ArrowLeft)\b[^}]*\} from 'lucide-react'/.test(source)
        return arrow || source.includes('aria-label="뒤로"') || source.includes('icon="back"')
      })
      .map((path) => relative(SRC, path))

    expect(offenders).toEqual([])
  })
})
