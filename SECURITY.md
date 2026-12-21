# Security policy

Le Jardin is a local-first browser game: progress is stored in the player's browser, there are no accounts and no database. The one server component is the Vercel Function `api/garden-reflection.js`, which forwards an anonymous garden snapshot to Claude Haiku 5.5 through the Claude API (Anthropic) and returns a validated, structured reflection. The API key is a Vercel environment variable and never reaches the browser.

## Reporting a vulnerability

Please do **not** open a public issue for a security problem.

Write to **<martin@usnea.ngo>** with:

- a description of the issue and the affected file, endpoint or URL,
- steps to reproduce or a proof of concept,
- the impact as you see it.

You will get an acknowledgement within a few days. This is a small volunteer nonprofit project, so there is no bug bounty, but reports are taken seriously, fixed as quickly as possible and credited in the release notes if you wish.

## Scope

In scope:

- the game code in this repository (the canonical source, `lib/`, `api/`, `scripts/`);
- the production deployment at <https://permaculture-garden.vercel.app/>;
- the Living Lesson endpoint: origin checks, rate limits, prompt and response handling, what leaves the browser (it must never be more than element types, season, relationship metrics, bounded progression counts, the keys of the game's own challenges and design connections, a language code and a random client id that the browser makes up for the daily limit; the function keeps only a hash of that id, in its memory for the day's limit, and passes the hash to the model provider as an anonymous user id);
- the handling of saved game state and URL parameters.

Out of scope:

- the hosting platform and the model provider themselves;
- vulnerabilities in dependencies that have no effect on this application (report those upstream; dependency updates are still welcome as pull requests).

## Supported versions

Only the `main` branch and the current production deployment are supported.
