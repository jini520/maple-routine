// 앱 디자인 시스템 아티팩트에 올릴 파일(앱 부품의 브라우저 판 묶음 · CSS · React · 카드)을 만들고, 올린 뒤 지금 소스의 해시를 기록
// (`scripts/design-record.json`)에 적는다. 정책 테스트(`scripts/__tests__/design-system.test.mjs`)가 같은 함수로 묶음과 카드를 본다.
//
// 쓰는 법은 `docs/foundation/design-system/artifacts.md` 의 `앱 디자인 시스템 다시 올리기` 에 있다.
//   node apps/mobile/scripts/design-system.mjs build <폴더>   <폴더>/project/ 에 묶음 · CSS · React · 카드를 쓴다
//   node apps/mobile/scripts/design-system.mjs record         올린 뒤 Bundle 과 아티팩트 부품 항목에 지금 소스의 해시를 적는다
//   node apps/mobile/scripts/design-system.mjs status         그 항목 가운데 기록과 다른 것을 보인다
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, relative } from 'node:path'

import { build, transform } from 'esbuild'
import ts from 'typescript'

import { BUNDLE, DESIGN_DIR, FOUNDATIONS, LAYERS, checkRecord, hashComponent, sortedEntries } from './design-record.mjs'

/** 묶음이 `window` 에 두는 이름. 아티팩트 색인의 `namespace` 와 같아야 카드가 부품을 찾는다 */
export const NAMESPACE = 'MapleApp'

/** 아티팩트가 받는 묶음 · 라이브러리 · 카드의 크기 한도(바이트). 넘으면 아티팩트가 그 파일을 버린다 */
export const LIMITS = { bundle: 6 * 1024 * 1024, library: 2 * 1024 * 1024, preview: 256 * 1024 }

/** 카드가 함께 쓰는 모듈의 표를 묶음에 두는 이름. 카드가 모듈을 따로 묶으면 아이콘이 카드마다 실리고 묶음과 다른 사본을 그린다 */
const MODULES = '__modules'

/** 묶을 때 브라우저용 대체 파일로 바꾸는 RN 모듈. `file` 은 `design-system/` 기준이다 */
const SHIMS = [
  { filter: /^react-native-svg$/, file: 'shims/react-native-svg.tsx' },
  { filter: /(^|\/)lib\/nativewind-interop$/, file: 'shims/nativewind-interop.ts' },
]

export const NODE_ENV = { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }

/** 앱에 든 그림 파일. 아티팩트에는 앱의 그림 경로가 없어서 묶을 때 data URI 로 넣는다 */
export const IMAGE_LOADERS = { '.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl' }

/** 운영 서버의 게임 그림 파일. `packages/core/server/base-url.ts` 의 `SERVER_ORIGIN` 아래 `assets/` 에 있다 */
export const GAME_IMAGE = /game-images\/([0-9a-f]{64}\.(?:png|webp|jpg))/g
const GAME_IMAGE_ORIGIN = 'https://api.mapleroutine.store/assets/'

const toPosix = (path) => path.split('\\').join('/')

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...walk(path))
    else if (/\.tsx?$/.test(name)) out.push(path)
  }
  return out
}

/** `design-system/<kind>/` 아래 파일의 부품 폴더 이름(`atoms/Icon`). 계층 차례이고 계층 안에서는 이름 차례다 */
function keysIn(root, kind) {
  const dir = join(root, DESIGN_DIR, kind)
  if (!existsSync(dir)) return []
  const layer = (key) => LAYERS.indexOf(key.split('/')[0])
  return walk(dir)
    .filter((path) => path.endsWith('.tsx'))
    .map((path) => toPosix(relative(dir, path)).replace(/\.tsx$/, ''))
    .sort((a, b) => layer(a) - layer(b) || a.localeCompare(b))
}

/** 브라우저 판이 있는 부품 폴더 */
export function partKeys(root) {
  return keysIn(root, 'parts')
}

/** 카드가 있는 부품 폴더 */
export function previewKeys(root) {
  return keysIn(root, 'previews')
}

const partPath = (root, key) => join(root, DESIGN_DIR, 'parts', `${key}.tsx`)
const previewPath = (root, key) => join(root, DESIGN_DIR, 'previews', `${key}.tsx`)

function resolveImport(from, spec) {
  const base = join(dirname(from), spec)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

/**
 * 카드 소스가 값으로 가져오는 이름. React 와 타입은 뺀다. 묶음은 카드가 쓰는 이름만 모듈 표에 넣어서, 카드는 이름으로만 가져온다
 * @returns 모듈 경로와 이름들
 */
function previewImports(preview) {
  const source = ts.createSourceFile(preview, readFileSync(preview, 'utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
  const imports = []
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement)) continue
    const clause = statement.importClause
    const spec = statement.moduleSpecifier.text
    if (clause === undefined || clause.isTypeOnly || /^react(-dom)?(\/|$)/.test(spec)) continue
    const named = clause.namedBindings
    if (clause.name !== undefined || (named !== undefined && !ts.isNamedImports(named))) {
      throw new Error(`${preview}: 카드는 이름으로만 가져온다(${spec})`)
    }
    const names = (named?.elements ?? []).filter((element) => !element.isTypeOnly).map((element) => (element.propertyName ?? element.name).text)
    if (names.length > 0) imports.push({ spec, names })
  }
  return imports
}

/**
 * 카드가 가져오는 모듈. 열쇠는 상대 경로면 앱 폴더 기준 파일 경로, 패키지면 그 이름이다
 * @returns 열쇠 → 묶음이 가져올 자리와 카드들이 쓰는 이름
 */
function previewModules(root) {
  const modules = new Map()
  for (const key of previewKeys(root)) {
    const preview = previewPath(root, key)
    for (const { spec, names } of previewImports(preview)) {
      let id = spec
      let target = spec
      if (spec.startsWith('.')) {
        target = resolveImport(preview, spec)
        if (target === null) throw new Error(`${key} 카드의 ${spec} 를 찾지 못했다`)
        id = toPosix(relative(root, target))
      }
      const entry = modules.get(id) ?? { target, names: new Set() }
      for (const name of names) entry.names.add(name)
      modules.set(id, entry)
    }
  }
  return [...modules].sort(([a], [b]) => a.localeCompare(b)).map(([id, entry]) => ({ id, target: entry.target, names: [...entry.names].sort() }))
}

/** react · react-dom 을 아티팩트가 먼저 실은 `window.React` · `window.ReactDOM` 으로 돌리는 esbuild 플러그인 */
export const reactGlobals = {
  name: 'react-globals',
  setup(b) {
    b.onResolve({ filter: /^react(-dom)?(\/client|\/jsx-runtime|\/jsx-dev-runtime)?$/ }, (args) => ({ path: args.path, namespace: 'react-global' }))
    b.onLoad({ filter: /.*/, namespace: 'react-global' }, (args) => {
      if (args.path.startsWith('react/jsx')) {
        // 아티팩트는 React 를 전역 하나로 실어서 jsx 런타임을 createElement 로 대신한다. key 는 세 번째 인자로 온다.
        // jsxs 의 자식 배열은 정적이라 인자로 풀어 넘긴다. 배열째 넘기면 React 가 자식마다 key 경고를 낸다
        const contents =
          'const R = window.React; export const Fragment = R.Fragment;' +
          'export function jsx(type, props, key) { return R.createElement(type, key === undefined ? props : { ...props, key }) }' +
          'export function jsxs(type, props, key) { const { children, ...rest } = props;' +
          ' return R.createElement(type, key === undefined ? rest : { ...rest, key }, ...children) }' +
          'export const jsxDEV = jsx;'
        return { contents, loader: 'js' }
      }
      return { contents: `module.exports = window.${args.path.startsWith('react-dom') ? 'ReactDOM' : 'React'}`, loader: 'js' }
    })
  },
}

/** react-dom 을 묶을 때 그 안의 react 만 `window.React` 로 돌리는 플러그인. react-dom 자신은 묶음에 넣는다 */
const reactOnlyGlobal = {
  name: 'react-only-global',
  setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'react-only-global' }))
    b.onLoad({ filter: /.*/, namespace: 'react-only-global' }, () => ({ contents: 'module.exports = window.React', loader: 'js' }))
  },
}

/** RN 모듈을 `design-system/shims/` 의 DOM 대체 파일로 바꾸는 플러그인. 브라우저에도 node 에도 RN 은 없다 */
export function shimPlugin(root) {
  return {
    name: 'rn-shims',
    setup(b) {
      for (const shim of SHIMS) b.onResolve({ filter: shim.filter }, () => ({ path: join(root, DESIGN_DIR, shim.file) }))
    },
  }
}

/** 게임 데이터 표가 빈 값 대신 fixture 로 시작하게 하는 플러그인. 앱 jest 의 `moduleNameMapper` 와 같은 바꿔치기다 */
export function gameDataFixturePlugin(root) {
  const fixture = join(root, '..', '..', 'packages', 'core', '__fixtures__', 'game-data', 'initial.ts')
  return {
    name: 'game-data-fixture',
    setup(b) {
      b.onResolve({ filter: /\/game-data\/initial$/ }, () => ({ path: fixture }))
    },
  }
}

/** 묶음이 실릴 때 먼저 도는 준비(`design-system/setup.ts`). 게임 그림 주소를 아티팩트로 돌리고 데모 값을 상태에 넣는다 */
export const setupPath = (root) => join(root, DESIGN_DIR, 'setup.ts')

/** 묶음과 카드가 같이 쓰는 esbuild 설정. `process.env` 는 비워 빌드 값이 들어가지 않게 한다 */
export function baseOptions(root) {
  return {
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    absWorkingDir: root,
    define: NODE_ENV,
    logLevel: 'error',
    write: false,
    legalComments: 'none',
    loader: IMAGE_LOADERS,
  }
}

export function checkInlineSafe(text, name) {
  // 아티팩트가 묶음과 카드를 `<script>` 안에 그대로 넣기도 해서, 이 둘이 있으면 문서가 거기서 끊긴다
  if (/<\/script|<!--/i.test(text)) throw new Error(`${name} 에 </script 나 <!-- 가 있다`)
}

/** 묶음(`components/bundle.js`)의 첫 줄. 카드 가운데 묶음이 내보내는 부품만 적어 아티팩트의 부품 목록에 세운다 */
function bundleHeader(names) {
  return `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: NAMESPACE, components: names.map((name) => ({ name })) })} */`
}

/**
 * 브라우저 판 전부를 묶은 `components/bundle.js`
 * @returns `text` 묶음의 글 · `inputs` 묶음에 든 파일(앱 폴더 기준)
 */
export async function buildBundle(root, loaded) {
  const lines = [`import ${JSON.stringify(setupPath(root))}`, ...partKeys(root).map((key) => `export * from ${JSON.stringify(partPath(root, key))}`)]
  const table = []
  previewModules(root).forEach(({ id, target, names }, i) => {
    lines.push(`import { ${names.map((name, j) => `${name} as m${i}_${j}`).join(', ')} } from ${JSON.stringify(target)}`)
    table.push(`${JSON.stringify(id)}: { ${names.map((name, j) => `${name}: m${i}_${j}`).join(', ')} }`)
  })
  lines.push(`export const ${MODULES} = { ${table.join(', ')} }`)
  const result = await build({
    ...baseOptions(root),
    stdin: { contents: lines.join('\n'), resolveDir: root, sourcefile: 'design-entry.ts', loader: 'ts' },
    globalName: NAMESPACE,
    minify: true,
    metafile: true,
    plugins: [reactGlobals, shimPlugin(root), gameDataFixturePlugin(root)],
  })
  const listed = partKeys(root)
    .map((key) => basename(key))
    .filter((name) => loaded.exported.includes(name))
  const text = `${bundleHeader(listed)}\n${result.outputFiles[0].text}`
  checkInlineSafe(text, 'bundle.js')
  return { text, inputs: Object.keys(result.metafile.inputs) }
}

/** React 19 를 아티팩트가 실을 classic script 로 묶은 것. 앱과 같은 판이고, React 19 에는 단일 파일 배포판이 없다 */
export async function buildLibraries(root) {
  const react = await build({
    ...baseOptions(root),
    stdin: { contents: "module.exports = require('react')", resolveDir: root, loader: 'js' },
    globalName: 'React',
    minify: true,
  })
  const reactDom = await build({
    ...baseOptions(root),
    stdin: { contents: "module.exports = { ...require('react-dom'), ...require('react-dom/client') }", resolveDir: root, loader: 'js' },
    globalName: 'ReactDOM',
    minify: true,
    plugins: [reactOnlyGlobal],
  })
  const require = createRequire(join(root, 'package.json'))
  const version = JSON.parse(readFileSync(require.resolve('react/package.json'), 'utf8')).version
  return { version, react: react.outputFiles[0].text, reactDom: reactDom.outputFiles[0].text }
}

/**
 * 앱의 Tailwind 설정으로 앱 진입 CSS(`global.css`)를 컴파일하고 DOM 상자의 RN 기본 배치(`design-system/native.css`)를 붙인
 * `components/bundle.css`. 앱 클래스의 색 변수(`--color-*`)는 아티팩트 색 토큰이 테마마다 내는 변수와 이름이 같아서 그대로 둔다
 */
export async function buildStyles(root) {
  // Tailwind 는 앱 폴더의 v3 이고 jest 가 읽지 못하는 모듈을 가져와서, node 의 require 로 읽는다
  const require = createRequire(join(root, 'package.json'))
  const config = require(join(root, 'tailwind.config.js'))
  const tailwind = require('tailwindcss')
  const postcss = require('postcss')
  // 훑는 곳만 브라우저 판 · 카드와 앱 부품으로 바꾼다. 프리셋을 빼면 Tailwind 기본 테마까지 빠져 `h-6` 같은 클래스가 사라진다
  const browserConfig = {
    ...config,
    content: [join(root, DESIGN_DIR, '**/*.{ts,tsx}'), join(root, 'src', 'components', '**/*.{ts,tsx}')],
  }
  const from = join(root, 'global.css')
  // NativeWind 프리셋은 `NATIVEWIND_OS` 가 `web` 일 때 브라우저용 설정을 낸다. jest 는 앱 플랫폼을 넣어 두므로 컴파일하는 동안만 바꾼다
  const os = process.env.NATIVEWIND_OS
  process.env.NATIVEWIND_OS = 'web'
  let out
  try {
    out = await postcss([tailwind(browserConfig)]).process(readFileSync(from, 'utf8'), { from })
  } finally {
    if (os === undefined) delete process.env.NATIVEWIND_OS
    else process.env.NATIVEWIND_OS = os
  }
  // 리셋(preflight)과 우선순위가 같은 `:where()` 라 뒤에 붙여야 이긴다. 앱 클래스는 우선순위가 높아 자리와 상관없이 이긴다
  const native = readFileSync(join(root, DESIGN_DIR, 'native.css'), 'utf8')
  const { code } = await transform(`${out.css}\n${native}`, { loader: 'css', minify: true, logLevel: 'error' })
  return code
}

/** 부품 폴더의 카드를 묶은 script. 카드가 가져오는 모듈은 묶음의 `window.MapleApp.__modules` 에서 찾는다 */
async function buildPreviewScript(root, key) {
  const preview = previewPath(root, key)
  const fromBundle = {
    name: 'modules-from-bundle',
    setup(b) {
      b.onResolve({ filter: /.*/ }, (args) => {
        if (args.importer !== preview || /^react(-dom)?(\/|$)/.test(args.path)) return undefined
        if (!args.path.startsWith('.')) return { path: args.path, namespace: 'ds-module' }
        const target = resolveImport(preview, args.path)
        if (target === null) return undefined
        return { path: toPosix(relative(root, target)), namespace: 'ds-module' }
      })
      b.onLoad({ filter: /.*/, namespace: 'ds-module' }, (args) => ({
        contents: `module.exports = window.${NAMESPACE}.${MODULES}[${JSON.stringify(args.path)}]`,
        loader: 'js',
      }))
    },
  }
  const entry = [
    `import { cards } from ${JSON.stringify(preview)}`,
    `import { mount } from ${JSON.stringify(join(root, DESIGN_DIR, 'mount.tsx'))}`,
    'export function show(name) { mount(cards, name) }',
  ].join('\n')
  const result = await build({
    ...baseOptions(root),
    stdin: { contents: entry, resolveDir: root, sourcefile: `${key}.preview.ts`, loader: 'ts' },
    globalName: 'MapleAppCard',
    // 카드는 부품을 어떻게 쓰는지 보이는 예이기도 해서 줄이지 않는다
    minify: false,
    plugins: [fromBundle, reactGlobals],
  })
  return result.outputFiles[0].text
}

/**
 * 카드와 브라우저 판을 node 에서 읽을 수 있게 묶어 가져온 것. 카드의 높이를 읽고, 카드를 HTML 로 그리고, 묶음이 내보내는 이름을 보는 데 쓴다
 * @returns `all` 부품 폴더 → 그 카드 · `exportsOf` 부품 폴더 → 브라우저 판이 내보내는 이름 · `kindsOf` 부품 폴더 → 이름 → 값의 꼴(`component` ·
 *   `context` · `typeof` 값) · `exported` 그 이름 전부 · `render` 카드 하나를 HTML 로 그리는 함수
 */
export async function loadCards(root) {
  const keys = partKeys(root).filter((key) => existsSync(previewPath(root, key)))
  const cache = join(root, 'node_modules', '.cache', 'design-system')
  mkdirSync(cache, { recursive: true })
  const entry = join(cache, 'cards-entry.tsx')
  writeFileSync(
    entry,
    [
      `import ${JSON.stringify(setupPath(root))}`,
      "import { renderToStaticMarkup } from 'react-dom/server'",
      ...keys.map((key, i) => `import { cards as c${i} } from ${JSON.stringify(previewPath(root, key))}`),
      ...keys.map((key, i) => `import * as p${i} from ${JSON.stringify(partPath(root, key))}`),
      `export const all = { ${keys.map((key, i) => `${JSON.stringify(key)}: c${i}`).join(', ')} }`,
      `export const exportsOf = { ${keys.map((key, i) => `${JSON.stringify(key)}: Object.keys(p${i}).sort()`).join(', ')} }`,
      "const kindOf = (value) => value?.$$typeof === Symbol.for('react.context') ? 'context' : typeof value === 'function' || typeof value?.$$typeof === 'symbol' ? 'component' : typeof value",
      `export const kindsOf = { ${keys.map((key, i) => `${JSON.stringify(key)}: Object.fromEntries(Object.entries(p${i}).map(([name, value]) => [name, kindOf(value)]))`).join(', ')} }`,
      'export const exported = [...new Set(Object.values(exportsOf).flat())].sort()',
      'export function render(card) { return renderToStaticMarkup(card.render()) }',
      '',
    ].join('\n'),
  )
  const outfile = join(cache, `cards-${process.pid}-${Date.now()}.cjs`)
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node22',
    jsx: 'automatic',
    absWorkingDir: root,
    define: NODE_ENV,
    logLevel: 'error',
    outfile,
    // React 는 하나만 있어야 훅이 돈다. 앱의 node_modules 에서 찾게 밖에 둔다
    external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
    loader: IMAGE_LOADERS,
    plugins: [shimPlugin(root), gameDataFixturePlugin(root)],
  })
  try {
    // jest 도 같은 함수를 부른다. jest 는 `file://` 동적 가져오기를 따라가지 못해서 node 의 require 로 읽는다
    return createRequire(outfile)(outfile)
  } finally {
    rmSync(outfile, { force: true })
  }
}

/**
 * 카드를 HTML 로 그려 카드가 쓰는 서버 그림 파일을 모은다. 카드가 그리는 `<img>` 와 배경 그림이 `game-images/` 를 가리킨다
 * @returns 그림 파일 이름(`<sha256>.webp`) 목록
 */
export function cardGameImages(loaded) {
  const files = new Set()
  for (const cards of Object.values(loaded.all)) {
    for (const card of Object.values(cards)) {
      for (const match of loaded.render(card).matchAll(GAME_IMAGE)) files.add(match[1])
    }
  }
  return [...files].sort()
}

/** 운영 서버의 게임 그림을 `dir` 에 받는다. 이미 받은 파일은 다시 받지 않는다 */
export async function downloadGameImages(files, dir) {
  mkdirSync(dir, { recursive: true })
  for (const file of files) {
    const path = join(dir, file)
    if (existsSync(path)) continue
    const response = await fetch(`${GAME_IMAGE_ORIGIN}${file}`)
    if (!response.ok) throw new Error(`게임 그림을 받지 못했다(${response.status}): ${file}`)
    writeFileSync(path, Buffer.from(await response.arrayBuffer()))
  }
}

/** 카드 문서(`components/<부품>/preview.html`)들. 키는 부품 폴더 이름이고, 묶음이 내보내지 않는 이름이면 보기 페이지(`page`)다 */
export async function buildPreviews(root, loaded) {
  const out = {}
  for (const key of partKeys(root)) {
    const name = basename(key)
    const card = loaded.all[key]?.[name]
    if (card === undefined) throw new Error(`${key} 의 ${name} 카드가 없다`)
    const script = await buildPreviewScript(root, key)
    checkInlineSafe(script, `${key} 카드`)
    if (script.length > LIMITS.preview) throw new Error(`${key} 카드가 ${script.length} 바이트로 아티팩트 한도를 넘는다`)
    const layer = key.split('/')[0]
    const group = layer[0].toUpperCase() + layer.slice(1)
    const width = card.width === undefined ? '' : ` width=${card.width}`
    const page = loaded.exported.includes(name) ? '' : ' page'
    out[name] = [
      `<!-- @dsCard group="${group}" height=${card.height}${width}${page} -->`,
      '<div id="root"></div>',
      `<script>\n${script}MapleAppCard.show(${JSON.stringify(name)})\n</script>`,
      '',
    ].join('\n')
  }
  return out
}

/** 앱 부품 폴더에서 `<이름>Props` 인터페이스를 찾는다. 없으면 null */
function propsInterface(root, key) {
  const name = `${basename(key)}Props`
  const dir = join(root, 'src', 'components', key)
  for (const file of walk(dir).filter((path) => !/\.(test|spec)\.tsx?$/.test(path) && !path.includes('__tests__'))) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const found = source.statements.find((statement) => ts.isInterfaceDeclaration(statement) && statement.name.text === name)
    if (found) return { name, source, node: found }
  }
  return null
}

function jsDocText(node) {
  return ts
    .getJSDocCommentsAndTags(node)
    .map((doc) => (typeof doc.comment === 'string' ? doc.comment : ts.getTextOfJSDocComment(doc.comment) ?? ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 브라우저 판 파일 머리의 JSDoc. 아티팩트가 첫 문장을 부품 설명으로 쓴다. 문단은 마침표 없이 끝나기도 해서 빈 줄로 나눠 옮겨야 앞뒤
 * 문단이 한 문장으로 붙지 않는다
 */
function partSummary(root, key) {
  const text = readFileSync(partPath(root, key), 'utf8')
  const match = /^\/\*\*([\s\S]*?)\*\//.exec(text)
  if (match === null) return `${basename(key)} 부품.`
  return match[1]
    .split('\n')
    .map((line) => line.replace(/^\s*\* ?/, ''))
    .join('\n')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph !== '')
    .join('\n\n')
}

/** `index.d.ts` 의 한 줄. 부품은 함수로, context 와 글자 · 숫자 같은 값은 그 꼴의 상수로 적는다 */
function declaration(name, kind, propsName) {
  if (kind === 'component') return `export declare function ${name}(props: ${propsName}): JSX.Element`
  if (kind === 'context') return `export declare const ${name}: React.Context<unknown>`
  return `export declare const ${name}: ${['string', 'number', 'boolean'].includes(kind) ? kind : 'unknown'}`
}

/**
 * `index.d.ts` 와 카드마다의 `README.md`. props 는 앱 부품 폴더의 `<이름>Props` 를 옮겨 적는다
 * @returns `types` index.d.ts 의 글 · `readmes` 카드 이름 → README 글
 */
export function buildDocs(root, loaded) {
  const types = ['// 앱 부품의 브라우저 판이 내보내는 이름과 props. apps/mobile/src/components 의 타입을 옮겨 적은 것이라 문서로만 읽는다', '']
  const readmes = {}
  for (const key of partKeys(root)) {
    const name = basename(key)
    const props = propsInterface(root, key)
    const exports = loaded.exportsOf[key] ?? []
    if (props !== null) types.push(`/** apps/mobile/src/components/${key} */`, `export ${props.node.getText(props.source).replace(/^export /, '')}`)
    for (const exported of exports) types.push(declaration(exported, loaded.kindsOf[key]?.[exported], props?.name ?? 'Record<string, unknown>'))
    types.push('')
    const rows = (props?.node.members ?? []).filter(ts.isPropertySignature).map((member) => {
      const optional = member.questionToken !== undefined
      const type = (member.type?.getText(props.source) ?? 'unknown').replace(/\|/g, '\\|').replace(/\s+/g, ' ')
      return `| \`${member.name.getText(props.source)}\`${optional ? '' : ' (필수)'} | \`${type}\` | ${jsDocText(member)} |`
    })
    readmes[name] = [
      `# ${name}`,
      '',
      partSummary(root, key),
      '',
      `앱 소스는 \`apps/mobile/src/components/${key}\` 이고, 브라우저 판은 \`apps/mobile/design-system/parts/${key}.tsx\` 다. 묶음의 \`window.${NAMESPACE}\` 에서 아래 이름으로 꺼내 쓴다.`,
      '',
      ...(rows.length > 0 ? [`## Props (\`${props.name}\`)`, '', '| 이름 | 타입 | 설명 |', '|---|---|---|', ...rows, ''] : []),
      '## 내보내는 이름',
      '',
      exports.map((exported) => `\`${exported}\``).join(' · '),
      '',
    ].join('\n')
  }
  return { types: types.join('\n'), readmes }
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

/**
 * `<out>/project/` 에 아티팩트에 올릴 파일을 쓰고, 색인에 넣을 라이브러리 목록을 `<out>/libraries.json` 에 쓴다. 게임 그림은
 * `<out>/game-images-cache/` 에 받아 두고 다시 받지 않는다
 */
async function buildAll(root, out) {
  const components = join(out, 'project', 'components')
  rmSync(components, { recursive: true, force: true })
  rmSync(join(out, 'project', 'game-images'), { recursive: true, force: true })
  const libraries = await buildLibraries(root)
  write(join(components, 'lib', 'react.js'), libraries.react)
  write(join(components, 'lib', 'react-dom.js'), libraries.reactDom)
  const loaded = await loadCards(root)
  write(join(components, 'bundle.js'), (await buildBundle(root, loaded)).text)
  write(join(components, 'bundle.css'), await buildStyles(root))
  const docs = buildDocs(root, loaded)
  write(join(components, 'index.d.ts'), docs.types)
  const previews = await buildPreviews(root, loaded)
  for (const [name, html] of Object.entries(previews)) {
    write(join(components, name, 'preview.html'), html)
    write(join(components, name, 'README.md'), docs.readmes[name])
  }
  const images = cardGameImages(loaded)
  const cache = join(out, 'game-images-cache')
  await downloadGameImages(images, cache)
  for (const file of images) {
    mkdirSync(join(out, 'project', 'game-images'), { recursive: true })
    copyFileSync(join(cache, file), join(out, 'project', 'game-images', file))
  }
  const libraryEntries = [
    { name: 'react', version: libraries.version, global: 'React', file: 'components/lib/react.js' },
    { name: 'react-dom', version: libraries.version, global: 'ReactDOM', file: 'components/lib/react-dom.js' },
  ]
  write(join(out, 'libraries.json'), `${JSON.stringify(libraryEntries, null, 2)}\n`)
  return { cards: Object.keys(previews).length, images: images.length }
}

/** 이 스크립트가 적는 항목. Bundle 과, 브라우저 판이 있거나 이미 아티팩트 부품을 가리키는 부품 폴더 */
function ownedKeys(root, record) {
  const parts = Object.entries(record.entries)
    .filter(([key, entry]) => key !== FOUNDATIONS && key !== BUNDLE && typeof entry === 'object' && 'part' in entry)
    .map(([key]) => key)
  return [BUNDLE, ...new Set([...parts, ...partKeys(root)])]
}

const RECORD_PATH = join('scripts', 'design-record.json')

async function main() {
  // `import.meta` 는 CLI 로 돌 때만 읽는다. jest 는 이 파일을 CJS 로 바꿔 가져와서 모듈 최상위에서는 못 쓴다.
  const root = join(import.meta.dirname, '..')
  const recordPath = join(root, RECORD_PATH)
  const [command, arg] = process.argv.slice(2)
  if (command === 'build') {
    if (!arg) throw new Error('쓰는 법: node apps/mobile/scripts/design-system.mjs build <폴더>')
    const result = await buildAll(root, arg)
    console.log(`카드 ${result.cards} · 게임 그림 ${result.images} → ${join(arg, 'project')}`)
  } else if (command === 'record') {
    const record = JSON.parse(readFileSync(recordPath, 'utf8'))
    const keys = ownedKeys(root, record)
    for (const key of keys) record.entries[key] = { part: key === BUNDLE ? 'bundle' : basename(key), hash: hashComponent(root, key) }
    writeFileSync(recordPath, `${JSON.stringify({ ...record, entries: sortedEntries(record.entries) }, null, 2)}\n`)
    console.log(`항목 ${keys.length}개를 적었다: ${keys.join(', ')}`)
  } else if (command === 'status') {
    const record = JSON.parse(readFileSync(recordPath, 'utf8'))
    const owned = new Set(ownedKeys(root, record))
    const result = checkRecord(root, record)
    const changed = Object.entries(result)
      .map(([kind, keys]) => [kind, keys.filter((key) => owned.has(key))])
      .filter(([, keys]) => keys.length > 0)
    for (const [kind, keys] of changed) console.log(`${kind}: ${keys.join(', ')}`)
    if (changed.length === 0) console.log('올린 뒤 바뀐 항목이 없다')
  } else {
    throw new Error('쓰는 법: node apps/mobile/scripts/design-system.mjs build <폴더> | record | status')
  }
}

if (basename(process.argv[1] ?? '') === 'design-system.mjs') {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
