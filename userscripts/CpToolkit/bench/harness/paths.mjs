import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const BENCH = fileURLToPath(new URL("../", import.meta.url));
export const WORK = resolve(process.env.BENCH_WORK || join(BENCH, ".work"));
export const SCRIPTS = join(WORK, "scripts");
export const FIXTURES = process.env.BENCH_FIXTURES || join(WORK, "fixtures");

export function toolkitDir(version = process.env.BENCH_VERSION) {
	if (!version) throw new Error("計測する CP Toolkit の版が指定されていません");
	return version === "before" && process.env.BENCH_BEFORE_DIR
		? process.env.BENCH_BEFORE_DIR
		: process.env.BENCH_TOOLKIT_DIR || join(WORK, "toolkit", version);
}

export function resultsDir(version = process.env.BENCH_VERSION) {
	if (!version) throw new Error("計測する CP Toolkit の版が指定されていません");
	return join(WORK, "results", version);
}
