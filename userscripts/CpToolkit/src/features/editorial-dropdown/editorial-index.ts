const TASK_HEADINGS = "#main-container > div.row > div:nth-child(2) > h3";

export type EditorialTask = {
	readonly taskId: string;
	readonly title: string;
};

/** 解説の一覧のページから、解説が1つ以上ある問題を順に読む。 */
export function parseEditorialIndex(html: string): readonly EditorialTask[] {
	const page = new DOMParser().parseFromString(html, "text/html");
	return [...page.querySelectorAll(TASK_HEADINGS)].flatMap((heading) => {
		// 問題の見出しだけが問題へのリンクを持つ。解説は直後の欄に箇条書きで並ぶ
		const href = heading.querySelector('a[href*="/tasks/"]')?.getAttribute("href");
		const taskId = href?.split("?")[0]?.split("/").at(-1);
		if (!taskId || !heading.nextElementSibling?.querySelector("li")) return [];
		return [{taskId, title: heading.textContent?.trim() || taskId}];
	});
}
