import {contestIdOf} from "@domain/page/route";
import {defineFeature} from "@application/feature/definition";
import {attachTabMenu} from "@ui/dropdown/tab-menu";
import {h} from "@ui/element";
import {parseEditorialIndex} from "./editorial-index";

/** 解説の表示言語の指定。移動先と一覧の取得に引き継ぐ。 */
const LANGUAGE_PARAMETERS = ["lang", "editorialLang"];

function languageQuery(): string {
	const current = new URLSearchParams(location.search);
	const query = new URLSearchParams(LANGUAGE_PARAMETERS.flatMap((name) => {
		const value = current.get(name);
		return value === null ? [] : [[name, value]];
	})).toString();
	return query === "" ? "" : `?${query}`;
}

function menuLink(href: string, text: string): HTMLLIElement {
	return h("li", {}, h("a", {href, textContent: text}));
}

export const editorialDropdown = defineFeature({
	id: "editorial-dropdown",
	title: "editorialDropdown.title",
	description: "editorialDropdown.description",
	category: "category.contest",
	defaultEnabled: true,
	routes: ["atcoder:contest"],
	phase: "ready",
	options: {},
	start({site, translate}) {
		const contestId = contestIdOf(location.pathname);
		const editorialPath = `/contests/${contestId}/editorial`;
		// 「解説」のタブは、コンテストが終わるまで無い。
		// 解説のページでは href="#" のタブも同じパスになるので、属性に書かれた URL で探す
		const tab = [...document.querySelectorAll<HTMLAnchorElement>("#contest-nav-tabs a")]
			.find((link) => link.getAttribute("href")?.split("?")[0]?.endsWith(editorialPath));
		if (!contestId || !tab) return;

		const query = languageQuery();
		const menu = attachTabMenu(tab, "cp-editorial-menu");
		const status = h("li", {className: "dropdown-header"});
		menu.append(menuLink(`${editorialPath}${query}`, translate("editorialDropdown.all")), status);

		const load = async (): Promise<void> => {
			const response = await site.send({url: `${editorialPath}${query}`});
			if (response.status !== 200) throw new Error(`Failed to load ${editorialPath}`);
			const tasks = parseEditorialIndex(response.text);
			status.remove();
			if (tasks.length === 0) return;
			menu.append(h("li", {className: "divider"}), ...tasks.map(({taskId, title}) => {
				return menuLink(`/contests/${contestId}/tasks/${taskId}/editorial${query}`, title);
			}));
		};

		// 解説の有無は一覧のページで調べる。通信を増やさないよう、メニューを開くまで取得しない
		let requested = false;
		tab.parentElement?.addEventListener("mouseenter", () => {
			if (requested) return;
			requested = true;
			status.textContent = translate("editorialDropdown.loading");
			void load().catch(() => {
				status.textContent = translate("editorialDropdown.loadFailed");
				// 次に開いたときに取り直す
				requested = false;
			});
		});
	},
});
