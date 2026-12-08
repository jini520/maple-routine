// `react-native` 의 `Image` 에 주소 그림(`uri`)을 넘기는 곳이 없는지 본다.
//
// 넥슨 캐릭터 그림 응답에는 캐시 헤더가 없다. RN `Image` 로 그리면 iOS 가 받아 둔 사본을 다시 쓰지 않고 그릴 때마다 서버에
// 다시 요청한다. 앱이 백그라운드에서 돌아온 직후 그 요청이 실패하면, RN `Image` 는 다시 시도하지 않아 빈 칸이 남았다.
// 그래서 주소 그림은 디스크에 남기고 다시 받는 `DiskCachedImage` 나 `expo-image` 로 그린다. 렌더로는 어느 부품을 골랐는지
// 묻기 어려워 소스로 묻는다.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(__dirname, '..')

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '__tests__' || entry.name === '__fixtures__') return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return tsxFiles(path)
    return entry.name.endsWith('.tsx') ? [path] : []
  })
}

/** `react-native` 에서 가져온 `Image` 의 이 파일 안 이름. 안 가져왔으면 `null` 이다. */
function rnImageNameOf(source: string): string | null {
  for (const match of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*'react-native'/g)) {
    for (const part of match[1].split(',')) {
      const [imported, local] = part.trim().split(/\s+as\s+/)
      if (imported === 'Image') return local ?? imported
    }
  }
  return null
}

/** 여는 태그 하나. `source={{ uri: url }}` 처럼 중괄호 안의 `>` 는 태그의 끝이 아니다. */
function openingTag(source: string, start: number): string {
  let depth = 0
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i]
    if (ch === '{') depth += 1
    else if (ch === '}') depth -= 1
    else if (ch === '>' && depth === 0) return source.slice(start, i + 1)
  }
  return source.slice(start)
}

it('`react-native` 의 `Image` 에는 주소 그림을 넘기지 않는다', () => {
  const offenders: string[] = []
  for (const file of tsxFiles(SRC)) {
    const source = readFileSync(file, 'utf8')
    const name = rnImageNameOf(source)
    if (name === null) continue
    for (const match of source.matchAll(new RegExp(`<${name}\\b`, 'g'))) {
      if (/\buri\b/.test(openingTag(source, match.index))) offenders.push(relative(SRC, file))
    }
  }

  expect(offenders).toEqual([])
})

it('검사가 `react-native` 의 `Image` 를 쓰는 파일을 실제로 찾는다', () => {
  const found = tsxFiles(SRC).filter((file) => rnImageNameOf(readFileSync(file, 'utf8')) !== null)

  expect(found.length).toBeGreaterThan(0)
})
