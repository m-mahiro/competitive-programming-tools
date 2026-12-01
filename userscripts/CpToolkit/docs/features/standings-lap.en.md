# Lap times in standings

[Back to the feature list](../../README.en.md#4-feature-list) ・ [日本語](standings-lap.md)

> Show the time since the previous AC next to each solve time in the standings.

<p><img src="../images/standings-lap.png" alt="Lap times in standings"><br><sub>The score and task columns of the standings. The time in parentheses beside each solve time is the time since the previous AC.</sub></p>

## How it works

- For each participant, solved tasks are ordered by time and the time since the previous AC is shown as "48:33 (12:05)". The first one counts from the start.
- It includes time spent on other tasks, so it is not necessarily the time spent on that task. Tasks with partial scores count as well.
- Nothing is shown for contests whose ID starts with `ahc`.

## Pages

- AtCoder standings and virtual standings
