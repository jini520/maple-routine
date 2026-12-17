// 코드가 원본이고 아티팩트의 그림은 사본이다. 부품이나 토큰의 소스를 고치고 그림을 맞추지 않으면 사본이 낡는데, 문장으로만
// 둔 규칙은 지켜지지 않았다. 그래서 그림을 맞춘 때의 소스 해시를 기록해 두고, 지금 소스와 다르면 여기서 실패한다.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { BUNDLE, CANVAS, CANVAS_DIR, FOUNDATIONS, checkRecord, checkScreens, hashComponent, hashScreens, listComponentKeys, readPages } from '../design-record.mjs'

// 실행한 폴더가 아니라 이 파일 기준으로 앱 폴더를 잡는다. 저장소 루트에서 jest 를 돌려도 같은 폴더를 본다.
// jest 가 이 파일을 CJS 로 바꿔 돌려서 `__dirname` 이 있다.
const ROOT = join(__dirname, '..', '..')

describe('디자인 기록 정책', () => {
  const record = JSON.parse(readFileSync(join(ROOT, 'scripts', 'design-record.json'), 'utf8'))
  const result = checkRecord(ROOT, record)

  it('부품 폴더마다 기록 항목이 있다. 새 부품은 그림도 그리고 기록에 더한다', () => {
    expect(result.missing).toEqual([])
  })

  it('기록에만 있고 폴더가 없는 항목이 없다. 지운 부품은 그림에서도 지우고 기록에서 뺀다', () => {
    expect(result.extra).toEqual([])
  })

  it('맞춘 항목의 소스가 그 뒤로 바뀌지 않았다. 바뀌었으면 그 항목이 가리키는 아티팩트의 부품을 맞추고 스크립트로 다시 기록한다', () => {
    expect(result.stale).toEqual([])
  })

  it('맞춘 항목은 아티팩트의 부품 이름 하나를 갖고, 기록이 그 아티팩트를 가리킨다', () => {
    expect(result.invalid).toEqual([])
  })

  it('모든 항목이 그림에 맞춰져 있다. 처음 옮기기(#1215)가 끝나 아직 안 옮긴 항목(pending)을 받지 않는다', () => {
    expect(result.pending).toEqual([])
  })

  it('부품 폴더를 실제로 읽는다', () => {
    expect(listComponentKeys(ROOT).length).toBeGreaterThan(60)
    expect(Object.keys(record.entries)).toContain(FOUNDATIONS)
    expect(Object.keys(record.entries)).toContain(BUNDLE)
  })
})

describe('부품 해시', () => {
  let root

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'design-record-'))
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  const write = (relative, text) => {
    const path = join(root, 'src', 'components', relative)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  const hash = () => hashComponent(root, 'atoms/Chip')

  const BASE = [
    "import { Text } from 'react-native'",
    '',
    '/** 칩 */',
    'export function Chip({ label }: { label: string }) {',
    '  // 라벨만 그린다',
    '  return (',
    '    <Text className="text-xs font-bold">',
    '      {/* 라벨 */}',
    '      {label} 개',
    '    </Text>',
    '  )',
    '}',
    '',
  ].join('\n')

  it('주석만 바꾸면 그대로다', () => {
    write('atoms/Chip/Chip.tsx', BASE)
    const before = hash()
    write(
      'atoms/Chip/Chip.tsx',
      BASE.replace('/** 칩 */', '/**\n * 작은 칩\n * @example <Chip />\n */').replace('// 라벨만 그린다', '// 바꾼 설명').replace('{/* 라벨 */}', '{/* 바꾼 JSX 주석 */}'),
    )
    expect(hash()).toBe(before)
  })

  it('주석을 지우거나 더해도, 줄바꿈과 들여쓰기만 바꿔도 그대로다', () => {
    write('atoms/Chip/Chip.tsx', BASE)
    const before = hash()
    write(
      'atoms/Chip/Chip.tsx',
      BASE.replace('/** 칩 */\n', '').replace('      {/* 라벨 */}\n', '').replace('  return (', '\n\n    return (  // 새 주석'),
    )
    expect(hash()).toBe(before)
  })

  it('코드가 바뀌면 달라진다', () => {
    write('atoms/Chip/Chip.tsx', BASE)
    const before = hash()
    write('atoms/Chip/Chip.tsx', BASE.replace('font-bold', 'font-semibold'))
    expect(hash()).not.toBe(before)
  })

  it('글자 안의 공백이 바뀌면 달라진다', () => {
    write('atoms/Chip/Chip.tsx', BASE.replace('"text-xs font-bold"', "{`text-xs ${'x'}`}"))
    const before = hash()
    write('atoms/Chip/Chip.tsx', BASE.replace('"text-xs font-bold"', "{`text-xs  ${'x'}`}"))
    expect(hash()).not.toBe(before)
  })

  it('JSX 안의 글자가 바뀌면 달라진다', () => {
    write('atoms/Chip/Chip.tsx', BASE)
    const before = hash()
    write('atoms/Chip/Chip.tsx', BASE.replace('{label} 개', '{label} 장'))
    expect(hash()).not.toBe(before)
  })

  it('같은 폴더의 다른 소스 파일도 본다', () => {
    write('atoms/Chip/Chip.tsx', BASE)
    const before = hash()
    write('atoms/Chip/variants.ts', "export const SIZES = ['sm'] as const\n")
    expect(hash()).not.toBe(before)
  })

  it('테스트는 보지 않는다', () => {
    write('atoms/Chip/Chip.tsx', BASE)
    const before = hash()
    write('atoms/Chip/__tests__/Chip.test.tsx', "it('그린다', () => {})\n")
    write('atoms/Chip/Chip.spec.ts', "it('그린다', () => {})\n")
    expect(hash()).toBe(before)
  })

  // 아티팩트의 부품은 브라우저 판과 카드로 그린다. 둘만 고쳐도 아티팩트를 다시 올리게 한다
  it('앱 디자인 시스템의 브라우저 판과 카드도 본다', () => {
    const designSystem = (relative, text) => {
      const path = join(root, 'design-system', relative)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
    }
    write('atoms/Chip/Chip.tsx', BASE)
    const app = hash()
    designSystem('parts/atoms/Chip.tsx', 'export function Chip() { return null }\n')
    const part = hash()
    expect(part).not.toBe(app)
    designSystem('previews/atoms/Chip.tsx', 'export const cards = { Chip: { height: 40 } }\n')
    const card = hash()
    expect(card).not.toBe(part)
    designSystem('previews/atoms/Chip.tsx', 'export const cards = { Chip: { height: 80 } }\n')
    const taller = hash()
    expect(taller).not.toBe(card)
    designSystem('parts/atoms/Other.tsx', 'export const Other = 1\n')
    designSystem('previews/atoms/Other.tsx', 'export const cards = {}\n')
    expect(hash()).toBe(taller)
  })
})

describe('기록 대조', () => {
  // 앱 디자인 시스템 아티팩트의 slug 꼴
  const ARTIFACT = '0f8fad5b-d9cb-469f-a165-70867728950e'

  // 글자 계단은 앱 폴더 밖(`packages/tokens`)에 있어, 임시 폴더에 저장소 모양(`apps/mobile` · `packages/tokens`)을 세운다.
  let base
  let root
  let typography

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), 'design-record-'))
    root = join(base, 'apps', 'mobile')
    typography = join(base, 'packages', 'tokens', 'typography.cjs')
    mkdirSync(dirname(typography), { recursive: true })
    const component = join(root, 'src', 'components', 'atoms', 'Chip')
    mkdirSync(join(component, '__tests__'), { recursive: true })
    writeFileSync(join(component, 'Chip.tsx'), 'export const Chip = 1\n')
    mkdirSync(join(root, 'src', 'components', 'molecules', 'Row'), { recursive: true })
    writeFileSync(join(root, 'src', 'components', 'molecules', 'Row', 'Row.tsx'), 'export const Row = 1\n')
    mkdirSync(join(root, 'src', 'components', '__tests__'), { recursive: true })
    mkdirSync(join(root, 'src', 'data'), { recursive: true })
    writeFileSync(join(root, 'src', 'data', 'job-themes.json'), '{"a":1}')
    writeFileSync(typography, 'module.exports = {}\n')
    writeFileSync(join(root, 'tailwind-v4-axes.cjs'), 'module.exports = {}\n')
    for (const file of BUNDLE_FILES) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), `// ${file}\n`)
    }
  })

  /** 묶는 방법 항목이 보는 파일. 스크립트 · Tailwind 설정 · 진입 CSS · 카드 틀 · DOM 상자의 CSS · RN 모듈의 대체 파일 */
  const BUNDLE_FILES = [
    'scripts/design-system.mjs',
    'tailwind.config.js',
    'global.css',
    'design-system/mount.tsx',
    'design-system/native.css',
    'design-system/shims/react-native-svg.tsx',
  ]
  const bundleEntry = () => ({ part: 'bundle', hash: hashComponent(root, BUNDLE) })

  afterEach(() => {
    rmSync(base, { recursive: true, force: true })
  })

  it('계층 폴더 아래의 부품 폴더를 계층/이름 으로 센다', () => {
    expect(listComponentKeys(root)).toEqual(['atoms/Chip', 'molecules/Row'])
  })

  it('빠진 항목 · 남은 항목 · 안 옮긴 항목 · 낡은 해시 · 잘못된 부품 이름을 가른다', () => {
    const fresh = hashComponent(root, 'atoms/Chip')
    const foundations = { part: 'tokens', hash: hashComponent(root, FOUNDATIONS) }
    const result = checkRecord(root, {
      artifact: ARTIFACT,
      entries: {
        [FOUNDATIONS]: foundations,
        [BUNDLE]: bundleEntry(),
        'atoms/Chip': { part: 'Chip', hash: fresh },
        'organisms/Gone': { part: 'Gone', hash: 'x' },
        'molecules/Row': 'pending',
      },
    })
    expect(result).toEqual({ missing: [], extra: ['organisms/Gone'], pending: ['molecules/Row'], stale: [], invalid: [] })

    writeFileSync(join(root, 'src', 'components', 'atoms', 'Chip', 'Chip.tsx'), 'export const Chip = 2\n')
    const changed = checkRecord(root, {
      artifact: ARTIFACT,
      entries: {
        [FOUNDATIONS]: foundations,
        [BUNDLE]: bundleEntry(),
        'atoms/Chip': { part: 'Chip', hash: fresh },
        'molecules/Row': { part: 'row', hash: 'x' },
      },
    })
    expect(changed.missing).toEqual([])
    expect(changed.stale).toEqual(['atoms/Chip', 'molecules/Row'])
    expect(changed.invalid).toEqual(['molecules/Row'])
  })

  // 앱 부품의 그림을 모두 아티팩트로 옮겨 Figma 의 부품은 더 고치지 않는다. Figma 를 가리키는 항목은 맞춘 그림이 없는 것과 같다
  it('Figma 노드 id 를 가리키는 항목을 가른다', () => {
    const entries = {
      [FOUNDATIONS]: { part: 'tokens', hash: hashComponent(root, FOUNDATIONS) },
      [BUNDLE]: bundleEntry(),
      'atoms/Chip': { part: 'Chip', hash: hashComponent(root, 'atoms/Chip') },
      'molecules/Row': { node: '3:4', hash: hashComponent(root, 'molecules/Row') },
    }
    expect(checkRecord(root, { artifact: ARTIFACT, entries })).toEqual({
      missing: [],
      extra: [],
      pending: [],
      stale: [],
      invalid: ['molecules/Row'],
    })
    expect(checkRecord(root, { artifact: ARTIFACT, entries: { ...entries, [FOUNDATIONS]: { node: '1:2', hash: 'x' } } }).invalid).toEqual([
      FOUNDATIONS,
      'molecules/Row',
    ])
  })

  it('아티팩트 부품 이름의 형식과, 노드 id 와 부품 이름을 함께 가진 항목과, 아티팩트를 가리키지 않는 기록을 가른다', () => {
    const entries = (chip, row) => ({
      [FOUNDATIONS]: { part: 'tokens', hash: hashComponent(root, FOUNDATIONS) },
      'atoms/Chip': { ...chip, hash: hashComponent(root, 'atoms/Chip') },
      'molecules/Row': { ...row, hash: hashComponent(root, 'molecules/Row') },
    })
    expect(checkRecord(root, { artifact: ARTIFACT, entries: entries({ part: 'chip' }, { part: 'Row-2' }) }).invalid).toEqual([
      'atoms/Chip',
      'molecules/Row',
    ])
    expect(checkRecord(root, { artifact: ARTIFACT, entries: entries({ part: 'Chip', node: '1:2' }, { part: 'Row' }) }).invalid).toEqual([
      'atoms/Chip',
    ])
    expect(checkRecord(root, { entries: entries({ part: 'Chip' }, { part: 'Row' }) }).invalid).toEqual([FOUNDATIONS, 'atoms/Chip', 'molecules/Row'])
    expect(checkRecord(root, { artifact: 'maple', entries: entries({ part: 'Chip' }, { part: 'Row' }) }).invalid).toEqual([
      FOUNDATIONS,
      'atoms/Chip',
      'molecules/Row',
    ])
  })

  it('Foundations 의 아티팩트 항목은 토큰 파일(tokens)을 가리킨다', () => {
    const result = checkRecord(root, {
      artifact: ARTIFACT,
      entries: {
        [FOUNDATIONS]: { part: 'Foundations', hash: hashComponent(root, FOUNDATIONS) },
        'atoms/Chip': { part: 'tokens', hash: hashComponent(root, 'atoms/Chip') },
        'molecules/Row': { part: 'Row', hash: hashComponent(root, 'molecules/Row') },
      },
    })
    expect(result.invalid).toEqual([FOUNDATIONS, 'atoms/Chip'])
  })

  it('Bundle 은 아티팩트의 묶음(bundle)을 가리킨다', () => {
    const entries = (bundle) => ({
      [FOUNDATIONS]: { part: 'tokens', hash: hashComponent(root, FOUNDATIONS) },
      [BUNDLE]: { ...bundle, hash: hashComponent(root, BUNDLE) },
      'atoms/Chip': { part: 'Chip', hash: hashComponent(root, 'atoms/Chip') },
      'molecules/Row': { part: 'Row', hash: hashComponent(root, 'molecules/Row') },
    })
    expect(checkRecord(root, { artifact: ARTIFACT, entries: entries({ part: 'bundle' }) })).toEqual({
      missing: [],
      extra: [],
      pending: [],
      stale: [],
      invalid: [],
    })
    expect(checkRecord(root, { artifact: ARTIFACT, entries: entries({ part: 'Bundle' }) }).invalid).toEqual([BUNDLE])
    expect(checkRecord(root, { artifact: ARTIFACT, entries: entries({ node: '5:6' }) }).invalid).toEqual([BUNDLE])
  })

  // 묶음 · CSS · 카드 문서는 이 파일들로 만든다. 바뀌었는데 다시 올리지 않으면 아티팩트의 부품이 코드와 달라진다
  it('Bundle 은 묶는 방법 파일을 보고, 부품의 브라우저 판과 카드는 보지 않는다', () => {
    let before = hashComponent(root, BUNDLE)
    for (const file of BUNDLE_FILES) {
      writeFileSync(join(root, file), file.endsWith('.css') ? `.changed { color: red }\n` : `export const changed = ${JSON.stringify(file)}\n`)
      const after = hashComponent(root, BUNDLE)
      expect([file, after]).not.toEqual([file, before])
      before = after
    }
    for (const file of ['design-system/parts/atoms/Chip.tsx', 'design-system/previews/atoms/Chip.tsx']) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), 'export const Chip = 1\n')
    }
    expect(hashComponent(root, BUNDLE)).toBe(before)
  })

  it('Foundations 는 토큰 세 파일을 본다. json 은 값만 본다', () => {
    const at = (text) => {
      writeFileSync(join(root, 'src', 'data', 'job-themes.json'), text)
      return hashComponent(root, FOUNDATIONS)
    }
    const before = at('{"a":1}')
    expect(at('{\n  "a": 1\n}\n')).toBe(before)
    expect(at('{"a":2}')).not.toBe(before)

    writeFileSync(join(root, 'src', 'data', 'job-themes.json'), '{"a":1}')
    writeFileSync(typography, 'module.exports = { a: 1 }\n')
    expect(hashComponent(root, FOUNDATIONS)).not.toBe(before)
  })

  it('아이콘 부품은 웹과 함께 쓰는 좌표 파일까지 본다. 좌표만 고쳐도 그림의 아이콘을 맞추게 한다', () => {
    const iconPaths = join(base, 'packages', 'tokens', 'icon-paths.ts')
    writeFileSync(iconPaths, "export const LEAF = 'M0 0'\n")
    const icon = join(root, 'src', 'components', 'atoms', 'Icon')
    mkdirSync(icon, { recursive: true })
    writeFileSync(join(icon, 'MapleLeaf.tsx'), "export { LEAF } from '@maple-routine/tokens/icon-paths'\n")
    const before = hashComponent(root, 'atoms/Icon')

    writeFileSync(iconPaths, "export const LEAF = 'M1 1'\n")
    expect(hashComponent(root, 'atoms/Icon')).not.toBe(before)
  })
})

describe('화면 기록 정책', () => {
  const record = JSON.parse(readFileSync(join(ROOT, 'scripts', 'design-record.json'), 'utf8'))
  const result = checkScreens(ROOT, record)
  const pages = readPages(ROOT)

  it('캔버스 방법과 페이지 표의 페이지마다 화면 기록 항목이 있고, 기록에만 있는 항목이 없다', () => {
    expect(result.missing).toEqual([])
    expect(result.extra).toEqual([])
  })

  it('맞춘 화면 항목의 소스가 그 뒤로 바뀌지 않았다. 바뀌었으면 캔버스를 다시 올리고 `design-canvas.mjs record` 로 다시 적는다', () => {
    expect(result.stale).toEqual([])
  })

  it('맞춘 화면 항목은 해시 하나만 갖고, 기록이 화면 캔버스 아티팩트를 가리킨다', () => {
    expect(result.invalid).toEqual([])
  })

  // 정의가 있는 페이지는 캔버스에 그려져 있으니 맞춘 해시가 있어야 한다. 정의가 없는 페이지는 아직 옮기지 않은 페이지다
  it('정의가 있는 페이지는 맞춘 항목이고, 정의가 없는 페이지만 아직 옮기지 않은 항목(pending)이다', () => {
    const undefinedPages = Object.entries(pages.pages)
      .filter(([, page]) => !existsSync(join(ROOT, CANVAS_DIR, `${page.file}.tsx`)))
      .map(([name]) => name)

    expect(result.pending).toEqual(undefinedPages)
    expect(record.screens[CANVAS]).not.toBe('pending')
  })
})

describe('화면 해시', () => {
  let root

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'design-screens-'))
    const files = {
      'src/app/today/TodayScreen.tsx': 'export function TodayScreen() { return null }\n',
      'src/app/today/widgets/layout.ts': 'export const ROWS = 1\n',
      'src/app/UpdatePromptModal.tsx': 'export function UpdatePromptModal() { return null }\n',
      'src/app/stats/StatsScreen.tsx': 'export function StatsScreen() { return null }\n',
      'src/app/stats/reveal.ts': 'export const REVEAL = 1\n',
      'src/hooks/useGuard.ts': 'export function useGuard() { return null }\n',
      'design-system/screens/today/TodayScreen.tsx': 'export function TodayScreen() { return 1 }\n',
      'design-system/canvas/today.tsx': 'export const page = { name: "App/today" }\n',
      'design-system/canvas/Board.tsx': 'export function Board() { return null }\n',
      'design-system/parts/atoms/Text.tsx': 'export function Text() { return null }\n',
      'scripts/design-canvas.mjs': 'export const SCREENS_NAMESPACE = 1\n',
      'scripts/design-system.mjs': 'export const NAMESPACE = 1\n',
      'tailwind.config.js': 'module.exports = {}\n',
      'global.css': '.a { color: red }\n',
      'design-system/canvas/pages.json': JSON.stringify({
        pages: {
          'App/today': { file: 'today', owns: ['today/', 'UpdatePromptModal.tsx'], uses: ['stats/reveal.ts'], reads: ['hooks/useGuard.ts'] },
          'App/통계': { file: 'stats', owns: ['stats/'] },
        },
        unowned: {},
      }),
    }
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), text)
    }
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  const change = (file) => writeFileSync(join(root, file), `${readFileSync(join(root, file), 'utf8')}export const changed = 1\n`)

  it('페이지는 맡거나 쓰는 앱 화면 파일 · 읽는 src/app 밖 파일 · 같은 경로의 화면 판 · 페이지 정의가 바뀌면 달라진다', () => {
    for (const file of [
      'src/app/today/TodayScreen.tsx',
      'src/app/today/widgets/layout.ts',
      'src/app/UpdatePromptModal.tsx',
      'src/app/stats/reveal.ts',
      'src/hooks/useGuard.ts',
      'design-system/screens/today/TodayScreen.tsx',
      'design-system/canvas/today.tsx',
    ]) {
      const before = hashScreens(root, 'App/today')
      change(file)
      expect([file, hashScreens(root, 'App/today')]).not.toEqual([file, before])
    }
  })

  it('페이지는 다른 페이지가 맡은 파일과 캔버스 방법이 바뀌어도 그대로다', () => {
    const before = hashScreens(root, 'App/today')
    for (const file of ['src/app/stats/StatsScreen.tsx', 'design-system/canvas/Board.tsx', 'scripts/design-canvas.mjs']) change(file)

    expect(hashScreens(root, 'App/today')).toBe(before)
  })

  // 화면 묶음은 공용 부품의 브라우저 판과 묶는 방법을 함께 묶는다. 그것이 바뀌면 캔버스의 화면도 바뀐다
  it('캔버스 방법은 스크립트 · 장면 틀 · 페이지 표 · 브라우저 판 · 묶는 방법이 바뀌면 달라지고, 페이지 정의와 화면 판에는 그대로다', () => {
    for (const file of [
      'scripts/design-canvas.mjs',
      'design-system/canvas/Board.tsx',
      'design-system/canvas/pages.json',
      'design-system/parts/atoms/Text.tsx',
      'scripts/design-system.mjs',
      'global.css',
    ]) {
      const before = hashScreens(root, CANVAS)
      if (file.endsWith('.json')) writeFileSync(join(root, file), readFileSync(join(root, file), 'utf8').replace('"unowned":{}', '"unowned":{"a.ts":"까닭"}'))
      else if (file.endsWith('.css')) writeFileSync(join(root, file), '.a { color: blue }\n')
      else change(file)
      expect([file, hashScreens(root, CANVAS)]).not.toEqual([file, before])
    }
    const before = hashScreens(root, CANVAS)
    change('design-system/canvas/today.tsx')
    change('design-system/screens/today/TodayScreen.tsx')
    expect(hashScreens(root, CANVAS)).toBe(before)
  })

  // 창 목록은 다른 페이지 정의가 내보낸 칸을 놓는다. 그 페이지가 바뀌면 목록도 다시 올려야 한다
  it('다른 페이지의 칸을 놓는 페이지는 놓는 페이지의 항목이 바뀌면 달라지고, 놓지 않는 페이지에는 그대로다', () => {
    const pages = JSON.parse(readFileSync(join(root, 'design-system/canvas/pages.json'), 'utf8'))
    pages.pages['App/Modal'] = { file: 'modal', owns: [], draws: ['App/today'] }
    writeFileSync(join(root, 'design-system/canvas/pages.json'), JSON.stringify(pages))
    writeFileSync(join(root, 'design-system/canvas/modal.tsx'), 'export const page = { name: "App/Modal" }\n')
    for (const file of ['src/app/today/TodayScreen.tsx', 'design-system/screens/today/TodayScreen.tsx', 'design-system/canvas/today.tsx', 'design-system/canvas/modal.tsx']) {
      const before = hashScreens(root, 'App/Modal')
      change(file)
      expect([file, hashScreens(root, 'App/Modal')]).not.toEqual([file, before])
    }
    const before = hashScreens(root, 'App/Modal')
    change('src/app/stats/StatsScreen.tsx')
    expect(hashScreens(root, 'App/Modal')).toBe(before)
  })

  it('화면 기록의 빠진 항목 · 남은 항목 · 안 옮긴 항목 · 낡은 해시 · 잘못된 항목을 가른다', () => {
    const CANVAS_SLUG = '64f4294c-0757-4ebd-860e-402ade3caa62'
    const today = hashScreens(root, 'App/today')
    expect(
      checkScreens(root, { canvas: CANVAS_SLUG, screens: { [CANVAS]: { hash: hashScreens(root, CANVAS) }, 'App/today': { hash: today }, 'App/없는 페이지': 'pending' } }),
    ).toEqual({ missing: ['App/통계'], extra: ['App/없는 페이지'], pending: [], stale: [], invalid: [] })

    change('src/app/today/TodayScreen.tsx')
    const changed = checkScreens(root, {
      screens: { [CANVAS]: { hash: hashScreens(root, CANVAS) }, 'App/today': { hash: today, part: 'x' }, 'App/통계': 'pending' },
    })
    expect(changed.pending).toEqual(['App/통계'])
    expect(changed.stale).toEqual(['App/today'])
    expect(changed.invalid).toEqual([CANVAS, 'App/today'])
  })
})
