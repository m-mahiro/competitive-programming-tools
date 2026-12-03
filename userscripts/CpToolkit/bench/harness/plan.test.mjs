import assert from "node:assert/strict";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test} from "node:test";
import {makePlan, missingTrials} from "./plan.mjs";
import {diffSnapshots} from "./proc.mjs";
import {hasCompleteTrace, readValidatedRun} from "./result.mjs";

test("短い確認と前後比較の条件を絞る", () => {
	assert.deepEqual(makePlan("quick")[0].conds, ["A", "C_default"]);
	assert.deepEqual(makePlan("regression", ["horizon"], 2)[0], {
		mode: "cpu", n: 2, throttle: 1, pages: ["horizon"], conds: ["A", "C_before", "C_default"],
	});
	assert.equal(makePlan("publication")[0].pages.length, 9);
	assert.throws(() => makePlan("quick", ["invalid"]), /ページ/);
});

test("空・欠落・失敗・重複した試行を検出する", () => {
	const step = makePlan("quick")[0];
	const a = {cond: "A", page: "task", iteration: 0};
	const b = {...a, cond: "C_default"};
	assert.equal(missingTrials(step, []).length, 2);
	assert.deepEqual(missingTrials(step, [a, {...b, failed: "timeout"}]), ["C_default/task/0"]);
	assert.deepEqual(missingTrials(step, [a, b]), []);
	assert.throws(() => missingTrials(step, [a, a, b]), /重複/);
});

test("CP Toolkit のマーカーが無い試行と欠落したファイルを集計しない", () => {
	const root = mkdtempSync(join(tmpdir(), "cpt-bench-test-"));
	try {
		const identity = {steps: [makePlan("quick")[0]]};
		const conditions = {A: {scripts: []}, C_default: {scripts: [{id: "CpToolkit", version: "3.4.0", match: ["https://atcoder.jp/*"], include: [], exclude: []}]}};
		const file = join(root, "tm-cpu-x1.jsonl");
		const a = {mode: "tm-cpu", page: "task", cond: "A", iteration: 0, throttle: 1, byBucket: {}, ran: []};
		const b = {...a, cond: "C_default", ran: ["CpToolkit"]};
		assert.throws(() => readValidatedRun(root, identity, conditions), /未完了/);
		const write = (row) => writeFileSync(file, [a, row].map((r) => JSON.stringify(r)).join("\n"));
		write(b);
		assert.throws(() => readValidatedRun(root, identity, conditions), /C_default/);
		write({...b, page_: {marker: "3.4.0"}});
		assert.equal(readValidatedRun(root, identity, conditions)[0].rows.length, 2);
	} finally {
		rmSync(root, {recursive: true, force: true});
	}
});

test("終了したプロセス分と採取不能を欠測にする", () => {
	const renderer = {pid: 1, start: 10, kind: "renderer", ticks: 100, uss: 20};
	const gpu = {pid: 2, start: 5, kind: "gpu", ticks: 20, uss: 10};
	assert.equal(diffSnapshots(null, [], 100), null);
	const result = diffSnapshots([renderer, gpu], [{...renderer, ticks: 110, uss: null}], 100);
	assert.equal(result.renderer.cpu_ms, 100);
	assert.equal(result.renderer.uss_kb, null);
	assert.equal(result.gpu.cpu_ms, null);
});

test("途中まで書いた DOM 計測は再実行の対象になる", () => {
	const root = mkdtempSync(join(tmpdir(), "cpt-trace-test-"));
	try {
		const path = join(root, "trace.jsonl");
		const identity = {steps: [{pages: ["task"], conds: ["A", "C_default"]}]};
		const row = {cond: "A", page: "task", iteration: 0, page_: {trace: {}}};
		assert.equal(hasCompleteTrace(path, identity), false);
		writeFileSync(path, JSON.stringify(row) + "\n{");
		assert.equal(hasCompleteTrace(path, identity), false);
		writeFileSync(path, JSON.stringify(row));
		assert.equal(hasCompleteTrace(path, identity), false);
		writeFileSync(path, [row, {...row, cond: "C_default"}].map((value) => JSON.stringify(value)).join("\n"));
		assert.equal(hasCompleteTrace(path, identity), true);
	} finally {
		rmSync(root, {recursive: true, force: true});
	}
});
