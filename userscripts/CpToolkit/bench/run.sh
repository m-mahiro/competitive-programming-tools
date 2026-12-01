#!/usr/bin/env bash
# CP Toolkit の性能を、統合前の旧スクリプトと比べて計測し、reports/<版>.md を作る(手順は README.md)。
#   ./run.sh                 いま checkout しているコミットの CP Toolkit を測る
#   ./run.sh <コミット>      そのコミットの CP Toolkit を測る(例: 8e3a12e9 は 1.0.26)
#   ./run.sh --quick [...]   問題文ページだけを各1回測る動作確認(約25分)。レポートは作らない
#   ./run.sh --resume [...]  途中で止まった計測を、前の生データの続きから測る
# 所要時間は約11時間。--resume を付けずにやり直すと、前の生データは <生データ>.prev-<日時> に移す(消さない)。
set -euo pipefail
cd "$(dirname "$0")"
BENCH=$(pwd)
WORK=${BENCH_WORK:-$BENCH/.work}
export BENCH_WORK=$WORK

QUICK=0
RESUME=0
while [ $# -gt 0 ]; do
	case "$1" in
		--quick) QUICK=1; shift ;;
		--resume) RESUME=1; shift ;;
		*) break ;;
	esac
done
REF=${1:-HEAD}

[ -d "$WORK/tm-ext" ] || { echo "先に ./setup.sh を実行してください。" >&2; exit 1; }
REPO=$(git rev-parse --show-toplevel)

echo "== 計測する CP Toolkit を用意する"
# 浅い clone ではコミットが手元にないことがあるので、そのコミットだけ取ってくる
if ! git -C "$REPO" cat-file -e "$REF^{commit}" 2>/dev/null; then
	git -C "$REPO" fetch --depth=1 origin "$REF"
	REF=FETCH_HEAD
fi
COMMIT=$(git -C "$REPO" rev-parse "$REF^{commit}")
SRC="$WORK/src/$COMMIT"
if [ ! -d "$SRC" ]; then
	git -C "$REPO" worktree add --detach "$SRC" "$COMMIT"
fi
# レポートには、CP Toolkit のコード(bench/ と文書を除く)を最後に変えたコミットを載せる。
# 計測用のブランチで測っても、本体のどのコミットのコードかが分かるようにするため
CODE_COMMIT=$(git -C "$REPO" log -1 --format=%H "$COMMIT" -- userscripts/CpToolkit ':(exclude)userscripts/CpToolkit/bench' ':(exclude)*.md' 2>/dev/null)
node harness/prepare-toolkit.mjs "$SRC" "${CODE_COMMIT:-$COMMIT}"
VERSION=$(node -p "require('$SRC/userscripts/CpToolkit/meta.json').version")
export BENCH_VERSION=$VERSION
OUT="$WORK/results/$VERSION"
[ "$QUICK" = 1 ] && OUT="$WORK/results/$VERSION-quick"
if [ -d "$OUT" ] && [ "$RESUME" = 0 ]; then
	PREV="$OUT.prev-$(date +%Y%m%d-%H%M%S)"
	mv "$OUT" "$PREV"
	echo "前の生データを $PREV に移しました。"
fi
mkdir -p "$OUT"
echo "CP Toolkit $VERSION を測ります。生データ: $OUT"
cp "$WORK/toolkit/$VERSION/source.json" "$OUT/source.json"
# 続きから測るときは、最初の計測の環境の記録を残す
[ "$RESUME" = 1 ] && [ -f "$OUT/env.json" ] || node harness/env.mjs "$OUT"

# 条件: 本体(全モードで測る)と、本数を変えた比較(CPU とメモリだけで測る)
CONDS=A,B_own,C_own,B_all,C_eq,C_default
EXTRA_CONDS=B_1,C_1,B_17,C_17
if [ "$QUICK" = 1 ]; then
	PAGES=task; PLAN=cpu:1,memory:1,perf:1,idle:1; IDLE_PAGES=task; TRACE_N=1
else
	PAGES=top,contests,contest,tasks,task,editorial,user,history,tessoku
	PLAN=cpu:20,memory:20,perf:20,perf:20:4,idle:20; IDLE_PAGES=top,contest,task,user; TRACE_N=1
fi

echo "== AtCoder のページを録画する(計測ではこの録画だけを返す)"
# 続きから測るときは、止まる前と同じ録画を使う
[ "$RESUME" = 1 ] && [ -s "$OUT/record.jsonl" ] || node harness/measure.mjs --mode record --n 1 --pages "$PAGES" --out "$OUT/record.jsonl"

echo "== 実際の Tampermonkey で計測する(CPU、メモリ、ページ全体の処理時間、放置時)"
# ブラウザを起動し直すと Tampermonkey のスクリプトが動かなくなるので、全モードを1回の起動で続けて測る
node harness/tm-measure.mjs --crx "$WORK/tm-ext" --plan "$PLAN" --pages "$PAGES" --idle-pages "$IDLE_PAGES" \
	--conds "$CONDS" --extra-conds "$EXTRA_CONDS" --extra-modes cpu,memory --seed "${BENCH_SEED:-1}" --out "$OUT/tm" \
	$([ "$RESUME" = 1 ] && echo --resume)

echo "== DOM への重複アクセスを数える(この計測だけは Tampermonkey の代わりのシムで動かす)"
[ -f "$OUT/trace.jsonl" ] && rm "$OUT/trace.jsonl"
node harness/measure.mjs --mode trace --n "$TRACE_N" --pages "$PAGES" --conds "$CONDS,$EXTRA_CONDS" --out "$OUT/trace.jsonl"

if [ "$QUICK" = 1 ]; then
	node harness/report.mjs --check "$OUT"
	echo "動作確認が終わりました。本番の計測は --quick を外して実行します。"
else
	node harness/report.mjs "$OUT"
	echo "レポート: $BENCH/reports/$VERSION.md"
fi
