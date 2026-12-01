// AI が読む文書と手順書が、実在しないファイルやコマンドを指していないかを確かめる。
// bun run check:docs                       このリポジトリを検査する
// bun scripts/check-docs.ts <フォルダ>     別のリポジトリを検査する
// 入れ子のリポジトリ（submodule）は、それぞれのリポジトリで検査するので対象にしない。
// 検査する内容:
//   1. 相対リンクの先が実在し、リポジトリの外を指していない（見出しへのリンクは警告だけ）。
//      README.md も対象。tools 自身の GitHub 上の URL（配布物の README が使う）も、ローカルのファイルとして確かめる
//   2. `bun run <スクリプト>` と `bun run --cwd <フォルダ> <スクリプト>` のスクリプトが package.json にある
//   3. AGENTS.md が長すぎない（既定は 80 行。--max-agents-lines で変える）
//   4. workflow の setup-bun が入れる Bun が、package.json の packageManager（bun@<バージョン>）と同じ。
//      bun-version を省く（packageManager を読ませる）のが標準。書いてあれば、packageManager と同じ値であること
// 問題があれば終了コード 1。
import {existsSync, readdirSync, readFileSync, statSync} from "node:fs";
import {basename, dirname, join, relative, resolve, sep} from "node:path";
import {parseArgs} from "node:util";

const IGNORED_DIRECTORIES = new Set([
	".git",
	".idea",
	".ide",
	".tsbuild",
	".venv",
	"node_modules",
	"dist",
	"dist-dev",
	"out",
	"build",
	"atcoder",
	"aoj",
	"codeforces",
	"icpc",
	"paiza",
]);
/** 置き場所に関わらず検査するファイル名。 */
const NAMED_FILES = new Set(["AGENTS.md", "CLAUDE.md", "DEVELOPMENT.md", "SKILL.md", "README.md", "README.en.md"]);
/** この名前のフォルダの下にある Markdown は、すべて検査する。 */
const DOCUMENT_DIRECTORIES = new Set(["docs", ".claude"]);
const DEFAULT_MAX_AGENTS_LINES = 80;
/**
 * 配布物へ別の場所にコピーされる文書。相対リンクは、コピー先の位置を基準にして確かめる。
 * キーはリポジトリのルートからのパス、値はコピー先のルートに当たるフォルダ（ルートからの相対パス）。
 * local-runner/release/README.md は、配布物の最上位に README.md としてコピーされ、LICENSE が隣に置かれる（local-runner/scripts/package.ts）。
 */
const RELOCATED_DOCUMENTS = new Map<string, string>([["local-runner/release/README.md", "."]]);
/** tools の GitHub 上の URL。相対リンクが使えない文書（配布物の README など）が使うので、ローカルのファイルとして確かめる。 */
const SELF_URL_PREFIXES = [
	"https://github.com/nsubaru11/competitive-programming-tools/blob/main/",
	"https://raw.githubusercontent.com/nsubaru11/competitive-programming-tools/main/",
];

type Problem = {file: string; line: number; message: string; warning: boolean};

function collectDocuments(root: string): string[] {
	const files: string[] = [];
	const visit = (directory: string, inDocuments: boolean): void => {
		for (const entry of readdirSync(directory, {withFileTypes: true})) {
			const path = join(directory, entry.name);
			if (entry.isDirectory()) {
				if (IGNORED_DIRECTORIES.has(entry.name) || entry.name.startsWith("cmake-build-")) continue;
				// 作者の手元だけにあるファイルは、共有されないので検査しない
				if (path === join(root, ".claude", "local")) continue;
				// 入れ子のリポジトリは、そのリポジトリの中で検査する
				if (path !== root && existsSync(join(path, ".git"))) continue;
				visit(path, inDocuments || DOCUMENT_DIRECTORIES.has(entry.name));
			} else if (entry.name.endsWith(".md") && (inDocuments || NAMED_FILES.has(entry.name))) {
				files.push(path);
			}
		}
	};
	visit(root, false);
	return files.sort();
}

/** `package.json` の scripts の名前の一覧。読めなければ undefined。 */
function readScripts(directory: string): Set<string> | undefined {
	const path = join(directory, "package.json");
	if (!existsSync(path)) return undefined;
	try {
		const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
		const scripts = (parsed as {scripts?: Record<string, unknown>}).scripts;
		return new Set(Object.keys(scripts ?? {}));
	} catch {
		return undefined;
	}
}

/** ルートと、その下の 3 階層までの package.json にあるスクリプトの名前をまとめる。 */
function collectWorkspaceScripts(root: string): Set<string> {
	const names = new Set<string>();
	const visit = (directory: string, depth: number): void => {
		for (const name of readScripts(directory) ?? []) names.add(name);
		if (depth >= 3) return;
		for (const entry of readdirSync(directory, {withFileTypes: true})) {
			if (!entry.isDirectory() || IGNORED_DIRECTORIES.has(entry.name)) continue;
			const path = join(directory, entry.name);
			if (existsSync(join(path, ".git"))) continue;
			visit(path, depth + 1);
		}
	};
	visit(root, 0);
	return names;
}

/** 見出しの GitHub 上のアンカー名の一覧（小文字、記号を除き、空白を `-` にする）。 */
function headingAnchors(markdown: string): Set<string> {
	const anchors = new Set<string>();
	let fenced = false;
	for (const line of markdown.split("\n")) {
		if (/^\s*(```|~~~)/.test(line)) {
			fenced = !fenced;
			continue;
		}
		if (fenced) continue;
		const text = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line)?.[1];
		if (text === undefined) continue;
		const plain = text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/`/g, "");
		anchors.add(
			plain
				.toLowerCase()
				.replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, "")
				.replace(/ /g, "-"),
		);
	}
	return anchors;
}

function decode(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

function isInside(root: string, path: string): boolean {
	const difference = relative(root, path);
	return difference === "" || (!difference.startsWith("..") && !difference.startsWith(sep) && !/^[A-Za-z]:/.test(difference));
}

/** 検査する先が tools のときだけ、tools 自身の GitHub 上の URL を返す。 */
function selfUrlPrefixes(root: string): string[] {
	try {
		const parsed: unknown = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
		return (parsed as {name?: string}).name === "competitive-programming-tools" ? SELF_URL_PREFIXES : [];
	} catch {
		return [];
	}
}

function checkDocument(
	root: string,
	file: string,
	maxAgentsLines: number,
	workspaceScripts: Set<string>,
	selfPrefixes: string[],
	problems: Problem[],
) {
	const relativeFile = relative(root, file).split(sep).join("/");
	const relocated = RELOCATED_DOCUMENTS.get(relativeFile);
	const baseDirectory = relocated === undefined ? dirname(file) : resolve(root, relocated);
	const text = readFileSync(file, "utf8");
	const lines = text.split("\n");
	const add = (line: number, message: string, warning = false): void => {
		problems.push({file: relativeFile, line, message, warning});
	};

	if (basename(file) === "AGENTS.md" && lines.length > maxAgentsLines) {
		add(1, `AGENTS.md が ${lines.length} 行ある。${maxAgentsLines} 行以内にし、詳細は別の文書へ移す。`);
	}

	let fenced = false;
	const anchorCache = new Map<string, Set<string>>();
	lines.forEach((rawLine, index) => {
		const lineNumber = index + 1;
		if (/^\s*(```|~~~)/.test(rawLine)) {
			fenced = !fenced;
		}
		// コマンドは、コードの中でも本文の中でも確かめる
		for (const match of rawLine.matchAll(/\bbun run(?: --cwd (\S+))? ([A-Za-z][\w:.-]*)/g)) {
			const cwd = match[1];
			const script = match[2];
			if (script === undefined || /\.(ts|js|mjs|cjs)$/.test(script)) continue;
			if (cwd !== undefined) {
				if (/[<>…]/.test(cwd)) continue;
				const directory = resolve(root, cwd.replace(/^`|`$/g, ""));
				const scripts = readScripts(directory);
				if (scripts === undefined) {
					if (workspaceScripts.size > 0) add(lineNumber, `\`--cwd ${cwd}\` に package.json が無い。`);
				} else if (!scripts.has(script)) {
					add(lineNumber, `\`${cwd}\` の package.json に \`${script}\` というスクリプトが無い。`);
				}
			} else if (workspaceScripts.size > 0 && !workspaceScripts.has(script)) {
				add(lineNumber, `\`bun run ${script}\` のスクリプトが、どの package.json にも無い。`);
			}
		}
		if (fenced) return;
		// リンクは、コードスパンを除いた本文から探す
		const prose = rawLine.replace(/`[^`]*`/g, (span) => " ".repeat(span.length));
		for (const match of prose.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
			const target = match[1];
			if (target === undefined) continue;
			const self = selfPrefixes.find((prefix) => target.startsWith(prefix));
			if (self === undefined && /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
			const [pathPart = "", fragment] = (self === undefined ? target : target.slice(self.length)).split("#", 2);
			const cleanPath = decode(pathPart.split("?")[0] ?? "");
			if (cleanPath === "") {
				if (self === undefined && fragment !== undefined && !headingAnchors(text).has(decode(fragment).toLowerCase())) {
					add(lineNumber, `この文書に、見出し「#${fragment}」が無い。`, true);
				}
				continue;
			}
			if (cleanPath.startsWith("/")) continue;
			const resolved = self === undefined ? resolve(baseDirectory, cleanPath) : resolve(root, cleanPath);
			if (!isInside(root, resolved)) {
				add(lineNumber, `リンク「${target}」がリポジトリの外を指している。このリポジトリだけを clone しても成り立つように書く。`);
				continue;
			}
			if (!existsSync(resolved)) {
				add(lineNumber, `リンク先「${target}」が存在しない。`);
				continue;
			}
			if (fragment !== undefined && resolved.endsWith(".md") && statSync(resolved).isFile()) {
				let anchors = anchorCache.get(resolved);
				if (anchors === undefined) {
					anchors = headingAnchors(readFileSync(resolved, "utf8"));
					anchorCache.set(resolved, anchors);
				}
				if (!anchors.has(decode(fragment).toLowerCase())) {
					add(lineNumber, `リンク先に、見出し「#${fragment}」が無い。`, true);
				}
			}
		}
	});
}

/**
 * workflow の `oven-sh/setup-bun` が入れる Bun のバージョンが、package.json の packageManager（`bun@x.y.z`）と同じかを確かめる。
 * `bun-version` を省くと、setup-bun は packageManager を読む。省いたのに packageManager が無いと、最新の Bun が入る。
 */
function checkBunVersion(root: string, problems: Problem[]): void {
	const packagePath = join(root, "package.json");
	const workflowDirectory = join(root, ".github", "workflows");
	if (!existsSync(packagePath) || !existsSync(workflowDirectory)) return;
	let pinned: string | undefined;
	try {
		const parsed: unknown = JSON.parse(readFileSync(packagePath, "utf8"));
		pinned = /^bun@(.+)$/.exec((parsed as {packageManager?: string}).packageManager ?? "")?.[1];
	} catch {
		return;
	}
	for (const name of readdirSync(workflowDirectory).sort()) {
		if (!/\.ya?ml$/.test(name)) continue;
		const file = `.github/workflows/${name}`;
		const lines = readFileSync(join(workflowDirectory, name), "utf8").split("\n");
		lines.forEach((line, index) => {
			if (!/^\s*(?:-\s+)?uses:\s*oven-sh\/setup-bun@/.test(line)) return;
			// このステップに含まれる行は、`uses:` と同じ桁か、それより深い桁にある。
			const column = line.indexOf("uses:");
			let version: string | undefined;
			let versionLine = index;
			let hasVersionFile = false;
			for (let next = index + 1; next < lines.length; next++) {
				const body = lines[next] ?? "";
				if (body.trim() === "") continue;
				if (body.length - body.trimStart().length < column) break;
				const found = /^\s*bun-version:\s*["']?([\w.-]+)["']?\s*(?:#.*)?$/.exec(body)?.[1];
				if (found !== undefined) {
					version = found;
					versionLine = next;
				}
				if (/^\s*bun-version-file:/.test(body)) hasVersionFile = true;
			}
			if (version === undefined) {
				if (!hasVersionFile && pinned === undefined) {
					problems.push({
						file,
						line: index + 1,
						message: "`bun-version` が無く、package.json にも `packageManager`（`bun@<バージョン>`）が無い。最新の Bun が入る。",
						warning: false,
					});
				}
			} else if (pinned === undefined) {
				problems.push({
					file,
					line: versionLine + 1,
					message: "`bun-version` があるのに、package.json に `packageManager`（`bun@<バージョン>`）が無い。",
					warning: true,
				});
			} else if (version !== pinned) {
				problems.push({
					file,
					line: versionLine + 1,
					message: `bun-version ${version} が、package.json の packageManager（bun@${pinned}）と違う。`,
					warning: false,
				});
			}
		});
	}
}

const {values, positionals} = parseArgs({
	args: Bun.argv.slice(2),
	allowPositionals: true,
	options: {"max-agents-lines": {type: "string"}},
});
const root = resolve(positionals[0] ?? join(import.meta.dir, ".."));
const maxAgentsLines = Number(values["max-agents-lines"] ?? DEFAULT_MAX_AGENTS_LINES);
const documents = collectDocuments(root);
const workspaceScripts = collectWorkspaceScripts(root);
const selfPrefixes = selfUrlPrefixes(root);
const problems: Problem[] = [];
for (const file of documents) checkDocument(root, file, maxAgentsLines, workspaceScripts, selfPrefixes, problems);
checkBunVersion(root, problems);

for (const problem of problems) {
	console.log(`${problem.warning ? "警告" : "エラー"}  ${problem.file}:${problem.line}  ${problem.message}`);
}
const errors = problems.filter((problem) => !problem.warning).length;
console.log(`${documents.length} 件の文書を検査した。エラー ${errors} 件、警告 ${problems.length - errors} 件。`);
if (documents.length === 0) {
	console.log("検査する文書が見つからなかった。フォルダを確かめる。");
	process.exit(1);
}
process.exit(errors > 0 ? 1 : 0);
