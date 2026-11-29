import {afterEach, describe, expect, test} from "bun:test";
import {createDock, type Dock} from "@ui/dock/dock";
import {h} from "@ui/element";

describe("パネル", () => {
	let dock: Dock | undefined;

	afterEach(() => dock?.remove());

	const find = (selector: string): HTMLElement => {
		for (const host of document.body.children) {
			const element = host.shadowRoot?.querySelector<HTMLElement>(selector);
			if (element) return element;
		}
		throw new Error(`${selector} がありません`);
	};

	const open = (): Dock => {
		dock = createDock({css: "", toggleLabel: "開閉", closeLabel: "閉じる"});
		dock.addTab("A", h("div"));
		return dock;
	};

	test("タブのラベルはボタンで、押すとそのタブを選んで開く", () => {
		open().addTab("B", h("div"), {closable: true});
		const label = [...find(".dock-tabs").querySelectorAll("button")].find(({textContent}) => textContent === "B");
		expect(label?.type).toBe("button");
		label?.click();
		expect(label?.parentElement?.dataset.active).toBe("true");
		expect(find(".dock-panel").hidden).toBe(false);
	});

	test("高さのドラッグは、pointerup なしで中断されても終わる", () => {
		open();
		const tabs = find(".dock-tabs");
		const content = find(".dock-content");
		tabs.setPointerCapture = () => undefined;
		const send = (type: string, clientY = 0) => tabs.dispatchEvent(new PointerEvent(type, {bubbles: true, pointerId: 1, clientY}));

		send("pointerdown", 100);
		send("pointermove", 60);
		const dragged = content.style.height;
		expect(dragged).not.toBe("");
		// 中断では pointercancel に続いて捕捉が外れる
		send("pointercancel");
		send("lostpointercapture");
		send("pointermove", 10);
		expect(content.style.height).toBe(dragged);
	});
});
