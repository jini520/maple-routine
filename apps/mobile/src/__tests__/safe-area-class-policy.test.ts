// NativeWind 의 안전영역 클래스 정책 가드.
//
// `App.tsx` 는 NativeWind 가 `SafeAreaProvider` 에 안전영역 변수를 끼워 넣지 못하게 한다. 끼워 넣으면 안전영역이 바뀔 때마다
// 색을 쓰는 부품이 모두 다시 그려진다. 그래서 `pt-safe` 같은 클래스는 값이 0 이 된다. 안전영역은 `lib/safe-area.ts` 의 훅으로 받는다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(__dirname, '..')

/** `pt-safe` · `h-screen-safe` · `pb-safe-offset-4` · `mb-safe-or-2` · `env(safe-area-inset-top)` */
const SAFE_AREA_CLASS = /["'`\s:](?:-?(?:[pm][trblxyse]?|inset(?:-[xy])?|top|right|bottom|left|start|end)-safe(?:-(?:offset|or)-[^\s"'`]+)?|(?:min-|max-)?h-screen-safe)(?=["'`\s])|safe-area-inset-/

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return entry === '__tests__' || entry === '__fixtures__' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry) ? [path] : []
  })
}

describe('안전영역은 클래스가 아니라 훅으로 받는다', () => {
  it('안전영역 클래스를 쓰는 파일이 없다', () => {
    const offenders = sourceFiles(SRC)
      .filter((path) => SAFE_AREA_CLASS.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path))

    expect(offenders).toEqual([])
  })

  it.each(['className="pt-safe"', "'flex pb-safe-offset-4'", 'className="h-screen-safe"', '`mb-safe-or-2 `'])('%s 를 잡는다', (source) => {
    expect(SAFE_AREA_CLASS.test(source)).toBe(true)
  })

  it.each(["'bottom-safe-area.ts'", "from '../lib/safe-area'", "'react-native-safe-area-context'"])('%s 는 잡지 않는다', (source) => {
    expect(SAFE_AREA_CLASS.test(source)).toBe(false)
  })
})
