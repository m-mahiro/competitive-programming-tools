import type {Translate} from "@catalog/messages";
import type {UpdateChecker, UpdateStatus} from "@application/update/update-checker";
import {changelogAnchor} from "@domain/update/version";
import {h} from "@ui/element";

/**
 * 設定画面の隅に、今のバージョンと更新の状態を表示する。
 * 今のバージョンの横に、変更履歴のその版の項目を開くボタンを置く。
 * 新しいバージョンがあれば、そのボタンの代わりに、入手先と、その版の変更内容へのボタンを出す。入手先を開くと、UserScript の管理ツールが更新の画面を出す。
 * 押せることが分かるよう、リンクはボタンの見た目にする。
 */
export function createVersionStatus(updates: UpdateChecker, translate: Translate): HTMLElement {
	const element = h("span", {className: "footer-version"});
	const changelogLink = (version: string, className: string): HTMLElement => h("a", {
		className: `button-link ${className}`,
		href: `${translate("update.changelogUrl")}#${changelogAnchor(version)}`,
		target: "_blank",
		rel: "noopener",
		textContent: translate(className === "changes-link" ? "update.changes" : "update.changelog"),
	});

	const render = (status: UpdateStatus, checked: boolean): void => {
		const parts: Array<HTMLElement | string> = [h("span", {className: "version-text", textContent: `v${status.current}`})];
		if (status.latest !== null && status.downloadUrl !== null) {
			parts.push(
				h("a", {
					className: "button-link primary",
					href: status.downloadUrl,
					target: "_blank",
					rel: "noopener",
					textContent: `${translate("update.install")} v${status.latest}`,
				}),
				changelogLink(status.latest, "changes-link"),
			);
		} else {
			parts.push(changelogLink(status.current, "changelog-link"));
			if (checked) parts.push(h("span", {textContent: translate("update.upToDate")}));
		}
		if (status.supported) {
			const button = h("button", {type: "button", textContent: translate("update.check")});
			button.addEventListener("click", () => {
				button.disabled = true;
				void updates.check(Date.now(), true).then((latest) => render(latest, true));
			});
			parts.push(button);
		}
		element.replaceChildren(...parts);
	};

	render(updates.status(), false);
	return element;
}
