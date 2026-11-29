export type TextKind = "number" | "character" | "string";

/** 囲み方。mixed は数値だけが使い、1桁はシングル、ほかはダブルクォーテーションにする。 */
export type QuoteStyle = "none" | "single" | "double" | "mixed" | "custom";

export type Wrapper = {
	readonly before: string;
	readonly after: string;
};

const NUMBER_PATTERN = /^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/;
const NONE: Wrapper = {before: "", after: ""};
const SINGLE: Wrapper = {before: "'", after: "'"};
const DOUBLE: Wrapper = {before: '"', after: '"'};

/** 数値、ASCII の1文字、それ以外の文字列に分ける。 */
export function textKindOf(text: string): TextKind {
	if (NUMBER_PATTERN.test(text)) return "number";
	return text.length === 1 && text.charCodeAt(0) < 0x80 ? "character" : "string";
}

/** 種類ごとの囲み方。custom は、囲み方がカスタムのときに使う。 */
export type QuoteRules = Readonly<Record<TextKind, {readonly style: QuoteStyle; readonly custom: Wrapper}>>;

/** 文字列を、その種類の囲み方で囲むときの前後の文字列。 */
export function wrapperOf(text: string, rules: QuoteRules): Wrapper {
	const {style, custom} = rules[textKindOf(text)];
	switch (style) {
		case "none":
			return NONE;
		case "single":
			return SINGLE;
		case "double":
			return DOUBLE;
		case "mixed":
			return /^\d$/.test(text) ? SINGLE : DOUBLE;
		case "custom":
			return custom;
	}
}
