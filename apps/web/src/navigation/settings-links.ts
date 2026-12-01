/** 다른 페이지에서 설정의 캐릭터 관리 창을 여는 주소의 꼬리. 설정 페이지가 이 꼬리를 보고 창을 연다 */
export const CHARACTER_MANAGE_HASH = '#characters'

/**
 * 설정의 캐릭터 관리 창을 여는 주소. 캐릭터 관리는 페이지가 아니라 설정의 창이라 꼬리로 연다.
 *
 * @example <Link href={CHARACTER_MANAGE_HREF}>캐릭터 관리로 이동</Link>
 */
export const CHARACTER_MANAGE_HREF = `/settings/app${CHARACTER_MANAGE_HASH}`
