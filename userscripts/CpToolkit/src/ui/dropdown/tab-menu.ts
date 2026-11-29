import {h, injectStyle} from "@ui/element";
import css from "./tab-menu.css" with {type: "text"};

/** コンテストのタブに、マウスを重ねると開くメニューを付ける。タブをクリックしたときの動作は変えない。 */
export function attachTabMenu(tab: HTMLAnchorElement, menuClass: string): HTMLUListElement {
	injectStyle(css);
	tab.append(h("span", {className: "caret"}));
	const menu = h("ul", {className: `dropdown-menu cp-tab-menu ${menuClass}`});
	const item = tab.parentElement;
	item?.classList.add("dropdown");
	item?.append(menu);
	item?.addEventListener("mouseenter", () => item.classList.add("open"));
	item?.addEventListener("mouseleave", () => item.classList.remove("open"));
	return menu;
}
