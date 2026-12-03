import {execFileSync} from "node:child_process";
import {copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {join} from "node:path";

const [src, commit, out, ...flags] = process.argv.slice(2);
const userscripts = join(src, "userscripts");
const cpt = join(userscripts, "CpToolkit");
const version = JSON.parse(readFileSync(join(cpt, "meta.json"), "utf8")).version;
mkdirSync(out, {recursive: true});

const run = (cmd, args, cwd) => execFileSync(cmd, args, {cwd, stdio: "inherit"});
const bundle = "CpToolkit.user.js";
if (flags.includes("--analysis")) {
	const build = readFileSync(join(userscripts, "build.ts"), "utf8");
	const minify = /(^\s*minify: false,)/m;
	const format = /^\s*await formatUserscriptOutput\(outfile, banner, await loadNotices\(name\)\);/m;
	const dist = /join\(root, "dist"(?=,|\))/g;
	if (!minify.test(build) || !format.test(build) || [...build.matchAll(dist)].length !== 2) {
		throw new Error("解析用ビルドの出力先を特定できません。userscripts/build.ts を確認してください");
	}
	// 元のビルドと同じディレクトリに入口だけを置き、出力先は計測ディレクトリにする。
	const scratch = mkdtempSync(join(out, "analysis-"));
	const temporary = join(userscripts, "build-bench-" + scratch.split(/[\\/]/).at(-1) + ".ts");
	try {
		writeFileSync(temporary, build
			.replace(minify, '$1\n\t\tsourcemap: "external",')
			.replace(format, "")
			.replace(dist, () => 'join(' + JSON.stringify(scratch)));
		run("bun", ["install", "--frozen-lockfile"], src);
		run("bun", ["run", "data:types"], userscripts);
		run("bun", [temporary, "CpToolkit"], userscripts);
		copyFileSync(join(scratch, bundle), join(out, "CpToolkit.analysis.user.js"));
		copyFileSync(join(scratch, bundle + ".map"), join(out, "CpToolkit.analysis.user.js.map"));
	} finally {
		rmSync(temporary, {force: true});
		rmSync(scratch, {recursive: true, force: true});
	}
}
const committed = execFileSync("git", ["-C", src, "show", commit + ":userscripts/CpToolkit/dist/" + bundle], {maxBuffer: 10 * 1024 * 1024});
writeFileSync(join(out, bundle), committed);

if (flags.includes("--legacy")) {
	const registry = readFileSync(join(cpt, "src", "app", "registry.ts"), "utf8");
	const dirs = [...registry.matchAll(/from "@features\/([^/"]+)\/index"/g)].map((m) => m[1]).filter((dir) => dir !== "settings-panel");
	const features = dirs.map((dir) => {
		const index = readFileSync(join(cpt, "src", "features", dir, "index.ts"), "utf8");
		const match = /\bid: "([^"]+)"/.exec(index);
		if (!match) throw new Error("機能の ID がありません: " + dir);
		return match[1];
	});
	writeFileSync(join(out, "features.json"), JSON.stringify(features, null, "\t"));
}
writeFileSync(join(out, "source.json"), JSON.stringify({version, commit}, null, "\t"));
console.log("CP Toolkit " + version + " (" + commit.slice(0, 7) + ")");
