import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {LocalRunnerRunResponse} from "@atcoder-tools/shared";
import type {CompileEntry} from "../types";
import * as config from "../config";
import * as formatter from "../utils/formatter";
import * as logging from "../utils/logging";
import * as filesystem from "../utils/filesystem";
import * as dispatcher from "./dispatcher";
import {JAVA_ENV, JAVA_PATH, JAVA_VERSION} from "./javaTools";
import {isProgramId, ProgramCache} from "./programCache";
import {runCommand} from "./processRunner";

/** 失敗した結果か、成功してクラスのファイルが残っている結果なら、そのまま使える。 */
function hasClassFile(entry: CompileEntry): boolean {
	return entry.status === "error" || fs.existsSync(path.join(entry.classDir, `${entry.mainClass}.class`));
}

const compileCache = new ProgramCache<CompileEntry>({
	limit: () => config.RUNNER_CONFIG.maxCacheSize,
	usable: hasClassFile,
	evict: (entry) => filesystem.removeDirectory(entry.rootDir),
});

function hashCode(sourceCode: string) {
	const digest = crypto.createHash("md5").update(`java=${JAVA_VERSION}\nencoding=UTF-8\n${sourceCode}`).digest("hex");
	return `${sourceCode.length.toString(16)}-${digest}`;
}

export function getProgramId(sourceCode: string) {
	return hashCode(sourceCode);
}

// マーカー欠落時とコンパイル失敗時のフォールバック検出（ソース正規表現）。
// コンパイルに成功したときは Java 側のバイトコード検査（COMPILED.requiresIsolation）を使う。
// バイトコード検査(IsolationAnalyzer.DANGEROUS_MEMBERS)と検出範囲を揃えるため、
// System.setOut/setErr/setIn・setProperty 系・Locale/TimeZone.setDefault・
// addShutdownHook/removeShutdownHook・Runtime.exec・ProcessBuilder も対象に含める。
// 正規表現なのでコメント/文字列に一致して過検出しうるが、その場合は隔離（安全側）へ倒れるだけで問題ない。
const ISOLATION_SOURCE_PATTERNS: readonly RegExp[] = [
	/\bSystem\s*\.\s*exit\s*\(/,
	/\bSystem\s*\.\s*(?:setOut|setErr|setIn)\s*\(/,
	/\bSystem\s*\.\s*(?:setProperty|setProperties|clearProperty|setSecurityManager)\s*\(/,
	/\bRuntime\s*\.\s*getRuntime\s*\(\s*\)\s*\.\s*(?:exit|halt|addShutdownHook|removeShutdownHook|exec)\s*\(/,
	/\bnew\s+ProcessBuilder\b/,
	/\bFileDescriptor\s*\.\s*(?:in|out|err)\b/,
	/\bLocale\s*\.\s*setDefault\s*\(/,
	/\bTimeZone\s*\.\s*setDefault\s*\(/,
];

function requiresIsolatedProcess(sourceCode: string) {
	return ISOLATION_SOURCE_PATTERNS.some((pattern) => pattern.test(sourceCode));
}

function isolationMarkerPath(rootDir: string) {
	return path.join(rootDir, ".isolation");
}

// バイトコード検査の結果をディスクに残し、再起動後のキャッシュヒットでも一貫して使えるようにする。
function writeIsolationMarker(rootDir: string, requiresIsolation: boolean) {
	try {
		fs.writeFileSync(isolationMarkerPath(rootDir), requiresIsolation ? "1" : "0", "utf8");
	} catch {
	}
}

function readIsolationMarker(rootDir: string, sourceCode: string): boolean {
	try {
		const raw = fs.readFileSync(isolationMarkerPath(rootDir), "utf8").trim();
		if (raw === "1") return true;
		if (raw === "0") return false;
	} catch {
	}
	return requiresIsolatedProcess(sourceCode);
}

async function compileSource(sourceCode: string, hash: string): Promise<CompileEntry> {
	filesystem.ensureDirectory(config.RUNNER_CONFIG.compileRootDir);
	const rootDir = path.join(config.RUNNER_CONFIG.compileRootDir, hash);
	const classDir = path.join(rootDir, "classes");
	const sourceFile = path.join(rootDir, "Main.java");
	const classFile = path.join(classDir, "Main.class");

	if (fs.existsSync(sourceFile) && fs.existsSync(classFile)) {
		const existingSource = fs.readFileSync(sourceFile, "utf8");
		if (existingSource === sourceCode) {
			logging.logInfo(formatter.formatCompileSummary("java", "CACHED", hash));
			return {
				rootDir,
				classDir,
				mainClass: "Main",
				requiresIsolatedProcess: readIsolationMarker(rootDir, sourceCode),
				status: "compiled",
				error: null,
			};
		}
	}

	filesystem.removeDirectory(rootDir);
	filesystem.ensureDirectory(classDir);
	fs.writeFileSync(sourceFile, sourceCode, "utf8");

	// 常駐 Dispatcher 内の javac でコンパイルし、外部 javac の JVM 起動コストを回避する。
	const compileStart = Date.now();
	const compileResult = await dispatcher.queueDispatcherCompile(sourceFile, classDir);
	const timedOut = !!compileResult.timedOut;
	const compiled = compileResult.exitCode === 0 && fs.existsSync(classFile);
	const errorText = compileResult.diagnostics;
	const requiresIsolation = !!compileResult.requiresIsolation;
	const compileTime = Date.now() - compileStart;

	if (compiled) {
		logging.logInfo(formatter.formatCompileSummary("java", "OK", hash, compileTime));
		writeIsolationMarker(rootDir, requiresIsolation);
		return {
			rootDir,
			classDir,
			mainClass: "Main",
			requiresIsolatedProcess: requiresIsolation,
			status: "compiled",
			error: null,
		};
	}

	logging.logWarn(formatter.formatCompileSummary("java", "NG", hash, compileTime));
	return {
		rootDir,
		classDir,
		mainClass: "Main",
		requiresIsolatedProcess: requiresIsolatedProcess(sourceCode),
		status: "error",
		error: timedOut
			? `Compilation timed out after ${config.RUNNER_CONFIG.compileTimeoutMs}ms.\n${errorText}`.trim()
			: (errorText || "Compilation failed."),
	};
}

/** コンパイルキャッシュの現在のエントリ数（status 表示用）。 */
export function getCompileCacheSize() {
	return compileCache.size;
}

/** ソースのコンパイル結果。覚えていても、作業フォルダのクラスが消えていればコンパイルし直す。 */
export function getCompiledEntry(sourceCode: string): Promise<CompileEntry> {
	const hash = hashCode(sourceCode);
	return compileCache.get(hash, () => compileSource(sourceCode, hash), () => logging.logInfo(formatter.formatCompileSummary("java", "CACHED", hash)));
}

/**
 * programId のコンパイル済みのクラスが残っているか。追い出しや作業フォルダの削除で消えていれば false。
 * root は作業フォルダの場所で、テストのために変えられる。
 */
export function hasCompiledProgram(programId: string, root = config.RUNNER_CONFIG.compileRootDir): boolean {
	if (!isProgramId(programId)) return false;
	return fs.existsSync(path.join(root, programId, "classes", "Main.class"));
}

/** 実行の間はクラスを保持する。メモリに無ければ、作業フォルダのソースから復元する。 */
export function withCompiledProgram<R>(programId: string, run: (entry: CompileEntry) => Promise<R>): Promise<R | null> {
	return compileCache.use(programId, run, () => restoreCompiledEntry(programId));
}

async function restoreCompiledEntry(programId: string): Promise<CompileEntry | null> {
	if (!isProgramId(programId)) return null;

	const sourceFile = path.join(config.RUNNER_CONFIG.compileRootDir, programId, "Main.java");
	try {
		const sourceCode = fs.readFileSync(sourceFile, "utf8");
		if (hashCode(sourceCode) !== programId) return null;
		return await getCompiledEntry(sourceCode);
	} catch {
		return null;
	}
}

export async function runCodeInIsolatedJvm(entry: CompileEntry, standardInput: string): Promise<LocalRunnerRunResponse> {
	const result = await runCommand(
		// 常駐 JVM と同じスタックと最適化で動かし、実行経路によって結果が変わらないようにする。
		[JAVA_PATH, `-Xss${config.RUNNER_CONFIG.runStackBytes}`, "-cp", entry.classDir, entry.mainClass],
		{
			cwd: entry.rootDir,
			env: JAVA_ENV,
			stdin: standardInput,
			timeoutMs: config.RUNNER_CONFIG.runTimeoutMs,
			outputLimitBytes: config.RUNNER_CONFIG.outputLimitBytes,
		},
	);
	return {
		status: result.timedOut ? "timeLimitExceeded" : (result.exitCode === 0 ? "success" : "runtimeError"),
		exitCode: result.timedOut ? 124 : result.exitCode,
		stdout: result.stdout,
		stderr: result.timedOut ? (`Execution timed out after ${config.RUNNER_CONFIG.runTimeoutMs}ms.\n${result.stderr}`).trim() : result.stderr,
		time: result.timedOut ? config.RUNNER_CONFIG.runTimeoutMs : result.timeMs,
		stdoutTruncated: result.stdoutTruncated,
		stderrTruncated: result.stderrTruncated,
		memory: 0,
	};
}
