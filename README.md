# A.A.F Anime Visuals

**한국어** · [English](README.en.md)

애니 제목만 말하면 AI가 **공식 포스터와 키비주얼**을 찾아, 번호가 붙은 모음 사진에서 고르고, 출처와 함께 저장합니다. 한 분기의 여러 작품을 한 번에 찾을 수 있습니다.

[Ego Lite](https://github.com/citrolabs/ego-lite) 브라우저를 AI가 대신 조작합니다. API 키도, 비밀번호를 AI에 알려줄 일도 없습니다.

## 하는 일과 하지 않는 일

| 합니다 | 하지 않습니다 |
|---|---|
| 공식 사이트와 공식 X 계정을 찾아 후보를 모읍니다 | X에 글을 쓰거나 좋아요, 팔로우를 하지 않습니다 |
| 같은 그림이 여러 크기로 있으면 가장 큰 것만 남깁니다 | 그림을 늘리거나 자르거나 고치지 않습니다 |
| 제목 로고가 없거나 작은 그림은 더 찾아보게 합니다 | 로그인 창이나 사람 확인 창을 우회하지 않습니다 |
| 원본과 WebP를 저장하고 출처와 크기를 기록합니다 | 이용 허락을 대신 확인하지 않습니다 |

## 어떻게 찾나요

| 단계 | 하는 일 |
|---|---|
| **찾기** | [a.a.f 애니 목록](https://github.com/azucatoku/aaf-anime-data)에서 작품과 공식 사이트를 확인하고, 공식 X에서 애니화 발표부터 방영 첫 달까지 올라온 키비주얼과 티저를 모읍니다 |
| **고르기** | AI가 모음 사진을 보고 그 시즌의 제목 로고가 있는 큰 포스터를 고릅니다. 직접 번호를 골라도 됩니다 |
| **더하기** | 마음에 드는 것이 없으면 공식 X의 나머지 사진과 발표 기사를 더 찾습니다 |
| **저장** | 고른 그림을 저장합니다 |

> 공식 사이트가 이미 다음 시즌 그림으로 바뀐 작품이 있습니다. 그럴 가능성이 있으면 미리 알려 줍니다.

## 준비물

- Windows
- Codex나 Claude Code처럼 스킬을 설치할 수 있고 이미지를 볼 수 있는 AI
- [Ego Lite](https://github.com/citrolabs/ego-lite)

**Ego 창에서 X에 로그인해 두는 것을 권합니다.** 로그인하지 않아도 쓸 수 있지만, 큰 포스터는 대부분 공식 X에 있습니다. 이 밖에 따로 설치할 것은 없습니다.

## 설치

**Claude Code**에서는 대화창에 이 한 줄을 입력합니다.

```text
/plugin install aaf-anime-visuals --marketplace azucatoku/aaf-anime-visuals
```

**Codex를 비롯한 다른 AI**는 터미널에서 설치합니다. Node.js가 필요합니다.

```sh
npx skills add azucatoku/aaf-anime-visuals
```

<details>
<summary>파일로 직접 설치하기</summary>

저장소를 받아 `skills/anime-official-visuals` 폴더를 AI의 스킬 폴더로 옮깁니다.

| AI | 옮긴 뒤의 위치 |
|---|---|
| Codex | `~/.codex/skills/anime-official-visuals/SKILL.md` |
| Claude Code | `~/.claude/skills/anime-official-visuals/SKILL.md` |

`~`는 내 사용자 폴더입니다. 파일 탐색기 주소창에 `%USERPROFILE%`을 입력하면 열립니다.

</details>

<details>
<summary>스킬을 설치할 수 없는 채팅에서 쓰기</summary>

웹을 읽을 수 있는 AI에게 [안내문 한 파일](AI.md)을 주세요. 저장은 하지 못하고 주소를 찾아 줍니다.

> https://raw.githubusercontent.com/azucatoku/aaf-anime-visuals/main/AI.md 를 읽고 위국일기의 공식 세로 포스터를 찾아 줘.

</details>

## 첫 사용

새 대화를 열고 아래 문장을 복사해 내용만 바꾸세요. Codex에서는 `$anime-official-visuals`, Claude Code에서는 `/anime-official-visuals`로 시작합니다. 플러그인으로 설치했다면 `/aaf-anime-visuals:anime-official-visuals`입니다.

> $anime-official-visuals 2026년 1분기 위국일기와 그노시아의 공식 포스터를 찾아서 내 문서의 posters 폴더에 저장해 줘.

## 이렇게 요청할 수 있습니다

- **한 분기 전부**: "2026년 1분기 이 작품들의 포스터를 한 장씩 골라 줘: …"
- **직접 고르기**: "후보만 모아서 모음 사진을 보여 줘. 번호는 내가 고를게."
- **더 찾기**: "이 작품은 마음에 드는 게 없어. 공식 X 사진을 더 보여 줘."
- **여러 장**: "티저와 본 포스터를 둘 다 저장해 줘."

## 막혔을 때

| 이런 안내가 나오면 | 이렇게 하세요 |
|---|---|
| **X에 로그인하지 않아** | Ego 창에서 X에 로그인한 뒤 같은 요청을 다시 하세요. |
| **X가 검색을 잠시 막았습니다** | 짧은 시간에 많이 찾은 것입니다. 15분쯤 뒤에 다시 요청하면 남은 작품만 찾습니다. |
| **이름을 찾지 못했습니다** | 일본어 원제나 공식 사이트 주소를 함께 알려 주세요. |
| **이름이 같은 다른 작품이 있습니다** | 분기마다 작업 폴더를 나누세요. |
| **제목 로고가 없는, 작은 그림입니다** | 더 찾을 때까지 저장을 미룬 것입니다. 그래도 저장하려면 그렇게 말하세요. |

## 알아두세요

- 공개된 그림이라고 마음대로 써도 된다는 뜻은 아닙니다. 이용 허락은 따로 확인하세요.
- X에서 자동으로 많이 찾으면 계정이 잠시 제한될 수 있습니다. 작품마다 한 번만 찾고 사이에 쉽니다.
- 2000년대 작품은 당시 공식 사이트가 닫힌 경우가 많아 큰 포스터를 찾지 못할 수 있습니다.

## 참고 자료

- [2026년 여름 수집 결과](examples/2026Q3/README.md): 86편, 공식 이미지 링크 196개
- [위국일기 설계](docs/설계와-위국일기.md) · [신작 검증](docs/신작-검증.md) · [구작 검증](docs/구작-검증.md): 처음 만들 때의 조사 기록입니다. 지금의 명령과 다릅니다.

---

개발 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)에 있습니다. 코드와 안내문은 [MIT 라이선스](LICENSE)로 배포합니다. 다음은 여기에 들어가지 않습니다.

- **찾은 그림**: 권리는 각 제작사와 배급사에 있습니다. 저장소에는 그림을 넣지 않습니다.
- **`examples/`의 작품 이름과 번호**: a.a.f 애니 목록에서 가져왔으며 [그 출처와 이용 조건](https://github.com/azucatoku/aaf-anime-data/blob/main/SOURCES.md)을 따릅니다.

애니 제작사, X, Ego Lite의 공식 제품이 아닙니다.
