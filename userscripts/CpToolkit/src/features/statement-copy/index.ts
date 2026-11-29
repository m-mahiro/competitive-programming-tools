import {statementCatalog} from "@catalog/tables";
import {option} from "@domain/settings/option";
import {isSampleTitle} from "@domain/statement/sample";
import {defineFeature} from "@application/feature/definition";
import {SHORTCUT_ACTIONS} from "@application/shortcuts/shortcut-actions";
import {h} from "@ui/element";
import {addTooltip} from "@ui/tooltip/tooltip";

const COPIED_LABEL_MS = 1500;
const EXCLUDED_FROM_COPY = ".btn, .btn-copy, .btn-pre, .div-btn-copy, .source-code-for-copy, .pull-right, .cp-title-control";

function isSampleHeading(section: Element): boolean {
	return isSampleTitle(statementCatalog.sampleHeadings, section.querySelector("h3")?.textContent ?? "");
}

function withoutControls(element: Element): HTMLElement {
	const clone = element.cloneNode(true) as HTMLElement;
	for (const control of clone.querySelectorAll(EXCLUDED_FROM_COPY)) control.remove();
	return clone;
}

function findVisibleStatement(container: Element): Element {
	const languages = [...container.querySelectorAll(".lang-ja, .lang-en")];
	return languages.find((element) => getComputedStyle(element).display !== "none") ?? container;
}

/**
 * まとめてコピーする要素。入出力例の項目があれば、その前の項目を返す。
 * 入出力例の項目も入出力形式の欄もないページ（講座など）は、項目の外にも本文があるので、全体を返す。
 */
function partsToCopy(statement: Element): readonly Element[] {
	const sections = [...statement.querySelectorAll(".part section")];
	const firstSample = sections.findIndex(isSampleHeading);
	if (firstSample >= 0) return sections.slice(0, firstSample);
	return statement.querySelector(".io-style") ? sections : [statement];
}

export const statementCopy = defineFeature({
	id: "statement-copy",
	title: "statementCopy.title",
	description: "statementCopy.description",
	category: "category.statement",
	defaultEnabled: true,
	routes: ["atcoder:task"],
	phase: "ready",
	options: {
		format: option.select("markdown", "statementCopy.format", [
			{value: "markdown", label: "statementCopy.formatMarkdown"},
			{value: "plain", label: "statementCopy.formatPlain"},
		]),
	},
	live: true,
	start({options, clipboard, statementConverter, translate, shortcuts}) {
		const added: HTMLElement[] = [];
		const disposers: Array<() => void> = [];
		const container = document.getElementById("task-statement");
		if (!container) return () => undefined;

		const convert = (element: Element): string => {
			const statement = withoutControls(element);
			return options.format === "plain"
				? statementConverter.toPlainText(statement)
				: statementConverter.toMarkdown(statement);
		};

		const createButton = (label: string, getText: () => string): HTMLButtonElement => {
			const button = h("button", {type: "button", className: "btn btn-default btn-sm", textContent: label});
			button.style.marginLeft = "10px";
			button.addEventListener("click", (event) => {
				event.preventDefault();
				clipboard.write(getText());
				button.textContent = translate("statementCopy.copied");
				setTimeout(() => {
					button.textContent = label;
				}, COPIED_LABEL_MS);
			});
			added.push(button);
			return button;
		};

		for (const section of container.querySelectorAll(".part section")) {
			if (isSampleHeading(section)) continue;
			section.querySelector("h3")?.append(createButton(translate("statementCopy.copy"), () => convert(section)));
		}

		const title = document.querySelector(".h2") ?? document.querySelector("h2");
		if (title) {
			const copyAll = (): string => {
				// 言語の表示は起動後に切り替わるので、コピーする時点で判定する
				const heading = withoutControls(title).textContent?.trim() || translate("statementCopy.defaultTitle");
				const body = partsToCopy(findVisibleStatement(container)).map(convert).join("\n\n");
				const prefix = options.format === "plain" ? heading : `# ${heading}`;
				return `${prefix}\n\nURL: ${location.href}\n\n${body}`.trim();
			};
			const copyAllButton = createButton(translate("statementCopy.copyAll"), copyAll);
			const wrapper = h("span", {className: "pull-right"}, copyAllButton);
			wrapper.style.fontSize = "14px";
			title.append(wrapper);
			added.push(wrapper);
			addTooltip(() => copyAllButton, () => shortcuts.keyOf(SHORTCUT_ACTIONS.copyStatement));
			const unregister = shortcuts.register(SHORTCUT_ACTIONS.copyStatement, () => {
				copyAllButton.click();
				return true;
			});
			disposers.push(unregister);
		}

		return () => {
			for (const element of added) element.remove();
			for (const dispose of disposers) dispose();
		};
	},
});
