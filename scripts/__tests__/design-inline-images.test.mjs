// 화면 캔버스 하나에는 파일을 512개까지 둔다. 앱과 웹의 화면이 한 캔버스에 있어서, 작은 게임 그림까지 파일로 올리면 한도를 넘어 올리지 못한다.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { inlineImageFiles, readInlineImages } from '../design-inline-images.mjs'

describe('화면 묶음에 넣는 게임 그림', () => {
  let root
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'design-inline-images-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('타일 그림은 크기와 상관없이, 나머지 그림은 작은 것만 넣는다', () => {
    const dir = join(root, 'packages', 'core', '__fixtures__', 'game-data')
    mkdirSync(dir, { recursive: true })
    const table = {
      files: [
        { file: 'small.png', sizeBytes: 470 },
        { file: 'large.webp', sizeBytes: 22050 },
      ],
      webFiles: [{ file: 'tile.webp', sizeBytes: 22050 }],
    }
    writeFileSync(join(dir, 'assets.json'), JSON.stringify(table))

    expect([...inlineImageFiles(root)].sort()).toEqual(['small.png', 'tile.webp'])
  })

  // 주소의 종류가 그림과 다르면 브라우저가 그 그림을 그리지 않을 수 있다
  it('그림마다 제 종류를 적은 주소로 읽는다', () => {
    for (const file of ['a.png', 'b.webp', 'c.jpg']) writeFileSync(join(root, file), file)

    const images = readInlineImages(['a.png', 'b.webp', 'c.jpg'], root)

    expect(Object.values(images).map((uri) => uri.split(';')[0])).toEqual(['data:image/png', 'data:image/webp', 'data:image/jpeg'])
    expect(Buffer.from(images['a.png'].split(',')[1], 'base64').toString()).toBe('a.png')
  })
})
