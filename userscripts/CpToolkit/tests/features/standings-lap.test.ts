import {describe, expect, test} from "bun:test";
import {standingsLap} from "@features/standings-lap/index";
import {wait} from "../support/dom";
import {createFakeServices} from "../support/fakes";

const UPDATE_WAIT_MS = 150;

describe("standingsLap", () => {
	const cell = (score: string, time: string) => `<td class="standings-result"><p>${score}</p><p>${time}</p></td>`;

	function renderStandings(path = "/contests/abc1/standings"): void {
		history.replaceState(null, "", path);
		document.body.innerHTML = `<div id="main-container"><table><tbody id="standings-tbody">
			<tr id="user">${cell("600", "10:00")}${cell("100", "5:00")}${cell("200", "1:30")}
				<td class="standings-result"><p>(1)</p></td>${cell("300", "10:00")}</tr>
			<tr class="standings-fa">${cell("", "9:00")}${cell("", "1:00")}</tr>
		</tbody></table></div>`;
	}

	const laps = () => [...document.querySelectorAll("#user td")]
		.map((td) => td.querySelector(".cp-lap")?.textContent ?? null);

	test("合計の列を除き、直前の AC からの時間を添える", async () => {
		renderStandings();
		await standingsLap.run(undefined, createFakeServices());
		await wait(UPDATE_WAIT_MS);

		expect(laps()).toEqual([null, "(3:30)", "(1:30)", null, "(5:00)"]);
		expect(document.querySelectorAll(".standings-fa .cp-lap")).toHaveLength(0);
	});

	test("表が描き直されたら合わせ直し、後始末で取り除く", async () => {
		renderStandings();
		const dispose = await standingsLap.run(undefined, createFakeServices());
		await wait(UPDATE_WAIT_MS);
		const time = document.querySelectorAll("#user td")[2]?.querySelectorAll("p")[1]?.firstChild;
		if (time) time.textContent = "2:00";
		await wait(UPDATE_WAIT_MS);

		expect(laps()).toEqual([null, "(3:00)", "(2:00)", null, "(5:00)"]);
		dispose?.();
		expect(document.querySelectorAll(".cp-lap")).toHaveLength(0);
	});

	test("AHC では表示しない", async () => {
		renderStandings("/contests/ahc001/standings");
		await standingsLap.run(undefined, createFakeServices());
		await wait(UPDATE_WAIT_MS);

		expect(document.querySelectorAll(".cp-lap")).toHaveLength(0);
	});
});
