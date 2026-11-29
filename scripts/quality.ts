// 追加のパッケージなしで測れる品質の指標をまとめて出し、記録した基準値と比べる。
// bun run quality          計測して基準値と比べる
// bun run quality --check  悪化があれば終了コード 1
// bun run quality --update 今の値を基準値にする
import {readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {parseArgs} from "node:util";

const ROOT = join(import.meta.dir, "..");
const BASELINE = join(import.meta.dir, "quality-baseline.json");
const RANDOM_RUNS = 5;
/** 網羅率はこの値(ポイント)より大きく下がったら、配布物はこの割合より大きく増えたら知らせる。 */
const COVERAGE_TOLERANCE = 1;
const SIZE_TOLERANCE = 0.05;
const STRICT_FLAGS = ["noUncheckedIndexedAccess", "exactOptionalPropertyTypes"];

type Metrics = {
	platform: string;
	userscriptLines: number;
	runnerLines: number;
	runnerSkipped: number;
	/** ランダムな順で一度でも失敗したテスト。 */
	flakyTests: string[];
	strictErrors: Record<string, number>;
	distBytes: number;
	distByArea: Record<string, number>;
	vulnerabilities: number;
};

function run(cwd: string, ...command: string[]): {code: number; output: string} {
	const result = Bun.spawnSync(command, {cwd: join(ROOT, cwd), stdout: "pipe", stderr: "pipe"});
	return {code: result.exitCode, output: `${result.stdout.toString()}\n${result.stderr.toString()}`};
}

/** 計測できていないのに 0 や空として扱わないよう、結果が読めなければ止める。 */
function required(match: RegExpExecArray | null, what: string, output: string): string {
	if (match?.[1] === undefined) throw new Error(`${what} could not be measured:\n${output.slice(-2000)}`);
	return match[1];
}

function coverage(cwd: string, tests: string) {
	const {code, output} = run(cwd, "bun", "test", tests, "--coverage", "--coverage-reporter=text");
	if (code !== 0) throw new Error(`tests failed in ${cwd}:\n${output.slice(-3000)}`);
	return {
		lines: Number(required(/^All files\s*\|\s*[\d.]+\s*\|\s*([\d.]+)/m.exec(output), `coverage of ${cwd}`, output)),
		skipped: Number(/^\s*(\d+) skip$/m.exec(output)?.[1] ?? 0),
	};
}

function flakyTests(): string[] {
	const failed = new Set<string>();
	for (let i = 0; i < RANDOM_RUNS; i++) {
		const {output} = run("userscripts", "bun", "test", "CpToolkit/tests", "--randomize");
		required(/^\s*(\d+) pass$/m.exec(output), "random order run", output);
		for (const [, name = ""] of output.matchAll(/^\(fail\) (.+?)(?: \[[\d.]+ms\])?$/gm)) failed.add(name);
	}
	return [...failed].sort();
}

function strictErrors(): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const workspace of ["shared", "local-runner"]) {
		for (const flag of STRICT_FLAGS) {
			const {code, output} = run(workspace, "bun", "run", "typecheck", `--${flag}`);
			const count = output.match(/error TS\d+/g)?.length ?? 0;
			if (code !== 0 && count === 0) throw new Error(`tsc did not run in ${workspace}:\n${output}`);
			counts[`${workspace} ${flag}`] = count;
		}
	}
	return counts;
}

/** 配布物を、バンドラーが付けるモジュール名のコメントで区切って、置き場所ごとに数える。 */
function distSize() {
	const text = readFileSync(join(ROOT, "userscripts/CpToolkit/dist/CpToolkit.user.js"), "utf8");
	const byArea: Record<string, number> = {};
	let area = "header";
	for (const line of text.split("\n")) {
		const name = /^\s*\/\/ ((?:CpToolkit|\.\.)\/\S+)$/.exec(line)?.[1];
		if (name) {
			area = name.endsWith(".css") ? "css"
				: name.includes("node_modules") ? "libraries"
				: name.includes("/data/") ? "data"
				: /CpToolkit\/src\/(\w+)/.exec(name)?.[1] ?? "shared";
		}
		byArea[area] = (byArea[area] ?? 0) + Buffer.byteLength(line) + 1;
	}
	return {bytes: Buffer.byteLength(text), byArea};
}

function vulnerabilities(): number {
	const {output} = run(".", "bun", "audit");
	if (/No vulnerabilities found/.test(output)) return 0;
	return Number(required(/(\d+) vulnerabilit/.exec(output), "bun audit", output));
}

function measure(): Metrics {
	const generated = run("userscripts", "bun", "run", "data:types");
	if (generated.code !== 0) throw new Error(generated.output);
	const userscripts = coverage("userscripts", "CpToolkit/tests");
	const runner = coverage("local-runner", "src");
	const dist = distSize();
	return {
		platform: process.platform,
		userscriptLines: userscripts.lines,
		runnerLines: runner.lines,
		runnerSkipped: runner.skipped,
		flakyTests: flakyTests(),
		strictErrors: strictErrors(),
		distBytes: dist.bytes,
		distByArea: dist.byArea,
		vulnerabilities: vulnerabilities(),
	};
}

function compare(now: Metrics, base: Metrics): Array<[string, string, string, boolean]> {
	const rows: Array<[string, string, string, boolean]> = [];
	// 実行できないテストが OS で違うので、網羅率は同じ OS の基準値とだけ比べる
	const comparable = now.platform === base.platform;
	for (const [label, key] of [["UserScript の行の網羅率(%)", "userscriptLines"], ["Local Runner の行の網羅率(%)", "runnerLines"]] as const) {
		rows.push([label, String(now[key]), String(base[key]), comparable && now[key] < base[key] - COVERAGE_TOLERANCE]);
	}
	const newFlaky = now.flakyTests.filter((name) => !base.flakyTests.includes(name));
	rows.push(["ランダムな順で失敗したテスト", now.flakyTests.join("、") || "なし", base.flakyTests.join("、") || "なし", newFlaky.length > 0]);
	for (const [key, count] of Object.entries(now.strictErrors)) {
		const before = base.strictErrors[key] ?? 0;
		rows.push([key, String(count), String(before), count > before]);
	}
	rows.push(["配布物(バイト)", String(now.distBytes), String(base.distBytes), now.distBytes > base.distBytes * (1 + SIZE_TOLERANCE)]);
	rows.push(["依存の脆弱性", String(now.vulnerabilities), String(base.vulnerabilities), now.vulnerabilities > base.vulnerabilities]);
	return rows;
}

const {values} = parseArgs({options: {check: {type: "boolean"}, update: {type: "boolean"}}});
const now = measure();
if (values.update) {
	writeFileSync(BASELINE, `${JSON.stringify(now, null, "\t")}\n`);
	console.log(`updated ${BASELINE}`);
}
const rows = compare(now, JSON.parse(readFileSync(BASELINE, "utf8")) as Metrics);
console.log("| 指標 | 今 | 基準値 | 判定 |\n|---|---|---|---|");
for (const [label, current, before, worse] of rows) console.log(`| ${label} | ${current} | ${before} | ${worse ? "悪化" : ""} |`);
console.log(`\n配布物の内訳(KB): ${Object.entries(now.distByArea).sort((a, b) => b[1] - a[1]).map(([name, size]) => `${name} ${(size / 1024).toFixed(0)}`).join("、")}`);
console.log(`Local Runner で実行されなかったテスト: ${now.runnerSkipped}件(${now.platform})`);
if (values.check && rows.some(([, , , worse]) => worse)) process.exit(1);
