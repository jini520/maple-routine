// 안드로이드에서 Reanimated 가 지워진 뷰에 속성을 쓰지 않게 하는 패치가 걸려 있는지 본다.
//
// 지워진 뷰에 쓰는 일은 안드로이드 네이티브 안에서 일어나서 jest 로는 볼 수 없다. 패치가 빠져도 설치와 화면은 그대로이고,
// 통계를 처음 열 때 스켈레톤이 지워진 뒤 쓰기가 수천 번 실패하며 앱이 멈춘다. 그래서 패치 파일 · 설치 설정 · 깔린 파일을 본다.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const APP_ROOT = join(__dirname, '..', '..')
const REPO_ROOT = join(APP_ROOT, '..', '..')
const PATCH_DIR = join(APP_ROOT, 'patches')

const VIEW_CHECK = 'getViewExistsMethod?.invoke(mountingManager, viewTag) == false'
const WRITE = 'updatePropsSynchronouslyMethod.invoke(mountingManager, viewTag, props)'
const ONE_LINE_LOG = 'Log.w("Reanimated", "synchronouslyUpdateUIProps failed for tag $viewTag: ${e.cause ?: e}")'

/** 버전이 오르면 패치 파일 이름이 바뀌므로 앞부분으로 찾는다. 버전을 올리면 이 테스트가 패치를 다시 보라고 실패한다. */
function patchFile(): string {
  const files = readdirSync(PATCH_DIR).filter((file) => file.startsWith('react-native-reanimated+'))
  expect(files).toHaveLength(1)
  return files[0]
}

/** `synchronouslyUpdateUIProps` 의 몸통. 다음 함수의 `@DoNotStrip` 앞까지. */
function synchronousWrite(kotlin: string): string {
  const start = kotlin.indexOf('fun synchronouslyUpdateUIProps(')
  const end = kotlin.indexOf('@DoNotStrip', start)
  expect(start).toBeGreaterThan(0)
  expect(end).toBeGreaterThan(start)
  return kotlin.slice(start, end)
}

describe('안드로이드에서 지워진 뷰에는 속성을 쓰지 않는다', () => {
  it('패치가 동기 쓰기 앞에 뷰 확인을 넣고 실패를 한 줄로 적게 바꾼다', () => {
    const added = readFileSync(join(PATCH_DIR, patchFile()), 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('+'))
      .join('\n')

    expect(added).toContain(`if (${VIEW_CHECK}) {`)
    expect(added).toContain(ONE_LINE_LOG)
  })

  it('pnpm 이 설치하면서 패치를 적용한다', () => {
    const workspace = readFileSync(join(REPO_ROOT, 'pnpm-workspace.yaml'), 'utf8')
    const section = workspace.slice(workspace.indexOf('patchedDependencies:'))
    const line = section.split('\n').find((entry) => entry.trimStart().startsWith('react-native-reanimated@'))

    expect(line?.trim().endsWith(`: apps/mobile/patches/${patchFile()}`)).toBe(true)
  })

  it('깔린 NativeProxy 가 쓰기 전에 뷰가 있는지 보고, 실패해도 예외의 스택을 남기지 않는다', () => {
    const kotlin = readFileSync(
      join(dirname(require.resolve('react-native-reanimated/package.json')), 'android/src/main/java/com/swmansion/reanimated/NativeProxy.kt'),
      'utf8',
    )
    const body = synchronousWrite(kotlin)

    expect(body.indexOf(VIEW_CHECK)).toBeGreaterThan(-1)
    expect(body.indexOf(WRITE)).toBeGreaterThan(body.indexOf(VIEW_CHECK))
    expect(body).toContain(ONE_LINE_LOG)
    expect(body).not.toContain('", e)')
  })
})
