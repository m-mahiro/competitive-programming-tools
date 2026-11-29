import {describe, expect, mock, test} from "bun:test";
import {stringCopy} from "@features/string-copy/index";
import {createFakeServices} from "../support/fakes";

describe("stringCopy", () => {
	function renderStatement(): void {
		document.body.innerHTML = `<div id="task-statement">
			<code id="number">10</code><code id="character">#</code><code id="word">Yes</code>
			<pre><code id="block">a b</code></pre>
		</div>`;
	}

	const run = async (options?: unknown) => {
		const write = mock((_text: string) => undefined);
		const dispose = await stringCopy.run(options, createFakeServices({clipboard: {write}}));
		return {write, dispose};
	};
	const element = (id: string) => document.getElementById(id)!;
	const wrapper = (id: string) => [element(id).dataset["cpBefore"], element(id).dataset["cpAfter"]];

	test("本文を変えずに囲みを指定し、クリックで囲みごとコピーする", async () => {
		renderStatement();
		const {write} = await run();

		expect(wrapper("number")).toEqual(["", ""]);
		expect(wrapper("character")).toEqual(["'", "'"]);
		expect(wrapper("word")).toEqual(['"', '"']);
		expect(element("word").textContent).toBe("Yes");
		expect(element("block").classList.contains("cp-string")).toBe(false);
		element("word").click();
		expect(write.mock.calls).toEqual([['"Yes"']]);
	});

	test("カスタムの前後の文字列は、種類ごとに指定できる", async () => {
		renderStatement();
		const {write} = await run({
			stringStyle: "custom", stringBefore: "「", stringAfter: "」",
			characterStyle: "custom", characterBefore: "<", characterAfter: ">",
		});
		element("word").click();
		element("character").click();

		expect(write.mock.calls).toEqual([["「Yes」"], ["<#>"]]);
		expect(wrapper("number")).toEqual(["", ""]);
	});

	test("クリックのコピーを切ると囲むだけにし、後始末で戻す", async () => {
		renderStatement();
		const {write, dispose} = await run({clickToCopy: false});
		element("word").click();
		expect(write).not.toHaveBeenCalled();
		dispose?.();

		expect(element("word").classList.length).toBe(0);
		expect(wrapper("word")).toEqual([undefined, undefined]);
	});
});
