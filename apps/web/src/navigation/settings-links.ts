/** 설정 페이지 */
export const SETTINGS_HREF = '/settings/app'

/** 계정 관리 창을 여는 주소의 꼬리. 넥슨 연동을 마치고 돌아오는 주소다 */
export const ACCOUNT_MANAGE_HASH = '#accounts'

/**
 * 설정의 계정 관리 창을 여는 주소. 계정 관리의 넥슨 연동은 탭을 넥슨으로 옮겨서, 돌아올 때 창을 다시 세우려고 꼬리로 연다.
 *
 * @example void startNexonRedirect({ fresh: false, returnTo: ACCOUNT_MANAGE_HREF })
 */
export const ACCOUNT_MANAGE_HREF = `${SETTINGS_HREF}${ACCOUNT_MANAGE_HASH}`
