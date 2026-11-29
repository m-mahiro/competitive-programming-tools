/**
 * pre の中の文字列。AtCoder の整形の処理（prettify）は、行番号を付ける欄を行ごとの li に分け、
 * 改行の文字を残さないので、li を行として読む。
 * render が文字列を返した要素は、子を読まずにその文字列にする。
 */
export function preText(node: Node, render: (element: Element) => string | null = () => null): string {
	if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
	if (node.nodeType !== Node.ELEMENT_NODE) return "";
	const element = node as Element;
	const rendered = render(element);
	if (rendered !== null) return rendered;
	if (element.tagName === "BR") return "\n";
	const lines = element.tagName === "OL" && element.classList.contains("linenums");
	const parts = [...(lines ? element.children : element.childNodes)].map((child) => preText(child, render));
	// 整形の前の欄は末尾が改行なので、行を戻した結果もそろえる
	return lines ? `${parts.join("\n")}\n` : parts.join("");
}
