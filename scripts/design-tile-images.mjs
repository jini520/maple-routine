// 화면 캔버스(앱 `apps/mobile/scripts/design-canvas.mjs` · 웹 `apps/web/scripts/design-canvas.mjs`)의 스케줄러 타일 그림을 화면 묶음에 넣는다.
// 다른 게임 그림처럼 파일로 올리면 캔버스의 파일 한도(512개)를 넘는다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ASSET_FILES = join('packages', 'core', 'lib', 'assets', 'asset-files.ts')
const IMAGE_URI = 'uri: `${baseUri}${file.file}`'

/** 게임 데이터 fixture 에 든 타일 그림의 파일 이름(`<sha256>.webp`) */
export function tileImageFiles(repoRoot) {
  const table = JSON.parse(readFileSync(join(repoRoot, 'packages', 'core', '__fixtures__', 'game-data', 'assets.json'), 'utf8'))
  return new Set(table.webFiles.map((file) => file.file))
}

/** 받아 둔 타일 그림(`dir` 의 webp)을 파일 이름 → data URI 로 읽은 것 */
export function readTileImages(files, dir) {
  return Object.fromEntries(files.map((file) => [file, `data:image/webp;base64,${readFileSync(join(dir, file)).toString('base64')}`]))
}

/**
 * core 의 그림 조회가 `images` 에 든 그림은 파일 주소 대신 data URI 를 주게 묶는 플러그인
 * @param images 파일 이름 → data URI
 */
export function tileImagesPlugin(images) {
  return {
    name: 'tile-images',
    setup(b) {
      if (Object.keys(images).length === 0) return
      b.onLoad({ filter: /\/lib\/assets\/asset-files\.ts$/ }, (args) => {
        const text = readFileSync(args.path, 'utf8')
        if (!text.includes(IMAGE_URI)) throw new Error(`${ASSET_FILES} 에 \`${IMAGE_URI}\` 가 없다. 타일 그림을 묶음에 넣지 못한다`)
        const contents = `${text.replace(IMAGE_URI, () => 'uri: TILE_IMAGES[file.file] ?? `${baseUri}${file.file}`')}\nconst TILE_IMAGES: Record<string, string> = ${JSON.stringify(images)}\n`
        return { contents, loader: 'ts' }
      })
    },
  }
}
