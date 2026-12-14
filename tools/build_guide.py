"""Build a single plain Markdown file for chat tools that only read one URL."""
import re
from pathlib import Path

base = Path(__file__).resolve().parents[1]
skill = base / 'anime-official-visuals'
pages = ['SKILL.md', 'references/collection.md', 'references/x.md',
         'references/website.md', 'references/legacy.md', 'references/ego.md']

def guide():
    blocks = []
    for page in pages:
        text = (skill / page).read_text(encoding='utf-8')
        if page == 'SKILL.md':
            text = text.split('---', 2)[2].strip()
            text = text.replace('\n\n', '\n\n이 문서는 여러 AI에서 사용할 수 있다. 아래 도구가 없으면 이용 가능한 공개 웹 검색이나 브라우저로 같은 사항을 확인한다. 실제로 열어 보지 않은 링크와 해상도는 확인했다고 쓰지 않는다. 사용자 요청과 해당 환경의 접근 규칙을 우선한다.\n\n', 1)
        # All local reference chapters are already present below.
        text = re.sub(r'\[([^\]]+)\]\((?:references/)?[\w-]+\.md\)', r'\1', text)
        blocks.append(text.strip())
    blocks.insert(1, """## 출력 예시 한 건

TV 애니 『위국일기』의 2026년 12월 14일 확인 기록이다. 새 조사에서는 각 링크를 다시 확인한다.

| 종류 · 일본 공개일 | 그림 설명 | 발표 근거 | 제목 포함 | 제목 없음 |
|---|---|---|---|---|
| 키비주얼 2탄 · 2025-12-02 | 푸른 하늘과 선인장 사이에 두 사람이 서 있다 | [공식 공지](https://ikoku-anime.com/news/post-13) · [공식 X](https://x.com/ikoku_anime/status/1995810186498637960) | [JPEG 1414×2000](https://pbs.twimg.com/media/G6_hu0WbcAAIg5P?format=jpg&name=orig) | [PNG 1695×2397](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/images/common/index/img_kv-2.png) · [WebP 1695×2397](https://ikoku-anime.com/wp/wp-content/themes/ikoku_v1/assets/webp/common/index/img_kv-2.webp) |""")
    blocks.append('## 도구와 예시\n\n[스킬과 검사기](https://github.com/azucatoku/aaf-anime-visuals/tree/main/anime-official-visuals) · [위국일기 예시](https://github.com/azucatoku/aaf-anime-visuals/blob/main/anime-official-visuals-plan.md) · [분기별 수집 예시](https://github.com/azucatoku/aaf-anime-visuals/tree/main/examples/2026Q3)')
    return '\n\n---\n\n'.join(blocks) + '\n'

if __name__ == '__main__':
    (base / 'AI.md').write_text(guide(), encoding='utf-8', newline='\n')
