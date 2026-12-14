/** Build AI.md, one file for chat tools that can only read a single address. */
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const base = new URL('../', import.meta.url)
const read = (name) =>
  readFileSync(new URL('skills/anime-official-visuals/' + name, base), 'utf8').replaceAll('\r\n', '\n')

export function guide() {
  const skill = read('SKILL.md').replace(/^---\n[\s\S]*?\n---\n/, '').trim()
  const rest = ['references/sources.md', 'references/judge.md'].map((f) => read(f).trim())
  const intro = `> **명령을 실행할 수 없는 AI라면** 1번과 4번의 명령 대신 웹으로 같은 순서를 밟는다. 공식 사이트와 기사를 열어 세로 포스터를 찾고, 2번 기준으로 고른 뒤, 발표한 곳의 주소와 이미지 주소를 알려 준다. 직접 열어 보지 않은 주소와 크기는 '미확인'이라고 쓴다.`
  const [title, ...body] = skill.replace('`스킬폴더`는 이 파일이 있는 폴더의', '`스킬폴더`는 저장소의 `skills/anime-official-visuals` 폴더의').split('\n\n')
  const text = [title, intro, ...body].join('\n\n')
  return [text, ...rest].join('\n\n---\n\n').replace(/\[([^\]]+)\]\(references\/[\w-]+\.md\)/g, "아래 '$1'") + '\n'
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) writeFileSync(new URL('AI.md', base), guide())
