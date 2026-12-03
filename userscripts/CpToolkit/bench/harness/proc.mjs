import {execFileSync} from "node:child_process";
import {readdirSync, readFileSync} from "node:fs";

export function readProc(pid, name) {
	try {
		return readFileSync("/proc/" + pid + "/" + name, "utf8");
	} catch {
		return null;
	}
}
const clock = process.platform === "linux" ? Number(execFileSync("getconf", ["CLK_TCK"], {encoding: "utf8"})) : NaN;
export const PROC_OK = Number.isFinite(clock) && clock > 0 && readProc("self", "stat") !== null;
export function parseStat(stat) {
	const fields = stat.slice(stat.lastIndexOf(")") + 2).trim().split(/\s+/);
	return {ppid: Number(fields[1]), ticks: Number(fields[11]) + Number(fields[12]), start: Number(fields[19])};
}
function processList() {
	return readdirSync("/proc").filter((pid) => /^\d+$/.test(pid)).flatMap((pid) => {
		const stat = readProc(pid, "stat");
		return stat ? [{pid: Number(pid), ...parseStat(stat)}] : [];
	});
}
export const childrenOf = (pid) => processList().filter((p) => p.ppid === pid).map((p) => p.pid);
export function kindOf(pid) {
	const args = (readProc(pid, "cmdline") ?? "").split(/[\0 ]/);
	const type = args.find((arg) => arg.startsWith("--type="))?.slice(7);
	if (!type) return "browser";
	if (type === "renderer") return args.includes("--extension-process") ? "extension" : "renderer";
	return type === "gpu-process" ? "gpu" : type === "utility" ? "utility" : "other";
}
export function snapshot(browserPid) {
	if (!browserPid || !PROC_OK) return null;
	const processes = processList();
	const root = processes.find((process) => process.pid === browserPid);
	if (!root) return null;
	const tree = [root];
	for (let i = 0; i < tree.length; i++) tree.push(...processes.filter((process) => process.ppid === tree[i].pid));
	return tree.map((proc) => {
		const smaps = readProc(proc.pid, "smaps_rollup");
		const kb = (name) => Number(new RegExp("^" + name + ":\\s+(\\d+)", "m").exec(smaps)?.[1] ?? NaN);
		return {...proc, kind: kindOf(proc.pid), uss: smaps ? kb("Private_Clean") + kb("Private_Dirty") : null};
	});
}
export function diffSnapshots(before, after, hz = clock) {
	if (!before || !after) return null;
	const key = (process) => process.pid + ":" + process.start;
	const first = new Map(before.map((process) => [key(process), process]));
	const surviving = new Set(after.map(key));
	const buckets = {};
	const bucket = (kind) => (buckets[kind] ??= {cpu_ms: 0, uss_kb: 0, n: 0});
	for (const proc of after) {
		const target = bucket(proc.kind);
		const previous = first.get(key(proc));
		if (target.cpu_ms !== null) target.cpu_ms += (proc.ticks - (previous?.ticks ?? 0)) * 1000 / hz;
		target.uss_kb = target.uss_kb === null || !Number.isFinite(proc.uss) ? null : target.uss_kb + proc.uss;
		target.n++;
	}
	// 終了済みプロセスの最後の CPU 使用量は /proc から回収できない。
	for (const proc of before) if (!surviving.has(key(proc))) bucket(proc.kind).cpu_ms = null;
	return buckets;
}
