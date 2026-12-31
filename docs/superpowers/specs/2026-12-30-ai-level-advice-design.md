# AI level advice after the first race

**Why:** the level is chosen before the player has raced the series. It can still be changed until the
second result (`AI_LEVEL_LOCK`), so the first race is the moment to say it was wrong.

## Approaches

- **Best laps of the race (chosen).** The player's best lap against the median best lap of the AI cars.
  Gives a size, and one accident does not spoil it.
- Finishing position: a direction without a size, spoiled by contacts and damage.
- `aiadaptation.xml` again: the player's best lap ever on the layout, not the race just run.

## Rules

- `levels = (median AI best lap - player best lap) / (0.0047 * median)`, rounded, added to the level the
  race was run at, within `AI_LEVEL`.
- Said only when it moves the level by 2 or more, and only for the first round of each championship.
- No valid lap of the player or of the AI, or the player not classified: nothing is said.
- Home, in the last result: the advice and a button that sets the level. Once set, "AI level saved". A level
  changed by hand hides it.
- The launched round saves its level (`Round.aiLevel`, optional: no migration), so a changed level does
  not move the advice.

Limit: 0.47% per level was measured on the Clio Cup only.
