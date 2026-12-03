/** 見出しの形。番号の前の「#」は省ける。 */
const SAMPLE_HEADINGS = [
	{input: true, pattern: /^(?:入力例|Sample Input|Input Example)\s*#?\s*(\d*)$/i},
	{input: false, pattern: /^(?:出力例|Sample Output|Output Example|Output for (?:the )?Sample Input)\s*#?\s*(\d*)$/i},
	{input: false, pattern: /^入力例\s*#?\s*(\d*)\s*に対する出力例$/},
];

/** AtCoder の日英のサンプル見出し。番号のない古い問題や、全角の番号を使う問題もある。 */
export function atCoderSampleHeading(text: string) {
	const heading = text.normalize("NFKC").trim();
	for (const {input, pattern} of SAMPLE_HEADINGS) {
		const match = pattern.exec(heading);
		if (match) return {input, number: match[1] ? Number(match[1]) : undefined};
	}
	return null;
}
