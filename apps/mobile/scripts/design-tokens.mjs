// 앱 디자인 시스템 아티팩트에 올릴 `project/tokens.json` 과 `project/fonts/` 를 만든다. 토큰을 내는 함수(`app-tokens.ts`)가
// 앱의 TS 파일을 가져와서 esbuild 로 묶어 돌린다.
//
// 저장소 루트에서 돌린다. 만든 파일을 아티팩트에 올리는 법은 `docs/foundation/design-system/artifacts.md` 의 `코드와 맞추기` 에 있다.
//   node apps/mobile/scripts/design-tokens.mjs <내보낼 폴더>
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { build } from 'esbuild'

const appRoot = join(import.meta.dirname, '..')
const out = process.argv[2]
if (!out) {
  console.error('쓰는 법: node apps/mobile/scripts/design-tokens.mjs <내보낼 폴더>')
  process.exit(1)
}

const project = join(resolve(out), 'project')
mkdirSync(join(project, 'fonts'), { recursive: true })

const bundled = join(resolve(out), 'design-tokens.bundle.mjs')
await build({
  entryPoints: [join(import.meta.dirname, 'app-tokens.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: bundled,
  logLevel: 'error',
})
try {
  const { buildAppTokens } = await import(pathToFileURL(bundled).href)
  const tokens = buildAppTokens({ appRoot, synced: new Date().toISOString().slice(0, 10) })
  writeFileSync(join(project, 'tokens.json'), `${JSON.stringify(tokens, null, 2)}\n`)
  for (const font of tokens.type.fonts) copyFileSync(join(appRoot, 'assets', font.file), join(project, font.file))
  console.log(`${join(project, 'tokens.json')} · 색 ${tokens.color.tokens.length} · 글꼴 ${tokens.type.fonts.length}`)
} finally {
  rmSync(bundled, { force: true })
}
