# CP Toolkit の性能計測

[運用手順](../../../docs/CP_TOOLKIT_PERFORMANCE.md) に、変更に応じた計測の選び方があります。[PERFORMANCE.md](../PERFORMANCE.md) には過去の比較結果があります。

## 準備

Linux または macOS で、Node.js 20 以上、npm、git、対象コミットと同じ版の Bun、unzip を使います。Playwright と Chromium はこのディレクトリの専用依存です。Linux で Chromium の実行ライブラリが必要な場合は、導入内容を確認します。ブラウザのプロセス統計は Linux の `/proc` を使います。

```bash
bash setup.sh --core-only
```

`--core-only` は Chromium と Tampermonkey を用意します。旧スクリプト群と比較する場合は `bash setup.sh` を実行します。依存の準備後に Tampermonkey だけを取得し直す場合は `node harness/setup.mjs --core-only --refresh-tampermonkey` を実行します。旧スクリプトと `@require` は `legacy.lock.json` で照合し、実際の Tampermonkey にも確認済みのファイルを渡します。

## 計測

このディレクトリで実行します。比較する版は手元に存在する Git コミットで指定します。`--plan` は入力、対象ページ、条件、試行数、計測の待機時間の合計、出力先を確認します。待機時間に録画、ページ遷移、スクリプト導入の時間は含まれません。依存を取得せず、ブラウザを起動しません。

```bash
bash run.sh --plan
bash run.sh --profile quick --id smoke
bash run.sh --profile regression --before HEAD~1 --pages top,task --id regression HEAD
bash run.sh --profile publication --id comparison HEAD
```

| プロファイル | 計測する条件と指標 |
|---|---|
| `quick` | 問題文ページでスクリプトなし・現行版を各1回。CPU とメモリの計測手順を確認します。 |
| `regression` | スクリプトなし・変更前・変更後。既定はトップと問題文の2ページ、各9回で CPU とメモリを測ります。 |
| `publication` | スクリプトなし・旧スクリプト群・対応する設定の CP Toolkit。9ページで各20回、CPU とメモリを測ります。 |
| `full` | 旧スクリプトの本数別、CPU の倍率、放置時、DOM などを追加します。以前のフル構成では約11時間かかりました。 |

`--pages` と `--repeats` で対象と回数を指定します。`--seed` を指定すると順序を変更できます。`quick` は1回で、性能差を判断するには複数回測ります。詳細レポートは指定したページ数を表示します。既定の問題文ページは ABC400 C です。`horizon` を指定すると ABC239 A を測れます。

計測の前に公開ページを録画し、各条件の測定では同じ録画を再生します。ログイン情報や提出操作は使いません。生データ、録画、出力は `BENCH_WORK`（既定は `.work`）の `results/<ID>/` に置きます。`run.json` は比較するコミット、計測順の種、条件、環境、録画のハッシュを記録します。計測済みの試行は、終了コードと予定した行を検証してから集計します。

途中から再開する場合は、前と同じコマンドに `--resume` を足して同じ `--id` を指定します。録画、対象バンドル、依存、環境、計測条件が一致した場合に、有効な試行を再利用します。録画完了前に止まった場合は、別の ID で準備から実行します。`full` の DOM 計測が途中で止まった場合は DOM 計測だけをやり直します。同じ ID の同時実行は拒否します。強制終了で `.work/locks/<ID>.lock` が残る場合は、記録されたプロセスの終了を確認してから、そのロックファイルを取り除きます。

## 指標と出力

`quick`、`regression`、`publication` は `SUMMARY.md` と `summary.json` を生成します。CPU はページのプロファイルからアイドルを除いた値、メモリは GC 後の JS ヒープです。`full` は `report/` にソースマップで割り振った内訳も出力し、解析用ビルドは配布物から分離します。ブラウザのプロセス統計が取れず欠測になった試行と実測の0は区別します。

Tampermonkey の Debugger では使うスクリプトの読み込みを確認します。CP Toolkit については初期化のマーカーも確認します。DOM の内訳はシムで取る参考値です。録画、ブラウザ、拡張、依存や設定を変更した場合は、比較する双方を同じ環境で測ります。ログと録画は必要に応じて非公開の場所へ保管し、公開する集計は計測条件と照合します。

ブラウザを起動せずに計測計画と集計の検証をするときは `node --test harness/plan.test.mjs` を実行します。
