/**
 * 앱 디자인 시스템 카드가 쓰는 데모 그림의 주소. 웹 디자인 시스템과 같은 데모 캐릭터 그림을 앱 디자인 시스템의 `project/demo-images/` 에도
 * 올려 둔다. 아티팩트는 밖의 그림 주소를 불러오지 않는다
 */

/**
 * 아티팩트 `project/` 폴더의 주소. 묶음이 `<script src>` 로 실리면 그 주소에서, 카드처럼 글로 실리면 카드 문서
 * (`components/<부품>/preview.html`)에서 두 단계 위다
 */
const DESIGN_BASE = designBase()

function designBase(): string {
  const script = typeof document === 'undefined' ? null : document.currentScript
  if (script !== null && 'src' in script && script.src !== '') return new URL('../', script.src).href
  return '../../'
}

/** 데모 첫 캐릭터(아델, 스카니아 298)의 넥슨 캐릭터 그림(300×300) */
export const DEMO_CHARACTER_IMAGE = `${DESIGN_BASE}demo-images/adele.png`
