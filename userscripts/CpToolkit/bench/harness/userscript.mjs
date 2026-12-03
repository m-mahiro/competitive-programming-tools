// UserScript のメタデータを読み、ページの URL に当てはまるかを判定する。
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {basename, join} from "node:path";
import {SCRIPTS} from "./paths.mjs";

export function parseUserscript(path) {
	const code = readFileSync(path, "utf8");
	const header = /\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/.exec(code);
	if (!header) throw new Error(`no UserScript header: ${path}`);
	const meta = {match: [], include: [], exclude: [], require: [], grant: [], "run-at": "document-idle"};
	for (const line of header[1].split("\n")) {
		const m = /^\s*\/\/\s*@(\S+)\s*(.*?)\s*$/.exec(line);
		if (!m) continue;
		const [, key, value] = m;
		if (Array.isArray(meta[key])) meta[key].push(value);
		else meta[key] = value;
	}
	return {
		id: basename(path).replace(/\.user\.js$/, ""),
		name: meta.name,
		version: meta.version ?? "0",
		runAt: meta["run-at"] || "document-idle",
		match: meta.match,
		include: meta.include,
		exclude: meta.exclude,
		require: meta.require,
		grant: meta.grant,
		code,
	};
}

/** @match / @include の glob を正規表現にする。Tampermonkey と同じく `*` は任意の文字列。 */
function globToRegExp(glob) {
	let pattern = glob.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
	pattern = pattern.replace(/^\.\*:\/\//, "https?://");
	return new RegExp(`^${pattern}$`);
}

export function matchesUrl(script, url) {
	const urlNoHash = url.split("#")[0];
	const patterns = [...script.match, ...script.include].map(globToRegExp);
	const excludes = script.exclude.map(globToRegExp);
	return patterns.some((re) => re.test(urlNoHash)) && !excludes.some((re) => re.test(urlNoHash));
}

const REQUIRE_DIR = join(SCRIPTS, "requires");

const lock = JSON.parse(readFileSync(new URL("../legacy.lock.json", import.meta.url), "utf8"));

export function loadRequire(url) {
	const entry = lock.requires.find((r) => r.url === url);
	if (!entry) throw new Error("@require がロックにありません: " + url);
	const bytes = readFileSync(join(REQUIRE_DIR, entry.file));
	if (createHash("sha256").update(bytes).digest("hex") !== entry.sha256) {
		throw new Error("@require の SHA-256 が一致しません: " + url);
	}
	return bytes.toString("utf8");
}
