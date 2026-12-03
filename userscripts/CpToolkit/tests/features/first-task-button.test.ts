import {describe, expect, spyOn, test} from "bun:test";
import type {ContestTask} from "@application/contest/task-list";
import {firstTaskButton} from "@features/first-task-button/index";
import {wait} from "../support/dom";
import {createFakePage, createFakeServices} from "../support/fakes";

describe("firstTaskButton", () => {
	function renderPopup(role = "Contestant"): void {
		document.body.innerHTML = `
			<div id="navbar-collapse"><ul class="navbar-right"><li><a>someone (${role})</a></li></ul></div>
			<div id="modal-contest-start"><div class="modal-footer"><button type="button">閉じる</button></div></div>`;
	}

	const run = (tasks: readonly ContestTask[] | null) => firstTaskButton.run(undefined, createFakeServices({
		page: createFakePage(),
		contestTasks: async () => tasks,
	}));
	const button = () => document.querySelector<HTMLButtonElement>(".cp-first-task");

	test("開始のポップアップのボタンで、最初の問題を開く", async () => {
		renderPopup();
		const assign = spyOn(location, "assign").mockImplementation(() => undefined);
		const dispose = await run([{url: "/contests/abc1/tasks/abc1_a", label: "A", name: "First"}]);
		button()?.click();
		await wait();

		expect(assign.mock.calls).toEqual([["/contests/abc1/tasks/abc1_a"]]);
		assign.mockRestore();
		dispose?.();
		expect(button()).toBeNull();
	});

	test("問題の一覧を取得できなければ知らせ、もう一度押せる", async () => {
		renderPopup();
		await run(null);
		button()?.click();
		await wait();

		expect(document.querySelector<HTMLElement>(".cp-first-task-failure")?.hidden).toBe(false);
		expect(button()?.disabled).toBe(false);
	});

	test("参加登録していなければ追加しない", async () => {
		renderPopup("Guest");
		await run([]);

		expect(button()).toBeNull();
	});
});
