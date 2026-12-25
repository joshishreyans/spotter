# Contributing to Spotter

Testers and contributors are both welcome. You do not need to write code to help.

## Test it

The most useful reports come from setups that have not been tried yet: macOS, Linux, VS Code, mobile, and screen readers.

1. Install Spotter as the [README](README.md#install) shows.
2. Give Claude a task that takes longer than 25 seconds.
3. Open an [issue](https://github.com/joshishreyans/spotter/issues/new/choose) and say what happened. "It worked on macOS" is useful too.

For a bad estimate, note what the card said and how long Claude really took. Please leave out prompts, code and anything private: issues are public.

## Change the code

```
git clone https://github.com/joshishreyans/spotter
cd spotter
claude --plugin-dir ./spotter
```

That loads your copy for one session. Turn off an installed Spotter first, so you do not get two cards.

Before you open a pull request, run both checks:

```
claude plugin validate ./spotter
claude plugin test ./spotter
```

For a large change, open an issue first so we can agree on the direction.

### Where things are

| File in `spotter/hooks` | What it holds |
|---|---|
| `estimate.ts` | The time estimate |
| `steps.ts` | Reading progress from Claude's task list |
| `exercises.ts` | The exercises, and how a set is chosen |
| `figures.ts` | The picture for each exercise |
| `settings.ts`, `pane.ts` | Settings, and how they are offered |
| `badges.ts`, `stats.ts` | Badges and stats |
| `tones.ts`, `words.ts` | The wording |
| `register.tsx` | Timing, commands and drawing |

### Adding an exercise

Add it to `exercises.ts` and give it its own pose in `figures.ts`; a test checks that each pose is unique. Tag every body area it loads or moves. When unsure, add the tag: "Go easy on" relies on it. Mark it if it needs the floor, makes noise or needs equipment.

### Changing the estimate

Say how you tested it, on how many turns, and how it compares with the current one. Share totals only, never your logs. Two mistakes to avoid, because we made them: counting copied sessions twice, and counting hours away from the computer as work.

## Good places to start

- Estimates that fit more people, and tasks without a task list
- Checks on macOS and Linux
- Screen reader and keyboard use
- Exercises, especially seated and quiet ones, and review by a health professional
- Support for other coding agents

## What Spotter will not do

- Send data anywhere, or store prompts, answers or the words on a task list
- Shame anyone for skipping
- Give medical advice

By contributing, you agree that your work is released under the [MIT license](LICENSE).
