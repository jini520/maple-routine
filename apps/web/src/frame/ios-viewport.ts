/**
 * 아이폰 · 아이패드의 Safari 가 입력칸에 들어갈 때 화면을 저절로 키우지 않게 하는 스크립트. `app/layout.tsx` 가 `<head>` 에 굽는다.
 *
 * iOS Safari 는 글자가 16 보다 작은 칸에 들어가면 화면을 키우고 키보드를 내려도 되돌리지 않는다. 두 손가락으로 키우는 것은 이 값과 상관없이
 * 된다. 안드로이드 Chrome 은 이 값을 따라 두 손가락 확대까지 막으므로 달지 않는다.
 *
 * 구운 `viewport` 를 고치지 않고 뒤에 하나 더 단다. 고치면 React 가 하이드레이션 때 원래 값을 뒤에 다시 넣고, 브라우저는 뒤의 것을 따른다.
 * 페이지를 옮기면 Next 가 새 페이지의 것을 `<head>` 끝에 넣으므로, `<head>` 를 지켜보다가 그때마다 맨 뒤로 옮긴다.
 */
export const IOS_VIEWPORT_SCRIPT = `(function () {
  var ipad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (!ipad && !/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  var meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1, maximum-scale=1';
  function keepLast() {
    var all = document.head.querySelectorAll('meta[name="viewport"]');
    if (all[all.length - 1] !== meta) document.head.appendChild(meta);
  }
  keepLast();
  new MutationObserver(keepLast).observe(document.head, { childList: true });
})();`
