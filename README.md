# a.a.f · 일본 애니 공식 비주얼 찾기

작품 제목만 주면 공식 **세로 포스터와 키비주얼**을 찾아 출처와 함께 저장하는 AI용 스킬입니다. 한 분기의 여러 작품을 한 번에 찾을 수 있습니다.

1. **찾기:** [a.a.f 애니 목록](https://github.com/azucatoku/aaf-anime-data)에서 공식 사이트를 찾아 포스터 후보를 모읍니다. X에 로그인되어 있으면 공식 계정의 키비주얼과 티저 게시물도 찾습니다. 같은 그림은 가장 큰 것만 남깁니다.
2. **고르기:** 작품마다 번호가 붙은 모음 사진이 나옵니다. AI나 사람이 보고 번호를 고릅니다.
3. **더하기:** 마음에 드는 포스터가 없으면 공식 X의 나머지 사진을 보거나 발표 기사의 주소를 더합니다.
4. **저장:** 원본과 WebP를 저장하고 출처, 크기, 파일 지문을 기록합니다.

## 설치

[Ego Lite](https://github.com/citrolabs/ego-lite)가 필요합니다. 다른 프로그램은 필요 없습니다. Ego에서 X에 로그인해 두면 더 큰 포스터가 나옵니다. 로그인하지 않아도 쓸 수 있습니다.

`skills/anime-official-visuals` 폴더를 쓰는 도구의 스킬 폴더에 복사합니다. Claude Code는 `~/.claude/skills/`, Codex는 `~/.codex/skills/`입니다. 그다음 이렇게 부탁합니다.

> 2026년 1분기 위국일기와 그노시아의 공식 포스터를 찾아서 저장해 줘.

## 설치 없이 쓰기

웹을 읽을 수 있는 AI라면 [안내문 한 파일](AI.md)만 주어도 됩니다.

> https://raw.githubusercontent.com/azucatoku/aaf-anime-visuals/main/AI.md 를 읽고 위국일기의 공식 세로 포스터를 찾아 줘.

## 참고 자료

- [2026년 여름 수집 결과](examples/2026Q3/README.md): 86편, 공식 이미지 링크 196개
- [위국일기 설계](docs/설계와-위국일기.md) · [신작 검증](docs/신작-검증.md) · [구작 검증](docs/구작-검증.md): 처음 만들 때의 조사 기록입니다. 지금의 명령과 다릅니다.

공개된 그림이라고 마음대로 써도 된다는 뜻은 아닙니다. 이용 허락은 따로 확인하세요.

## 개발

Node.js 24 이상이 필요합니다. jsdom은 테스트에만 씁니다.

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@27.3.0
node tools/build_guide.mjs
node --test tests/offline.test.mjs
```

스킬 문서를 고치면 `build_guide.mjs`로 `AI.md`를 다시 만듭니다.
