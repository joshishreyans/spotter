# Spotter

Short exercise sets while Claude Code works.

When a task runs longer than 25 seconds, Spotter estimates how long Claude still needs and shows one exercise that should fit, above the prompt box:

```
Claude likely needs about 3 min more, maybe 5 min · step 1 of 4
12 desk push-ups
Hands on a sturdy desk edge, body straight.
[ Log set ] [ Swap ] [ Skip ]        0 of 6 sets today · 0-day streak
```

If Claude finishes first, the card says so and you can still finish and log your set.

> **Safety:** Stop if you feel pain, dizziness or trouble breathing. If you are injured, pregnant or have a health condition, ask a health professional what is safe for you. Spotter is not medical advice, and its filters are only cautious guesses.

## Install

In a Claude Code terminal session:

```
/plugin install spotter --marketplace joshishreyans/spotter
```

Answer `y` to add the marketplace, then choose a scope.

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace**, enter `joshishreyans/spotter`, then **Add plugin**.

Plugins run code on your computer. Read the source first if you are unsure; it is all in [`spotter/hooks`](spotter/hooks).

## What it does

- **32 exercises:** strength, mobility and cardio. 15 can be done seated.
- **Filters:** go easy on neck, shoulders, wrists, back, knees or ankles; seated only, quiet only, no floor; band or dumbbell if you have them.
- **Your pace:** gentle, normal or hard; a daily goal; rest between sets; rest days that keep your streak.
- **Quiet times:** quiet hours, or a pause.
- **Circuits:** in waits over 4 minutes, 2 to 4 moves in a row. At most one per turn, never after a skip.
- **Your own exercises**, eight badges, a stats view, and four coach tones: calm, hype, drill sergeant and silent.

Skipping never costs anything.

## Commands

| Command | What it does |
|---|---|
| `/spotter` | Today's total and streak |
| `/spotter now` | Shows a set right away |
| `/spotter circuit` | Shows a circuit right away |
| `/spotter settings` | Opens all settings |
| `/spotter setup` | Shows the first-run questions again |
| `/spotter stats` | Opens stats and badges |
| `/spotter undo` | Takes back today's latest set |
| `/spotter pause 30m` | Pauses offers: `30m`, `2h` or `today`, up to 24 hours |
| `/spotter add 10 pull-ups, back, shoulders` | Adds your own exercise, with the areas it uses |
| `/spotter remove pull-ups` | Removes your own exercise |
| `/spotter off`, `/spotter on` | Turns Spotter off or on |

## How the estimate works

Spotter uses how long Claude has worked, how many steps are left on Claude's own task list, and, after 5 long turns, how long your past turns took. It updates at every step and every 30 seconds. "Still learning" means it has fewer than 5 of your long turns.

## Limitations

- **Estimates are rough.** In a backtest, the real time fell inside the shown range only about half the time. The middle guess was typically off by a factor of 2.6. About 1 turn in 4 runs past the "maybe" time.
- **The estimate comes from one person's data:** 450 past turns on one computer. Your turns may differ. It adjusts to you slowly: your own history counts for half after 20 long turns.
- **It is much less accurate without a task list.** Claude does not write one for every task. In the backtest, the middle guess was then typically off by a factor of about 4.
- **It cannot see what makes a task slow.** It does not read your prompt, and time spent on a stuck command looks like any other work.
- **Exercise times are averages.** Spotter does not check that you did a set, or did it correctly.
- **The exercises and filters were not reviewed by a health professional.**
- **English only.**
- **Claude Code only.** Other coding agents are not supported yet.

## What was tested, and what was not

Tested on one computer: Windows 11 Home, Claude Code 2.1.355.

| Check | Result |
|---|---|
| Automated tests: timing, filters, badges, settings, storage | 81 pass |
| Card and settings used by hand in the Claude desktop app | Worked |
| Keyboard use in the Claude Code terminal | Worked |
| New estimate on the live card in the desktop app | Seen once, showing 2–5 min |
| Estimate checked against 450 past turns | See Limitations |
| macOS and Linux | **Not tested** |
| VS Code and mobile | Drawn in automated tests only, **not seen on a real screen** |
| Screen readers | **Not tested** |
| Other Claude Code versions | **Not tested** |

## Privacy

Everything stays on your computer, in Claude Code's plugin storage. Spotter makes no network requests and uses no Claude tokens.

It stores how many seconds past turns took, the sets you logged, your settings and own exercises, and your badges. It does not store or use the text of your prompts, Claude's answers, or the words on Claude's task list; it only reads whether each step is done.

## Help test or build it

Testers are welcome, especially on macOS and Linux, and so are contributors. [CONTRIBUTING.md](CONTRIBUTING.md) explains both. To report a problem or a bad estimate, [open an issue](https://github.com/joshishreyans/spotter/issues/new/choose).

## License

[MIT](LICENSE) © 2026 Shreyans Joshi
