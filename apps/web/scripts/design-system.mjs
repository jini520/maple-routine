// 웹 디자인 시스템 아티팩트에 올릴 부품 묶음을 만들고, 어느 소스로 만들었는지 기록(`scripts/design-record.json`)에 적는다.
// 정책 테스트(`scripts/__tests__/design-system.test.mjs`)가 같은 함수로 지금 소스와 기록을 견준다.
//
// 쓰는 법은 `docs/foundation/design-system/artifacts.md` 의 `웹 디자인 시스템 다시 올리기` 에 있다.
//   node apps/web/scripts/design-system.mjs build <폴더>   <폴더>/project/ 에 토큰 · 묶음 · 카드 · 게임 그림을 쓴다
//   node apps/web/scripts/design-system.mjs record         올린 뒤 지금 소스의 해시를 기록에 적는다
//   node apps/web/scripts/design-system.mjs status         기록과 다른 항목을 보인다
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, extname, join, relative } from 'node:path'

import { build } from 'esbuild'
import ts from 'typescript'

import { codeTokens, cssTokens, digest } from '../../../scripts/design-hash.mjs'
import { FONT_FILES, buildWebTokens, packageFile } from './design-tokens.mjs'

/** 묶음이 `window` 에 두는 이름. 아티팩트 색인의 `namespace` 와 같아야 카드가 부품을 찾는다 */
export const NAMESPACE = 'MapleWeb'

/** 부품 계층. `src/components/` 바로 아래의 디렉터리이고, 카드의 묶음 이름이 된다 */
export const LAYERS = ['atoms', 'molecules', 'organisms', 'templates']

/** 웹 토큰 항목의 이름. 웹 토큰 파일 둘을 묶는다 */
export const TOKENS = 'Tokens'

/** 묶는 방법 항목의 이름. 이 스크립트와 `design-system/` 의 카드 밖 파일을 묶는다 */
export const BUNDLE = 'Bundle'

const TOKEN_FILES = ['src/app/globals.css', 'tailwind.config.cjs']

/** 앱과 웹이 함께 쓰는 그림 값(글자 계단 · 아이콘 좌표 · 난이도 배지 색 · 오로라 색 등). 웹 부품 파일 밖에 있어서 토큰 항목이 함께 본다 */
const SHARED_TOKENS_DIR = '../../packages/tokens'

/** 아티팩트가 받는 묶음 · 라이브러리 · 카드의 크기 한도(바이트). 넘으면 아티팩트가 그 파일을 버린다 */
export const LIMITS = { bundle: 6 * 1024 * 1024, library: 2 * 1024 * 1024, preview: 256 * 1024 }

/** 소스에 쓴 웹 `public/` 그림. 아티팩트에는 그 경로가 없어서 묶을 때 data URI 로 넣는다 */
const PUBLIC_IMAGE = /(['"])\/((?:landing|nexon|cursors)\/[\w.-]+\.(?:png|webp))\1/g
const PUBLIC_CSS_IMAGE = /url\((['"]?)\/((?:landing|nexon|cursors)\/[\w.-]+\.(?:png|webp))\1\)/g

/** 운영 서버의 게임 그림 파일. `packages/core/server/base-url.ts` 의 `SERVER_ORIGIN` 아래 `assets/` 에 있다 */
export const GAME_IMAGE = /game-images\/([0-9a-f]{64}\.(?:png|webp|jpg))/g
const GAME_IMAGE_ORIGIN = 'https://api.mapleroutine.store/assets/'

const MIME = { '.png': 'image/png', '.webp': 'image/webp' }

export function walk(dir, keep) {
  const out = []
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      if (name !== '__tests__') out.push(...walk(path, keep))
    } else if (keep(name)) {
      out.push(path)
    }
  }
  return out
}

export const isSource = (name) => /\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name)

/** 부품 이름. 대문자로 시작하고 소문자가 이어진다. `WEB_THEME_LABELS` 같은 상수는 빠진다 */
const COMPONENT_NAME = /^[A-Z][a-z0-9]\w*$/

/** 파일이 내보내는 부품 이름. 함수 선언과 `forwardRef` · `memo` 로 감싼 상수를 센다 */
export function componentExports(text, fileName) {
  const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
  const names = []
  const exported = (node) => ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true
  for (const node of file.statements) {
    if (ts.isFunctionDeclaration(node) && node.name && exported(node) && COMPONENT_NAME.test(node.name.text)) {
      names.push(node.name.text)
    } else if (ts.isVariableStatement(node) && exported(node)) {
      for (const decl of node.declarationList.declarations) {
        const init = decl.initializer
        const component = init && (ts.isCallExpression(init) || ts.isArrowFunction(init) || ts.isFunctionExpression(init))
        if (ts.isIdentifier(decl.name) && component && COMPONENT_NAME.test(decl.name.text)) names.push(decl.name.text)
      }
    }
  }
  return names
}

/**
 * 웹 부품 파일 목록
 * @returns `key` 계층/파일 이름 · `path` 웹 폴더 기준 경로 · `names` 내보내는 부품
 */
export function componentFiles(webRoot) {
  const out = []
  for (const layer of LAYERS) {
    const dir = join(webRoot, 'src', 'components', layer)
    for (const path of walk(dir, isSource)) {
      const rel = relative(webRoot, path).split('\\').join('/')
      const key = `${layer}/${relative(dir, path).replace(/\.tsx?$/, '').split('\\').join('/')}`
      out.push({ key, path: rel, names: componentExports(readFileSync(path, 'utf8'), path) })
    }
  }
  return out
}

function resolveImport(from, spec) {
  const base = join(dirname(from), spec)
  for (const candidate of [`${base}.tsx`, `${base}.ts`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

/**
 * 부품 파일마다 그것을 쓰는 페이지. 페이지는 `src/app/` 바로 아래 폴더이고, `src/app/` 에 바로 있는 파일(레이아웃 등)은 `(root)` 다.
 * 페이지 파일에서 상대 경로 가져오기를 따라가 닿는 부품을 센다. 튜토리얼의 데모 화면은 다른 페이지를 그대로 그린 것이라 세지 않는다. 세면 그
 * 페이지만 쓰는 부품이 모두 공용이 된다
 */
export function pagesByComponent(webRoot) {
  const src = join(webRoot, 'src')
  const demo = join(src, 'app', 'tutorial', 'demo')
  const files = walk(src, isSource).filter((file) => dirname(file) !== demo)
  const deps = new Map()
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    const out = []
    for (const match of text.matchAll(/from '(\.[^']+)'/g)) {
      const target = resolveImport(file, match[1])
      if (target !== null && dirname(target) !== demo) out.push(target)
    }
    deps.set(file, out)
  }
  const usage = new Map()
  for (const file of files) {
    const parts = relative(src, file).split(/[\\/]/)
    if (parts[0] !== 'app') continue
    const page = parts.length > 2 ? parts[1] : '(root)'
    const seen = new Set()
    const stack = [file]
    while (stack.length > 0) {
      const next = stack.pop()
      if (seen.has(next)) continue
      seen.add(next)
      const rel = relative(src, next).split(/[\\/]/)
      if (rel[0] === 'components') {
        const key = `${rel[1]}/${rel.slice(2).join('/').replace(/\.tsx?$/, '')}`
        if (!usage.has(key)) usage.set(key, new Set())
        usage.get(key).add(page)
      }
      stack.push(...(deps.get(next) ?? []))
    }
  }
  return usage
}

/** 두 페이지 이상이 쓰는 부품 파일. 카드는 이 파일의 부품만 만든다 */
export function sharedComponentKeys(webRoot) {
  const usage = pagesByComponent(webRoot)
  return componentFiles(webRoot)
    .map((file) => file.key)
    .filter((key) => (usage.get(key)?.size ?? 0) >= 2)
}

/** 부품 파일의 카드 소스. `design-system/previews/<계층>/<파일 이름>.tsx` 이고 없으면 `null` */
export function previewPathOf(webRoot, key) {
  const path = join(webRoot, 'design-system', 'previews', `${key}.tsx`)
  return existsSync(path) ? path : null
}

/** 카드 소스 목록. 웹 폴더 기준 경로 */
export function previewFiles(webRoot) {
  const dir = join(webRoot, 'design-system', 'previews')
  return existsSync(dir) ? walk(dir, isSource).map((path) => relative(webRoot, path).split('\\').join('/')) : []
}

/** 카드가 함께 쓰는 모듈의 표를 묶음에 두는 이름. 카드가 모듈을 따로 묶으면 게임 데이터 표가 카드마다 실리고, `setup.ts` 가 건 그림 주소도 카드의 사본에는 닿지 않는다 */
export const MODULES = '__modules'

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
 * 카드가 가져오는 모듈. 열쇠는 상대 경로면 웹 폴더 기준 파일 경로, 패키지면 그 이름이다
 * @returns 열쇠 → 묶음이 가져올 자리와 카드들이 쓰는 이름
 */
export function previewModules(webRoot) {
  const modules = new Map()
  for (const rel of previewFiles(webRoot)) {
    const preview = join(webRoot, rel)
    for (const { spec, names } of previewImports(preview)) {
      let key = spec
      let target = spec
      if (spec.startsWith('.')) {
        target = resolveImport(join(dirname(preview), 'x'), spec)
        if (target === null) throw new Error(`${rel} 의 ${spec} 를 찾지 못했다`)
        key = relative(webRoot, target).split('\\').join('/')
      }
      const entry = modules.get(key) ?? { target, names: new Set() }
      for (const name of names) entry.names.add(name)
      modules.set(key, entry)
    }
  }
  return new Map([...modules].sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, { target: entry.target, names: [...entry.names].sort() }]))
}

/** `design-system/` 의 카드 밖 파일. 카드가 함께 쓰는 형식 · 데모 값 · 준비 · 그리기다 */
function designSupportFiles(webRoot) {
  const dir = join(webRoot, 'design-system')
  return readdirSync(dir)
    .filter(isSource)
    .sort()
    .map((name) => `design-system/${name}`)
}

/** 기록의 항목 이름. 웹 토큰 · 묶는 방법 · 부품 파일 */
export function recordKeys(webRoot) {
  return [TOKENS, BUNDLE, ...componentFiles(webRoot).map((file) => file.key)]
}

/** 항목의 지금 소스 해시. 부품 파일은 그 카드 소스도 함께 센다 */
export function hashEntry(webRoot, key) {
  const read = (rel) => readFileSync(join(webRoot, rel), 'utf8')
  if (key === TOKENS) {
    const shared = readdirSync(join(webRoot, SHARED_TOKENS_DIR))
      .filter((name) => /\.(?:ts|cjs)$/.test(name))
      .sort()
      .map((name) => `${SHARED_TOKENS_DIR}/${name}`)
    return digest([...TOKEN_FILES, ...shared].map((rel) => [rel, rel.endsWith('.css') ? cssTokens(read(rel)) : codeTokens(read(rel), rel)]))
  }
  if (key === BUNDLE) {
    const files = ['scripts/design-system.mjs', 'scripts/design-tokens.mjs', ...designSupportFiles(webRoot)]
    return digest(files.map((rel) => [rel, codeTokens(read(rel), rel)]))
  }
  const file = componentFiles(webRoot).find((entry) => entry.key === key)
  if (file === undefined) throw new Error(`부품 파일이 아니다: ${key}`)
  const parts = [[file.path, codeTokens(read(file.path), file.path)]]
  const preview = previewPathOf(webRoot, key)
  if (preview !== null) {
    const rel = relative(webRoot, preview).split('\\').join('/')
    parts.push([rel, codeTokens(read(rel), rel)])
  }
  return digest(parts)
}

/**
 * 기록과 지금 소스의 차이
 * @returns `missing` 기록에 없는 항목 · `extra` 소스가 없는 항목 · `stale` 올린 뒤 소스가 바뀐 항목
 */
export function checkRecord(webRoot, record) {
  const expected = recordKeys(webRoot)
  const recorded = Object.keys(record.entries)
  return {
    missing: expected.filter((key) => !recorded.includes(key)),
    extra: recorded.filter((key) => !expected.includes(key)),
    stale: recorded.filter((key) => expected.includes(key) && record.entries[key] !== hashEntry(webRoot, key)),
  }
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

/** `next/link` 를 보통 링크로 바꾸는 플러그인. 아티팩트에는 Next 의 라우터가 없다 */
export function nextLinkPlugin(webRoot) {
  return {
    name: 'next-link',
    setup(b) {
      b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'next/link', namespace: 'next-link' }))
      b.onLoad({ filter: /.*/, namespace: 'next-link' }, () => ({
        contents:
          "import { createElement } from 'react';" +
          'export default function Link({ href, prefetch, replace, scroll, shallow, ...rest }) {' +
          "return createElement('a', { href: typeof href === 'string' ? href : '#', ...rest }) }",
        loader: 'js',
        resolveDir: webRoot,
      }))
    },
  }
}

/** 게임 데이터 표가 빈 값 대신 fixture 로 시작하게 하는 플러그인. 웹 jest 의 `moduleNameMapper` 와 같은 바꿔치기다 */
export function gameDataFixturePlugin(webRoot) {
  const fixture = join(webRoot, '..', '..', 'packages', 'core', '__fixtures__', 'game-data', 'initial.ts')
  return {
    name: 'game-data-fixture',
    setup(b) {
      b.onResolve({ filter: /\/game-data\/initial$/ }, () => ({ path: fixture }))
    },
  }
}

function dataUri(webRoot, rel) {
  const path = join(webRoot, 'public', rel)
  return `data:${MIME[extname(path)]};base64,${readFileSync(path).toString('base64')}`
}

/** 부품 소스의 `public/` 그림 경로를 data URI 로 바꾸는 플러그인 */
export function publicImagePlugin(webRoot) {
  const src = join(webRoot, 'src')
  return {
    name: 'public-images',
    setup(b) {
      b.onLoad({ filter: /\.tsx?$/ }, (args) => {
        if (!args.path.startsWith(src)) return undefined
        const text = readFileSync(args.path, 'utf8')
        if (!PUBLIC_IMAGE.test(text)) return undefined
        PUBLIC_IMAGE.lastIndex = 0
        const contents = text.replace(PUBLIC_IMAGE, (_, quote, rel) => JSON.stringify(dataUri(webRoot, rel)))
        return { contents, loader: args.path.endsWith('.tsx') ? 'tsx' : 'ts' }
      })
    },
  }
}

export const NODE_ENV = { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }

/** 묶음과 카드가 같이 쓰는 esbuild 설정. `process.env` 는 비워 넥슨 키 같은 값이 들어가지 않게 한다 */
export function baseOptions(webRoot) {
  return {
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    absWorkingDir: webRoot,
    define: NODE_ENV,
    logLevel: 'error',
    write: false,
    legalComments: 'none',
  }
}

export function checkInlineSafe(text, name) {
  // 아티팩트가 묶음과 카드를 `<script>` 안에 그대로 넣기도 해서, 이 둘이 있으면 문서가 거기서 끊긴다
  if (/<\/script|<!--/i.test(text)) throw new Error(`${name} 에 </script 나 <!-- 가 있다`)
}

/** 묶음(`components/bundle.js`)의 첫 줄. 카드가 있는 부품만 적어 아티팩트의 부품 목록에 세운다 */
export function bundleHeader(names) {
  return `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: NAMESPACE, components: names.map((name) => ({ name })) })} */`
}

/** 카드가 있는 부품 이름. 계층 차례이고 계층 안에서는 파일 · 내보낸 차례다 */
export function cardComponentNames(webRoot) {
  const names = []
  for (const file of componentFiles(webRoot)) {
    if (previewPathOf(webRoot, file.key) === null) continue
    names.push(...file.names)
  }
  return names
}

/** 웹 부품 전부를 묶은 `components/bundle.js` 의 글 */
export async function buildBundle(webRoot) {
  const files = componentFiles(webRoot)
  const lines = [`import ${JSON.stringify(join(webRoot, 'design-system', 'setup.ts'))}`]
  for (const file of files) {
    if (file.names.length > 0) lines.push(`export { ${file.names.join(', ')} } from ${JSON.stringify(join(webRoot, file.path))}`)
  }
  const table = []
  ;[...previewModules(webRoot)].forEach(([key, { target, names }], i) => {
    lines.push(`import { ${names.map((name, j) => `${name} as m${i}_${j}`).join(', ')} } from ${JSON.stringify(target)}`)
    table.push(`${JSON.stringify(key)}: { ${names.map((name, j) => `${name}: m${i}_${j}`).join(', ')} }`)
  })
  lines.push(`export const ${MODULES} = { ${table.join(', ')} }`)
  const result = await build({
    ...baseOptions(webRoot),
    stdin: { contents: lines.join('\n'), resolveDir: webRoot, sourcefile: 'design-entry.ts', loader: 'ts' },
    globalName: NAMESPACE,
    minify: true,
    plugins: [reactGlobals, nextLinkPlugin(webRoot), gameDataFixturePlugin(webRoot), publicImagePlugin(webRoot)],
  })
  const text = `${bundleHeader(cardComponentNames(webRoot))}\n${result.outputFiles[0].text}`
  checkInlineSafe(text, 'bundle.js')
  return text
}

/** React 19 를 아티팩트가 실을 classic script 로 묶은 것. React 19 에는 단일 파일 배포판이 없다 */
export async function buildLibraries(webRoot) {
  const react = await build({
    ...baseOptions(webRoot),
    stdin: { contents: "module.exports = require('react')", resolveDir: webRoot, loader: 'js' },
    globalName: 'React',
    minify: true,
  })
  const reactDom = await build({
    ...baseOptions(webRoot),
    stdin: { contents: "module.exports = { ...require('react-dom'), ...require('react-dom/client') }", resolveDir: webRoot, loader: 'js' },
    globalName: 'ReactDOM',
    minify: true,
    plugins: [reactOnlyGlobal],
  })
  const version = JSON.parse(readFileSync(packageFile(webRoot, 'react/package.json'), 'utf8')).version
  return { version, react: react.outputFiles[0].text, reactDom: reactDom.outputFiles[0].text }
}

/** 웹 빌드와 같은 Tailwind 설정으로 컴파일한 `components/bundle.css` 의 글 */
export async function buildStyles(webRoot) {
  const from = join(webRoot, 'src', 'app', 'globals.css')
  // 글꼴은 아티팩트의 토큰(`tokens.json` 의 글꼴)이 싣는다. 웹은 npm 패키지의 CSS 를 가져와서 아티팩트에서는 찾을 수 없다
  const css = readFileSync(from, 'utf8').replace(/^@import '(?:pretendard|@fontsource)\/[^\n]*\n/gm, '')
  // Tailwind 는 jest 가 읽지 못하는 ESM 패키지를 가져와서, 테스트가 이 파일을 읽을 때 같이 싣지 않게 여기서 가져온다
  const { default: postcss } = await import('postcss')
  const { default: tailwind } = await import('@tailwindcss/postcss')
  const out = await postcss([tailwind({ base: webRoot, optimize: { minify: true } })]).process(css, { from })
  return out.css.replace(PUBLIC_CSS_IMAGE, (_, quote, rel) => `url(${dataUri(webRoot, rel)})`)
}

/** 부품 파일의 카드를 묶은 script. 부품은 묶음의 `window.MapleWeb` 에서 찾는다 */
async function buildPreviewScript(webRoot, key, preview) {
  const fromBundle = {
    name: 'modules-from-bundle',
    setup(b) {
      b.onResolve({ filter: /.*/ }, (args) => {
        if (args.importer !== preview || /^react(-dom)?(\/|$)/.test(args.path)) return undefined
        if (!args.path.startsWith('.')) return { path: args.path, namespace: 'ds-module' }
        const target = resolveImport(join(args.resolveDir, 'x'), args.path)
        if (target === null) return undefined
        return { path: relative(webRoot, target).split('\\').join('/'), namespace: 'ds-module' }
      })
      b.onLoad({ filter: /.*/, namespace: 'ds-module' }, (args) => ({
        contents: `module.exports = window.${NAMESPACE}.${MODULES}[${JSON.stringify(args.path)}]`,
        loader: 'js',
      }))
    },
  }
  const entry = [
    `import { cards } from ${JSON.stringify(preview)}`,
    `import { mount } from ${JSON.stringify(join(webRoot, 'design-system', 'mount.tsx'))}`,
    'export function show(name) { mount(cards, name) }',
  ].join('\n')
  const result = await build({
    ...baseOptions(webRoot),
    stdin: { contents: entry, resolveDir: webRoot, sourcefile: `${key}.preview.ts`, loader: 'ts' },
    globalName: 'MapleCard',
    // 카드는 부품을 어떻게 쓰는지 보이는 예이기도 해서 줄이지 않는다
    minify: false,
    plugins: [fromBundle, reactGlobals],
  })
  return result.outputFiles[0].text
}

/**
 * 카드 소스 전부를 node 에서 읽을 수 있게 묶어 가져온 것. 카드의 높이를 읽고, 카드를 HTML 로 그려 서버 그림 목록을 모으는 데 쓴다
 * @returns `all` 부품 파일 key → 그 파일의 카드 · `render` 카드 하나를 HTML 로 그리는 함수
 */
export async function loadCards(webRoot) {
  const keys = componentFiles(webRoot)
    .map((file) => file.key)
    .filter((key) => previewPathOf(webRoot, key) !== null)
  const cache = join(webRoot, 'node_modules', '.cache', 'design-system')
  mkdirSync(cache, { recursive: true })
  const entry = join(cache, 'cards-entry.tsx')
  writeFileSync(
    entry,
    [
      "import { renderToStaticMarkup } from 'react-dom/server'",
      `import ${JSON.stringify(join(webRoot, 'design-system', 'setup.ts'))}`,
      ...keys.map((key, i) => `import { cards as c${i} } from ${JSON.stringify(previewPathOf(webRoot, key))}`),
      `export const all = { ${keys.map((key, i) => `${JSON.stringify(key)}: c${i}`).join(', ')} }`,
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
    absWorkingDir: webRoot,
    define: NODE_ENV,
    logLevel: 'error',
    outfile,
    // node 에서는 패키지의 CJS 판을 먼저 골라, CJS 판이 밖에 둔 react 를 require 하다 멈춘다(lucide-react)
    mainFields: ['module', 'main'],
    // React 는 하나만 있어야 훅이 돈다. 웹의 node_modules 에서 찾게 밖에 둔다
    external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
    plugins: [gameDataFixturePlugin(webRoot), publicImagePlugin(webRoot), nextLinkPlugin(webRoot)],
  })
  try {
    // jest 도 같은 함수를 부른다. jest 는 node_modules 아래 파일을 바꾸지 않고 `file://` 동적 가져오기도 따라가지 못해서 node 의 require 로 읽는다
    return createRequire(outfile)(outfile)
  } finally {
    rmSync(outfile, { force: true })
  }
}

/** 카드 문서(`components/<부품>/preview.html`)들. 키는 부품 이름 */
export async function buildPreviews(webRoot, loaded) {
  const out = {}
  for (const file of componentFiles(webRoot)) {
    const preview = previewPathOf(webRoot, file.key)
    if (preview === null) continue
    const cards = loaded.all[file.key]
    const script = await buildPreviewScript(webRoot, file.key, preview)
    checkInlineSafe(script, `${file.key} 카드`)
    if (script.length > LIMITS.preview) throw new Error(`${file.key} 카드가 ${script.length} 바이트로 아티팩트 한도를 넘는다`)
    const layer = file.key.split('/')[0]
    const group = layer[0].toUpperCase() + layer.slice(1)
    for (const name of file.names) {
      const card = cards[name]
      if (card === undefined) throw new Error(`${file.key} 의 ${name} 카드가 없다`)
      out[name] = [
        `<!-- @dsCard group="${group}" height=${card.height}${card.width === undefined ? '' : ` width=${card.width}`} -->`,
        '<div id="root"></div>',
        `<script>\n${script}MapleCard.show(${JSON.stringify(name)})\n</script>`,
        '',
      ].join('\n')
    }
  }
  return out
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

/**
 * `index.d.ts` 와 카드 부품의 `README.md`. 부품의 props 를 타입 검사기로 풀어 적는다
 * @returns `types` index.d.ts 의 글 · `readmes` 부품 이름 → README 글
 */
export function buildDocs(webRoot) {
  const files = componentFiles(webRoot)
  const configPath = join(webRoot, 'tsconfig.json')
  const config = ts.readConfigFile(configPath, ts.sys.readFile)
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, webRoot)
  const program = ts.createProgram(
    files.map((file) => join(webRoot, file.path)),
    { ...parsed.options, noEmit: true },
  )
  const checker = program.getTypeChecker()
  const flags = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType
  const cardNames = new Set(cardComponentNames(webRoot))
  const types = ['// 웹 부품의 props. apps/web/src/components 의 타입을 풀어 적은 것이라 문서로만 읽는다', '']
  const readmes = {}
  for (const file of files) {
    const source = program.getSourceFile(join(webRoot, file.path))
    const moduleSymbol = source && checker.getSymbolAtLocation(source)
    if (!moduleSymbol) continue
    for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
      const name = symbol.getName()
      if (!file.names.includes(name)) continue
      const decl = symbol.valueDeclaration ?? symbol.declarations?.[0]
      const type = checker.getTypeOfSymbolAtLocation(symbol, decl)
      const signature = type.getCallSignatures()[0]
      const param = signature?.getParameters()[0]
      const props = []
      if (param) {
        const propsType = checker.getTypeOfSymbolAtLocation(param, decl)
        for (const prop of propsType.getProperties()) {
          const optional = (prop.flags & ts.SymbolFlags.Optional) !== 0
          const text = checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, decl), undefined, flags)
          const doc = ts.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, ' ')
          props.push({ name: prop.getName(), optional, text: optional ? text.replace(/ \| undefined$/, '') : text, doc })
        }
      }
      types.push(`/** ${file.path} */`)
      types.push(`export interface ${name}Props {`)
      for (const prop of props) {
        if (prop.doc) types.push(`  /** ${prop.doc} */`)
        types.push(`  ${/^[A-Za-z_$][\w$]*$/.test(prop.name) ? prop.name : JSON.stringify(prop.name)}${prop.optional ? '?' : ''}: ${prop.text}`)
      }
      types.push('}', `export declare function ${name}(props: ${name}Props): JSX.Element`, '')
      if (cardNames.has(name)) {
        const summary = ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()
        const rows = props.map((prop) => `| \`${prop.name}\`${prop.optional ? '' : ' (필수)'} | \`${prop.text.replace(/\|/g, '\\|').replace(/\s+/g, ' ')}\` | ${prop.doc} |`)
        readmes[name] = [
          `# ${name}`,
          '',
          summary === '' ? `${name} 부품.` : summary,
          '',
          `소스는 \`apps/web/${file.path}\` 이다. 카드의 값은 데모 데이터(\`apps/web/design-system/demo.ts\`)와 게임 데이터 fixture 다.`,
          '',
          ...(rows.length > 0 ? ['## Props', '', '| 이름 | 타입 | 설명 |', '|---|---|---|', ...rows, ''] : []),
        ].join('\n')
      }
    }
  }
  return { types: types.join('\n'), readmes }
}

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

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

/** `<out>/project/` 에 아티팩트에 올릴 파일을 쓴다. 게임 그림은 `<out>/game-images-cache/` 에 받아 두고 다시 받지 않는다 */
async function buildAll(webRoot, out) {
  const project = join(out, 'project')
  rmSync(join(project, 'components'), { recursive: true, force: true })
  rmSync(join(project, 'game-images'), { recursive: true, force: true })
  const tokens = buildWebTokens({ webRoot, synced: new Date().toISOString().slice(0, 10) })
  write(join(project, 'tokens.json'), `${JSON.stringify(tokens, null, 2)}\n`)
  for (const font of tokens.type.fonts) {
    mkdirSync(join(project, dirname(font.file)), { recursive: true })
    copyFileSync(packageFile(webRoot, FONT_FILES[font.file]), join(project, font.file))
  }
  const libraries = await buildLibraries(webRoot)
  write(join(project, 'components', 'lib', 'react.js'), libraries.react)
  write(join(project, 'components', 'lib', 'react-dom.js'), libraries.reactDom)
  write(join(project, 'components', 'bundle.js'), await buildBundle(webRoot))
  write(join(project, 'components', 'bundle.css'), await buildStyles(webRoot))
  const docs = buildDocs(webRoot)
  write(join(project, 'components', 'index.d.ts'), docs.types)
  const loaded = await loadCards(webRoot)
  const previews = await buildPreviews(webRoot, loaded)
  for (const [name, html] of Object.entries(previews)) {
    write(join(project, 'components', name, 'preview.html'), html)
    write(join(project, 'components', name, 'README.md'), docs.readmes[name] ?? `# ${name}\n`)
  }
  const images = cardGameImages(loaded)
  const cache = join(out, 'game-images-cache')
  await downloadGameImages(images, cache)
  for (const file of images) {
    mkdirSync(join(project, 'game-images'), { recursive: true })
    copyFileSync(join(cache, file), join(project, 'game-images', file))
  }
  const libraryEntries = [
    { name: 'react', version: libraries.version, global: 'React', file: 'components/lib/react.js' },
    { name: 'react-dom', version: libraries.version, global: 'ReactDOM', file: 'components/lib/react-dom.js' },
  ]
  write(join(out, 'libraries.json'), `${JSON.stringify(libraryEntries, null, 2)}\n`)
  return { cards: Object.keys(previews).length, images: images.length }
}

const RECORD_PATH = join('scripts', 'design-record.json')

async function main() {
  // `import.meta` 는 CLI 로 돌 때만 읽는다. jest 는 이 파일을 CJS 로 바꿔 가져와서 모듈 최상위에서는 못 쓴다.
  const webRoot = join(import.meta.dirname, '..')
  const recordPath = join(webRoot, RECORD_PATH)
  const [command, arg] = process.argv.slice(2)
  if (command === 'build') {
    if (!arg) throw new Error('쓰는 법: node apps/web/scripts/design-system.mjs build <폴더>')
    const result = await buildAll(webRoot, arg)
    console.log(`카드 ${result.cards} · 게임 그림 ${result.images} → ${join(arg, 'project')}`)
  } else if (command === 'record') {
    const record = JSON.parse(readFileSync(recordPath, 'utf8'))
    const entries = Object.fromEntries(recordKeys(webRoot).map((key) => [key, hashEntry(webRoot, key)]))
    writeFileSync(recordPath, `${JSON.stringify({ ...record, entries }, null, 2)}\n`)
    console.log(`항목 ${Object.keys(entries).length} 을 적었다`)
  } else if (command === 'status') {
    const result = checkRecord(webRoot, JSON.parse(readFileSync(recordPath, 'utf8')))
    const changed = Object.entries(result).filter(([, keys]) => keys.length > 0)
    for (const [name, keys] of changed) console.log(`${name}: ${keys.join(', ')}`)
    if (changed.length === 0) console.log('올린 뒤 바뀐 항목이 없다')
  } else {
    throw new Error('쓰는 법: node apps/web/scripts/design-system.mjs build <폴더> | record | status')
  }
}

if (basename(process.argv[1] ?? '') === 'design-system.mjs') {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
