import {defineFeature} from "@application/feature/definition";
import {h, injectStyle} from "@ui/element";
import css from "./first-task-button.css" with {type: "text"};

const START_FOOTER = "#modal-contest-start .modal-footer";
const USER_MENU_LINKS = "#navbar-collapse .navbar-right > li > a";
/** ヘッダーのユーザー名の後ろには役割が付く。参加登録していなければ Guest。 */
const GUEST_PATTERN = /\(Guest\)\s*$/;

function isGuest(): boolean {
	return [...document.querySelectorAll(USER_MENU_LINKS)].some((link) => GUEST_PATTERN.test(link.textContent ?? ""));
}

export const firstTaskButton = defineFeature({
	id: "first-task-button",
	title: "firstTaskButton.title",
	description: "firstTaskButton.description",
	category: "category.contest",
	defaultEnabled: true,
	routes: ["atcoder:contest"],
	phase: "ready",
	options: {},
	live: true,
	start({contestTasks, page, translate}) {
		// ポップアップはサイトが開始の時刻に開く。参加していなければ問題を開けないので足さない
		const footer = document.querySelector(START_FOOTER);
		if (!footer || !page.isLoggedIn() || isGuest()) return () => undefined;

		const style = injectStyle(css);
		const failure = h("span", {
			className: "cp-first-task-failure",
			textContent: translate("firstTaskButton.failed"),
			hidden: true,
		});
		const button = h("button", {
			type: "button",
			className: "btn btn-success cp-first-task",
			textContent: translate("firstTaskButton.open"),
		});
		// 開始の前は問題の一覧が無いので、押した時点で取得する
		const open = async (): Promise<void> => {
			button.disabled = true;
			failure.hidden = true;
			const first = (await contestTasks())?.[0];
			button.disabled = false;
			if (first) location.assign(first.url);
			else failure.hidden = false;
		};
		button.addEventListener("click", () => void open());
		footer.prepend(failure);
		footer.append(button);

		return () => {
			failure.remove();
			button.remove();
			style.remove();
		};
	},
});
