/**
 * 문서의 라이트 · 다크를 정하는 곳. 설정에서 고른 값은 이 브라우저에만 남는다.
 */

export type WebTheme = 'light' | 'dark'

/** 고른 테마를 남기는 `localStorage` 키. 앱의 직업 테마 키(`theme`)와 값이 달라 이름을 가른다 */
export const THEME_STORAGE_KEY = 'web-theme'

/**
 * `<html data-theme>` 을 첫 그림 전에 거는 스크립트. `app/layout.tsx` 가 `<head>` 에 그대로 굽는다.
 *
 * 번들이 아니라 문자열인 것은 HTML 을 읽는 도중에 돌아야 해서다. 번들을 기다리면 정적 HTML 이 테마를 모른 채 한 번 그려져 깜빡인다.
 * 고른 값이 없는 동안은 기기 설정이 바뀔 때 따라가고, 다른 탭에서 고르면 이 탭도 바꾼다.
 */
export const THEME_BOOT_SCRIPT = `(function () {
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  function saved() {
    try {
      var value = window.localStorage.getItem('${THEME_STORAGE_KEY}');
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }
  function apply() {
    root.dataset.theme = saved() || (media.matches ? 'dark' : 'light');
  }
  apply();
  media.addEventListener('change', apply);
  window.addEventListener('storage', function (event) {
    if (event.key === '${THEME_STORAGE_KEY}') apply();
  });
})();`
