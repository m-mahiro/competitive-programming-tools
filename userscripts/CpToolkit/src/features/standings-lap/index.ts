import {contestCatalog} from "@catalog/tables";
import {formatElapsed, lapTimes, parseElapsed} from "@domain/contest/laps";
import {contestIdOf} from "@domain/page/route";
import {defineFeature} from "@application/feature/definition";
import {h, injectStyle} from "@ui/element";
import css from "./standings-lap.css" with {type: "text"};

// 最速正解者と正解者数の行は、参加者の行ではないので除く
const ROWS = "#standings-tbody tr:not(.standings-fa):not(.standings-statistics)";
const LAP_CLASS = "cp-lap";
const UPDATE_DELAY_MS = 100;

/** 問題ごとのセルの、解いた時刻の段落。先頭の得点の列は合計なので除く。 */
function timeParagraphs(row: Element): readonly Element[] {
	return [...row.querySelectorAll("td.standings-result")].slice(1).flatMap((cell) => {
		const paragraph = [...cell.querySelectorAll("p")].at(-1);
		return paragraph ? [paragraph] : [];
	});
}

/** 段落の時刻を読む。足した表示を含めないよう、文字のノードだけを見る。 */
function solvedAt(paragraph: Element): number | null {
	const texts = [...paragraph.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
	return parseElapsed(texts.map((node) => node.textContent ?? "").join("").trim());
}

/** 表は要素を使い回して描き直されるので、表示済みの値も毎回合わせる。 */
function showLap(paragraph: Element, lap: number | null): void {
	const shown = paragraph.querySelector(`.${LAP_CLASS}`);
	if (lap === null) {
		shown?.remove();
		return;
	}
	const text = `(${formatElapsed(lap)})`;
	if (!shown) paragraph.append(h("span", {className: LAP_CLASS, textContent: text}));
	else if (shown.textContent !== text) shown.textContent = text;
}

function showLaps(): void {
	for (const row of document.querySelectorAll(ROWS)) {
		const paragraphs = timeParagraphs(row);
		const laps = lapTimes(paragraphs.map(solvedAt));
		paragraphs.forEach((paragraph, index) => showLap(paragraph, laps[index] ?? null));
	}
}

export const standingsLap = defineFeature({
	id: "standings-lap",
	title: "standingsLap.title",
	description: "standingsLap.description",
	category: "category.contest",
	defaultEnabled: true,
	routes: ["atcoder:standings"],
	phase: "ready",
	options: {},
	live: true,
	start() {
		const contestId = contestIdOf(location.pathname);
		const excluded = contestCatalog.lapExcludedPrefixes.some((prefix) => contestId?.startsWith(prefix));
		if (excluded) return () => undefined;

		const style = injectStyle(css);
		// 順位表はあとから描かれ、ページ送りや自動更新で書き換わるので、変更のたびに合わせ直す
		let timer: ReturnType<typeof setTimeout> | undefined;
		const schedule = (): void => {
			if (timer !== undefined) return;
			timer = setTimeout(() => {
				timer = undefined;
				showLaps();
				// 自分で加えた変更の通知を捨て、同じ走査を繰り返さない
				observer.takeRecords();
			}, UPDATE_DELAY_MS);
		};
		const observer = new MutationObserver(schedule);
		observer.observe(document.getElementById("main-container") ?? document.body, {
			childList: true,
			subtree: true,
			characterData: true,
		});
		schedule();

		return () => {
			observer.disconnect();
			clearTimeout(timer);
			for (const lap of document.querySelectorAll(`.${LAP_CLASS}`)) lap.remove();
			style.remove();
		};
	},
});
