// 앱이 부르는 서버 주소가 api 하나인지 본다.
//
// 1.1.0 바이너리부터 서버 요청 · 그림 · OTA 를 모두 `api.mapleroutine.store` 에서 받고, 처리방침 · 키 가이드는
// `info.mapleroutine.store` 로 연다. 루트(`mapleroutine.store`)는 웹 사이트이고, 그 `/v1/` 은 1.0.14 까지의 앱을 스토어
// 업데이트 모달로 막으려고 남긴 옛 경로다. 한 곳이라도 루트로 남으면 그 옛 경로를 걷을 때 그 요청이 끊긴다.
//
// OTA 매니페스트 주소는 네이티브 설정 세 곳에 따로 적혀 있고, 번들 주소는 발행 스크립트에 있다. 이 넷이 갈리면 기기가
// 매니페스트와 번들을 다른 서버에서 받는다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { SERVER_ORIGIN } from '@maple-routine/core/server/base-url'

const ROOT = join(__dirname, '../..')
/** core 를 앱 폴더 기준 경로로 적는다. 아래 함수가 모두 앱 폴더 기준이라서다. */
const CORE = '../../packages/core'
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

/** 루트 주소. 앞의 `//` 로 하위 도메인(`api.` · `info.`)과 갈린다. */
const ROOT_ORIGIN = /\/\/mapleroutine\.store\b/

function textFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${entry}`
    if (statSync(join(ROOT, rel)).isDirectory()) {
      if (entry !== 'node_modules') out.push(...textFiles(rel))
    } else if (/\.(m?[jt]sx?|cjs|json|py|sh|md|snap)$/.test(entry)) out.push(rel)
  }
  return out
}

function rootAddressLines(files: readonly string[]): string[] {
  const out: string[] = []
  for (const rel of files) {
    for (const [i, line] of read(rel).split('\n').entries()) {
      if (ROOT_ORIGIN.test(line)) out.push(`${rel}:${i + 1}: ${line.trim().slice(0, 80)}`)
    }
  }
  return out
}

describe('앱이 부르는 서버 주소', () => {
  const src = textFiles('src')
  const core = textFiles(CORE)
  const scripts = textFiles('scripts')

  it('훑을 파일을 실제로 찾았다', () => {
    // 경로가 틀려 0개를 훑고도 통과하는 것이 이런 가드의 흔한 실패다.
    expect(src.length).toBeGreaterThan(600)
    expect(core.length).toBeGreaterThan(600)
    expect(scripts).toContain('scripts/publish-rn-ota.mjs')
  })

  it('src 와 core 에 루트 주소가 없다', () => {
    expect(rootAddressLines(src)).toEqual([])
    expect(rootAddressLines(core)).toEqual([])
  })

  // 안내 사이트를 만들고 올리는 스크립트는 저장소 루트의 `scripts/` 에 있고 앱 폴더에는 없다. 그 둘은 아직 루트 주소를
  // 사이트의 대표 주소로 쓴다. 앱 폴더의 스크립트에는 예외가 없다.
  it('scripts 에 루트 주소가 없다', () => {
    expect(rootAddressLines(scripts)).toEqual([])
  })

  it('OTA 매니페스트 주소는 네이티브 설정 세 곳이 같고, 앱이 부르는 서버의 것이다', () => {
    const appJson = (JSON.parse(read('app.json')) as { expo: { updates: { url: string } } }).expo.updates.url
    const plist = /<key>EXUpdatesURL<\/key>\s*<string>([^<]+)<\/string>/.exec(read('ios/app/Supporting/Expo.plist'))?.[1]
    const manifest = /android:name="expo\.modules\.updates\.EXPO_UPDATE_URL"\s+android:value="([^"]+)"/.exec(
      read('android/app/src/main/AndroidManifest.xml'),
    )?.[1]

    expect({ appJson, plist, manifest }).toEqual({
      appJson: `${SERVER_ORIGIN}/v1/ota/manifest`,
      plist: `${SERVER_ORIGIN}/v1/ota/manifest`,
      manifest: `${SERVER_ORIGIN}/v1/ota/manifest`,
    })
  })

  it('발행 스크립트가 매니페스트에 적는 번들 주소도 같은 서버다', () => {
    const filesBase = /const FILES_BASE = '([^']+)'/.exec(read('scripts/publish-rn-ota.mjs'))?.[1]

    expect(filesBase).toBe(`${SERVER_ORIGIN}/ota/files`)
  })
})
