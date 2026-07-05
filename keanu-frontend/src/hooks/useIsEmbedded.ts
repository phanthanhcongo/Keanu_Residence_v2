import { useEffect, useState } from "react";

/**
 * Returns true when the current page is rendered inside an iframe.
 *
 * Used as a recursion circuit-breaker: if brio embeds us back while we
 * embed brio, the second-level instance will detect nesting and render a
 * `target="_top"` fallback instead of loading another nested iframe.
 */
export function useIsEmbedded(): boolean {
    const [isEmbedded, setIsEmbedded] = useState<boolean>(() => {
        if (typeof window === "undefined") return false;
        try {
            return window.self !== window.top;
        } catch {
            // Cross-origin access to window.top throws — which itself means we ARE nested
            return true;
        }
    });

    // Re-check after mount in case window.top wasn't ready (rare but cheap)
    useEffect(() => {
        try {
            setIsEmbedded(window.self !== window.top);
        } catch {
            setIsEmbedded(true);
        }
    }, []);

    return isEmbedded;
}
