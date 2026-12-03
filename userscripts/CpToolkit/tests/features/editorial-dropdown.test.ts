import {describe, expect, test} from "bun:test";
import {editorialDropdown} from "@features/editorial-dropdown/index";
import {wait} from "../support/dom";
import {createFakeServices, FakeHttpClient} from "../support/fakes";

describe("editorialDropdown", () => {
	const heading = (task: string, title: string) => `<h3>${title} <a href="/contests/abc1/tasks/${task}"><span></span></a></h3>`;
	const editorialPage = `<div id="main-container"><div class="row"><div></div><div>
		<h3>コンテスト全体の解説</h3><div><ul><li>公式</li></ul></div>
		${heading("abc1_a", "A - First")}<div><ul><li>公式</li></ul></div><br>
		${heading("abc1_b", "B - Second")}<div><p>解説がまだありません。</p></div><br>
	</div></div></div>`;

	function renderTabs(path = "/contests/abc1/tasks"): void {
		history.replaceState(null, "", path);
		document.body.innerHTML = `<ul id="contest-nav-tabs"><li><a href="${location.origin}/contests/abc1/editorial">解説</a></li></ul>`;
	}

	const run = async (status = 200) => {
		const site = new FakeHttpClient(() => ({status, text: editorialPage}));
		await editorialDropdown.run(undefined, createFakeServices({site}));
		return site;
	};
	const open = async () => {
		document.querySelector("#contest-nav-tabs li")?.dispatchEvent(new MouseEvent("mouseenter"));
		await wait();
	};
	const links = () => [...document.querySelectorAll(".cp-editorial-menu a")]
		.map((link) => [link.textContent, link.getAttribute("href")]);

	test("開いたときに一度だけ取得し、解説のある問題だけを並べる", async () => {
		renderTabs();
		const site = await run();
		expect(site.requests).toHaveLength(0);
		await open();
		await open();

		expect(site.requests).toEqual([{url: "/contests/abc1/editorial"}]);
		expect(links()).toEqual([
			["解説一覧", "/contests/abc1/editorial"],
			["A - First", "/contests/abc1/tasks/abc1_a/editorial"],
		]);
		expect(document.querySelector("#contest-nav-tabs > li > a")?.getAttribute("href")).toEndWith("/editorial");
	});

	test("解説のページでも、ほかのタブではなく「解説」のタブに付ける", async () => {
		renderTabs("/contests/abc1/editorial");
		document.querySelector("#contest-nav-tabs")?.insertAdjacentHTML("afterbegin", '<li id="tasks"><a href="#">問題</a></li>');
		await run();

		expect(document.querySelector("#tasks .cp-editorial-menu")).toBeNull();
		expect(document.querySelectorAll(".cp-editorial-menu")).toHaveLength(1);
	});

	test("表示言語の指定を引き継ぐ", async () => {
		renderTabs("/contests/abc1/tasks?lang=en");
		await run();
		await open();

		expect(links().map(([, href]) => href)).toEqual([
			"/contests/abc1/editorial?lang=en",
			"/contests/abc1/tasks/abc1_a/editorial?lang=en",
		]);
	});

	test("取得に失敗したら知らせ、次に開いたときに取り直す", async () => {
		renderTabs();
		const site = await run(500);
		await open();
		expect(document.querySelector(".cp-editorial-menu")?.textContent).toContain("読み込み失敗");
		await open();

		expect(site.requests).toHaveLength(2);
	});
});
