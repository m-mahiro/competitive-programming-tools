import {normalizeOptions, option} from "./option";

/** 画面内の通知の全体の設定を保存する ID。機能の一覧には出さない。 */
export const TOAST_SETTINGS_ID = "toast";

const PLACES = [
	{value: "top-left", label: "toast.topLeft"},
	{value: "top-right", label: "toast.topRight"},
	{value: "bottom-left", label: "toast.bottomLeft"},
	{value: "bottom-right", label: "toast.bottomRight"},
	{value: "off", label: "toast.off"},
] as const;

type ToastPlace = (typeof PLACES)[number]["value"];

/** 全体の設定。 */
export const toastPlaceOption = option.select<ToastPlace, (typeof PLACES)[number]["label"] | "toast.place">("top-left", "toast.place", PLACES);

/** 通知を出す機能ごとの設定。既定では全体の設定に従う。 */
export const featureToastPlaceOption = option.select<ToastPlace | "inherit", (typeof PLACES)[number]["label"] | "toast.place" | "toast.inherit">(
	"inherit",
	"toast.place",
	[{value: "inherit", label: "toast.inherit"}, ...PLACES],
);

/** 保存した全体の設定を読む。未保存や不正な値は既定値にする。 */
export function readToastPlace(stored: unknown): ToastPlace {
	return normalizeOptions({place: toastPlaceOption}, stored).place;
}
