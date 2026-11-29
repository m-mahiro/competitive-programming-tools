import {spawnSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import * as config from "../config";
import {EMBEDDED_FILES, extractEmbeddedFile} from "./embedded";
import * as logging from "../utils/logging";
import * as filesystem from "../utils/filesystem";
import {isPathLike} from "../settings/settingPath";
import {runCommand} from "./processRunner";

// JDK の場所とバージョン、常駐 JVM のクラスパス。dispatcher.ts と compiler.ts の両方が使う。

// 設定の languages.java.command がパスなら、同じフォルダの javac を使う。命令の名前なら、どちらも PATH から探す。
const JAVA_COMMAND = config.SETTINGS.languages.java.command;
const JAVA_BIN_DIR = isPathLike(JAVA_COMMAND) ? path.dirname(config.resolveConfiguredPath(JAVA_COMMAND)) : null;

export const JAVA_PATH = JAVA_BIN_DIR === null ? JAVA_COMMAND : config.resolveConfiguredPath(JAVA_COMMAND);
const JAVAC_PATH = JAVA_BIN_DIR === null ? "javac" : path.join(JAVA_BIN_DIR, "javac");
export const JAVA_ENV: NodeJS.ProcessEnv = JAVA_BIN_DIR === null
	? process.env
	: {...process.env, PATH: JAVA_BIN_DIR + path.delimiter + process.env.PATH};

/**
 * Dispatcher ソースディレクトリ配下の *.java をすべて列挙する。
 * Dispatcher は複数ファイル（Request/Response/ProtocolCodec/MessageChannel/Executor 等）で構成されるため、
 * 単一ファイルではなくディレクトリ全体をコンパイル対象・鮮度判定対象とする。
 */
function listDispatcherSources(): string[] {
	const sourceDir = path.dirname(config.resolveDispatcherSourceFile());
	return fs
		.readdirSync(sourceDir)
		.filter((name) => name.endsWith(".java") && name !== "WarmUp.java")
		.map((name) => path.join(sourceDir, name));
}

/** 与えたソース群の最新 mtime（ミリ秒）を返す。 */
function newestSourceMtime(sources: string[]): number {
	return sources.reduce((max, file) => Math.max(max, fs.statSync(file).mtimeMs), 0);
}

export function warmUpJavaTools() {
	logging.logInfo("Warm up javac/java...");
	spawnSync(JAVA_PATH, ["-version"], {env: JAVA_ENV, stdio: "ignore"});
	spawnSync(JAVAC_PATH, ["-version"], {env: JAVA_ENV, stdio: "ignore"});
}

function getJavaVersion() {
	try {
		const result = spawnSync(JAVA_PATH, ["-version"], {
			env: JAVA_ENV,
			encoding: "utf8",
		});
		const output = result.stderr || result.stdout || "";
		const match = output.match(/version "([^"]+)"/);
		if (!match) {
			return "Unknown";
		}
		const rawVersion = match[1];
		if (rawVersion.startsWith("1.")) {
			const legacyMatch = rawVersion.match(/^1\.(\d+)/);
			return legacyMatch ? legacyMatch[1] : rawVersion;
		}
		const modernMatch = rawVersion.match(/^(\d+)/);
		return modernMatch ? modernMatch[1] : rawVersion;
	} catch {
		return "Unknown";
	}
}

export const JAVA_VERSION = getJavaVersion();
/** JDK が提出先より新しいときに javac の --release へ渡す値。それ以外は空文字列。 */
export const JAVAC_RELEASE = Number(JAVA_VERSION) > Number(config.TARGET_JAVA_VERSION) ? config.TARGET_JAVA_VERSION : "";
export const RUNNER_LABEL = process.platform === "linux"
	? `Java ${JAVA_VERSION} (WSL Daemon Local)`
	: `Java ${JAVA_VERSION} (Daemon Local)`;

/** 常駐 JVM のクラスパスを返す。配布用の実行ファイルでは埋め込んだ jar を、ソースから動かすときはコンパイルしたクラスを使う。 */
export async function prepareDispatcherClasspath(): Promise<string> {
	const jar = await extractEmbeddedFile(EMBEDDED_FILES.dispatcherJar, config.RUNNER_CONFIG.dispatcherJarFile);
	if (jar !== null) return jar;
	await compileDispatcher();
	return config.RUNNER_CONFIG.dispatcherBuildDir;
}

async function compileDispatcher() {
	filesystem.ensureDirectory(config.RUNNER_CONFIG.dispatcherBuildDir);
	const sources = listDispatcherSources();
	// ソース未変更ならキャッシュ済み Dispatcher.class を再利用し、毎起動の javac を省く。
	// （複数ファイル構成なので src 配下 *.java の最新 mtime で判定する。
	//   TLE で dispatcher が SIGKILL→再起動する際の回復も速くなる）
	try {
		if (fs.existsSync(config.DISPATCHER_CLASS_FILE)) {
			const sourceMtime = newestSourceMtime(sources);
			const classMtime = fs.statSync(config.DISPATCHER_CLASS_FILE).mtimeMs;
			if (classMtime >= sourceMtime) {
				return;
			}
		}
	} catch {
		// stat 失敗時は通常コンパイルにフォールバック
	}
	const result = await runCommand(
		[JAVAC_PATH, "-encoding", "UTF-8", "-g", "-d", config.RUNNER_CONFIG.dispatcherBuildDir, ...sources],
		{env: JAVA_ENV, timeoutMs: config.RUNNER_CONFIG.compileTimeoutMs, outputLimitBytes: config.RUNNER_CONFIG.outputLimitBytes},
	);
	if (result.exitCode !== 0 || result.timedOut || !fs.existsSync(config.DISPATCHER_CLASS_FILE)) {
		throw new Error(result.stderr || "Failed to compile Dispatcher.java.");
	}
}
