import path from 'node:path'

import type { NextConfig } from 'next'

/**
 * 웹의 Next.js 설정. `pnpm --filter @maple-routine/web build` 가 `out/` 에 정적 파일을 내보낸다.
 *
 * Node 서버 없이 nginx 가 정적 파일을 내므로 `output: 'export'` 로 HTML 과 JS 만 만든다. 그래서 그림 최적화 서버도 쓰지 않는다.
 */
const config: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  // core 와 tokens 는 빌드하지 않은 TS 원본을 그대로 내보낸다. Next 가 웹 코드와 함께 컴파일해야 한다. `@noble/hashes` 는 core 가 쓰는
  // ESM 전용 패키지다. 빌드는 그대로 읽지만 `next/jest` 는 여기 적은 패키지만 변환해서, 빼면 jest 가 그 `import` 를 읽지 못한다.
  transpilePackages: ['@maple-routine/core', '@maple-routine/tokens', '@noble/hashes'],
  // 작업 공간 루트. core 와 루트로 끌어올린 node_modules 가 이 폴더 밖에 있어서, 루트를 여기로 두면 Turbopack 이 그 파일을 못 읽는다.
  turbopack: { root: path.join(__dirname, '../..') },
  // `next dev` 가 켤 때마다 이 폴더에 `AGENTS.md` 를 만든다. 이 저장소의 에이전트 규칙은 루트 `CLAUDE.md` 에 있어, 두면 커밋하지 않은 파일만 남는다.
  agentRules: false,
}

export default config
