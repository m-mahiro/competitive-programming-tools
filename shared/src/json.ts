export function safeJsonParse<T>(text: unknown, fallback: T): T {
	if (typeof text !== "string") return fallback;
	try {
		return JSON.parse(text) as T;
	} catch {
		return fallback;
	}
}

export function parseStoredObject<T extends Record<string, unknown>>(raw: unknown): Partial<T> {
	if (raw == null) return {};
	if (typeof raw === "string") {
		const parsed: unknown = safeJsonParse(raw, null);
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			return parsed;
		}
		return {};
	}
	if (typeof raw === "object" && !Array.isArray(raw)) {
		return raw;
	}
	return {};
}
