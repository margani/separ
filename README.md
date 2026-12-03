# Separ

https://shield.whosane.dev (the repository is called `shield`)

A free, open-source, bilingual (English and Persian) site that teaches digital
security and privacy to ordinary people: accounts, devices, messages, identity,
scams, surveillance and censorship, and safe choices online.

Separ (سپر) means "shield". Status: early draft, not
yet reviewed, and the topic pages are not written yet. The plan is in the issues.

## Principles

- Every page cites its sources and shows when it was last checked.
- Every piece of advice says what it does **not** protect against.
- No tool is recommended without a source and a stated limit.
- The site collects nothing: no analytics, no cookies, no accounts, no
  third-party fonts or scripts. What the browser stores for you is listed on
  the privacy page, and the browser audit fails on anything else.

## License

Code: [MIT](LICENSE). Text and content: [CC BY-SA 4.0](LICENSE-CONTENT.txt).

## Build

Needs Node 22 or newer.

```sh
cd site
npm ci
npm test                 # content rules
npm run build:site       # audit content/, build to site/public
npx wrangler dev         # serve it with the production headers
npm run audit:site -- http://127.0.0.1:8787   # in another terminal
```

The browser audit needs Chromium once: `npx playwright install chromium`.
Pages are marked as drafts and `noindex` unless built with `SEPAR_RELEASE=1`.

## Credits

The site generator is a copy of [Quartz](https://github.com/jackyzha0/quartz)
(MIT, see `site/LICENSE.txt`). The font is
[Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL Open Font License,
see `site/quartz/static/fonts/OFL.txt`).
