import fs from "node:fs";
import {RUNNER_CONFIG} from "../config";
import * as logging from "../utils/logging";
import * as compiler from "./compiler";
import * as dispatcher from "./dispatcher";
import {EMBEDDED_FILES, readEmbeddedText} from "./embedded";

// 起動の直後に、常駐 JVM で変換、コンパイル、実行を一通り行って温める。

let hasDispatcherWarmedUp = false;

async function buildWarmUpSourceCode() {
	let sourceCode: string;
	try {
		sourceCode = await readEmbeddedText(EMBEDDED_FILES.warmUpSource) ?? fs.readFileSync(RUNNER_CONFIG.warmUpSourceFile, "utf8");
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`failed to load ${RUNNER_CONFIG.warmUpSourceFile}: ${message}`, {cause: error});
	}

	const classDeclarationPattern = new RegExp(
		`public\\s+final\\s+class\\s+${RUNNER_CONFIG.warmUpSourceClassName}\\b`,
	);
	if (!classDeclarationPattern.test(sourceCode)) {
		throw new Error(`class declaration not found in ${RUNNER_CONFIG.warmUpSourceFile}`);
	}
	return sourceCode;
}

export async function warmUpDispatcher(librarySourceRoot: string) {
	if (hasDispatcherWarmedUp) {
		return;
	}
	logging.logInfo(
		`Warm up dispatcher and common I/O... repeat=${RUNNER_CONFIG.warmUpRepeatCount} timeout=${RUNNER_CONFIG.warmUpRunTimeoutMs}ms`,
	);
	const warmupSourceCode = await buildWarmUpSourceCode();
	const transformed = await dispatcher.queueDispatcherTransform(warmupSourceCode, librarySourceRoot, false, "", false);
	if (transformed.exitCode !== 0) {
		throw new Error(`[WarmUp] transform failed: ${firstLine(transformed.diagnostics) || "unknown error"}`);
	}
	const warmupEntry = await compiler.getCompiledEntry(transformed.sourceCode);
	if (warmupEntry.status !== "compiled") {
		throw new Error(`[WarmUp] compile failed: ${firstLine(warmupEntry.error) || "unknown error"}`);
	}
	for (let i = 1; i <= RUNNER_CONFIG.warmUpRepeatCount; i++) {
		const result = await dispatcher.queueDispatcherRun(warmupEntry, RUNNER_CONFIG.warmUpStdin, RUNNER_CONFIG.warmUpRunTimeoutMs);
		if (result.timedOut) {
			throw new Error(`[WarmUp] run ${i}/${RUNNER_CONFIG.warmUpRepeatCount} timeout ${RUNNER_CONFIG.warmUpRunTimeoutMs}ms`);
		}
		if (result.exitCode !== 0) {
			const err = firstLine(result.stderr);
			throw new Error(`[WarmUp] run ${i}/${RUNNER_CONFIG.warmUpRepeatCount} runtime error${err ? `: ${logging.trimForLog(err)}` : ""}`);
		}
		logging.logInfo(`[WarmUp] run ${i}/${RUNNER_CONFIG.warmUpRepeatCount} done ${result.time}ms`);
	}
	hasDispatcherWarmedUp = true;
}

function firstLine(text: string | null | undefined) {
	if (!text) return "";
	return String(text).replace(/\r\n?/g, "\n").split("\n")[0].trim();
}
