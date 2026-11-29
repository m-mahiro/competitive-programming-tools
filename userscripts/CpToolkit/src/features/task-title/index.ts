import {contestCatalog} from "@catalog/tables";
import {contestLabelOf, parseSeriesList} from "@domain/contest/title";
import {contestIdOf} from "@domain/page/route";
import {option} from "@domain/settings/option";
import {defineFeature} from "@application/feature/definition";

const DEFAULT_SERIES = contestCatalog.titleSeries.map(({prefix}) => prefix).join(", ");

export const taskTitle = defineFeature({
	id: "task-title",
	title: "taskTitle.title",
	description: "taskTitle.description",
	category: "category.contest",
	defaultEnabled: true,
	routes: ["atcoder:task"],
	phase: "ready",
	options: {
		series: option.text(DEFAULT_SERIES, "taskTitle.series"),
	},
	live: true,
	start({options}) {
		const contestId = contestIdOf(location.pathname);
		const label = contestId
			? contestLabelOf(contestId, parseSeriesList(options.series), contestCatalog.titleSeries)
			: null;
		const original = document.title;
		// 同じ名前が先頭にあるタイトルには、重ねて足さない
		if (label === null || original.startsWith(`${label} `)) return () => undefined;
		const titled = `${label} ${original}`;
		document.title = titled;
		return () => {
			if (document.title === titled) document.title = original;
		};
	},
});
