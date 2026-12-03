import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {filename, missingTrials} from "./plan.mjs";
import {matchesUrl} from "./userscript.mjs";
import {PAGES} from "./pages.mjs";

const read = (path) => existsSync(path) ? readFileSync(path, "utf8").split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line)) : [];
export function missingTraceTrials(path, identity) {
	const pages = [...new Set(identity.steps.flatMap((step) => step.pages))];
	const conds = [...new Set(identity.steps.flatMap((step) => step.conds))];
	return missingTrials({pages, conds, n: 1}, read(path), (row) => Boolean(row.page_?.trace));
}

export function hasCompleteTrace(path, identity) {
	try {
		return missingTraceTrials(path, identity).length === 0;
	} catch (error) {
		if (error instanceof SyntaxError || error.message.startsWith("重複する試行") || error.message.startsWith("予定外の試行")) return false;
		throw error;
	}
}

export function readValidatedRun(root, identity, conditions) {
	const groups = identity.steps.map((step) => {
		const file = filename(step);
		const rows = read(join(root, file));
		const valid = (row) => {
			if (row.mode !== "tm-" + step.mode || row.throttle !== step.throttle) return false;
			const expected = conditions[row.cond].scripts.filter((script) => matchesUrl(script, PAGES[row.page]));
			if (!expected.every((script) => row.ran?.includes(script.id)
				&& (script.id !== "CpToolkit" || row.page_?.marker === script.version))) return false;
			if (step.mode === "cpu") return !!row.byBucket;
			if (step.mode === "memory") return Number.isFinite(row.afterGc?.JSHeapUsedSize);
			return !!row.metrics;
		};
		const missing = missingTrials(step, rows, valid);
		if (missing.length) throw new Error(file + " に未完了の試行が " + missing.length + " 件あります: " + missing.slice(0, 5).join(", "));
		return {step, rows};
	});
	if (identity.trace) {
		const missing = missingTraceTrials(join(root, "trace.jsonl"), identity);
		if (missing.length) throw new Error("DOM 計測に未完了の試行が " + missing.length + " 件あります");
	}
	return groups;
}
const median = (data) => {
	const m = (data.length - 1) / 2;
	return (data[Math.floor(m)] + data[Math.ceil(m)]) / 2;
};
function metricValue(row, mode) {
	if (mode === "memory") return row.afterGc.JSHeapUsedSize / 1048576;
	return Object.entries(row.byBucket).filter(([key]) => key !== "(idle)").reduce((sum, [, value]) => sum + value, 0);
}
export function writeSummary(root, identity, conditions, groups) {
	const summary = groups.flatMap(({step, rows}) => step.pages.flatMap((page) => {
		const pageRows = rows.filter((row) => row.page === page);
		const stats = step.conds.map((cond) => {
			const data = pageRows.filter((row) => row.cond === cond).map((row) => metricValue(row, step.mode)).sort((a, b) => a - b);
			return {cond, median: median(data), min: data[0], max: data.at(-1), runs: data.length};
		});
		const baseline = stats.find((row) => row.cond === "A").median;
		return stats.map((row) => ({page, mode: step.mode, ...row, overhead: row.median - baseline}));
	}));
	writeFileSync(join(root, "summary.json"), JSON.stringify(summary, null, "\t") + "\n");
	const format = (value) => value.toFixed(2);
	const lines = [
		"# CP Toolkit の性能計測",
		"",
		"- 計測: " + identity.profile,
		"- CP Toolkit: " + identity.ref,
		...(identity.before ? ["- 比較元: " + identity.before] : []),
		"- 試行数: " + identity.trials,
		"",
		"CPU はページのプロファイルからアイドルを除いた時間（ms）、メモリは GC 後の JS ヒープ（MiB）です。",
		"増分は同じページのスクリプトなしとの差です。範囲は観測した最小値と最大値です。",
		"",
		"| ページ | 指標 | 条件 | 中央値 | 最小〜最大 | 増分 | 回数 |",
		"|---|---|---|---:|---:|---:|---:|",
		...summary.map((row) => "| " + [row.page, row.mode, conditions[row.cond].label, format(row.median),
			format(row.min) + "〜" + format(row.max), format(row.overhead), row.runs].join(" | ") + " |"),
	];
	writeFileSync(join(root, "SUMMARY.md"), lines.join("\n") + "\n");
}
