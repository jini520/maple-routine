// 게시자 ID 는 커밋하지 않는 `apps/web/.env.local` 에만 있다. 그 파일이 없는 워크트리에서도 빌드는 성공하므로, 여기서 막지 않으면
// 운영의 `ads.txt` 에서 판매자 줄이 사라져도 아무 표시가 없다.
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

const SCRIPT = join(__dirname, '..', 'deploy-web.sh')
const HEADER = '# 메이플 루틴 웹의 광고 판매 권한 선언(ads.txt)\n'

let root

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'deploy-web-'))
  mkdirSync(join(root, 'scripts'))
  mkdirSync(join(root, 'bin'))
  copyFileSync(SCRIPT, join(root, 'scripts', 'deploy-web.sh'))
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

/** 빌드 · 올리기 · 응답 확인을 가짜 명령으로 바꿔 스크립트를 돌린다. 빌드는 `ads.txt` 에 준 내용을 적는다 */
function deploy(adsTxt) {
  const command = (name, body) => {
    writeFileSync(join(root, 'bin', name), `#!/bin/sh\n${body}\n`)
    chmodSync(join(root, 'bin', name), 0o755)
  }
  writeFileSync(join(root, 'built-ads.txt'), adsTxt)
  command('pnpm', 'mkdir -p apps/web/out && cp built-ads.txt apps/web/out/ads.txt')
  command('rsync', 'touch uploaded && echo "Number of files: 1"')
  command('curl', 'printf 200')

  const { status, stderr } = spawnSync('bash', [join(root, 'scripts', 'deploy-web.sh')], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH}` },
  })
  return { status, stderr, uploaded: existsSync(join(root, 'uploaded')) }
}

describe('deploy-web.sh', () => {
  it('ads.txt 에 판매자 줄이 없는 빌드는 올리지 않고 빠진 환경 변수를 알린다', () => {
    const { status, stderr, uploaded } = deploy(HEADER)

    expect(status).not.toBe(0)
    expect(uploaded).toBe(false)
    expect(stderr).toContain('NEXT_PUBLIC_ADSENSE_CLIENT')
  })

  it('판매자 줄이 있으면 올린다', () => {
    const { status, uploaded } = deploy(`${HEADER}google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n`)

    expect(status).toBe(0)
    expect(uploaded).toBe(true)
  })
})
