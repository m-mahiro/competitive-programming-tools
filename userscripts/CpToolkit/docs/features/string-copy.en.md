# Copy as string

[Back to the feature list](../../README.en.md#4-feature-list) ・ [日本語](string-copy.md)

> Show inline code in task statements with quotes or other wrappers, and copy it with a click.

**This feature is off by default. Turn it on in the settings.**

<p><img src="../images/string-copy.png" alt="Copy as string"><br><sub>Single characters in code shown inside <code>'</code>.</sub></p>

## How it works

- Inline code is classified as a number, a single ASCII character or another string. By default numbers are shown as they are, single characters in `'` and other strings in `"`.
- Numbers can also use `'` for one digit and `"` otherwise. Choosing Custom shows the prefix and suffix fields for that kind, so each kind can have its own.
- A click copies the text with its wrapper. The wrapper is only drawn, so it is not included when you select and copy text, or in the output of Copy statement.
- With “Copy on click” off, the wrappers are only shown.

## Detailed settings

Open this feature’s “Detailed settings” in CP Toolkit.

| Setting                       | Default           |
|-------------------------------|-------------------|
| Wrapper for numbers           | None              |
| Wrapper for single characters | Single quotes (') |
| Wrapper for other strings     | Double quotes (") |
| Copy on click                 | On                |

The “Prefix” and “Suffix” fields shown for Custom are both empty by default.

## Pages

- AtCoder task pages
