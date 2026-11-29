import {h, injectStyle} from "@ui/element";
import css from "./tab-menu.css" with {type: "text"};

/** 複数のタブに付けても、スタイルは1つだけ置く。 */
let style: HTMLStyleElement | null = null;

/** コンテストのタブに、マウスを重ねると開くメニューを付ける。タブをクリックしたときの動作は変えない。 */
export function attachTabMenu(tab: HTMLAnchorElement, menuClass: string): HTMLUListElement {
	if (!style?.isConnected) style = injectStyle(css);
	tab.append(h("span", {className: "caret"}));
	const menu = h("ul", {className: `dropdown-menu cp-tab-menu ${menuClass}`});
	const item = tab.parentElement;
	item?.classList.add("dropdown");
	item?.append(menu);
	item?.addEventListener("mouseenter", () => item.classList.add("open"));
	item?.addEventListener("mouseleave", () => item.classList.remove("open"));
	return menu;
}
