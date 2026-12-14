# Ego에서 공개 페이지 분석하기

Ego 가이드에 따라 만든 작업 공간의 page를 사용한다. Windows에서 아래 예시는 UTF-8 .mjs 라운드 파일에 쓴다. 스킬 폴더의 실제 절대 경로를 대입한다. 공백과 한글은 pathToFileURL이 변환한다. 격리 환경에서 bootstrap·연결 권한 오류가 발생하면 해당 환경의 승인 절차로 같은 명령을 재시도한다. 사이트가 요구하는 로그인이나 CAPTCHA와 구별한다. 검증 후 Ego 가이드에 따라 별도 마지막 라운드에서 작업 공간을 종료한다.

```js
const {pathToFileURL} = await import("node:url");
const {homedir} = await import("node:os");
const folder = homedir() + "/.codex/skills/anime-official-visuals";
const {inspectPage, imageSizes} = await import(pathToFileURL(folder + "/scripts/inspect_page.mjs").href);
// 공식 홈페이지나 기사로 이동해 해당 콘텐츠가 표시된 후
const result = await inspectPage(page, {match:"kv|fv|mv|visual|poster|main|ビジュアル|profile|post|uploads"});
console.log(result);
```

- `match`는 URL·설명·발견 위치를 거르는 정규식이다. 후보가 없거나 임의 파일명인 경우 필터를 빼고 `{limit:100}`으로 보거나 본문 선택자를 `{selector:"main"}`처럼 지정한다. count는 잘리기 전 개수다.
- html은 공개 HTML을 자격 증명 없이 다시 요청한 상태다. `html.*`는 서버 문서, `dom.*`은 실행 후 요소, `css`는 계산된 배경 및 가상 요소, `resource`는 Performance에 남은 실제 요청 단서다. 요청 목록은 페이지 전체이며 캐시나 버퍼 한계로 일부가 빠질 수 있다. 먼저 얻은 결과가 있으면 `source:false`로 중복 요청을 피한다. cssTruncated가 참이면 범위를 좁힌다. 슬라이드와 확대 모달을 연 뒤 다시 검사한다.
- 여전히 빠진 후보가 있으면 Elements에서 관련 부모 요소와 data 속성, 연결된 공개 CSS의 url() 또는 image-set(), 그림을 지정하는 공개 스크립트와 이미지 요청을 확인한다. HTML 전체, 인증 정보, 서명 주소는 출력하지 않는다.
- X의 **개별 게시물**을 열었으면 로드 후 필터 없이 `await inspectPage(page)`를 호출한다. lead와 주소의 계정·본문을 대조한다. 시간 링크가 없으면 첫 article을 후보로 쓴다. timestamp가 있으면 일본 시간으로 변환한다. 다른 글, 인용 이미지와 video가 섞이지 않았는지 실제 화면으로 확인한다. 후보가 비면 로딩 완료와 본문을 확인한다.
- 검사할 공개 URL을 선별해 `console.log(await imageSizes(page, urls))`로 브라우저에서 읽히는 크기를 확인한다. 다수의 이미지는 소량씩 검사한다. direct URL을 별도로 열거나 이미지가 보이는 화면을 확인해 제목·구도까지 대조한다. 로그인 없이 열리는지, 픽셀·형식·용량이 정확한지 추가 확인할 때 Python 검사기를 쓴다. 브라우저에서만 열리면 그 범위를 밝힌다.
