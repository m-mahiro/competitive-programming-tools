# CP Toolkit changelog

[日本語](./CHANGELOG.md)

Newest versions come first. Each entry lists the features that became available, the bugs that were fixed, and anything you need to do when updating. The Japanese [CHANGELOG.md](./CHANGELOG.md) is the original; this page is its English translation. Feature names follow the English names shown in the settings screen.

[3.x](#3x) ・ [2.x](#2x) ・ [1.x](#1x) ・ [0.x](#0x)

Versions up to 3.0.2 carry a source for their history. All dates are in Japan Standard Time.

- **Greasy Fork** dates are the dates the last code published under that version number was posted. The link opens that version.
- **Git history** dates are the dates the version number first appeared in a distributed build in Git. Work-in-progress versions are included. If you update from Greasy Fork, also read the entries between the previous published version and the one you update to.

## 3.x

### 3.3.0

2026-12-02

- “Side-by-side samples” and “Copy as string” are now on by default. Settings you chose in the settings screen are unchanged. If you had not chosen either way, the feature turns on after the update. Turn it off in the settings screen if you do not want it.
- The notice that appears when a change needs a page reload has moved from the top of the settings screen to next to the “Reload page” button, which stays fixed at the bottom. You can notice it even after changing an option far down the list.
- The version shown at the bottom of the settings screen now opens that version’s entry in the changelog. When a newer version is available, a “What’s new” link next to “Update to” opens that version’s entry, so you can check the changes before updating.
- Added this English changelog.

### 3.2.0

2026-11-30

- Added “First task button”, which adds a button to open the first task to the popup shown when a contest starts. It appears for contests you have registered for.
- Added “Editorial dropdown”, which lets you jump from the “Editorial” tab to the editorial page of a task that has one.
- Added “Contest name in the tab title”, which adds the contest name to the beginning of the tab title of task pages such as ABC. You can change the targets in the settings screen.
- Added “Lap times in standings”, which shows the time since the previous AC next to each solve time in the standings.
- Added “Copy as string”, which shows code in a statement inside quotes or other wrappers and copies it on click. This feature is off by default.
- Made the buttons and switches in the settings screen larger. In the detailed settings, option names are now placed next to checkboxes and color swatches, and small options sit in two columns, so the screen is shorter. The width settings of “Side-by-side samples” now show only the option for the selected sizing mode.
- Renamed the rating graph setting “Show only recent results at first” to “Default view”, now chosen with “all” and “recent” buttons. “Range of recent results” is now “Range of the latest results”. Your settings carry over.
- Easy Test+ now explains why it cannot go on with testing, submitting or restoring code with an on-screen notice in the corner instead of a browser dialog.
- On-screen notices can now be shown at the top left, top right, bottom left or bottom right, or hidden. Set this for each site under “Notifications” in the settings screen, and override it per feature in the options of features that show notices.
- On-screen notices can now also be closed with a middle click.
- Fixed a bug on AtCoder tutorial pages such as APG4b, where code in the body was treated as sample input and output and given a “Run” button.
- Headings written with full-width numbers, or in forms such as “Input Example #1”, are now read as sample headings. This fixes samples not being read, or code in the body being taken as a sample, for tasks with such headings.
- Fixed a bug where line breaks in samples were lost for some old tasks whose samples are in fields with line numbers.
- Fixed a bug where “Copy All” in “Copy statement” copied part or all of the body incorrectly on tutorial pages and on old tasks that are not divided into sections.
- Fixed “Copy statement” bugs: a “\” was added to symbols in code fields, line breaks in fields with line numbers were broken, the same code appeared twice, and math was duplicated in plain text.
- Fixed a bug where “Statement highlighting” also colored digits inside code fields on tutorial pages.

### 3.1.1

2026-11-29

- “Submit” and folding in “Keyboard shortcuts” now work only on pages that have a submission form or an editor. On AtCoder these are the task, submission and code test pages.
- The result tabs, the verdict labels and “Restore Last Code” of Easy Test+ can now be used with the keyboard.
- The runtime selector and the input fields of Easy Test+ can now be told apart by screen readers.
- Fixed a bug where, after dragging across the tab strip of the Easy Test+ panel with touch or a pen, merely moving the pointer without pressing changed the panel height.
- Made rendering lighter when a page opens. The gear of “CP Toolkit” in the header now changes to the same Bootstrap icon as AtCoder uses.

### 3.1.0

2026-11-28

- Keyboard shortcuts can now be set by pressing the keys instead of typing them as text. Double-click or right-click the action in the detailed settings and press the keys; “Remove” empties it. The earlier `none` carries over as empty, so you do not need to set anything again.
- The detailed settings of “Keyboard shortcuts” are now divided into “All pages”, “Submission form and editor”, “Task pages” and “Contest pages”, and the assigned keys can be reviewed in a list.
- Added “Search by key”, which finds the action assigned to the keys you press.

### 3.0.2

2026-11-24 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2009046)

- Fixed a bug in “Test & Submit” and similar actions of Easy Test+ where changing the tolerance after starting changed the criterion from sample to sample. The value at the moment you press the run button is now used for all samples, and it can be edited again once the last test finishes. Also fixed wrong verdicts when comparing very large numbers.
- Fixed a bug on AtCoder, Codeforces and yukicoder task pages where only the samples that could be fetched were treated as all samples and you could go on to submit without checking the rest. On AtCoder, also fixed “Run” corresponding to a different sample when the Japanese and English statements differ in the number or content of samples.
- Fixed Easy Test+ starting a run before the conversion of pasted code or the preparation of the runtime had finished.
- Fixed the settings screen rejecting valid library package names that contain Japanese characters, and the conversion error notice failing to point to the right missing `import` in some cases, in the Java submission helper.

### 3.0.1

2026-11-23 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2008026)

- Fixed a bug where entering a tolerance that cannot be interpreted, such as `10^-6`, in Easy Test+ still let you go on to test or submit. The offending field is now shown in red. To specify one millionth, enter `1e-6`.
- Fixed a bug where invalid values could be set in the settings screen for the tolerance, header names, debug variable names, library package names and the number of saved items.

### 3.0.0

2026-11-23 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2007945)

- **If you use the submission helper, turn it on in the settings screen after updating.** Even if you used the former “Java submission helper”, the new “Submission helper” is off by default. If you update from Greasy Fork version 2.1.6, the changes to Java `import`, debug variables and submission headers described in [2.1.7](#217) and [2.2.0](#220) also apply.
- If you let Local Runner convert code or fetch submission headers, update Local Runner to 2.0.0 or later. Running with Easy Test+ still works with Local Runner 1.x.
- Settings of supported sites can now be saved per site. Choose the site in the tabs of the settings screen to see the features and options available there. Until you set something individually, the previous values are used, and values such as the Local Runner URL are shared by all sites. Backing up and restoring settings and reloading the page are available from the same screen.
- Keyboard shortcuts can now be changed in the settings screen. In AtCoder contests you can switch tasks and go to the standings, your submissions and the editorials, and on supported task pages you can copy a sample by number. The default for submitting is `Ctrl+Shift+Enter`. In the editor you can fold and unfold the block at the cursor, and Mac Command and Option keys are supported.
- The submission helper can now rewrite the specified debug variables of Python, C, C++, Go and Rust even without Local Runner. You can also choose to fold only the outermost blocks and comments after pasting the whole code.
- If you press submit while conversion or header fetching is in progress, submission now waits until it finishes. If the code, language or task changes while waiting, or if conversion fails, the submission is canceled. Also fixed duplicate header insertion, and a header being inserted merely by switching the language of an empty editor.
- Easy Test+ now keeps a manually chosen runtime, and can run samples on Codeforces that have no copy button. Fixed a case where output cut off midway was judged correct, and the comparison of exponent notation with a tolerance. When line numbers shift because of a Local Runner header or conversion, the error field now shows the difference in line count from the editor.
- Easy Test+ can now retry after loading in-browser Python fails. Also fixed Wandbox rewriting even nested Java types.
- Fixed restoring settings accepting unrelated JSON, and submissions scheduled for a distant date running earlier than the scheduled time. Scheduled submissions for the next day or later now also show the date.

---

## 2.x

### 2.2.0

2026-11-22 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/28c14aaf755879f01fa5903d5e5bb1568eef3cca)

- To have the submission helper rewrite debug variables, specify the variable names in the detailed settings. By default nothing is rewritten. In the simple Java conversion without Local Runner, only variables with the specified names in the launch class are targeted.
- On AtCoder task and submission pages, languages other than Java can now also be converted for submission with Local Runner. The simple Java conversion now applies the removal of the package declaration and the rename to `Main` together. When conversion with Local Runner fails, the notice can open the full diagnostics.
- On AtCoder task and submission pages, you can now choose to place the submission header registered in Local Runner above or below the per-task header, or not at all. “Apply to code” in the edit screen uses the same setting.

### 2.1.7

2026-11-22 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/de79d42d49d7f21e805ec3797cf0833c2ed88129)

- Fixed Java submission helper bugs where pasting only part of the code converted the whole thing, and conversion ran in editors that could not be identified as Java. The simple conversion now renames only when the launch type can be identified, and protects code that already has a different `Main`.
- Library expansion with Local Runner now follows the same rules as ordinary Java, and the feature that automatically added forgotten `import` statements was removed. If you use types of your own library by short name, write the corresponding `import` in the source.
- When conversion fails with a connected Local Runner, the original code is kept and the missing `import` or compile diagnostics are shown in a notice. If you want installation guidance for the library when Local Runner is not connected, specify the package name in the detailed settings.

### 2.1.6

2026-11-19 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2003373)

- Because “Menu” did not make clear what it referred to on AtCoder, “Menu hover” in the settings screen was renamed to “Open dropdowns on hover”. It opens the options when you hover over the user name, the display language or “Submissions”.
- Renamed “Problem correctness colors” in the settings screen to “Task status colors”, and “Header and footer” to “Code header and footer”. The description of “Side-by-side samples” now matches its default behavior of sizing automatically.

### 2.1.5

2026-11-19 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2002958)

- Fixed the new AtCoder header so that the options open and close on hovering and leaving the user name in the same way as the site’s own click behavior.

### 2.1.4

2026-11-19 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2002952)

- Fixed a bug on the AtCoder top page, the contest list, user pages and others, where hovering over the user name in the new header did not open the options.

### 2.1.3

2026-11-18 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2002321)

- Fixed a bug where the Easy Test+ “Run” button did not appear on samples when the AtCoder statement was shown in English. After switching the language within the page, you can run from the samples in that language.

### 2.1.2

2026-11-17 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=2000933)

- Fixed a bug where opening AtCoder in several tabs duplicated the same submission result or Clar desktop notifications, which stayed on screen until closed.

### 2.1.1

2026-11-16 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1999105)

- Reorganized the internals of runtime selection and test execution in Easy Test+ without changing how it is operated.

### 2.1.0

2026-11-15 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1997836)

- CP Toolkit now shows an on-screen notice on supported pages when a new version is found. It checks the place you installed from once a day, and the settings screen lets you see the current version, check for updates manually and go to the update page.
- Added a close button to on-screen notices, and notices can be read while the cursor or focus is on them. Notices now support screen readers and the reduced-motion setting, and dialog controls follow dark mode.

### 2.0.0

2026-11-14 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1996860)

- If you connect your own server to Easy Test+, support `precompile`, which accepts precompilation, and `run`, which receives the source code. The integration changed from the earlier `prepare` and execution by program ID.
- Made it faster to start a run right after repeated edits in Easy Test+ with Local Runner. If you update from Greasy Fork version 1.1.5, the changes to runtime selection and memory display described in [1.2.0](#120) are also included.

---

## 1.x

### 1.2.0

2026-11-13 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/009e2eb850d798bac58c61ad8ad2f44719436f6e)

The changes in this version were released in [2.0.0](#200).

- When Easy Test+ uses Local Runner, it now prefers the runtime that matches the language and implementation chosen in the submission form. For example, this fixes Codon being chosen first on a page where PyPy is selected.
- When Local Runner returns the maximum memory usage, the result now shows it.

### 1.1.5

2026-11-12 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1994600)

- Fixed a bug in AtCoder’s “Task correctness colors” where a task whose only AC is on the second or later page of your submissions was colored as incorrect.

### 1.1.4

2026-11-11 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1993865)

- Fixed a bug on yukicoder task pages where Easy Test+ could not read your solution from the editor and could not run. If the code is empty, you are now told before running or submitting.
- Fixed a bug where, with Wandbox chosen as the Easy Test+ runtime, a solution containing a Java `public` class failed to compile because of a file name mismatch.

### 1.1.3

2026-11-11 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1992740)

- Made AtCoder statement highlighting lighter. Fixed a bug where, in the printable statements, variables and numbers could be highlighted only in the first task.
- Fixed a bug where, when part of the AtCoder submission list could not be fetched, tasks that had not been checked were also shown in the incorrect color.
- Fixed Easy Test+ saving without limit even when the number of saved codes is set to 0, and the guidance in the settings screen not following the display language of the page.

### 1.1.2

2026-11-10 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1992483)

- Lined up the AtCoder language switch buttons horizontally and fixed the header becoming two rows when buttons are added.

### 1.1.1

2026-11-10 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1992440)

- Fixed a bug on AtCoder tasks with few samples, where the width narrowed to the automatic upper limit and even a single pair wrapped.

### 1.1.0

2026-11-10 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1992432)

- On AtCoder task pages, the width of side-by-side samples can now be fitted to the length of their contents, and this is the default. You can set the upper limit of the automatic sizing in the detailed settings, and the earlier fixed width is still available.

### 1.0.38

2026-11-10 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1992314)

- Fixed AtCoder’s “All editorials”, which worked only on the editorial page of the whole contest and not on the editorial page of a single task.

### 1.0.37

2026-11-06 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1988456)

- Fixed a bug on AtCoder user pages where the rating graph went back to the previous view after switching the performance display.

### 1.0.36

2026-11-06 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1988287)

- Fixed AtCoder statement bugs where the `10` in a formula was split into “1” and “0”, and the exponent of `10⁹` was left out of the highlighting. Decimals are also treated as a single number.

### 1.0.35

2026-11-06 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1988271)

- In AtCoder statements, a time limit of 2 seconds and a memory limit of 1024 MiB are no longer highlighted by default. If you want them highlighted as before, set the settings to always highlight.

### 1.0.34

2026-11-05 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1987284)

- In AtCoder’s “Keep submission filters”, changes to the settings once again take effect after the page is reloaded. A language specified in the URL is still shown in the language field.

### 1.0.33

2026-11-05 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1987263)

- Removed the coloring of the AtCoder results table. Performance and rating can already be told apart by text color, and coloring the background as well made the numbers harder to read.
- Removed the setting that automatically opens the collapsed parts of AtCoder statements from “Menu hover”. Opening the header dropdowns with the mouse still works.
- On AtCoder task pages, AC submissions can now also be opened sorted by execution time and by memory. You can choose the buttons to show in the detailed settings. The buttons are not shown during contests.
- On AtCoder task and submission pages, you can now specify separately whether multi-line comments are used for the header and the footer.
- Adjusted the AtCoder display: the default width of one sample pair in side-by-side samples is 23% of the window width. Also removed the contest category label of “Next contests” and the editor border shown when the page is widened.
- On the AtCoder submission list, the selection is now reflected in the language field even when the capitalization of the language name differs between the URL and the options.
- The compiler name chosen in Easy Test+ is now passed to your own execution server.

### 1.0.32

2026-11-05 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1986542)

- Fixed the unit of the average memory usage of test cases on AtCoder submission details, which did not match the actual value, by showing it in KiB.

### 1.0.31

2026-11-05 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1986452)

- In AtCoder statements, you can now hover over numbers as well as variables to highlight the same numbers together.
- Made feature names in the settings screen match the actual operations. “Easy Test”, which runs samples, became “Easy Test+”, and names such as “AC submission buttons”, “Delayed submission” and “Task correctness colors” now make their purpose easier to tell apart.

### 1.0.30

2026-11-04 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/610bc72220ea6a45745303a5c03f5aacd5227794)

- The correctness colors of the AtCoder task list and the “Tasks” tab now also reflect your submissions made after the contest ended. A task you solved again and got AC after the contest is shown in the correct color.

### 1.0.29

2026-11-04 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1986087)

- Made AtCoder Clar notifications and the Java submission helper lighter.

### 1.0.28

2026-11-04 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1985452)

- Updated the in-browser Python of Easy Test to Python 3.13, the same series as AtCoder, and added support for input through `sys.stdin.buffer`.
- Dealt with a problem where the tab stopped responding for certain inputs when rendering math, and revised the verification of the externally loaded files for math and code display.
- The integration with Local Runner now requires a server that supports precompilation (`prepare`). If you use a server from before September 2026, update it.

### 1.0.27

2026-11-02 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1984151)

- AtCoder’s “Wider page” now keeps the site’s original width when the width setting is empty. Specify a width only if you want to widen the page.

### 1.0.26

2026-11-02 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1983711)

- When you paste code that uses your own Java library and no library folder is registered in Local Runner, you can now check how to set it up before submitting.

### 1.0.25

2026-11-02 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/26610f936a6d0df77f0a121fc8987808b1e31ca0)

- When an internal error occurs in a runtime in Easy Test, it now tells you that you can choose another runtime and run again. The settings screen now states which operations of the Java submission helper need Local Runner.

### 1.0.24

2026-11-02 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1983661)

- Hovering over the operation buttons and the submit button of Easy Test now shows the corresponding keyboard shortcut in a tooltip.

### 1.0.23

2026-11-02 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/c5588da9f120d4ab6354f77fda5ebcd640231f28)

- Added buttons to switch the submission language directly on AtCoder task, submission and code test pages.

### 1.0.22

2026-11-02 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1983653)

- In “Test & Submit” of Easy Test, you can now cancel only the automatic submission while the tests are running. Closing the result row also cancels the submission.
- Fixed a duplicate submission when the shortcut is pressed repeatedly, and an unverified submission when samples could not be fetched.

### 1.0.21

2026-11-02 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/ce189988ea20b28bc00cf8ae7ce88733d4974638)

- Fixed a bug where, after switching the submission language, Easy Test still chose the previous runtime, so tests ran in a different environment from the one used for submission.
- Fixed a bug where, when the AtCoder code test was used from several tabs at once, the test started later ended in an internal error.

### 1.0.20

2026-11-02 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1983624)

- Fixed a bug on AtCoder task pages where the explanation of “partial points” was mixed into the samples and laid out side by side.

### 1.0.19

2026-11-02 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/a0c5b3becf1dfe05c4048b7bc22a9ef128db32cc)

- Fixed a bug on AtCoder task pages where long side-by-side samples caused horizontal scrolling of the whole page.

### 1.0.18

2026-11-02 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/c77401cf7b684d93741d62766d1e6a994fd5020c)

- Fixed a bug in the Java submission helper without Local Runner where a `main` with `final` on its parameter was missed and a different class was renamed to `Main`.

### 1.0.17

2026-11-02 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1983261)

- On paiza submission pages, the language chosen on the site is now kept until you set a language to use. It no longer switches to C++ while unset.

### 1.0.16

2026-11-01 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1983002)

- On AtCoder contest pages, made the “Add to calendar” link easier to recognize as a button.

### 1.0.15

2026-11-01 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1982977)

- In “Latest contests” in the AtCoder header, contest names are now blue links, and the marks that the official list puts on contest names are also shown.

### 1.0.14

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/cc1f1bf1cb65acb64222e02cb41c040a3091ba8d)

- On the AtCoder “Tasks” tab, made it easier to see which of the items with correctness colors has the mouse or keyboard focus.
- In the header and footer edit screen, the input fields are now arranged vertically, and the fields for choosing from the history and named texts are grouped together.

### 1.0.13

2026-11-01 ・ [Greasy Fork](https://greasyfork.org/en/scripts/603262-cp-toolkit?version=1982801)

- On paiza submission pages, the language set in the former Paiza Language Selector can now be carried over.

### 1.0.12

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/14bc3eea0ab79746865fab153059b5bb3d1deacb)

- Fixed a problem where, after migrating from the former Easy Test, both the former script and the Easy Test of CP Toolkit were disabled and the run button disappeared. It is now turned on once at migration, respecting what you have already chosen yourself.

### 1.0.11

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/bfba18590d69bf05d995f95992ece83051d83d38)

- You can now open the contests listed under “Next contests” on the top page from the AtCoder header. “CP Toolkit”, which opens the settings screen, now has a gear icon.

### 1.0.10

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/4972d635ca4dcfd365c5a030d1b9ba07cd183264)

- Fixed a bug on the AtCoder submission list where opening the dropdown of the “Tasks” tab changed even the rows of the submission list to the correctness colors.

### 1.0.9

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/a2666427b04d2cea8ad5b6116432450db22ce888)

- On AtCoder task and submission pages, moved the header and footer input fields to an edit screen opened from a button. What is registered can be told by the color of the button, and a notice appears if insertion fails.
- Added a border so that the right edge of the editor can be told from the background when the page is widened.

### 1.0.8

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/d7bd1735e8d7ff3f5de5c7a4348e0f201bbe1899)

- Improved the AtCoder verdict notifications and task colors for expired logins, communication failures, and requests piling up right after a contest starts.
- Fixed a case in Easy Test where, when a runtime returned an error, your solution code could be sent to an external service you had not chosen. Also revised the verification when fetching external files and the scope in which credentials are sent.
- When you paste Java code that uses your own library without being connected to Local Runner, the submission form now explains how to install it.

### 1.0.7

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/afae886f08797b70194dd887b3c280578089a48c)

- On AtCoder task and submission pages, a header and a footer can now be added to pasted code. Texts can be saved per task, and the history, texts saved under a name and insertion of the task URL are available. Changing the submission language also switches the comment style.
- Easy Test is now off by default. Turn it on in the settings screen if you use it.

### 1.0.6

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/ecac07bbe65cdf0c2f08cdd395abb7fe45f47063)

- Made AtCoder verdict notifications faster, and results can now be received on the desktop even while you use another app. During contests, answers to new questions and corrections (Clar) can also be notified.
- The AtCoder task list and the “Tasks” tab dropdown can now be colored by your submission results. In statements, hovering over a variable highlights the same variable together, and the problem of extra display content getting mixed into copied math was also fixed.
- Added a link to the latest contests to the AtCoder header and a Google Calendar link to contest pages. Opening a virtual participation page shows the time until the start and the time left in the contest’s clock.

### 1.0.5

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/658139f4e697b5ca328bebf80e145b3bf86d4dc9)

- On AtCoder user pages, the range of “recent results” shown on the rating graph can now be specified as a number of recent participations (e.g. 20) or a ratio to all participations (e.g. 50%). In the settings screen, entering a value out of range now warns you before saving.

### 1.0.4

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/71fa363b4ec83cbd091b9cafe11d9ac5377d7f25)

- Removed the feature that applied a default filter every time you opened the “Submissions” tab, because AC submissions can now be opened directly from AtCoder task pages.
- The feature that keeps the filters when switching between “All submissions” and “My submissions” in the submission list can now be turned on or off on its own.

### 1.0.3

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/54222e503a0dc17e78b056c01fbd51e8b04d7fdc)

- On AtCoder task pages, grouped the links for execution time order and code length order under the “AC submissions” heading. It is now clear that both are buttons that open the AC submissions of that task.

### 1.0.2

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/95722df4850aa8c20ebbe6b95e85df4751d5c3eb)

- Made the detection of the language in use in the editor lighter.

### 1.0.1

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/cc8868994ff840f67944dcc7efcf1a5c3b533e08)

- Fixed a bug in Easy Test where a Local Runner execution was cut off after 30 seconds. In the Java submission helper, fixed cases where pasting was not recognized in some editors, and where processing of later lines stopped when a certain line could not be folded.
- Restored the display of the highest performance point and the operation buttons of the AtCoder rating graph, and the icons of the “Tasks” tab dropdown, to match the former scripts.

### 1.0.0

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/adf66980ac5c133af68949a9b9fb5a7d8dc5641b)

- Merged eight former scripts, and 20 features can now be chosen individually in the settings screen.
- Added statement highlighting and copying, side-by-side samples and links to AC submissions to AtCoder task pages. You can move to each task from the “Tasks” tab, and read all editorials together on the editorial page.
- On the AtCoder submission list, a default filter can now be specified. Scheduling submissions, verdict notifications, and showing the average execution time and memory in submission details are also supported.
- From the AtCoder top page you can now move to past tasks by category, and the book difficulty is shown on the task list of “Tessoku”, the competitive programming book. User pages gained the performance graph display and the coloring of the results table. In the header, options open when you hover over them.
- Java code pasted into a supported submission form can now be converted for submission. Connecting Local Runner lets you convert and run it locally. On AtCoder, Codeforces and yukicoder task pages you can run samples from Easy Test, and on paiza submission pages the language to use is chosen automatically.

---

## 0.x

### 0.1.0

2026-11-01 ・ [Git history](https://github.com/nsubaru11/competitive-programming-tools/commit/0b7fdcb48d88b113f6c8b8ad5fbbfe04f5bd2c1f)

- The AtCoder page width can now be set. The settings screen opens from the Tampermonkey menu and the AtCoder header, and features can be turned on and off.
