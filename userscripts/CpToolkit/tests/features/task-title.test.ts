import {describe, expect, test} from "bun:test";
import {taskTitle} from "@features/task-title/index";
import {createFakeServices} from "../support/fakes";

describe("taskTitle", () => {
	const run = async (path: string, options?: unknown) => {
		history.replaceState(null, "", path);
		document.title = "C - Mixture";
		return taskTitle.run(options, createFakeServices());
	};

	test("タイトルの先頭にコンテスト名を足し、後始末で戻す", async () => {
		const dispose = await run("/contests/abc415/tasks/abc415_c");
		expect(document.title).toBe("ABC415 C - Mixture");
		dispose?.();
		expect(document.title).toBe("C - Mixture");
	});

	test("対象にないコンテストと、設定で外したシリーズは変えない", async () => {
		await run("/contests/practice/tasks/practice_1");
		expect(document.title).toBe("C - Mixture");
		await run("/contests/abc415/tasks/abc415_c", {series: "arc"});
		expect(document.title).toBe("C - Mixture");
	});

	test("同じ名前が先頭にあれば、重ねて足さない", async () => {
		history.replaceState(null, "", "/contests/abc415/tasks/abc415_c");
		document.title = "ABC415 C - Mixture";
		await taskTitle.run(undefined, createFakeServices());
		expect(document.title).toBe("ABC415 C - Mixture");
	});
});
