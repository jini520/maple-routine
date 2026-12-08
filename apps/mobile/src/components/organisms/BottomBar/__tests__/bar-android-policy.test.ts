// 안드로이드 바와 iOS 바가 서로의 코드를 가져오지 않는지, 안드로이드 바가 UI 스레드에서만 움직이는지 소스로 본다.
// 렌더로는 볼 수 없다. jest 는 플랫폼 파일 가운데 iOS 파일만 고르고, 애니메이션 스타일이 어떤 칸을 내는지는 값이 아니라 식에 있다.
import { readFileSync } from 'fs'
import { join } from 'path'

const dir = join(__dirname, '..')
const read = (name: string) => readFileSync(join(dir, name), 'utf8')

/** 소스가 가져오는 모듈 이름 전부. */
function importsOf(source: string): string[] {
  return [...source.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1])
}

/** `useAnimatedStyle(` 마다 짝이 맞는 닫는 괄호까지의 본문. */
function animatedStyleBodies(source: string): string[] {
  const bodies: string[] = []
  for (const match of source.matchAll(/useAnimatedStyle\(/g)) {
    const start = (match.index ?? 0) + match[0].length
    let depth = 1
    let at = start
    while (depth > 0 && at < source.length) {
      if (source[at] === '(') depth += 1
      if (source[at] === ')') depth -= 1
      at += 1
    }
    bodies.push(source.slice(start, at - 1))
  }
  return bodies
}

describe('안드로이드 바는 iOS 바와 코드를 나눈다', () => {
  const android = read('BottomBar.android.tsx')

  // 렌즈 · 유리 · Skia 는 iOS 바의 것이다. 안드로이드 바가 가져오면 안드로이드에서 쓰지 않는 코드가 번들과 첫 그리기에 든다.
  it('안드로이드 바는 iOS 바 · 렌즈 · Skia · 유리를 가져오지 않는다', () => {
    const imports = importsOf(android)

    expect(imports.length).toBeGreaterThan(0)
    for (const name of imports) {
      expect([name, /BottomBar\.ios|\/BottomBar$|BarLens|lens-|react-native-skia|expo-glass-effect/.test(name)]).toEqual([name, false])
    }
  })

  // iOS 파일에 안드로이드 분기가 다시 생기면 두 바가 한 파일에서 갈리던 때로 돌아간다.
  it('iOS 바는 플랫폼으로 갈리지 않는다', () => {
    expect(read('BottomBar.ios.tsx')).not.toMatch(/Platform\.OS/)
  })

  // 확장자가 없는 입구는 타입 검사만 본다. 여기에 구현을 두면 앱 번들은 쓰지 않는데 타입 검사만 그 코드를 본다.
  it('확장자가 없는 입구는 다시 내보내기만 한다', () => {
    const lines = read('BottomBar.tsx')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('/**') && !line.startsWith('*'))

    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) expect(line).toMatch(/^export (type )?\{[^}]+\} from '\.\/[\w.-]+'$/)
  })
})

describe('안드로이드 바는 UI 스레드에서만 움직인다', () => {
  const android = read('BottomBar.android.tsx')

  // 레이아웃 애니메이션은 마운트 · 언마운트와 배치를 바꿔 프레임마다 Fabric 커밋을 돌린다. 행은 미리 마운트하고 불투명도만 바꾼다.
  it('레이아웃 애니메이션을 쓰지 않는다', () => {
    expect(android).not.toMatch(/\b(entering|exiting|layout)=\{/)
    expect(android).not.toMatch(/\b(FadeIn|FadeOut|LinearTransition|Layout)\b/)
  })

  // 새 페이지의 첫 그리기가 UI 스레드를 35~185ms 멈추게 해서, 시간을 두고 도는 움직임은 멈췄다가 튄다. 바는 누른 결과를 한 프레임에 바꾼다.
  it('시간을 두고 움직이는 애니메이션을 쓰지 않는다', () => {
    expect(android).not.toMatch(/\bwith(Spring|Timing|Decay|Sequence|Delay|Repeat)\b/)
    expect(android).not.toMatch(/\b[A-Z_]+_SPRING\b/)
  })

  // 배치 값(폭 · 자리 · 여백)을 바꾸면 프레임마다 다시 배치하고 다시 그린다. 새 페이지를 그리는 동안에는 그 일이 밀려 바가 멈췄다가 튄다.
  it('애니메이션 스타일은 transform 과 opacity 만 낸다', () => {
    const bodies = animatedStyleBodies(android)

    expect(bodies.length).toBeGreaterThan(0)
    for (const body of bodies) {
      const keys = [...body.matchAll(/[{,]\s*([A-Za-z]+)\s*:/g)].map((match) => match[1])
      expect(keys.length).toBeGreaterThan(0)
      for (const key of keys) expect([key, ['opacity', 'transform', 'translateX', 'translateY', 'scale'].includes(key)]).toEqual([key, true])
    }
  })
})
