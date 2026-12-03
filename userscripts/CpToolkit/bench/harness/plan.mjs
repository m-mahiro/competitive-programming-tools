import {PAGES} from "./pages.mjs";

const modes = (count) => [{mode: "cpu", n: count, throttle: 1}, {mode: "memory", n: count, throttle: 1}];
const publication = ["A", "B_all", "C_eq"];
const publicationPages = Object.keys(PAGES).filter((page) => page !== "horizon");
const all = [...publication, "B_own", "C_own", "C_default"];
export function makePlan(profile, selectedPages, repeats) {
	const profiles = {
		quick: {pages: ["task"], conds: ["A", "C_default"], steps: modes(1), trace: false},
		regression: {pages: ["top", "task"], conds: ["A", "C_before", "C_default"], steps: modes(repeats ?? 9), trace: false},
		publication: {pages: publicationPages, conds: publication, steps: modes(repeats ?? 20), trace: false},
		full: {pages: publicationPages, conds: all, extraConds: ["B_1", "C_1", "B_17", "C_17"],
			steps: [...modes(repeats ?? 20), {mode: "perf", n: repeats ?? 20, throttle: 1},
				{mode: "perf", n: repeats ?? 20, throttle: 4}, {mode: "idle", n: repeats ?? 20, throttle: 1}], trace: true},
	};
	const selected = profiles[profile];
	if (!selected) throw new Error(`未知の計測プロファイル: ${profile}`);
	const pages = selectedPages ?? selected.pages;
	if (!pages.length || new Set(pages).size !== pages.length || pages.some((page) => !Object.hasOwn(PAGES, page))) {
		throw new Error("不明または重複するページが指定されました");
	}
	return selected.steps.map(({mode, n, throttle}) => ({
		mode, n, throttle,
		pages: mode === "idle" ? pages.filter((page) => ["top", "contest", "task", "user"].includes(page)) : pages,
		conds: [...selected.conds, ...(["cpu", "memory"].includes(mode) ? selected.extraConds ?? [] : [])],
	})).filter((step) => step.pages.length);
}

export const trialKey = ({cond, page, iteration}) => `${cond}/${page}/${iteration}`;
export function missingTrials(step, rows, validate = () => true) {
	const expected = new Set(step.pages.flatMap((page) => step.conds.flatMap((cond) =>
		Array.from({length: step.n}, (_, iteration) => trialKey({page, cond, iteration})))));
	const seen = new Set();
	for (const row of rows) {
		const key = trialKey(row);
		if (seen.has(key)) throw new Error(`重複する試行: ${key}`);
		if (!expected.has(key)) throw new Error(`予定外の試行: ${key}`);
		seen.add(key);
		if (!row.failed && validate(row)) expected.delete(key);
	}
	return [...expected];
}

export const filename = ({mode, throttle}) => `tm-${mode}-x${throttle}.jsonl`;
