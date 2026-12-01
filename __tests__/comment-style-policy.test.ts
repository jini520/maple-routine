// 저장소의 소스 문체 가드. 패키지의 `src/` 밖에 있는 설정 · 스크립트 · 네이티브 모듈을 본다.
//
// 설정 · 스크립트 · 네이티브 모듈도 같은 사람이 같은 글로 쓴다. 이 가드가 `src/` 만 보는 동안 그쪽에
// `—` 가 백 줄 가까이 쌓였다. 문서(`docs/` · `*.md`)는 표의 빈 칸과 넥슨 가이드 원문이 있어 뺀다.
// 패키지의 `src/` 는 패키지마다의 `src/__tests__/comment-style-policy.test.ts` 가 더 많은 규칙으로 본다.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const REPO_ROOT = join(__dirname, '..')
/** 이 파일은 기호를 **검사 대상으로** 들고 있어야 해서 스스로를 뺀다. */
const SELF = '__tests__/comment-style-policy.test.ts'

/** 패키지마다의 `src/`(`apps/mobile/src` 등). 저장소 루트 기준 경로다. */
function sourceDirs(): string[] {
  return ['apps', 'packages']
    .filter((group) => existsSync(join(REPO_ROOT, group)))
    .flatMap((group) => readdirSync(join(REPO_ROOT, group)).map((name) => `${group}/${name}/src`))
    .filter((rel) => existsSync(join(REPO_ROOT, rel)))
}

describe('패키지 src 밖의 소스 문체', () => {
  const SOURCE_DIRS = sourceDirs()
  const SOURCES = execFileSync('git', ['ls-files'], { cwd: REPO_ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(
      (rel) =>
        /\.(m?[jt]sx?|cjs|py|kt|swift|gradle|toml|podspec|sh)$|(^|\/)\.gitignore$|(^|\/)\.env\.example$/.test(rel) &&
        rel !== SELF &&
        !SOURCE_DIRS.some((dir) => rel.startsWith(`${dir}/`)) &&
        existsSync(join(REPO_ROOT, rel)),
    )

  function outside(mark: RegExp): string[] {
    const out: string[] = []
    for (const rel of SOURCES) {
      for (const [i, line] of readFileSync(join(REPO_ROOT, rel), 'utf8').split('\n').entries()) {
        if (mark.test(line)) out.push(`${rel}:${i + 1}: ${line.trim().slice(0, 60)}`)
      }
    }
    return out
  }

  it('훑을 것을 실제로 찾았다', () => {
    expect(SOURCE_DIRS).toContain('apps/mobile/src')
    expect(SOURCES.length).toBeGreaterThan(30)
    expect(SOURCES).toEqual(expect.arrayContaining(['apps/mobile/app.config.js', 'scripts/adr-number.mjs']))
  })

  it('`—` · `«»` · `「」` 를 쓰지 않는다', () => {
    expect(outside(/[—«»「」]/)).toEqual([])
  })
})
