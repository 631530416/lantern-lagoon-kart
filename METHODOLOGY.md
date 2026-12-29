# Methodology — JetBrains tools (Sky's The Limit Hackathon 2026)

## What was built for this hackathon
Lantern Lagoon Kart received a major update in Dec 2026: (1) true 2-player
split-screen versus on one keyboard (own camera/HUD per player, six AI
rivals, 60-second finish grace, full results screen); (2) a 60-second
Sprint mode ranked by distance with a local top-5 leaderboard; (3) Grand
Prix over 2/3/5 laps. All art is drawn in code; all sound/music is
synthesised live with WebAudio; it runs offline from static files.

## JetBrains tools actually used
- All Products Pack + AI Ultimate licences redeemed for this hackathon
  (free trial codes, no payment method bound).
- **WebStorm 2026.3.2 (build WS-263.9005.87)** — used for the final
  code-quality round on 2026-12-29, headless:
  - `format.sh -r -allowDefaults -m "*.js,*.html" game` — 11 files
    scanned, 11 formatted (all of `game/src/*.js` + `game/index.html`).
  - `inspect.sh` with the Project Default profile over the whole
    project — analysis completed; 732 findings, dominated by
    JSUnresolvedReference (473) and JSUnusedGlobalSymbols (221), which
    are expected false positives for this codebase's plain global-script
    architecture (no ES modules / bundler). The remaining findings
    (unused assignments, signature checks, style) were reviewed; none
    indicated a runtime defect, so no behaviour change was made from
    them.
  - The `.idea/` project files and `lantern-lagoon-kart.iml` in this
    repo are the WebStorm project created for that inspection round.
- **Junie CLI 26.12.2** — installed and authenticated with the AI
  Ultimate licence, but its model service could not be reached from
  this network environment (direct outbound TCP is blocked; a local
  relay proxy was tried and Junie does not route through it). Junie
  therefore did **not** contribute code to this submission, and no
  `.junie` traces are claimed. This is stated plainly rather than
  fabricating usage records.

## Other tooling / verification
Earlier update rounds were built with an AI coding assistant and
verified with headless tests (split-screen input isolation, versus
rules, AI takeover simulation) plus `node --check` on all sources
(re-run after the WebStorm formatting round: all 10 JS files pass).
Playable demo: https://lantern-lagoon-kart.angstaurges.workers.dev/
Gameplay video: https://youtu.be/7j99P6fV5Kg
