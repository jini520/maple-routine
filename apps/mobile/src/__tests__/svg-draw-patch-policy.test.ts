// 안드로이드 페이지 첫 그리기를 줄이는 라이브러리 패치 둘이 걸려 있는지 본다.
//
// 두 패치가 줄이는 것은 안드로이드가 그리는 비용과 네이티브 이벤트 처리라서 jest 로는 볼 수 없다. 패치가 빠져도 설치와 화면은
// 그대로이고 페이지가 처음 그려지는 프레임만 다시 길어진다. 그래서 패치 파일 · 설치 설정 · 깔린 파일을 본다.
//
// react-native-svg 는 SVG 글자를 그릴 때마다 두께 변형 글꼴을 새로 만든다. 두께는 이미 `Typeface.create` 가 주므로, 앱이 쓰지
// 않는 `fontVariationSettings` 가 있을 때만 변형 글꼴을 만들게 한다. Reanimated 는 UI 스레드에서 들어온 이벤트를 듣는 워크릿이
// 없어도 모두 UI 런타임에 넘긴다. 다른 스레드에서 들어온 이벤트처럼 듣는 워크릿이 있을 때만 넘기게 한다.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const APP_ROOT = join(__dirname, '..', '..')
const REPO_ROOT = join(APP_ROOT, '..', '..')
const PATCH_DIR = join(APP_ROOT, 'patches')

/** 버전이 오르면 패치 파일 이름이 바뀌므로 앞부분으로 찾는다. 버전을 올리면 이 테스트가 패치를 다시 보라고 실패한다. */
function patchFile(prefix: string): string {
  const files = readdirSync(PATCH_DIR).filter((file) => file.startsWith(prefix))
  expect(files).toHaveLength(1)
  return files[0]
}

function workspaceLine(packageName: string): string | undefined {
  const workspace = readFileSync(join(REPO_ROOT, 'pnpm-workspace.yaml'), 'utf8')
  const section = workspace.slice(workspace.indexOf('patchedDependencies:'))
  return section.split('\n').find((line) => line.trimStart().startsWith(`${packageName}@`))
}

function installed(packageName: string, path: string): string {
  return readFileSync(join(dirname(require.resolve(`${packageName}/package.json`)), path), 'utf8')
}

function count(text: string, part: string): number {
  return text.split(part).length - 1
}

const SVG_GUARD = 'if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !font.fontVariationSettings.isEmpty()) {'

describe('SVG 글자는 두께마다 변형 글꼴을 만들지 않는다', () => {
  it('패치가 두 그리기 자리 모두에서 fontVariationSettings 가 있을 때만 변형 글꼴을 만든다', () => {
    const body = readFileSync(join(PATCH_DIR, patchFile('react-native-svg+')), 'utf8')

    expect(count(body, `+      ${SVG_GUARD}`)).toBe(2)
  })

  it('pnpm 이 설치하면서 패치를 적용한다', () => {
    expect(workspaceLine('react-native-svg')?.trim().endsWith(`: apps/mobile/patches/${patchFile('react-native-svg+')}`)).toBe(true)
  })

  // 설정만 보면 pnpm 이 패치를 못 적용하고 넘어간 설치를 놓친다. 실제로 깔린 파일을 본다.
  it('설치된 TSpanView 의 변형 글꼴 호출이 모두 그 조건 안에 있다', () => {
    const java = installed('react-native-svg', 'android/src/main/java/com/horcrux/svg/TSpanView.java')

    expect(count(java, 'paint.setFontVariationSettings(')).toBe(2)
    expect(count(java, SVG_GUARD)).toBe(2)
  })
})

describe('듣는 워크릿이 없는 이벤트는 UI 스레드에서도 건너뛴다', () => {
  /** `if (UiThreadUtil.isOnUiThread())` 블록의 시작부터 이벤트를 UI 런타임에 넘기는 호출까지. */
  const onUiThreadBlock = (source: string): string => {
    const start = source.indexOf('if (UiThreadUtil.isOnUiThread()) {')
    const end = source.indexOf('handleEvent(event)', start)
    expect(start).toBeGreaterThan(0)
    expect(end).toBeGreaterThan(start)
    return source.slice(start, end)
  }

  it('패치가 UI 스레드에서 들어온 이벤트에 듣는 워크릿 검사를 더한다', () => {
    const body = readFileSync(join(PATCH_DIR, patchFile('react-native-reanimated+')), 'utf8')

    expect(body).toContain('+                if (!mNativeProxy!!.isAnyHandlerWaitingForEvent(')
  })

  it('pnpm 이 설치하면서 패치를 적용한다', () => {
    expect(
      workspaceLine('react-native-reanimated')?.trim().endsWith(`: apps/mobile/patches/${patchFile('react-native-reanimated+')}`),
    ).toBe(true)
  })

  it('설치된 NodesManager 가 UI 스레드 이벤트를 넘기기 전에 듣는 워크릿을 본다', () => {
    const kotlin = installed('react-native-reanimated', 'android/src/main/java/com/swmansion/reanimated/NodesManager.kt')

    expect(onUiThreadBlock(kotlin)).toContain('isAnyHandlerWaitingForEvent(')
  })
})
