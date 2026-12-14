# 일본 애니 공식 비주얼 검색 스킬 설계안

제안 이름은 `anime-official-visuals`다. 한국어 제목 하나로 일본 애니의 공식 키비주얼, 티저비주얼, 포스터를 찾아 **공식 게시물과 바로 열리는 이미지 링크**를 함께 제공한다. 기본 검색에 저화질 샘플이나 구글 이미지 검색이 필요하지 않도록 한다.

## 위국일기로 검증한 출력 예시

대상은 2026년 TV 애니 『違国日記』다. [작품 홈페이지](https://ikoku-anime.com/)에서 연결한 [공식 X 계정](https://x.com/ikoku_anime)과 홈페이지의 Visual Change 세 장을 대조했다. 확인일은 2026년 12월 14일이다.

| 구분과 공개일 | 그림 구별법 | 공식 X와 제목이 있는 JPG | 홈페이지에서 제목이 빠진 그림 · 1695×2397 |
|---|---|---|---|
| [키비주얼 1탄](https://ikoku-anime.com/news/post-2) · 2025-09-03 | 위에는 안경 쓴 마키오, 아래에는 노란 목도리를 한 아사 | [게시물](https://x.com/ikoku_anime/status/1963195517799653731) · [1767×2500](https://pbs.twimg.com/media/Gz6BDTPaoAAG0jB?format=jpg&name=orig) | [PNG 726 kB](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/images/common/index/img_kv-1.png) · [WebP 107 kB](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/webp/common/index/img_kv-1.webp) |
| [키비주얼 2탄](https://ikoku-anime.com/news/post-13) · 2025-12-02 | 푸른 하늘과 선인장 사이에 두 사람이 나란히 있다 | [게시물](https://x.com/ikoku_anime/status/1995810186498637960) · [1414×2000](https://pbs.twimg.com/media/G6_hu0WbcAAIg5P?format=jpg&name=orig) | [PNG 1180 kB](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/images/common/index/img_kv-2.png) · [WebP 184 kB](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/webp/common/index/img_kv-2.webp) |
| [티저비주얼](https://news.ponycanyon.co.jp/2024/05/97877) · 2024-05-03 | 어두운 방에서 노트북 앞에 앉은 마키오 | [게시물](https://x.com/ikoku_anime/status/1786334891250200810) · [1420×2000](https://pbs.twimg.com/media/GMknIqaawAAJt7C?format=jpg&name=orig) | [PNG 635 kB](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/images/common/index/img_kv-0.png) · [WebP 45 kB](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/webp/common/index/img_kv-0.webp) |

위 세 그림은 X와 홈페이지에서 구도와 인물을 직접 대조했다. 1탄은 제목 유무 외에 여백과 잘린 범위도 다르다. X의 세 JPG와 홈페이지의 여섯 파일 모두 로그인 정보와 참조 페이지 없이 이미지로 열렸고, 가로·세로 픽셀을 확인했다. X의 `orig`는 플랫폼이 제공한 크기를 의미한다. 제작사 보관 원본이나 무압축 파일로 단정하지 않는다.

**제목이 있는 이미지의 대체 경로**도 확보했다. 포니캐니언 보도자료의 대표 이미지에서 `srcset`을 확인한 결과다. 아래 JPG는 각각 X와 해상도가 같고 파일 용량은 달랐다.

| 보도자료 | 이미지 직링크 |
|---|---|
| [1탄 발표](https://news.ponycanyon.co.jp/2025/09/114322) | [JPG 1767×2500](https://news.ponycanyon.co.jp/wp/wp-content/uploads/2025/09/%E9%81%95%E5%9B%BD%E6%97%A5%E8%A8%98_01_KV1_mini.jpg) |
| [2탄 발표](https://news.ponycanyon.co.jp/2025/12/116754) | [JPG 1414×2000](https://news.ponycanyon.co.jp/wp/wp-content/uploads/2025/12/%E9%81%95%E5%9B%BD%E6%97%A5%E8%A8%98_01.jpg) |
| [티저 발표](https://news.ponycanyon.co.jp/2024/05/97877) | [JPG 1420×2000](https://news.ponycanyon.co.jp/wp/wp-content/uploads/2024/05/%E9%81%95%E5%9B%BD%E6%97%A5%E8%A8%98ikokunikki_keyvisual.jpg) |

## 검색 절차

### 1. 작품과 공식 계정을 확정한다

- 한국어·일본어·영어 제목을 받는다. 방영 연도, 시즌, 극장판 여부, 원하는 그림의 특징, 참고 이미지는 선택 입력이다.
- 일본어 원제와 매체를 먼저 확인한다. 예를 들어 위국일기는 `違国日記 TVアニメ 公式`로 찾는다. 동명 실사 영화, 원작 표지, 다른 시즌을 분리한다. 시즌을 지정하지 않았으면 시즌별로 묶고 작품 자체를 구별하기 어려울 때만 추가로 묻는다.
- 작품 홈페이지의 SNS 링크로 공식 계정을 확인한다. 독립 홈페이지가 없으면 제작사·배급사·방송사의 작품 소개와 해당 계정의 연결 관계를 확인한다. 표시 이름과 인증 배지만으로 판정하지 않는다.

### 2. 공식 발표에서 종류와 날짜를 찾는다

- 작품명과 `キービジュアル`, `メインビジュアル`, `ティザービジュアル`, `ポスタービジュアル`, `本ポスター`, `第1弾`, `第2弾`, `公開`, `解禁`을 조합한다. 홈페이지의 과거 NEWS, SPECIAL, GALLERY와 배급사 발표를 확인한다.
- 공식 명칭, 공개일, 차수를 기록한다. 티저는 방영보다 수년 앞설 수 있다. 위국일기 홈페이지의 세 그림은 모두 같은 대체 텍스트를 써서 발표 내용과 그림을 대조해야 했다.
- 포스터 경품 공지에서 기존 키비주얼을 재사용했다면 별도 신작으로 세지 않는다. [위국일기 B2 포스터 공지](https://ikoku-anime.com/news/post-22)가 그 예다.

### 3. X와 홈페이지를 모두 조사한다

**공식 X**

1. 계정과 발표일을 알면 `from:ikoku_anime filter:images since:2025-12-01 until:2025-12-04`처럼 날짜 전후로 좁힌다. 게시물에 비주얼이라는 단어가 없을 수 있으므로 날짜와 사진만으로도 검색한다.
2. 검색이 로그인 화면으로 이어지거나 누락되면 공개 웹에서 `"ikoku_anime" "キービジュアル第2弾" "pic.twitter.com"` 등으로 인용 기사를 찾는다. 기사에 삽입한 게시물의 `status` 링크, 인용문, `pic.twitter.com` 링크를 따라간다. [1탄 단서](https://seichimap.jp/articles/seiyu-0023/)와 [2탄 단서](https://subculwalker.com/archives/99564/)로 각각 공식 게시물을 찾았다.
3. 원 게시물을 직접 열고 작성자, 본문, 날짜와 첨부 사진을 확인한다. 인용된 다른 계정, 추천 글, 프로필 사진, 동영상 썸네일을 제외한다. 같은 날 올라온 [1탄 PV](https://x.com/ikoku_anime/status/1963195273091404096)는 키비주얼 게시물과 다르다.
4. 확인한 사진의 미디어 ID와 형식을 유지해 X의 `name=orig` 응답을 검사한다. 실패하면 실제 열리는 큰 이미지나 게시물만 제공한다. 여러 사진이 있는 글은 각 첨부를 따로 판정한다.

**공식 홈페이지**

1. 메인 화면의 비주얼 전환, 이전 슬라이드, 뉴스 본문과 확대 링크를 확인한다. `img.src`, `currentSrc`, `picture > source`, `srcset`, 지연 로딩 속성, CSS 배경과 필요한 경우 브라우저가 실제로 불러온 이미지 요청을 조사한다.
2. PNG, WebP, JPG, AVIF 등 실제 제공되는 후보를 수집한다. 확장자를 임의로 바꾸지 않는다. PC·모바일의 잘린 범위와 로고가 별도 요소인지 확인한다. 위국일기는 브라우저가 선택한 WebP와 대체 PNG가 모두 유효했다.
3. 뉴스 이미지가 작으면 공식 계정과 제작사·배급사 보도자료의 확대 링크도 비교한다. 위국일기 공식 공지에 삽입된 1탄과 2탄은 각각 724×1024였다. X나 홈페이지에 없는 경우 공식 인스타그램 등 다른 공식 채널도 확인한다.

### 4. 검증하고 링크를 정리한다

- URL을 직접 열어 응답 유형과 실제 이미지 크기를 확인한다. 표시 영역의 크기와 파일 자체의 해상도를 구별한다. 로그인이나 임시 서명이 필요하면 안정적인 게시물 링크와 확인 범위를 남긴다.
- 공식 공지와 구도·인물·문구를 대조하고, 같은 그림의 여러 형식은 한 행에 묶는다. 제목 유무, 세로·가로, 잘린 범위가 다르면 차이를 표시한다. 저화질 참고 이미지가 있으면 같은 구도와 문구가 일치하는 후보를 먼저 보여 준다.
- 요청한 판본과 일치하는 후보 안에서 선명도와 해상도, 링크 안정성을 비교한다. 용량이나 확장자만으로 화질 순위를 매기지 않는다. 제목이 있는 X 이미지와 제목이 없는 홈페이지 그림을 각각 선택할 수 있게 한다.
- 결과는 구분, 공개일, 한 줄 그림 설명, 공식 게시물, 직접 링크와 해상도 순으로 제시한다. 단서만 있는 후보는 확인된 결과와 구분한다. 공식 출처 확인과 재사용 허락 여부도 구분한다.

## 구현 순서와 완료 기준

| 순서 | 만들 파일 | 역할과 확인 방법 |
|---|---|---|
| 1 | `anime-official-visuals/SKILL.md` | 제목만 받은 경우의 기본 범위, 작품 식별, 두 검색 경로, 결과 형식을 정의한다. 키비주얼만 요청하면 해당 종류부터 보여 준다. |
| 2 | `references/x.md`와 `references/website.md` | X 인용 링크 추적과 홈페이지 이미지 후보 수집을 각각 정리한다. |
| 3 | `scripts/probe_images.py` | 이미 확인한 공개 후보 URL을 받아 최종 URL, 응답 상태, 형식, 픽셀, 바이트 수를 검사한다. 로그인 HTML이나 깨진 파일은 성공에서 제외한다. 이미지 저장은 기본 동작에서 제외한다. |
| 4 | 스킬 폴더 밖의 테스트 사례 | 위국일기로 기본 동작을 확인한 뒤 시즌이 여러 개인 작품, X에만 이미지가 있는 작품, CSS 배경만 쓰는 홈페이지로 일반화 여부를 확인한다. |

위국일기 테스트는 제목만 입력해 공식 세 그림을 구분하고, X 게시물 세 건과 홈페이지 PNG·WebP를 같은 그림끼리 연결하면 통과한다. 검색이 막혔을 때도 확인된 공식 링크를 제공해야 한다. PV, 실사판, 경품 사진을 키비주얼로 세거나 열리지 않는 추정 URL을 제공하면 실패다. 사이트가 바뀌면 현재 접근 가능한 공식 근거로 다시 판정한다.
