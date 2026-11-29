import {option, shownWhen} from "@domain/settings/option";
import {wrapperOf} from "@domain/statement/quote";
import {defineFeature} from "@application/feature/definition";
import {injectStyle} from "@ui/element";
import css from "./string-copy.css" with {type: "text"};

const CODES = "#task-statement code";
const CLASS = "cp-string";
const CLICKABLE_CLASS = "cp-string-clickable";
const COPIED_CLASS = "cp-string-copied";
const COPIED_MS = 500;

const CHOICES = [
	{value: "none", label: "stringCopy.none"},
	{value: "single", label: "stringCopy.single"},
	{value: "double", label: "stringCopy.double"},
	{value: "custom", label: "stringCopy.custom"},
] as const;
const NUMBER_CHOICES = [...CHOICES, {value: "mixed", label: "stringCopy.mixed"}] as const;

/** 複数行のコードの欄と、数式を含むコードは、文字列として扱わない。 */
function isInlineText(code: HTMLElement): boolean {
	return !code.closest("pre") && !code.querySelector(".katex, var") && (code.textContent ?? "") !== "";
}

export const stringCopy = defineFeature({
	id: "string-copy",
	title: "stringCopy.title",
	description: "stringCopy.description",
	category: "category.statement",
	defaultEnabled: false,
	routes: ["atcoder:task"],
	phase: "ready",
	options: {
		numberStyle: option.select("none", "stringCopy.numberStyle", NUMBER_CHOICES),
		numberBefore: shownWhen(option.text("", "stringCopy.customBefore"), "numberStyle", "custom"),
		numberAfter: shownWhen(option.text("", "stringCopy.customAfter"), "numberStyle", "custom"),
		characterStyle: option.select("single", "stringCopy.characterStyle", CHOICES),
		characterBefore: shownWhen(option.text("", "stringCopy.customBefore"), "characterStyle", "custom"),
		characterAfter: shownWhen(option.text("", "stringCopy.customAfter"), "characterStyle", "custom"),
		stringStyle: option.select("double", "stringCopy.stringStyle", CHOICES),
		stringBefore: shownWhen(option.text("", "stringCopy.customBefore"), "stringStyle", "custom"),
		stringAfter: shownWhen(option.text("", "stringCopy.customAfter"), "stringStyle", "custom"),
		clickToCopy: option.boolean(true, "stringCopy.clickToCopy"),
	},
	live: true,
	start({options, clipboard, translate}) {
		const style = injectStyle(css);
		const controller = new AbortController();
		const rules = {
			number: {style: options.numberStyle, custom: {before: options.numberBefore, after: options.numberAfter}},
			character: {
				style: options.characterStyle,
				custom: {before: options.characterBefore, after: options.characterAfter},
			},
			string: {style: options.stringStyle, custom: {before: options.stringBefore, after: options.stringAfter}},
		};
		const codes = [...document.querySelectorAll<HTMLElement>(CODES)].filter(isInlineText);

		for (const code of codes) {
			const {before, after} = wrapperOf(code.textContent ?? "", rules);
			// 囲みは CSS で描く。本文を書き換えないので、問題文のコピーなどに混ざらない
			code.classList.add(CLASS);
			code.dataset["cpBefore"] = before;
			code.dataset["cpAfter"] = after;
			if (!options.clickToCopy) continue;
			code.classList.add(CLICKABLE_CLASS);
			code.title = translate("stringCopy.hint");
			code.addEventListener("click", () => {
				// 範囲を選択する操作の終わりでは、クリップボードを上書きしない
				if (getSelection()?.isCollapsed === false) return;
				clipboard.write(`${before}${code.textContent ?? ""}${after}`);
				code.classList.add(COPIED_CLASS);
				setTimeout(() => code.classList.remove(COPIED_CLASS), COPIED_MS);
			}, {signal: controller.signal});
		}

		return () => {
			controller.abort();
			for (const code of codes) {
				if (code.classList.contains(CLICKABLE_CLASS)) code.removeAttribute("title");
				code.classList.remove(CLASS, CLICKABLE_CLASS, COPIED_CLASS);
				delete code.dataset["cpBefore"];
				delete code.dataset["cpAfter"];
			}
			style.remove();
		};
	},
});
