# How an AI Workflow — and a Pivot to WebStorm — Shipped Lantern Lagoon Kart

Lantern Lagoon Kart is a browser kart racer built for Category 3 (Event Mini Game): a game a fan can pick up at a booth in seconds, with no install. It offers Grand Prix racing against AI, a 60-second Sprint mode with a local Top-5 leaderboard, and true 2-player split-screen versus on one keyboard.

## The workflow

I directed the build with an AI assistant (Muse) as the implementation partner. The loop was: I set the outcome and the constraints, the AI proposed and wrote the code, and every feature had to pass a check before it counted as done.

- **60s Sprint mode:** menu mode selection, HUD countdown with live distance, ranking by progress when time expires, and a persistent local leaderboard. Verified with syntax checks on every source file and a local server smoke test.
- **2P split-screen:** two human racers plus six AI, independent cameras and HUDs, separate key bindings (WASD vs. arrow keys, left vs. right Shift distinguished by key code), a 60-second grace period for the second finisher, and AI takeover for a finished human racer. The versus rules were extracted into a pure function and covered by headless tests: input isolation between the two keyboards, six duel-rule cases, simulated races, and render-path checks for all three modes.

The AI's real value was not just writing code — it was keeping a verification ledger. Nothing was reported as "done" until a test or a read-back confirmed it, and failed attempts were recorded instead of quietly retried.

## The pivot: Junie blocked, WebStorm shipped it

I redeemed the JetBrains All Products Pack and AI Ultimate trials and authenticated Junie, planning to use it for the final update pass. In my network environment, Junie's model service was unreachable, so Junie contributed no code — and I did not fabricate any `.junie` traces to pretend otherwise.

Instead, I switched to WebStorm 2026.3.2, a JetBrains IDE, for the finishing pass: it formatted 11 project files and ran a full-project inspection before submission. That inspection pass, plus the AI-assisted test suite, is what let a small team submit a working, non-trivial game on schedule.

## What I learned

1. **Verify the submission path before you build.** Tool access, eligibility, and the exact submission fields come first; development second.
2. **An AI workflow needs an honest fallback.** When one AI tool is blocked by the environment, a second tool in the same ecosystem (WebStorm) can still carry the quality pass.
3. **Tests are the contract.** Headless simulation caught versus-mode edge cases that manual play would have missed at a booth.

Play it: https://lantern-lagoon-kart.angstaurges.workers.dev/
Code: https://github.com/631530416/lantern-lagoon-kart
Video: https://youtu.be/7j99P6fV5Kg
