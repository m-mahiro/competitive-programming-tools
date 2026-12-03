import {h} from "@ui/element";

export type SwitchControl = {
	readonly element: HTMLElement;
	setChecked(checked: boolean): void;
};

export function createSwitch(accessibleName: string, onChange: (checked: boolean) => void): SwitchControl {
	const input = h("input", {type: "checkbox", ariaLabel: accessibleName});
	input.setAttribute("role", "switch");
	input.addEventListener("change", () => onChange(input.checked));
	return {
		element: h("label", {className: "switch"}, input, h("span")),
		setChecked(checked) {
			input.checked = checked;
		},
	};
}

/** 2つの状態の名前を並べ、押した方を選ぶ。 */
export function createToggleButtons(
	labels: {readonly off: string; readonly on: string},
	checked: boolean,
	onChange: (checked: boolean) => void,
): HTMLElement {
	const buttons = [false, true].map((value) => {
		const button = h("button", {type: "button", textContent: value ? labels.on : labels.off});
		button.setAttribute("aria-pressed", String(value === checked));
		button.addEventListener("click", () => {
			for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
			onChange(value);
		});
		return button;
	});
	const group = h("span", {className: "segmented"}, ...buttons);
	group.setAttribute("role", "group");
	return group;
}

export type FieldControl = {
	readonly element: HTMLElement;
	setInvalid(invalid: boolean): void;
};

export function createField(label: string, control: HTMLElement, errorMessage: string): FieldControl {
	const error = h("span", {className: "field-error", textContent: errorMessage, hidden: true});
	const caption = h("span", {className: "field-label", textContent: label});
	// チェックボックスと色の見本は小さいので、見出しの前に置いて1行にする
	const leading = control instanceof HTMLInputElement && (control.type === "checkbox" || control.type === "color");
	// 複数のボタンは label で包まない。包むと、項目名を押しただけで先頭のボタンが押される
	const grouped = control.getAttribute("role") === "group";
	if (grouped) control.setAttribute("aria-label", label);
	return {
		element: h(grouped ? "div" : "label", {className: "field"}, ...leading ? [control, caption] : [caption, control], error),
		setInvalid(invalid) {
			control.setAttribute("aria-invalid", String(invalid));
			error.hidden = !invalid;
		},
	};
}
