import {describe, expect, test} from "bun:test";
import {TurndownStatementConverter} from "@adapters/statement/statement-converter";

describe("問題文の変換", () => {
	const katex = (tex: string) => {
		const mathml = `<span class="katex-mathml"><math><annotation encoding="application/x-tex">${tex}</annotation></math></span>`;
		return `<span class="katex">${mathml}<span class="katex-html" aria-hidden="true">描画結果</span></span>`;
	};
	const html = `<div><p>長さ <var>${katex("N")}</var> の数列と ${katex("M")} について</p>
		<p><span class="katex-display">${katex("\\sum_{i=1}^N A_i")}</span></p></div>`;
	const statement = new DOMParser().parseFromString(html, "text/html").body.firstElementChild!;
	const converter = new TurndownStatementConverter();

	test("Markdown では別行立ての数式を $$ で囲み、描画結果を含めない", () => {
		const markdown = converter.toMarkdown(statement);
		expect(markdown).toContain("$N$");
		expect(markdown).toContain("$M$");
		expect(markdown).toContain("$$\n\\sum_{i=1}^N A_i\n$$");
		expect(markdown).not.toContain("描画結果");
	});

	const parse = (source: string) => new DOMParser().parseFromString(source, "text/html").body.firstElementChild!;

	test("コードの欄の記号には、Markdown の打ち消しの記号を足さない", () => {
		const code = parse("<div><pre>#include &lt;a_b&gt;\n- [x] *p</pre></div>");
		expect(converter.toMarkdown(code)).toContain("```text\n#include <a_b>\n- [x] *p\n```");
	});

	test("整形で行ごとに分かれたコードは、改行を戻す", () => {
		const code = parse(`<div><pre class="prettyprint linenums"><ol class="linenums"><li><span>int main() {</span></li><li><span>  return 0;</span></li><li><span>}</span></li></ol></pre></div>`);
		for (const text of [converter.toMarkdown(code), converter.toPlainText(code)]) {
			expect(text).toContain("int main() {\n  return 0;\n}");
		}
	});

	test("コードの欄の数式は、元の TeX にする", () => {
		const format = parse(`<div><pre><var>${katex("N")}</var>\n<var>${katex("A_1")}</var></pre></div>`);
		for (const text of [converter.toMarkdown(format), converter.toPlainText(format)]) {
			expect(text).toContain("$N$\n$A_1$");
			expect(text).not.toContain("描画結果");
		}
	});

	test("テキストでも同じように変換する", () => {
		const text = converter.toPlainText(statement);
		expect(text).toContain("$N$");
		expect(text).toContain("$M$");
		expect(text).toContain("$$\n\\sum_{i=1}^N A_i\n$$");
		expect(text).not.toContain("描画結果");
	});
});
