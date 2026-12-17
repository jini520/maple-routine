// 웹의 PostCSS 설정. Tailwind CSS v4 는 PostCSS 플러그인 하나로 붙는다. Next 가 이 파일을 읽어 `app/globals.css` 를 변환한다.
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}
