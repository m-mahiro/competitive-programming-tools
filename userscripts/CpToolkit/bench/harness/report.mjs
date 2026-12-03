// 生データから、版ごとの表(reports/<版>/*.json)と詳細レポート(reports/<版>.md)を作る。run.sh から呼ぶ。
//   node harness/report.mjs <生データのフォルダ>           レポートを作る
//   node harness/report.mjs --check <生データのフォルダ>   全回でスクリプトが動いたかだけを確かめる
import {existsSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {loadConditions} from "./conditions.mjs";
import {PAGES as URLS} from "./pages.mjs";
import {toolkitDir} from "./paths.mjs";
import {SourceMap} from "./sourcemap.mjs";
import {matchesUrl} from "./userscript.mjs";
import {readValidatedRun, writeSummary} from "./result.mjs";

const args = process.argv.slice(2);
const checkOnly = args[0] === "--check";
const RAW = checkOnly ? args[1] : args[0];
const source = JSON.parse(readFileSync(join(RAW, "source.json"), "utf8"));
const VERSION = source.version;
process.env.BENCH_VERSION = VERSION;
const env = existsSync(join(RAW, "env.json")) ? JSON.parse(readFileSync(join(RAW, "env.json"), "utf8")) : {};
const read = (f) => existsSync(join(RAW, f))
	? readFileSync(join(RAW, f), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
	: [];

const PAGE_NAMES = {
	horizon: "ABC239 A", top: "トップ", contests: "コンテスト一覧", contest: "コンテストのトップ", tasks: "問題一覧", task: "問題文",
	editorial: "解説一覧", user: "ユーザー", history: "コンテスト成績表", tessoku: "鉄則本の問題一覧",
};
const manifest = JSON.parse(readFileSync(join(RAW, "run.json"), "utf8"));
const {identity} = manifest;
process.env.BENCH_TOOLKIT_DIR = join(RAW, "toolkit");
process.env.BENCH_BEFORE_DIR = identity.before ? join(RAW, "before") : "";
process.env.BENCH_PROFILE = identity.profile;
const conds = loadConditions({analysisBuild: identity.profile === "full", version: VERSION});
const groups = readValidatedRun(RAW, identity, conds);
if (checkOnly || identity.profile !== "full") {
	if (!checkOnly) writeSummary(RAW, identity, conds, groups);
	console.log("検証済みの試行:", groups.reduce((count, group) => count + group.rows.length, 0));
	process.exit(0);
}
// 条件の名前は本数を含むので、版ごとの条件から取る(対応する機能がない旧スクリプトは外れる)
const ALL_CONDS = ["A", "B_own", "C_own", "B_all", "C_eq", "C_default", "B_1", "C_1", "B_17", "C_17"];
const COND_NAMES = Object.fromEntries(ALL_CONDS.map((c) => [c, conds[c].label]));
// ページごとの表に並べる条件
const CONDS = ["A", "B_own", "C_own", "B_all", "C_eq", "C_default"];
const PAIRS = {C_own: "B_own", C_eq: "B_all", C_1: "B_1", C_17: "B_17"};
const PAGES = [...new Set(identity.steps.flatMap((step) => step.pages))];
const pageCount = PAGES.length;

// ---- 統計 ----
const median = (a) => {
	if (!a.length) return NaN;
	const x = [...a].sort((p, q) => p - q);
	const m = (x.length - 1) / 2;
	return (x[Math.floor(m)] + x[Math.ceil(m)]) / 2;
};
const quantile = (a, q) => {
	const x = [...a].sort((p, r) => p - r);
	const pos = (x.length - 1) * q;
	return x[Math.floor(pos)] + (x[Math.ceil(pos)] - x[Math.floor(pos)]) * (pos - Math.floor(pos));
};
/** Mann-Whitney U の両側 p 値(正規近似、同順位は平均順位) */
const mwu = (a, b) => {
	if (!a.length || !b.length) return null;
	const all = [...a.map((v) => [v, 0]), ...b.map((v) => [v, 1])].sort((x, y) => x[0] - y[0]);
	const rk = all.map((_, i) => i + 1);
	for (let i = 0; i < all.length;) {
		let j = i;
		while (j + 1 < all.length && all[j + 1][0] === all[i][0]) j++;
		for (let k = i; k <= j; k++) rk[k] = (i + j) / 2 + 1;
		i = j + 1;
	}
	const n1 = a.length, n2 = b.length;
	const u = all.reduce((acc, [, g], i) => acc + (g === 0 ? rk[i] : 0), 0) - n1 * (n1 + 1) / 2;
	const z = (u - n1 * n2 / 2) / Math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12);
	const t = 1 / (1 + 0.2316419 * Math.abs(z));
	const tail = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
	return 2 * tail;
};
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Number.isFinite(v) ? Math.round(v * 100) / 100 : NaN;
const base = (page, cond) => ({page, page_name: PAGE_NAMES[page], cond, cond_name: COND_NAMES[cond]});
const by = (rows, page, cond) => rows.filter((r) => r.page === page && r.cond === cond);
const usSum = (o) => Object.entries(o ?? {}).filter(([k]) => k.startsWith("us:")).reduce((s, [, v]) => s + v, 0);

// ---- CP Toolkit のコードの位置を機能へ割り振る(ソースマップ) ----
const map = new SourceMap(join(toolkitDir(VERSION), "CpToolkit.analysis.user.js.map"));
const ownerCache = new Map();
function owner(frames, offset) {
	if (!Number.isInteger(offset)) throw new Error("CP Toolkit とソースマップのずれが分かりません");
	const key = `${offset}|${frames.join("<")}`;
	if (ownerCache.has(key)) return ownerCache.get(key);
	let first = null, found = null;
	for (const f of frames) {
		const m = /(\d+):(\d+)$/.exec(f);
		if (!m) continue;
		const hit = map.lookup(Number(m[1]) - offset, Number(m[2]));
		if (!hit) continue;
		const src = hit.source.replace(/^(\.\.\/)+/, "");
		first ??= src;
		const fm = /src\/features\/([^/]+)\//.exec(src);
		if (fm) {
			found = fm[1];
			break;
		}
	}
	if (!found) {
		const lm = /src\/(app|adapters|application|ui|domain|catalog)\//.exec(first ?? "");
		found = lm ? `共通部分(${lm[1]})` : (first ?? "").startsWith("shared/") ? "共通部分(shared)" : first ? "ライブラリ" : "トップレベル";
	}
	ownerCache.set(key, found);
	return found;
}

// ---- 読み込み ----
const cpuRows = read("tm-cpu-x1.jsonl"), memRows = read("tm-memory-x1.jsonl");
const perf1 = read("tm-perf-x1.jsonl"), perf4 = read("tm-perf-x4.jsonl"), idleRows = read("tm-idle-x1.jsonl");
const traceRows = read("trace.jsonl");
const tmAll = [...cpuRows, ...memRows, ...perf1, ...perf4, ...idleRows];

// ---- 動作確認: 各回で、その URL に当てはまるスクリプトが全部動いたか ----
const failedRuns = tmAll.filter((r) => r.failed).length + traceRows.filter((r) => r.failed).length;
const ok = tmAll.filter((r) => !r.failed);
const expectedOf = (cond, page) => conds[cond].scripts.filter((s) => matchesUrl(s, URLS[page])).map((s) => s.id);
const incomplete = ok.filter((r) => expectedOf(r.cond, r.page).some((id) => !(r.ran ?? []).includes(id)));
// CP Toolkit の CPU 時間とメモリは、ソースマップとのずれが分からないと機能へ割り振れない。ずれ 0 と見なさずに止める
const unaligned = [...cpuRows, ...memRows].filter((r) => !r.failed && (r.ran ?? []).includes("CpToolkit") && (r.toolkitLineOffset ?? null) === null);
const checks = {runs: tmAll.length, complete: ok.length - incomplete.length, incomplete: incomplete.length, failed: failedRuns, unaligned: unaligned.length};
console.log("動作確認:", checks);
if (unaligned.length) {
	console.error(`CP Toolkit とソースマップの位置合わせに失敗した回が ${unaligned.length} 回あります(${unaligned[0].cond} ${unaligned[0].page} など)。機能ごとの内訳を出せないので止めます。`);
	process.exit(1);
}
if (incomplete.length || failedRuns) throw new Error("失敗した試行があるため公開用の集計を止めます");
const ROWS_OK = (rows) => rows.filter((r) => !r.failed);

// ---- ブートストラップ(9ページの合計の 95% 区間) ----
// 各ページ・各条件の回を復元抽出し直し、「ページごとの中央値 − スクリプトなしの中央値」を9ページで足す。
// これを繰り返した分布の 2.5% 点と 97.5% 点を区間とする。乱数の種は固定し、同じ生データからは同じ区間を出す
let seed = 12345;
const rand = () => {
	seed = (seed + 0x6D2B79F5) >>> 0;
	let t = seed;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const resample = (a) => a.map(() => a[Math.floor(rand() * a.length)]);
const BOOT = 2000;
/** rows の val を、条件ごとに「9ページの、スクリプトなしからの増分の合計」にする。点推定とブートストラップの標本を返す */
function bootTotals(rows, val, condList, pages = PAGES, {baseline = true} = {}) {
	const g = {};
	for (const p of pages) for (const c of [...new Set(["A", ...condList])]) {
		const v = ROWS_OK(by(rows, p, c)).map(val).filter((x) => Number.isFinite(x));
		if (v.length) (g[p] ??= {})[c] = v;
	}
	const usable = pages.filter((p) => g[p]?.A && condList.every((c) => g[p][c]));
	const est = (pick) => Object.fromEntries(condList.map((c) => [c, !usable.length ? NaN : usable.reduce((s, p) => s + median(pick(p, c)) - (baseline ? median(pick(p, "A")) : 0), 0)]));
	const point = est((p, c) => g[p][c]);
	const samples = [];
	for (let i = 0; i < BOOT; i++) {
		const memo = {};
		samples.push(est((p, c) => (memo[`${p}|${c}`] ??= resample(g[p][c]))));
	}
	return {point, samples, pages: usable};
}
const ci = (samples, f) => {
	const v = samples.map(f).filter(Number.isFinite);
	return v.length ? [quantile(v, 0.025), quantile(v, 0.975)] : [NaN, NaN];
};
const ratio = (b, c) => (e) => e[c] / e[b] - 1;

// ---- CPU ----
// 「Tampermonkey 自身 + UserScript」は、それぞれの URL のコードと、そこから呼んだネイティブ関数の時間。
// コードの解析・コンパイルや GC は (program)・(garbage collector) に入り、どのスクリプトの分か分からないので、
// それも含めた「プロファイル全体」(アイドルを除くすべて)も出す
const cpuTotal = (r) => (r.byBucket.tampermonkey || 0) + usSum(r.byBucket);
const cpuManager = (r) => r.byBucket.tampermonkey || 0;
const cpuAll = (r) => Object.entries(r.byBucket).filter(([k]) => k !== "(idle)").reduce((s, [, v]) => s + v, 0);
const cpuProgramGc = (r) => (r.byBucket["(program)"] || 0) + (r.byBucket["(garbage collector)"] || 0);
const tmCpu = [];
for (const page of PAGES) for (const cond of ALL_CONDS) {
	const rs = ROWS_OK(by(cpuRows, page, cond));
	if (!rs.length) continue;
	tmCpu.push({
		...base(page, cond), manager_ms: r1(median(rs.map(cpuManager))), script_ms: r1(median(rs.map((r) => usSum(r.byBucket)))), total_ms: r1(median(rs.map(cpuTotal))),
		all_ms: r1(median(rs.map(cpuAll))), program_gc_ms: r1(median(rs.map(cpuProgramGc))), runs: rs.length,
	});
}
for (const r of tmCpu) {
	const a = tmCpu.find((x) => x.page === r.page && x.cond === "A");
	r.overhead_ms = r1(r.total_ms - a.total_ms);
	r.manager_overhead_ms = r1(r.manager_ms - a.manager_ms);
	r.all_overhead_ms = r1(r.all_ms - a.all_ms);
	const old = PAIRS[r.cond];
	if (!old) continue;
	const vals = (c, f) => ROWS_OK(by(cpuRows, r.page, c)).map(f);
	r.p_vs_old = r2(mwu(vals(old, cpuTotal), vals(r.cond, cpuTotal)));
	r.p_all_vs_old = r2(mwu(vals(old, cpuAll), vals(r.cond, cpuAll)));
}

const breakdown = (rows, pages, field, stackField, scale, unit) => {
	const out = [];
	for (const page of pages) for (const cond of ["B_all", "C_eq"]) {
		const rs = ROWS_OK(by(rows, page, cond));
		const baseMgr = median(ROWS_OK(by(rows, page, "A")).map((r) => (r[field].tampermonkey || 0) / scale));
		const acc = {};
		for (const r of rs) {
			const one = {"Tampermonkey 自身(増えた分)": (r[field].tampermonkey || 0) / scale - baseMgr};
			if (cond === "C_eq") {
				for (const [stack, v] of Object.entries(r[stackField] ?? {})) {
					const o = stack ? owner(stack.split(" < "), r.toolkitLineOffset) : "トップレベル";
					one[o] = (one[o] || 0) + v / scale;
				}
			} else {
				for (const [k, v] of Object.entries(r[field])) if (k.startsWith("us:")) one[k.slice(3)] = v / scale;
			}
			for (const [k, v] of Object.entries(one)) (acc[k] ??= []).push(v);
		}
		for (const [part, vs] of Object.entries(acc)) {
			const m = median([...vs, ...new Array(rs.length - vs.length).fill(0)]);
			if (Math.abs(m) >= (unit === "ms" ? 0.1 : 1)) out.push({...base(page, cond), part, [unit]: unit === "ms" ? r2(m) : r1(m)});
		}
	}
	return out;
};
const cpuBreakdown = breakdown(cpuRows, ["task", "editorial"], "byBucket", "toolkitStacks", 1, "ms");

// ---- メモリ ----
const heapMb = (r) => r.afterGc.JSHeapUsedSize / 1048576;
const tmMem = [];
for (const page of PAGES) {
	const a = median(ROWS_OK(by(memRows, page, "A")).map(heapMb));
	for (const cond of ALL_CONDS) {
		const rs = ROWS_OK(by(memRows, page, cond));
		if (!rs.length) continue;
		const heap = median(rs.map(heapMb));
		const row = {...base(page, cond), heap_mb: r2(heap), overhead_mb: r2(heap - a), runs: rs.length};
		const old = PAIRS[cond];
		if (old) row.p_vs_old = r2(mwu(ROWS_OK(by(memRows, page, old)).map(heapMb), rs.map(heapMb)));
		tmMem.push(row);
	}
}
const memBreakdown = breakdown(memRows, ["task"], "heapByBucket", "heapToolkitStacks", 1024, "kb");

// ---- ページ全体の処理時間 ----
const task = (r) => r.metrics.TaskDuration * 1000;
const script = (r) => r.metrics.ScriptDuration * 1000;
const ls = (r) => (r.metrics.LayoutDuration + r.metrics.RecalcStyleDuration) * 1000;
const tmLoad = [];
for (const [th, rows] of [[1, perf1], [4, perf4]]) for (const page of PAGES) {
	const a = ROWS_OK(by(rows, page, "A"));
	if (!a.length) continue;
	for (const cond of CONDS) {
		const rs = ROWS_OK(by(rows, page, cond));
		if (!rs.length) continue;
		const row = {
			...base(page, cond), throttle: th, task_ms: r1(median(rs.map(task))), task_q1: r1(quantile(rs.map(task), .25)), task_q3: r1(quantile(rs.map(task), .75)),
			overhead_ms: r1(median(rs.map(task)) - median(a.map(task))), script_overhead_ms: r1(median(rs.map(script)) - median(a.map(script))),
			layout_style_overhead_ms: r1(median(rs.map(ls)) - median(a.map(ls))), longtask_ms: r1(median(rs.map((r) => r.page_?.longtasks?.total ?? 0))), runs: rs.length,
		};
		const old = PAIRS[cond];
		if (old) {
			row.p_vs_old = r2(mwu(ROWS_OK(by(rows, page, old)).map(task), rs.map(task)));
			row.p_layout_vs_old = r2(mwu(ROWS_OK(by(rows, page, old)).map(ls), rs.map(ls)));
		}
		tmLoad.push(row);
	}
}

// ---- ブラウザ全体(/proc から読んだプロセスごとの値) ----
const KINDS = ["renderer", "extension", "browser", "gpu", "utility", "other"];
const procMetric = (field, scale) => (kind) => (row) => {
	if (!row.procs || !Object.keys(row.procs).length) return NaN;
	const values = kind ? [row.procs[kind]?.[field] ?? (kind in row.procs ? NaN : 0)] : Object.values(row.procs).map((value) => value[field]);
	return values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) / scale : NaN;
};
const procCpu = procMetric("cpu_ms", 1);
const procUss = procMetric("uss_kb", 1024);
const hasProcs = perf1.some((row) => row.procs && Object.keys(row.procs).length);
const tmBrowser = [];
if (hasProcs) for (const page of PAGES) {
	const a = ROWS_OK(by(perf1, page, "A"));
	if (!a.length) continue;
	for (const cond of CONDS) {
		const rs = ROWS_OK(by(perf1, page, cond));
		if (!rs.length) continue;
		const values = (trials, f) => trials.map(f).filter(Number.isFinite);
		const d = (f) => r1(median(values(rs, f)) - median(values(a, f)));
		const row = {...base(page, cond), cpu_overhead_ms: d(procCpu()), uss_overhead_mb: d(procUss()), runs: rs.length};
		for (const k of KINDS) {
			row[`cpu_${k}_overhead_ms`] = d(procCpu(k));
			row[`uss_${k}_overhead_mb`] = d(procUss(k));
		}
		const old = PAIRS[cond];
		if (old) {
			row.p_cpu_vs_old = r2(mwu(values(ROWS_OK(by(perf1, page, old)), procCpu()), values(rs, procCpu())));
			row.p_uss_vs_old = r2(mwu(values(ROWS_OK(by(perf1, page, old)), procUss()), values(rs, procUss())));
		}
		tmBrowser.push(row);
	}
}

// ---- 放置時 ----
const tmIdle = [];
for (const page of PAGES) for (const cond of CONDS) {
	const rs = ROWS_OK(by(idleRows, page, cond));
	if (!rs.length) continue;
	const per = (k) => median(rs.map((r) => r.idle[k] * 1000 / (r.idleMs / 1000)));
	const row = {...base(page, cond), task_ms_per_s: r2(per("TaskDuration")), script_ms_per_s: r2(per("ScriptDuration")), runs: rs.length};
	if (rs.some((r) => r.idleProcs)) {
		const procPer = (k) => median(rs.map((r) => procCpu(k)({procs: r.idleProcs}) / (r.idleMs / 1000)).filter(Number.isFinite));
		row.browser_ms_per_s = r2(procPer());
		row.extension_ms_per_s = r2(procPer("extension"));
	}
	tmIdle.push(row);
}

// ---- DOM への重複アクセス(シム) ----
const dom = [];
for (const page of PAGES) for (const cond of ALL_CONDS) {
	const r = ROWS_OK(traceRows).find((x) => x.page === page && x.cond === cond);
	if (!r?.page_?.trace) continue;
	const t = r.page_.trace;
	const owners = t.callers.map((c) => {
		const s = c.split("/")[0];
		// シムは CP Toolkit をそのまま注入するので、ソースマップとのずれはない
		return s === "CpToolkit" ? owner(c.split(" < ").filter((f) => f.startsWith("CpToolkit/main")), 0) : s;
	});
	const perEl = new Map();
	let ops = 0;
	for (const [key, n] of t.ops) {
		const [el, c, op] = key.split("|");
		ops += n;
		const kind = op.split(":")[0];
		let e = perEl.get(el);
		if (!e) perEl.set(el, e = new Map());
		const o = e.get(owners[c]) ?? {};
		o[kind] = (o[kind] || 0) + n;
		e.set(owners[c], o);
	}
	let repeated = 0;
	for (const e of perEl.values()) for (const o of e.values()) for (const n of Object.values(o)) if (n > 1) repeated += n - 1;
	const multi = [...perEl.values()].filter((e) => e.size >= 2);
	let queries = 0, qsaNodes = 0, observers = 0;
	for (const [key, v] of t.calls) {
		const api = key.split("|")[1];
		if (/^(querySelector|querySelectorAll|getElementsBy|getElementById|closest|matches)/.test(api)) queries += v.n;
		if (api === "querySelectorAll") qsaNodes += v.scanned;
		if (api === "MutationObserver.observe(subtree)") observers += v.n;
	}
	dom.push({
		...base(page, cond), elements: perEl.size, ops, shared: multi.length,
		shared_write: multi.filter((e) => [...e.values()].filter((o) => o.write).length >= 2).length,
		repeated, forced: t.forced.reduce((s, [, n]) => s + n, 0), queries, qsa_nodes: qsaNodes, observers,
	});
}

// ---- ページごとの実行本数と、導入の手間 ----
const ran = [];
for (const page of PAGES) for (const cond of ALL_CONDS) {
	if (cond === "A") continue;
	const rs = ok.filter((r) => r.page === page && r.cond === cond);
	if (!rs.length) continue;
	const n = rs.map((r) => (r.ran ?? []).length);
	ran.push({...base(page, cond), installed: conds[cond].scripts.length, expected: expectedOf(cond, page).length, ran_median: median(n), ran_min: Math.min(...n), ran_max: Math.max(...n), runs: rs.length});
}
const install = ALL_CONDS.filter((c) => c !== "A").map((c) => {
	const scripts = conds[c].scripts;
	const requires = new Set(scripts.flatMap((s) => s.require ?? []));
	return {cond: c, cond_name: COND_NAMES[c], installs: scripts.length, requires: requires.size, require_urls: [...requires]};
});

// ---- 9ページの合計(区間つき) ----
const SUM_CONDS = ["B_own", "C_own", "B_all", "C_eq", "C_default"];
const totals = {
	cpu: bootTotals(cpuRows, cpuTotal, SUM_CONDS),
	manager: bootTotals(cpuRows, cpuManager, SUM_CONDS),
	cpu_all: bootTotals(cpuRows, cpuAll, SUM_CONDS),
	mem: bootTotals(memRows, heapMb, SUM_CONDS),
	task1: bootTotals(perf1, task, SUM_CONDS),
	ls1: bootTotals(perf1, ls, SUM_CONDS),
	ls4: bootTotals(perf4, ls, SUM_CONDS),
	...(hasProcs ? {
		browser_cpu: bootTotals(perf1, procCpu(), SUM_CONDS),
		extension_cpu: bootTotals(perf1, procCpu("extension"), SUM_CONDS),
		browser_uss: bootTotals(perf1, procUss(), SUM_CONDS),
		extension_uss: bootTotals(perf1, procUss("extension"), SUM_CONDS),
	} : {}),
};
const totalsOut = [];
for (const [metric, t] of Object.entries(totals)) for (const c of SUM_CONDS) {
	const row = {metric, cond: c, cond_name: COND_NAMES[c], value: r2(t.point[c]), ci_low: r2(ci(t.samples, (e) => e[c])[0]), ci_high: r2(ci(t.samples, (e) => e[c])[1]), pages: t.pages.length};
	const old = PAIRS[c];
	if (old) {
		const [lo, hi] = ci(t.samples, ratio(old, c));
		const [dlo, dhi] = ci(t.samples, (e) => e[c] - e[old]);
		Object.assign(row, {
			diff: r2(t.point[c] - t.point[old]), diff_ci_low: r2(dlo), diff_ci_high: r2(dhi),
			change: r2(t.point[c] / t.point[old] - 1), change_ci_low: r2(lo), change_ci_high: r2(hi),
		});
	}
	totalsOut.push(row);
}
// DOM(シム)は1回ずつなので区間はない
const domSum = (c, k) => dom.filter((r) => r.cond === c).reduce((s, r) => s + r[k], 0);

// ---- 本数を変えた比較(問題文のページと9ページの合計) ----
const SWEEP = [["B_1", "C_1"], ["B_own", "C_own"], ["B_17", "C_17"], ["B_all", "C_eq"]].filter(([b]) => cpuRows.some((r) => r.cond === b));
const sweepTask = bootTotals(cpuRows, cpuTotal, SWEEP.flat(), ["task"]);
const sweepTaskMgr = bootTotals(cpuRows, cpuManager, SWEEP.flat(), ["task"]);
const sweepTaskMem = bootTotals(memRows, heapMb, SWEEP.flat(), ["task"]);
const sweepAll = bootTotals(cpuRows, cpuTotal, SWEEP.flat());
const sweepAllMgr = bootTotals(cpuRows, cpuManager, SWEEP.flat());
const sweep = SWEEP.map(([b, c]) => {
	const row = {legacy: b, toolkit: c, legacy_name: COND_NAMES[b], installs: conds[b].scripts.length};
	for (const [k, t] of [["task_cpu", sweepTask], ["task_manager", sweepTaskMgr], ["task_heap", sweepTaskMem], ["all_cpu", sweepAll], ["all_manager", sweepAllMgr]]) {
		row[`${k}_legacy`] = r2(t.point[b]);
		row[`${k}_toolkit`] = r2(t.point[c]);
		const [lo, hi] = ci(t.samples, ratio(b, c));
		const [dlo, dhi] = ci(t.samples, (e) => e[c] - e[b]);
		row[`${k}_legacy_ci_low`] = r2(ci(t.samples, (e) => e[b])[0]);
		row[`${k}_diff`] = r2(t.point[c] - t.point[b]);
		row[`${k}_diff_ci`] = [r2(dlo), r2(dhi)];
		row[`${k}_change`] = r2(t.point[c] / t.point[b] - 1);
		row[`${k}_change_ci`] = [r2(lo), r2(hi)];
	}
	row.task_ran = ran.find((r) => r.page === "task" && r.cond === b)?.ran_median ?? null;
	return row;
});

// ---- 書き出し ----
const outDir = join(RAW, "report");
mkdirSync(outDir, {recursive: true});
const tables = {
	cpu: tmCpu, cpu_breakdown: cpuBreakdown, memory: tmMem, memory_breakdown: memBreakdown, load: tmLoad, browser: tmBrowser, idle: tmIdle, dom,
	ran, install, totals: totalsOut, sweep, checks: [checks], env: [{...env, cptoolkit: VERSION, commit: source.commit}],
};
for (const [name, rows] of Object.entries(tables)) writeFileSync(join(outDir, `${name}.json`), `${JSON.stringify(rows, null, "\t")}\n`);

// ---- Markdown ----
const f1 = (v) => (v === undefined || v === null || Number.isNaN(v) ? "—" : v.toFixed(1));
const f2 = (v) => (v === undefined || v === null || Number.isNaN(v) ? "—" : v.toFixed(2));
const f0 = (v) => (v === undefined || v === null || Number.isNaN(v) ? "—" : Math.round(v).toLocaleString("en-US"));
const sgn = (v, f = f1) => (v > 0 ? "+" : "") + f(v);
const pv = (v) => (!Number.isFinite(v) ? "" : v < 0.01 ? "< 0.01" : v.toFixed(2));
const pc = (v) => (Number.isFinite(v) ? `${v > 0 ? "+" : ""}${Math.round(v * 100)}%` : "—");
const pct = (n, o) => (o ? pc(n / o - 1) : "—");
// 数値だけの列は右寄せ、それ以外は左寄せにする
const NUMERIC = /^(|—|< 0\.01|[-+]?\d)/;
const table = (head, rows) => [
	`| ${head.join(" | ")} |`,
	`|${head.map((_, i) => (i > 0 && rows.every((r) => NUMERIC.test(String(r[i] ?? ""))) ? "---:" : "---")).join("|")}|`,
	...rows.map((r) => `| ${r.join(" | ")} |`),
].join("\n");
const C4 = ["B_own", "C_own", "B_all", "C_eq"];
const cell = (rows, page, cond, k, f = f1) => f(rows.find((r) => r.page === page && r.cond === cond)?.[k]);
const tot = (metric, c) => totalsOut.find((r) => r.metric === metric && r.cond === c);
const withCi = (metric, c, f, unit) => {
	const r = tot(metric, c);
	return r ? `${f(r.value)} ${unit}(${f(r.ci_low)}〜${f(r.ci_high)})` : "—";
};
// 旧スクリプトの値が 0 に近いか負の指標(レイアウトなど)では割合に意味がないので、差を主にし、割合は旧スクリプトの値の
// 区間が 0 より大きいときだけ添える
const diffCi = (diff, lo, hi, f, unit, change, oldLow) => `${sgn(diff, f)} ${unit}(${sgn(lo, f)}〜${sgn(hi, f)})${oldLow > 0 ? `、${pc(change)}` : ""}`;
const changeCi = (metric, c, f, unit) => {
	const r = tot(metric, c);
	if (r?.diff === undefined || !Number.isFinite(r.diff)) return "—";
	return diffCi(r.diff, r.diff_ci_low, r.diff_ci_high, f, unit, r.change, tot(metric, PAIRS[c]).ci_low);
};

const sweepDiff = (r, k, f, unit) => diffCi(r[`${k}_diff`], r[`${k}_diff_ci`][0], r[`${k}_diff_ci`][1], f, unit, r[`${k}_change`], r[`${k}_legacy_ci_low`]);

const heavy = tmCpu.filter((r) => r.cond === "C_eq").map((r) => ({page: r.page, c: r.overhead_ms, b: tmCpu.find((x) => x.page === r.page && x.cond === "B_all").overhead_ms, p: r.p_vs_old}));
const better = heavy.filter((h) => h.p !== null && h.p < 0.05 && h.c < h.b).map((h) => `${PAGE_NAMES[h.page]}(${f1(h.b)} → ${f1(h.c)} ms)`);
const worse = heavy.filter((h) => h.p !== null && h.p < 0.05 && h.c > h.b).map((h) => `${PAGE_NAMES[h.page]}(${f1(h.b)} → ${f1(h.c)} ms)`);
const runsOf = (rows) => {
	const n = rows.map((r) => r.runs);
	return n.length ? `${Math.min(...n)}${Math.min(...n) === Math.max(...n) ? "" : `〜${Math.max(...n)}`}` : "—";
};
const SUMMARY_ROWS = [
	["CPU 時間(Tampermonkey 自身 + UserScript)", "cpu", f1, "ms"],
	["うち Tampermonkey 自身", "manager", f1, "ms"],
	["CPU プロファイル全体((program)・GC を含む)", "cpu_all", f1, "ms"],
	["GC 後の JS ヒープ", "mem", f2, "MB"],
	["ページ全体の処理時間(TaskDuration)", "task1", f1, "ms"],
	["レイアウトとスタイルの再計算(CPU 等倍)", "ls1", f1, "ms"],
	["レイアウトとスタイルの再計算(CPU 4倍遅く)", "ls4", f1, "ms"],
	...(hasProcs ? [
		["取得できたブラウザプロセスの CPU 時間", "browser_cpu", f1, "ms"],
		["うち拡張のプロセス(Tampermonkey のバックグラウンド)", "extension_cpu", f1, "ms"],
		["ブラウザ全体の固有メモリ(USS)", "browser_uss", f1, "MB"],
		["うち拡張のプロセス", "extension_uss", f1, "MB"],
	] : []),
];
const DOM_ROWS = [["DOM 操作", "ops"], ["同じ操作の繰り返し", "repeated"], ["複数のスクリプトや機能が触った要素", "shared"], ["DOM の検索の回数", "queries"], ["querySelectorAll が調べた要素の数", "qsa_nodes"], ["強制レイアウトの疑い", "forced"]];
const totalRuns = (rows) => runsOf(rows);

const md = `# CP Toolkit ${VERSION} の性能

統合前の UserScript 群と、CP Toolkit ${VERSION}(コミット \`${source.commit.slice(0, 7)}\`)を、実際の Tampermonkey で同じ条件で動かして比べた結果です。このファイルは \`bench/run.sh\` が生成しました。測り方と再現の手順は [計測の実行手順](https://github.com/nsubaru11/competitive-programming-tools/blob/main/userscripts/CpToolkit/bench/README.md) にあります。

| 項目 | 値 |
|---|---|
| 計測日 | ${env.date ? env.date.slice(0, 10) : "—"} |
| CP Toolkit | ${VERSION}(\`${source.commit.slice(0, 12)}\`) |
| Tampermonkey | ${env.tampermonkey ?? "—"} |
| ブラウザ | Chromium ${env.chromium ?? "—"}(headless) |
| 環境 | ${env.os ?? "—"}、${env.cpu ?? "—"}(${env.cores ?? "—"} コア) |
| 計測の回数 | Tampermonkey ${checks.runs} 回(うち、ページに当てはまるスクリプトがすべて読み込まれた回 ${checks.complete})、失敗 ${checks.failed} 回 |

## 1. 結果の要約

スクリプトなしの状態からの増分を、対象の${pageCount}ページで合計した値です。小さいほど軽いことを表します。括弧の中は 95% 区間です(各ページの回を復元抽出し直すブートストラップ、${BOOT}回)。

${table(["", ...C4.map((c) => COND_NAMES[c])], SUMMARY_ROWS.map(([name, m, f, u]) => [name, ...C4.map((c) => withCi(m, c, f, u))]))}

同じ機能の旧スクリプトとの差です(CP Toolkit − 旧スクリプト。括弧の中は 95% 区間、その後ろは旧スクリプトに対する割合)。

${table(["", `${COND_NAMES.C_own}`, `${COND_NAMES.C_eq}`], SUMMARY_ROWS.map(([name, m, f, u]) => [name, changeCi(m, "C_own", f, u), changeCi(m, "C_eq", f, u)]))}

DOM への操作はシムで1回ずつ数えた値です(対象の${pageCount}ページの合計)。

${table(["", ...C4.map((c) => COND_NAMES[c]), `変化(${COND_NAMES.C_eq})`], DOM_ROWS.map(([name, k]) => [name, ...C4.map((c) => f0(domSum(c, k))), pct(domSum("C_eq", k), domSum("B_all", k))]))}

- CPU 時間で CP Toolkit が有意に軽いページ: ${better.length ? better.join("、") : "なし"}
- CPU 時間で CP Toolkit が有意に重いページ: ${worse.length ? worse.join("、") : "なし"}

有意は、Mann-Whitney U 検定で p < 0.05 のものです。

## 2. 比べた条件

| 条件 | 中身 |
|---|---|
| スクリプトなし | Tampermonkey だけを入れた状態。増分の基準 |
| ${COND_NAMES.B_own} | 統合前の nsubaru 版の最終版 |
| ${COND_NAMES.C_own} | 1つ上の行の旧スクリプトに対応する機能だけを ON にした CP Toolkit |
| ${COND_NAMES.B_all} | nsubaru 版と、SOURCES.md で「派生」「模倣」の元になった公開スクリプト |
| ${COND_NAMES.C_eq} | 1つ上の行の旧スクリプトに対応する機能だけを ON にした CP Toolkit |
| ${COND_NAMES.C_default} | 設定を書き込まずに入れた CP Toolkit。初めて入れた人と同じ状態 |
| ${COND_NAMES.B_1}、${COND_NAMES.B_17} | 本数を変えた比較(5 節)だけに使う旧スクリプトの組 |
| ${COND_NAMES.C_1}、${COND_NAMES.C_17} | それぞれに対応する機能だけを ON にした CP Toolkit |

${COND_NAMES.C_eq}で ON にした機能は ${conds.C_eq.features.join("、")} です。旧スクリプトの版は [legacy.lock.json](../legacy.lock.json) にあります。${conds.B_all.excluded.length ? `\n\nこの版には対応する機能がないので、次の旧スクリプトは比較から外しました: ${conds.B_all.excluded.join("、")}` : ""}

計測の順番は、1巡ごとにページの順番とページの中の条件の順番を無作為にしました(乱数の種は固定)。

### 2.1 導入の手間

${table(["条件", "インストールする UserScript", "外部ライブラリの @require"], install.filter((r) => ["B_own", "C_own", "B_all", "C_eq"].includes(r.cond)).map((r) => [r.cond_name, `${r.installs}本`, `${r.requires}件`]))}

${COND_NAMES.B_all}の @require: ${install.find((r) => r.cond === "B_all").require_urls.map((u) => `\`${u.replace(/^https:\/\//, "")}\``).join("、") || "なし"}

### 2.2 ページごとに動いたスクリプトの本数

Tampermonkey での各回で、実際に読み込まれた UserScript の本数です(中央値。かっこの中は最小〜最大)。CP Toolkit はどのページでも1本です。

${table(["ページ", ...["B_own", "B_17", "B_all"].map((c) => COND_NAMES[c])], PAGES.map((p) => [PAGE_NAMES[p], ...["B_own", "B_17", "B_all"].map((c) => {
	const r = ran.find((x) => x.page === p && x.cond === c);
	return r ? `${r.ran_median}${r.ran_min === r.ran_max ? "" : `(${r.ran_min}〜${r.ran_max})`}` : "—";
})]))}

## 3. CPU 時間

読み込みから3秒後までの CPU プロファイル(100µs 間隔)から、Tampermonkey 自身と UserScript 本体の時間を足し、スクリプトなしとの差を出しました。各${runsOf(tmCpu)}回の中央値です(ms)。p 値は同じ機能の旧スクリプトとの比較です。

${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `p(${COND_NAMES.B_own}と)`, `p(${COND_NAMES.B_all}と)`], PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => cell(tmCpu, p, c, "overhead_ms")), cell(tmCpu, p, "C_own", "p_vs_old", pv), cell(tmCpu, p, "C_eq", "p_vs_old", pv)]))}

### 3.1 Tampermonkey 自身

上の表のうち、Tampermonkey 自身(スクリプトの注入、GM API の準備など)の時間の、スクリプトなしとの差です(ms)。

${table(["ページ", ...C4.map((c) => COND_NAMES[c])], [...PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => cell(tmCpu, p, c, "manager_overhead_ms"))]), [pageCount + "ページの合計", ...C4.map((c) => f1(tmCpu.filter((r) => r.cond === c).reduce((s, r) => s + r.manager_overhead_ms, 0)))]])}

### 3.2 プロファイル全体

コードの解析・コンパイルや GC は、プロファイルでは (program)・(garbage collector) に入り、どのスクリプトの分かを分けられません。それも含めた、アイドル以外のすべての時間の、スクリプトなしとの差です(ms)。ページ自体の処理も含むので、ばらつきは上の表より大きくなります。

${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `p(${COND_NAMES.B_all}と)`], PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => cell(tmCpu, p, c, "all_overhead_ms")), cell(tmCpu, p, "C_eq", "p_all_vs_old", pv)]))}

### 3.3 内訳

問題文と解説一覧で、旧スクリプトはスクリプトごと、CP Toolkit はソースマップで機能ごとに分けた時間です(ms)。「Tampermonkey 自身」はスクリプトなしとの差です。

${["task", "editorial"].map((page) => `**${PAGE_NAMES[page]}**\n\n${table([COND_NAMES.B_all, "ms", "CP Toolkit(機能)", "ms"], (() => {
	const o = cpuBreakdown.filter((r) => r.page === page && r.cond === "B_all").sort((a, b) => b.ms - a.ms);
	const n = cpuBreakdown.filter((r) => r.page === page && r.cond === "C_eq").sort((a, b) => b.ms - a.ms);
	return Array.from({length: Math.max(o.length, n.length)}, (_, i) => [o[i]?.part ?? "", o[i] ? f1(o[i].ms) : "", n[i]?.part ?? "", n[i] ? f1(n[i].ms) : ""]);
})())}`).join("\n\n")}

## 4. メモリ

読み込みの3秒後に GC を2回かけて残った JS ヒープの、スクリプトなしとの差です。各${runsOf(tmMem)}回の中央値です(MB)。

${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `p(${COND_NAMES.B_own}と)`, `p(${COND_NAMES.B_all}と)`], PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => cell(tmMem, p, c, "overhead_mb", f2)), cell(tmMem, p, "C_own", "p_vs_old", pv), cell(tmMem, p, "C_eq", "p_vs_old", pv)]))}

### 4.1 内訳(問題文)

サンプリングヒーププロファイラ(1KB 間隔)で、GC 後も残ったオブジェクトを確保したスクリプトや機能に割り当てた値です(KB)。DOM の生成などブラウザ内部の確保は含みません。

${table([COND_NAMES.B_all, "KB", "CP Toolkit(機能)", "KB"], (() => {
	const o = memBreakdown.filter((r) => r.cond === "B_all").sort((a, b) => b.kb - a.kb);
	const n = memBreakdown.filter((r) => r.cond === "C_eq").sort((a, b) => b.kb - a.kb);
	return Array.from({length: Math.max(o.length, n.length)}, (_, i) => [o[i]?.part ?? "", o[i] ? f1(o[i].kb) : "", n[i]?.part ?? "", n[i] ? f1(n[i].kb) : ""]);
})())}

## 5. 本数を変えた比較

旧スクリプトの本数を変えて、同じ機能の CP Toolkit と比べました。CPU 時間とメモリだけを測っています。1本は問題文のページで最も重い ProblemCopier、8本は旧 nsubaru 版、17本は問題文のページに当てはまる旧スクリプト、25本は旧スクリプト全体です。17本と25本の差は、入れてあるだけで問題文のページでは動かない8本の分です。

差は CP Toolkit − 旧スクリプトで、括弧の中は 95% 区間、その後ろは旧スクリプトに対する割合です(旧スクリプトの値の区間が 0 より大きいときだけ)。

**問題文のページ**(スクリプトなしからの増分)

${table(["旧スクリプト", "動いた本数", "CPU 旧", "CPU CP Toolkit", "差", "Tampermonkey 自身 旧", "同 CP Toolkit", "JS ヒープ 旧", "同 CP Toolkit", "差"], sweep.map((r) => [`${r.installs}本`, f0(r.task_ran), `${f1(r.task_cpu_legacy)} ms`, `${f1(r.task_cpu_toolkit)} ms`, sweepDiff(r, "task_cpu", f1, "ms"), `${f1(r.task_manager_legacy)} ms`, `${f1(r.task_manager_toolkit)} ms`, `${f2(r.task_heap_legacy)} MB`, `${f2(r.task_heap_toolkit)} MB`, sweepDiff(r, "task_heap", f2, "MB")]))}

**${pageCount}ページの合計**

${table(["旧スクリプト", "CPU 旧", "CPU CP Toolkit", "差", "Tampermonkey 自身 旧", "同 CP Toolkit", "差"], sweep.map((r) => [`${r.installs}本`, `${f1(r.all_cpu_legacy)} ms`, `${f1(r.all_cpu_toolkit)} ms`, sweepDiff(r, "all_cpu", f1, "ms"), `${f1(r.all_manager_legacy)} ms`, `${f1(r.all_manager_toolkit)} ms`, sweepDiff(r, "all_manager", f1, "ms")]))}

## 6. ページ全体の処理時間

CDP の \`Performance.getMetrics\` の TaskDuration(メインスレッドが使った時間)の、スクリプトなしとの差です(ms、中央値)。ページ自体の処理のばらつきが大きいので、差が出にくい指標です。

${[1, 4].map((th) => `**CPU ${th === 1 ? "等倍" : `${th}倍遅く`}**\n\n${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `p(${COND_NAMES.B_all}と)`], PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => sgn(tmLoad.find((r) => r.page === p && r.cond === c && r.throttle === th)?.overhead_ms)), pv(tmLoad.find((r) => r.page === p && r.cond === "C_eq" && r.throttle === th)?.p_vs_old)]))}`).join("\n\n")}

### 6.1 レイアウトとスタイルの再計算

同じ計測の LayoutDuration と RecalcStyleDuration の和の、スクリプトなしとの差です(ms、中央値)。ページ自体の処理によるばらつきが大きい指標です。CP Toolkit は画面の部品を足したり、ページの見た目を変えたりするので、旧スクリプトより増えることがあります。

${[1, 4].map((th) => `**CPU ${th === 1 ? "等倍" : `${th}倍遅く`}**\n\n${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `p(${COND_NAMES.B_all}と)`], [...PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => sgn(tmLoad.find((r) => r.page === p && r.cond === c && r.throttle === th)?.layout_style_overhead_ms)), pv(tmLoad.find((r) => r.page === p && r.cond === "C_eq" && r.throttle === th)?.p_layout_vs_old)]), [pageCount + "ページの合計", ...C4.map((c) => sgn(tmLoad.filter((r) => r.cond === c && r.throttle === th).reduce((s, r) => s + r.layout_style_overhead_ms, 0))), ""]])}`).join("\n\n")}

## 7. ブラウザ全体

${hasProcs ? `ページの中だけでなく、Tampermonkey のバックグラウンド処理を含むブラウザのすべてのプロセスを、Linux の \`/proc\` から測りました。CPU 時間は読み込みから3秒後までにプロセスが使った時間（プロセスの \`stat\` を使用。消えたプロセスの時間は欠測）、メモリはその時点の固有メモリ(USS: そのプロセスだけが使うページ)の合計です。どちらもスクリプトなしとの差で、ページ全体の処理時間と同じ計測(CPU 等倍、各${runsOf(tmBrowser)}回の中央値)から取りました。

**CPU 時間(ms)**

${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `うち拡張(${COND_NAMES.B_all})`, `うち拡張(${COND_NAMES.C_eq})`, `p(${COND_NAMES.B_all}と)`], PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => sgn(tmBrowser.find((r) => r.page === p && r.cond === c)?.cpu_overhead_ms)), sgn(tmBrowser.find((r) => r.page === p && r.cond === "B_all")?.cpu_extension_overhead_ms), sgn(tmBrowser.find((r) => r.page === p && r.cond === "C_eq")?.cpu_extension_overhead_ms), pv(tmBrowser.find((r) => r.page === p && r.cond === "C_eq")?.p_cpu_vs_old)]))}

**固有メモリ(USS、MB)**

${table(["ページ", ...C4.map((c) => COND_NAMES[c]), `うち拡張(${COND_NAMES.B_all})`, `うち拡張(${COND_NAMES.C_eq})`, `p(${COND_NAMES.B_all}と)`], PAGES.map((p) => [PAGE_NAMES[p], ...C4.map((c) => sgn(tmBrowser.find((r) => r.page === p && r.cond === c)?.uss_overhead_mb)), sgn(tmBrowser.find((r) => r.page === p && r.cond === "B_all")?.uss_extension_overhead_mb), sgn(tmBrowser.find((r) => r.page === p && r.cond === "C_eq")?.uss_extension_overhead_mb), pv(tmBrowser.find((r) => r.page === p && r.cond === "C_eq")?.p_uss_vs_old)]))}` : "この版の生データには、ブラウザ全体の値がありません。"}

## 8. 放置時

読み込み後に15秒放置したあいだの、1秒あたりの時間です(ms/秒、中央値)。上の表はページのメインスレッド、下の表はブラウザのすべてのプロセスの合計です。

${table(["ページ", ...CONDS.map((c) => COND_NAMES[c])], [...new Set(tmIdle.map((r) => r.page))].map((p) => [PAGE_NAMES[p], ...CONDS.map((c) => cell(tmIdle, p, c, "task_ms_per_s", f2))]))}

${tmIdle.some((r) => r.browser_ms_per_s !== undefined) ? table(["ページ", ...CONDS.map((c) => COND_NAMES[c])], [...new Set(tmIdle.map((r) => r.page))].map((p) => [PAGE_NAMES[p], ...CONDS.map((c) => cell(tmIdle, p, c, "browser_ms_per_s", f2))])) : ""}

## 9. 既定の設定の CP Toolkit

設定を書き込まずに入れた CP Toolkit(${COND_NAMES.C_default})です。旧スクリプトにない機能も既定で ON になっているものは動くので、${COND_NAMES.C_eq}とは中身が違います。スクリプトなしからの増分です。

${table(["ページ", `CPU ${COND_NAMES.C_eq}`, `CPU ${COND_NAMES.C_default}`, `JS ヒープ ${COND_NAMES.C_eq}`, `JS ヒープ ${COND_NAMES.C_default}`], [...PAGES.map((p) => [PAGE_NAMES[p], `${cell(tmCpu, p, "C_eq", "overhead_ms")} ms`, `${cell(tmCpu, p, "C_default", "overhead_ms")} ms`, `${cell(tmMem, p, "C_eq", "overhead_mb", f2)} MB`, `${cell(tmMem, p, "C_default", "overhead_mb", f2)} MB`]), [pageCount + "ページの合計", withCi("cpu", "C_eq", f1, "ms"), withCi("cpu", "C_default", f1, "ms"), withCi("mem", "C_eq", f2, "MB"), withCi("mem", "C_default", f2, "MB")]])}

## 10. DOM への重複アクセス

この節だけは、Tampermonkey の代わりの軽いシムで測りました。Tampermonkey のスクリプトはページとは別の実行環境で動くので、ページ側で DOM API を包んでも呼び出しが見えないためです。DOM への操作の回数は、どの管理ソフトで動かしても変わりません。

${table(["ページ", "条件", "触った要素", "操作", "複数が触った要素", "複数が書いた要素", "同じ操作の繰り返し", "DOM の検索", "querySelectorAll が調べた要素", "強制レイアウトの疑い"], dom.filter((r) => C4.includes(r.cond)).map((r) => [r.page_name, r.cond_name, r.elements, r.ops, r.shared, r.shared_write, r.repeated, r.queries, r.qsa_nodes, r.forced]))}

- 複数が触った要素: 2つ以上のスクリプト(CP Toolkit は機能)が取得・読み取り・書き換えした要素
- 同じ操作の繰り返し: 同じ要素に、同じスクリプトや機能が同じ種類の操作を2回目以降にした回数
- DOM の検索: querySelector、querySelectorAll、getElementsBy…、closest、matches の呼び出しの回数
- querySelectorAll が調べた要素: querySelectorAll の呼び出しごとに、検索の起点の下にあった要素の数の合計。検索の重さの目安
- 強制レイアウトの疑い: DOM を書き換えた直後に、レイアウトを要する値を読んだ回数。シムでの検出なので、レイアウトの時間そのものは 6.1 を見てください

## 11. 限界

- ページは AtCoder の公開ページ9つを計測の前に録画し、計測ではそれだけを返しました。提出一覧・順位表・提出画面はログインが要るので対象外です。提出まわりの機能(結果の平均、検索条件の保持など)は測れていません。
- Chrome 拡張(Statement Lens、comfortable-atcoder)は UserScript ではないので含めていません。
- クラウドなどの Linux 上の headless Chromium で測りました。絶対値より、条件の間の差を見てください。録画やブラウザの版が違う計測とは、値を比べられません。
- 区間はページの中の回のばらつきだけを表します。録画の取り直しやマシンの違いによる差は含みません。
- 表の数値は 同じフォルダの JSON にもあります。
`;
writeFileSync(join(outDir, "REPORT.md"), md);
console.log("書き出しました: " + outDir);
