/** タブのタイトルに足すコンテスト名のシリーズ。numbered は、ID の番号まで付ける。 */
export type TitleSeries = {
	readonly prefix: string;
	readonly numbered: boolean;
};

/** カンマや空白で区切って書いたシリーズ名の一覧を読む。 */
export function parseSeriesList(text: string): readonly string[] {
	return text.toLowerCase().split(/[,、\s]+/).filter((prefix) => prefix !== "");
}

/**
 * 対象のコンテストなら、短いコンテスト名(`ABC486`、`ADT` など)を返す。
 * ID は日付や回の名前まで含むと長いので、シリーズ名と番号までにする。
 */
export function contestLabelOf(
	contestId: string,
	targets: readonly string[],
	series: readonly TitleSeries[],
): string | null {
	const id = contestId.toLowerCase();
	const prefix = targets.find((target) => id.startsWith(target));
	if (prefix === undefined) return null;
	const numbered = series.some((entry) => entry.prefix === prefix && entry.numbered);
	const number = numbered ? /^\d*/.exec(id.slice(prefix.length))?.[0] ?? "" : "";
	return `${prefix}${number}`.toUpperCase();
}
