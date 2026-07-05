/**
 * Facebook Click ID (fbclid) capture + persistence.
 *
 * When a visitor lands from a Facebook/Instagram ad, the URL carries a unique
 * `fbclid` query parameter, e.g. https://sales.keanubali.com/?fbclid=ABC123.
 * That value is the ONLY thing that lets Meta match the lead back to the exact
 * ad + click. It only appears on the first landing, so we grab it immediately
 * and persist it (per visitor / per browser) until they sign up.
 *
 * IMPORTANT: the value is unique per visitor. Never hardcode or share it.
 */

const FBCLID_STORAGE_KEY = "kn_fbclid";

/**
 * Read the `fbclid` from the current URL (if present) and persist it.
 *
 * Call this as early as possible on app load. Safe to call repeatedly — it only
 * overwrites the stored value when a new `fbclid` is actually present in the URL,
 * so navigating around the site won't wipe the original capture.
 *
 * @returns the captured/stored fbclid, or null if none is available.
 */
export function captureFbclid(): string | null {
    if (typeof window === "undefined") return null;

    try {
        const params = new URLSearchParams(window.location.search);
        const fromUrl = params.get("fbclid")?.trim();

        if (fromUrl) {
            window.localStorage.setItem(FBCLID_STORAGE_KEY, fromUrl);
            return fromUrl;
        }
    } catch (err) {
        // localStorage / URL parsing can throw in restricted contexts — never
        // let tracking break the app.
        console.error("Failed to capture fbclid:", err);
    }

    return getStoredFbclid();
}

/**
 * Retrieve the previously captured fbclid for this visitor, if any.
 */
export function getStoredFbclid(): string | null {
    if (typeof window === "undefined") return null;

    try {
        return window.localStorage.getItem(FBCLID_STORAGE_KEY) || null;
    } catch (err) {
        console.error("Failed to read stored fbclid:", err);
        return null;
    }
}

/**
 * Clear the stored fbclid. Optional — call after a successful sign-up if you
 * don't want the value to persist for later sessions.
 */
export function clearStoredFbclid(): void {
    if (typeof window === "undefined") return;

    try {
        window.localStorage.removeItem(FBCLID_STORAGE_KEY);
    } catch (err) {
        console.error("Failed to clear stored fbclid:", err);
    }
}
