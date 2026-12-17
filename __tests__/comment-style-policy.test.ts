// 저장소의 주석 문체 가드.
//
// 장식 기호는 한 번 걷어도 다음 세션이 다시 들인다. 문서에만 적힌 규칙은 그렇게 썩는다.
// 여기서 세 가지를 못박는다.
//
//   1. `«»` 를 안 쓴다. 볼드가 그 자리다.
//   2. `「」` 를 안 쓴다. 백틱이 그 자리다.
//   3. `—` 를 문장을 끊거나 괄호로 쓰지 않는다. 마침표나 쌍점이 그 자리다.
//
// 패키지의 소스 폴더(앱은 `apps/mobile/src`, `src` 가 없는 core 는 `packages/core` 자체)에는 규칙을 모두 건다.
// 기호 둘은 데이터 `.json` 과 `.md` 의 설명 글까지 본다. 주석이 아니지만 같은 사람이 같은 뜻으로 쓰는 자리이고,
// `.ts` 만 보던 사이에 스물한 건이 쌓여 있었다. `—` 는 그 글에서 날짜와 설명을 잇는 목록 구분자라 소스에만 건다.
// 셋째만 예외가 또 있다. 아래 `DASH_ALLOWED` 를 볼 것.
//
// 그 밖의 설정 · 스크립트 · 네이티브 모듈은 세 기호만 본다. 같은 사람이 같은 글로 쓰는데, 가드가 `src/` 만 보는
// 동안 그쪽에 `—` 가 백 줄 가까이 쌓였다. 문서(`docs/` · `*.md`)는 표의 빈 칸과 넥슨 가이드 원문이 있어 뺀다.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const REPO_ROOT = join(__dirname, '..')
/** 이 파일은 기호를 **검사 대상으로** 들고 있어야 해서 스스로를 뺀다. */
const SELF = '__tests__/comment-style-policy.test.ts'

/**
 * `—` 가 남아도 되는 자리. 저장소 루트 기준 경로다.
 *
 * 문장을 끊는 쓰임이 아니라서 규칙 밖이다. 새로 더할 때는 **왜 문장이 아닌지**를 함께 적을 것.
 */
const DASH_ALLOWED: ReadonlyArray<{ file: string; why: string }> = [
  {
    file: 'packages/core/lib/boss/boss-profit-period.ts',
    why: '표의 빈 칸(`| — |`)이라 `해당 없음` 이지 문장을 끊는 것이 아니다',
  },
]

/** 패키지의 소스 폴더. `src` 가 있으면 그 폴더, 없으면 패키지 폴더다. 저장소 루트 기준 경로다. */
function sourceDirs(): string[] {
  return ['apps', 'packages']
    .filter((group) => existsSync(join(REPO_ROOT, group)))
    .flatMap((group) => readdirSync(join(REPO_ROOT, group)).map((name) => `${group}/${name}`))
    .filter((pkg) => existsSync(join(REPO_ROOT, pkg, 'package.json')))
    .map((pkg) => (existsSync(join(REPO_ROOT, pkg, 'src')) ? `${pkg}/src` : pkg))
}

/** 폴더 아래에서 이름이 `kind` 에 맞는 파일. 저장소 루트 기준 경로다. */
function filesUnder(dir: string, kind: RegExp): string[] {
  const out: string[] = []
  for (const entry of readdirSync(join(REPO_ROOT, dir))) {
    const rel = `${dir}/${entry}`
    if (statSync(join(REPO_ROOT, rel)).isDirectory()) {
      if (entry !== 'node_modules') out.push(...filesUnder(rel, kind))
    } else if (kind.test(entry)) out.push(rel)
  }
  return out
}

const SOURCE_DIRS = sourceDirs()
const FILES = SOURCE_DIRS.flatMap((dir) => filesUnder(dir, /\.tsx?$/))
/** 기호 둘이 보는 것. 소스에 데이터 `.json` 과 `.md` 의 설명 글을 더한다. */
const MARK_FILES = [...FILES, ...SOURCE_DIRS.flatMap((dir) => filesUnder(dir, /\.(json|md)$/))]

/** 위 두 목록에 없는 설정 · 스크립트 · 네이티브 모듈. 소스 폴더 안의 설정 `.js` 도 여기서 본다. */
const covered = new Set(MARK_FILES)
const OUTSIDE = execFileSync('git', ['ls-files'], { cwd: REPO_ROOT, encoding: 'utf8' })
  .split('\n')
  .filter(
    (rel) =>
      /\.(m?[jt]sx?|cjs|py|kt|swift|gradle|toml|podspec|sh)$|(^|\/)\.gitignore$|(^|\/)\.env\.example$/.test(rel) &&
      rel !== SELF &&
      !covered.has(rel) &&
      existsSync(join(REPO_ROOT, rel)),
  )

function offenders(mark: RegExp, files: string[], allow: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = []
  for (const rel of files) {
    if (allow.has(rel)) continue
    for (const [i, line] of readFileSync(join(REPO_ROOT, rel), 'utf8').split('\n').entries()) {
      if (mark.test(line)) out.push(`${rel}:${i + 1}: ${line.trim().slice(0, 60)}`)
    }
  }
  return out
}

describe('패키지 소스 폴더의 주석 문체', () => {
  it('훑을 것을 실제로 찾았다', () => {
    expect(SOURCE_DIRS).toEqual(expect.arrayContaining(['apps/mobile/src', 'packages/core']))
    expect(FILES.length).toBeGreaterThan(600)
    expect(MARK_FILES.length).toBeGreaterThan(FILES.length)
  })

  it('`«»` 를 쓰지 않는다', () => {
    expect(offenders(/[«»]/, MARK_FILES)).toEqual([])
  })

  it('`「」` 를 쓰지 않는다', () => {
    expect(offenders(/[「」]/, MARK_FILES)).toEqual([])
  })

  it('`—` 는 허용 목록의 자리에만 남는다', () => {
    const allow = new Set(DASH_ALLOWED.map((a) => a.file))
    expect(offenders(/—/, FILES, allow)).toEqual([])
  })

  it('파일 머리 주석은 JSDoc 이다', () => {
    // `//` 는 선언에 안 붙어서 호출부에서 마우스를 올려도 안 보인다. `/** */` 는 붙는다.
    // 머리 주석이 아예 없는 파일은 규칙 밖이다. 테스트 파일도 뺀다.
    const slash: string[] = []
    for (const rel of FILES) {
      if (rel.includes('__tests__')) continue
      const first = readFileSync(join(REPO_ROOT, rel), 'utf8')
        .split('\n')
        .find((l) => l.trim() !== '')
      if (first?.trim().startsWith('//') === true) slash.push(rel)
    }

    expect(slash).toEqual([])
  })

  it('비유 `갈래` · `벽지` 를 쓰지 않는다', () => {
    // 그 말로 소스를 검색해도 가리키는 코드가 안 나온다. 규칙이 문서에만 있는 동안 `갈래` 가 800줄 넘게
    // 쌓였다. 게임 사냥터 이름(`세 갈래길`)은 데이터 `.json` 에만 있어 `.ts` · `.tsx` 만 본다.
    expect(offenders(/갈래|벽지/, FILES)).toEqual([])
  })

  it('허용 목록이 낡지 않았다', () => {
    // 그 파일에서 `—` 가 사라졌으면 목록에서도 빼야 한다. 안 그러면 예외가 조용히 쌓인다.
    const stale = DASH_ALLOWED.filter((a) => !readFileSync(join(REPO_ROOT, a.file), 'utf8').includes('—'))

    expect(stale.map((s) => s.file)).toEqual([])
  })
})

describe('패키지 소스 폴더 밖의 소스 문체', () => {
  it('훑을 것을 실제로 찾았다', () => {
    expect(OUTSIDE.length).toBeGreaterThan(30)
    expect(OUTSIDE).toEqual(
      expect.arrayContaining(['apps/mobile/app.config.js', 'packages/core/jest.config.js', 'scripts/adr-number.mjs']),
    )
  })

  it('`—` · `«»` · `「」` 를 쓰지 않는다', () => {
    expect(offenders(/[—«»「」]/, OUTSIDE)).toEqual([])
  })
})
