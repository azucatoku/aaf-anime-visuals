# a.a.f · 일본 애니 공식 비주얼 찾기

애니 제목으로 공식 X와 작품 사이트에서 **세로 키비주얼·티저·포스터**를 찾아 발표 근거와 이미지 링크를 함께 제공하는 AI용 스킬입니다. 일본어 검색, 공개 HTML과 브라우저 화면 대조, 작품·시즌·차수 판별, 원작 표지 제외 기준을 포함합니다.

## 다른 AI에 전달하기

**[통합 지침 한 파일](AI.md)** · [일반 텍스트로 열기](https://raw.githubusercontent.com/azucatoku/aaf-anime-visuals/main/AI.md)

아래 요청에서 작품명만 바꿔 사용하세요.

> https://raw.githubusercontent.com/azucatoku/aaf-anime-visuals/main/AI.md 를 읽고 위국일기의 애니 공식 세로 키비주얼과 티저를 차수별로 찾아줘. 공식 발표와 직접 이미지 링크, 실측 해상도, 제목 유무를 한국어로 정리해 줘. 원작 표지와 축전은 제외해 줘.

웹 접근이 없는 AI에는 위 문서를 첨부하세요. 최신 링크나 픽셀을 검증하려면 웹 또는 브라우저 접근이 필요합니다. 에이전트별 도구 이름은 사용 가능한 도구에 맞게 바꿀 수 있습니다.

## 스킬 설치와 검사

저장소를 받은 뒤 [anime-official-visuals](anime-official-visuals/) 폴더를 사용하는 도구의 스킬 디렉터리에 복사합니다. Codex의 기본 설치 위치는 `~/.codex/skills/anime-official-visuals/SKILL.md`입니다. 설치 없이도 통합 문서로 조사할 수 있습니다.

선택 사항인 Python 검사기는 Python 3.10 이상을 사용합니다. 아래 명령은 저장소 최상위에서 실행합니다.

```sh
python -m pip install -r requirements.txt
python -B validation/anime-official-visuals/test_probe.py
python anime-official-visuals/scripts/probe_images.py --page --match "154_main" "https://www.sunrise-inc.co.jp/work/detail.php?cid=154"
python anime-official-visuals/scripts/probe_images.py "https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/webp/common/index/img_kv-2.webp"
```

첫 명령은 의존성을 설치하고 두 번째 명령은 오프라인 검사를 실행합니다. 나머지 두 예시는 선라이즈의 플라네테스 포스터 경로를 찾고 위국일기 WebP 파일을 검사합니다. 2026년 12월 14일 검증에서 위국일기 홈페이지는 Python 요청에 HTTP 403을 반환했지만 이미지 직접 링크는 1695×2397로 열렸습니다. 페이지 접근에 실패하면 사용 가능한 브라우저에서 공개 근거를 확인하세요.

[브라우저 모듈](anime-official-visuals/scripts/inspect_page.mjs)은 Ego 등에서 제공하는 page 객체를 사용합니다. [실행 예시](anime-official-visuals/references/ego.md)와 [실사이트 검사](validation/anime-official-visuals/live_checks.mjs)를 참고하세요. 스킬의 입력 문서를 수정한 뒤 `python tools/build_guide.py`로 통합 문서를 갱신합니다.

## 검증 자료

- [위국일기 설계와 출력 예시](anime-official-visuals-plan.md)
- [프리렌·룩백·단다단 교차 검증](anime-official-visuals-test-report.md)
- [구작 5편과 Crunchyroll·Apple TV 대안](구작-공식비주얼-검증.md)
- [2026년 여름 수집 결과](examples/2026Q3/README.md) · [86편 목록](examples/2026Q3/works.csv) · [196개 공식 이미지 링크](examples/2026Q3/images.csv)

예시는 2026년 12월 14일 확인 기준입니다. 발표 링크와 파일 제공 상태는 바뀔 수 있습니다. 이미지의 공개 여부와 재사용 허가는 별도로 확인하세요.
