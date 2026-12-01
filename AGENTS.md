# AGENTS.md

## リポジトリの概要

- 解答を手元で実行・判定・提出する Local Runner と、ジャッジサイトの補助機能を足す UserScript（CP Toolkit）のソースを管理する。
- Bun のワークスペースは `shared/`（共通コード）、`local-runner/`（CLI とサーバー）、`userscripts/`（UserScript）に分かれる。
- 開発の入口は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。CP Toolkit は [userscripts/CpToolkit/DEVELOPMENT.md](userscripts/CpToolkit/DEVELOPMENT.md)、Local Runner は [local-runner/docs/DEVELOPMENT.md](local-runner/docs/DEVELOPMENT.md) を読む。
- このリポジトリ単独でビルドとテストができる。

## 守ること

- 開発の方針（配布物は生成物で直接編集しない、`erasableSyntaxOnly`、`@ts-ignore` を使わない、Bun のバージョン）は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) の「方針」に従う。
- 配布物が変わる変更では、`userscripts/CpToolkit/meta.json` の `version` を上げる。版番号と同じコミットで変更履歴を更新する。[DEVELOPMENT.md](userscripts/CpToolkit/DEVELOPMENT.md) の「版の付け方」と「変更履歴の書き方」に従う。文書、テスト、画像だけの変更では上げない。
- Local Runner を配布する版は、`local-runner/package.json` の `version` を上げ、`local-runner-v<版>` のタグを push する。手順は [local-runner/docs/DEVELOPMENT.md](local-runner/docs/DEVELOPMENT.md) の「配布」に従う。
- 判断済みの事項は [docs/DECISIONS.md](docs/DECISIONS.md) にある。提案の前に確かめ、覆す根拠があるときだけ理由を添えて示す。
- コードと文書が食い違うときは、コードを正とし、文書を直す。
- パッケージの導入・更新は、利用者と合意してから行う。
- `SCRIPT_NAMESPACE`（`userscripts/build.ts`）は旧名の `atcoder-java-tools` のまま変えない。変えると、インストール済みの UserScript が別物として扱われる。

## 文書の書き方

- 利用者向けの説明と操作手順は「です・ます」で書き、AI 向けの指示は「〜する」「〜しない」で書く。見出しや項目名には名詞を使える。
- 同じ箇条書きでは項目の形をそろえる。文には句点を付け、短い名称には付けない。理由や条件が続く説明は段落にまとめ、操作の順番には番号を付ける。
- 概要には要点を書き、設定や例外の詳細は該当ページへ相対リンクで案内する。

## 検証

変更した場所に合うものだけを実行する。時間のかかるビルドや全件の実行は、頼まれたときだけ行う。最後の編集の後に同じ検証を済ませていれば、やり直さない。

| 変更した場所            | コマンド                                                                                                   |
|-------------------------|------------------------------------------------------------------------------------------------------------|
| TypeScript              | `bun run typecheck:userscripts`、`bun run typecheck:runner`、`bun run typecheck:shared`                    |
| UserScript              | `bun run build:userscripts` のあと `bun run test:userscripts`                                              |
| UserScript の画面や動き | 上に加えて、下の「ブラウザでの確認」                                                                       |
| Local Runner            | `bun run test:runner`（JDK 24 の `javac` が PATH に必要）                                                  |
| 文書（AGENTS.md、docs） | `bun run check:docs`（リンク切れ、存在しないスクリプト、AGENTS.md の行数、Bun のバージョンの一致）         |
| コード全体の品質        | ビルドしたあと `bun run quality --check`（約1分）。調査は [docs/QUALITY_REVIEW.md](docs/QUALITY_REVIEW.md) |

- フォルダを指定するときは `bun run --cwd <フォルダ> <スクリプト>` と書く。`bun --cwd <フォルダ> run <スクリプト>` は何も実行せずに正常終了する。
- 配布物の一致検査（CI）は、`package.json` の `packageManager`（`.github/workflows` の `bun-version` と同じ値）の Bun でビルドした出力と比べる。手元のバージョンが違うときは `bunx --bun bun@<バージョン> run build:userscripts` でビルドする。Bun を上げるときは、`packageManager` と3つの workflow の `bun-version` を同じ値にする。
- `node_modules` は消さない。消えたら `bun install` で戻す。

### ブラウザでの確認

UserScript の画面や動きを変えたら、push の前に実ページで確かめる。使うのは、開発用のビルド（`dist-dev/`）をローカルのファイルから読むように準備した Tampermonkey で、準備の内容は [userscripts/README.md](userscripts/README.md#ブラウザでの確認) にある。

1. `bun run --cwd userscripts build:dev` を実行する。`build` では `dist-dev/` が更新されない。
2. 準備したブラウザで対象のページを開き直し、`<html>` の `data-userscript-build` がビルドの時刻と同じことを確かめる。属性が無ければ開発版が動いていないので、利用者に伝える。
3. 変えた項目を、代表の1ページで確かめる。状態は JavaScript で DOM を読み（画面は `shadowRoot` の中にもある）、画面の撮影は見た目を確かめるときだけにする。
4. 「提出」「Test & Submit」は押さない。実行の確認に Local Runner が要るときは、起動していれば使う。起動していなければ、環境変数 `LOCAL_RUNNER_SETTINGS_FILE` に一時ファイルを指定して `bun local-runner/src/daemon/main.ts` で起動し、確認の後に止める。
5. 編集欄に入れたコードと開いたタブを元に戻す。確かめていない項目は、そう報告する。

## Git

- 公開リポジトリなので、コミットの前に、差分にセッション、パスワード、トークン、メールアドレスがないか確かめる。
- コミットメッセージは日本語で `feat:`・`fix:`・`perf:`・`refactor:`・`docs:`・`chore:` を付ける。CP Toolkit や Local Runner のバージョンを上げたときは、「1.2.0 にする」のように書く。
- push は頼まれたときだけ行う。force push はせず、push 済みの履歴は書き換えない。
