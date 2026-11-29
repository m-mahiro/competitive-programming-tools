import {describe, expect, test} from "bun:test";
import {attachTabMenu} from "@ui/dropdown/tab-menu";

function tab(text: string): HTMLAnchorElement {
	const item = document.createElement("li");
	const link = document.createElement("a");
	link.textContent = text;
	item.append(link);
	document.body.append(item);
	return link;
}

describe("タブのメニュー", () => {
	test("複数のタブに付けても、スタイルは1つだけ置く", () => {
		const tasks = attachTabMenu(tab("問題"), "cp-task-menu");
		const editorials = attachTabMenu(tab("解説"), "cp-editorial-menu");
		expect(tasks.className).toBe("dropdown-menu cp-tab-menu cp-task-menu");
		expect(editorials.parentElement?.classList.contains("dropdown")).toBe(true);
		expect(document.head.querySelectorAll("style")).toHaveLength(1);
	});

	test("置いたスタイルが消えていれば、置き直す", () => {
		attachTabMenu(tab("問題"), "cp-task-menu");
		document.head.replaceChildren();
		attachTabMenu(tab("解説"), "cp-editorial-menu");
		expect(document.head.querySelectorAll("style")).toHaveLength(1);
	});
});
