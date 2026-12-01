# Code header and footer

[Back to the feature list](../../README.en.md#4-feature-list) ・ [日本語](source-comments.md)

> Add a saved header and footer when you paste a complete solution.

<p><img src="../images/source-comments.png" alt="Code header and footer"><br><sub>The input screen for the header and footer. The upper field is added to the top of the code, and the lower one to the bottom.</sub></p>

## How it works

- Adds comments you put in every solution, such as attached reference URLs, automatically.
- Open the input screen from the "Header and footer" button near the editor or submit button. The button changes color when it has content.
- The header and the footer each have "Use a multi-line comment". Without it, single-line comments are used. The initial state follows "Default comment style" in the detailed settings.
- When pasting replaces the whole code, the header is added to the top and the footer to the bottom. Pasting part of the code adds nothing.
- The content is saved when you leave the input field and is used for the next task too. Choose "This task only" to save it for that task alone.
- Saved content can be loaded with "Restore from history", which keeps the latest 20 entries. Content saved with "Save with a name" can be loaded with "Load a saved entry" and stays until you remove it with "Delete".
- "Apply to the code" on the input screen adds them to the code now in the editor, without waiting for a paste.
- Changing the language also switches the comment syntax. Once you edit the inserted part, it is no longer rewritten.
- Without "Comment out when inserting", the text is inserted as written, so write the comment markers yourself.
- `{url}`, `{task}` and `{contest}` become the task URL, the task ID and the contest ID.
- For languages whose comment syntax is unknown, nothing is inserted and a notification tells you so.
- If a header is set in [Local Runner](local-runner.en.md), a full paste adds the selected language’s header above the task header. In the detailed settings, you can put it below or leave it out. The same header is never added twice.
- If you enter a header name in the detailed settings, the header saved under that name is used instead of the language default. A notification tells you if no header has that name.

## Detailed settings

Open this feature’s “Detailed settings” in CP Toolkit.

| Setting                                                   | Default                |
|-----------------------------------------------------------|------------------------|
| Default comment style                                     | Single-line comments   |
| Where to put the Local Runner header                      | Above the task header  |
| Local Runner header name (empty for the language default) | (empty)                |
| On-page notifications                                     | Use the common setting |

## Pages

- AtCoder task, submission and custom test pages
- yukicoder problem pages
- Codeforces, AOJ, Library Checker and paiza pages with a submission editor
