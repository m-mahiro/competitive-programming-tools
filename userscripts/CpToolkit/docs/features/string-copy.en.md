# Copy as string

[Back to the feature list](../../README.en.md#4-feature-list) ・ [日本語](string-copy.md)

> Show inline code in task statements with quotes or other wrappers, and copy it with a click.

<p><img src="../images/string-copy.png" alt="Copy as string"><br><sub>Single characters in code shown inside <code>'</code>.</sub></p>

## How it works

- This feature is off by default. Turn it on in the settings.
- Inline code is classified as a number, a single ASCII character or another string. By default numbers are shown as they are, single characters in `'` and other strings in `"`.
- Numbers can also use `'` for one digit and `"` otherwise. Choosing Custom shows the prefix and suffix fields for that kind, so each kind can have its own.
- A click copies the text with its wrapper. The wrapper is only drawn, so it is not included when you select and copy text, or in the output of Copy statement.

## Pages

- AtCoder task pages
