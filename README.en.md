# a.a.f Anime Visuals

[한국어](README.md) · **English**

Name an anime and your AI agent finds its **official posters and key visuals**, picks one from a numbered contact sheet, and saves it with its source. It can handle a whole season at once.

The agent drives [Ego Lite](https://github.com/citrolabs/ego-lite), a browser on your own computer. It needs no API key and never asks for your password.

## What it does and does not do

| Does | Does not |
|---|---|
| Finds the official site and the official X account | Post, like or follow on X |
| Keeps the largest copy of each picture | Enlarge, crop or edit pictures |
| Looks further when a poster is small or has no title logo | Get around sign-in pages or human checks |
| Saves the original and a WebP with source and size | Clear the rights for you |

## How it looks

1. **Find:** the [a.a.f catalogue](https://github.com/azucatoku/aaf-anime-data) names the work and its site. The official X account is read from the announcement to the first month on air, starting with posts that name a key or teaser visual.
2. **Choose:** the agent looks at the contact sheet and picks a large poster of that season with the title on it. You can pick the number yourself.
3. **Look further:** the rest of the account's photos and news articles, when nothing fits.
4. **Save.**

It warns you when the official site may already show a newer season.

## Install

You need Windows, an agent that supports skills and can view images, such as Codex or Claude Code, and [Ego Lite](https://github.com/citrolabs/ego-lite). **Signing in to X inside Ego is recommended**, because most large posters are there. It works without it.

In Claude Code, install the plugin.

```text
/plugin install aaf-anime-visuals --marketplace azucatoku/aaf-anime-visuals
```

For Codex and other agents, use Node.js in a terminal.

```sh
npx skills add azucatoku/aaf-anime-visuals
```

Or copy `skills/anime-official-visuals` so that the entry point is `~/.codex/skills/anime-official-visuals/SKILL.md` or `~/.claude/skills/anime-official-visuals/SKILL.md`. The detailed instructions are in Korean.

## Try it

> $anime-official-visuals Find the official posters of 違国日記 and グノーシア from winter 2026 and save them to my posters folder.

> $anime-official-visuals Only collect the candidates and show me the contact sheet. I'll pick the numbers.

## If it stops

| Situation | What to do |
|---|---|
| Not signed in to X | Sign in inside Ego and ask again. |
| X refuses to search for a while | Ask again in about 15 minutes. Only the remaining works are searched. |
| The title is not found | Give the Japanese title or the official site. |

A public picture is not a free one. Check the terms before you use it.

---

See [CONTRIBUTING.md](CONTRIBUTING.md) for development. The code and instructions are released under the [MIT License](LICENSE). It does not cover the pictures, which belong to their studios and distributors and are not stored here, or the titles and ids in `examples/`, which follow the [terms of the a.a.f catalogue](https://github.com/azucatoku/aaf-anime-data/blob/main/SOURCES.md). Not affiliated with any anime studio, X or Ego Lite.
