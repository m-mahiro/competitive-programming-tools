# local-runner/java — 常駐 Dispatcher（Java 側）

Local Runner の **実行バックエンド**です。 JVM を 1 つ起動しっぱなしにして、TS デーモン（`local-runner/src/daemon`）から標準入出力経由でコマンドを受け、 **提出用ソースへの変換**、**インプロセス javac でのコンパイル**、**コンパイル済みクラスの実行**を代行します。 毎回 `javac`/`java` を起動するコストを無くすのが目的です。

通信プロトコルの正典は [`src/PROTOCOL.md`](./src/PROTOCOL.md) です（ワイヤ形式・各メッセージ・メモリ/隔離フラグの意味）。

## クラス構成（責務）

責務ごとに分割し、依存は下向き（`protocol` が最下層で何にも依存しない）に揃えています。

| 層   | クラス                                     | 役割                                                                                                                                    |
|------|--------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| app  | `Dispatcher`                               | エントリポイント。`受信→解析→（必要なら受理通知）→実行→応答` の配線のみ                                                                 |
| 解析 | `JavaSourceTransformer`、`JavaBundleNames` | javac で依存型と参照先を特定し、提出用の `Main.java` を生成して名前解決を確かめます。                                                   |
| 解析 | `JavaLibraryIndex`                         | ライブラリの構文木、型とファイルの対応、依存関係を保存します。                                                                          |
| 解析 | `JavaAnalysisTask`                         | 検証した javac タスクを保持し、同じ全文のコンパイルではバイトコードの生成から進めます。                                                 |
| 通信 | `MessageChannel`                           | 行 IO ＋ 型付きメッセージ ⇄ 行 の変換（`ProtocolCodec` へ委譲）。`send(Response)` / `receive():ParseOutcome`                            |
| 変換 | `ProtocolCodec`                            | 文字列・Base64・タブ・コマンド名を扱う唯一の場所。`parse` / `encode`（`ParseOutcome`/`ValidRequest`/`ProtocolError` を含む）            |
| 実行 | `Executor`                                 | 要求をサービスへ振り分ける薄いルーター（`handle(Request):Response`）                                                                    |
| 実行 | `JavaCompilerService`                      | `ToolProvider` 経由のインプロセス・コンパイル専任                                                                                       |
| 実行 | `ProgramRunner`                            | 使い捨て `URLClassLoader` で隔離ロード＋リフレクションで `main` 実行。時間・出力・メモリ近似を収集                                      |
| 実行 | `StandardStreamsGuard`                     | `System.in/out/err`・uncaught ハンドラ・CCL の退避/差し替え/復元を 1 か所に隔離する RAII                                                |
| 実行 | `BoundedCapture`                           | 上限付きバイトバッファ（大量出力でメモリを食い潰さない）                                                                                |
| 実行 | `IsolationAnalyzer`                        | Java 24 Class-File APIでコンパイル済み `.class` を走査し、隔離実行が要る危険 API 参照を検出（`requiresIsolation`）                      |
| API  | `Request`                                  | 受信メッセージ（sealed: `Ping`/`Run`/`Compile`/`Transform`）                                                                            |
| API  | `Response`                                 | 送信メッセージ（sealed: `Ready`/`Pong`/`RunAck`/`Result`/`Compiled`/`Transformed`/`ErrorResponse`）＋ `ExecutionResult`/`CompileResult` |
| —    | `WarmUp`                                   | 起動時に代表処理を走らせ JIT を温める専用クラス（`src/PROTOCOL.md` 対象外）                                                             |

## 設計上の要点

- **1 プロセス・1 スレッド・逐次**: 受信ループは次のコマンドが来るまでブロックし、1 件を最後まで処理してから次へ。提出コードの `main` は専用のスレッドで実行し、ディスパッチャのメインスレッドは提出コードの非デーモンスレッドがすべて終わるまで待ちます。無限ループでは処理が戻らないため、タイムアウト時は TS 側が JVM ごと SIGKILL します。
- **隔離（`requiresIsolation`）**: `System.exit`/`Runtime.halt`/`FileDescriptor.in,out,err`/`System.setIn,setOut,setErr`/グローバル状態変更/シャットダウンフック/外部プロセス起動を参照するコードは、共有 JVM を壊す/汚すため TS 側で使い捨て外部 JVM に振り分けます。 **スレッド生成は除外**（競プロの大スタック再帰イディオムを遅い経路へ送らないため）。実行後も動くスレッドが残ったときは、結果を返した直後に JVM を作り直します。詳細は `src/PROTOCOL.md` 6.2、6.3。
- **メモリは近似**: `RESULT` の `memory` は実行中に増えた累積アロケーション量（`com.sun.management.ThreadMXBean`）で、ピーク RSS ではありません。詳細は `src/PROTOCOL.md` 6.1。
- **出力上限**: 既定 2 MiB。サーバーが設定の `run.outputLimitMb` を `LOCAL_RUNNER_CAPTURE_LIMIT_BYTES` で渡します。超過分は破棄し切り詰めフラグを立てます。

## ビルド

配布用の実行ファイルは同梱の Dispatcher JAR を使います。ソースから起動するときは `src/daemon/javaTools.ts` が `WarmUp.java` を除く Dispatcher のソースを外部 `javac` でコンパイルし、ソースに更新がなければ既存のクラスを再利用します。手動でコンパイルするには次のコマンドを使います。

```bash
javac -encoding UTF-8 -d /tmp/out src/*.java
```

Java 24 前提です（sealed interface・record パターン・`java.lang` の最新 API を使用）。
