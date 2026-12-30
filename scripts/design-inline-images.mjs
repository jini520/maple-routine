// 화면 캔버스(앱 `apps/mobile/scripts/design-canvas.mjs` · 웹 `apps/web/scripts/design-canvas.mjs`)의 스케줄러 타일 그림과 작은 게임 그림을
// 화면 묶음에 넣는다. 모두 파일로 올리면 캔버스의 파일 한도(512개)를 넘는다.
import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const ASSET_FILES = join('packages', 'core', 'lib', 'assets', 'asset-files.ts')
const IMAGE_URI = 'uri: `${baseUri}${file.file}`'

/** 타일이 아닌 그림 가운데 묶음에 넣는 가장 큰 크기(바이트). 큰 그림까지 넣으면 묶음이 캔버스의 크기 한도를 넘는다 */
const SMALL_IMAGE_BYTES = 1000

const IMAGE_TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }

/** 게임 데이터 fixture 에 든 그림 가운데 묶음에 넣는 것의 파일 이름(`<sha256>.webp`) */
export function inlineImageFiles(repoRoot) {
  const table = JSON.parse(readFileSync(join(repoRoot, 'packages', 'core', '__fixtures__', 'game-data', 'assets.json'), 'utf8'))
  const small = table.files.filter((file) => file.sizeBytes <= SMALL_IMAGE_BYTES)
  return new Set([...table.webFiles, ...small].map((file) => file.file))
}

/** 받아 둔 그림(`dir` 의 파일)을 파일 이름 → data URI 로 읽은 것 */
export function readInlineImages(files, dir) {
  return Object.fromEntries(files.map((file) => [file, `data:${IMAGE_TYPES[extname(file)]};base64,${readFileSync(join(dir, file)).toString('base64')}`]))
}

/**
 * core 의 그림 조회가 `images` 에 든 그림은 파일 주소 대신 data URI 를 주게 묶는 플러그인
 * @param images 파일 이름 → data URI
 */
export function inlineImagesPlugin(images) {
  return {
    name: 'inline-images',
    setup(b) {
      if (Object.keys(images).length === 0) return
      b.onLoad({ filter: /\/lib\/assets\/asset-files\.ts$/ }, (args) => {
        const text = readFileSync(args.path, 'utf8')
        if (!text.includes(IMAGE_URI)) throw new Error(`${ASSET_FILES} 에 \`${IMAGE_URI}\` 가 없다. 그림을 묶음에 넣지 못한다`)
        const contents = `${text.replace(IMAGE_URI, () => 'uri: INLINE_IMAGES[file.file] ?? `${baseUri}${file.file}`')}\nconst INLINE_IMAGES: Record<string, string> = ${JSON.stringify(images)}\n`
        return { contents, loader: 'ts' }
      })
    },
  }
}
