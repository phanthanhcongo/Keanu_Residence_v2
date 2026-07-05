import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useRouteTransition } from "../contexts/RouteTransitionContext";

/**
 * Fallback for the case where brio's iframe directly navigates to one of our
 * app's URLs (e.g. clicking a residence link in brio loads
 * `/villa/3` inside the iframe). Our React app would render inside the iframe
 * — detect that and pop the top window to the same URL so the user lands on
 * the page at top level.
 *
 * Pages listed in EMBEDDABLE_PATHS are intentionally allowed to render inside
 * an iframe (the masterplan host itself, and the masterplan embed fallback).
 */
const EMBEDDABLE_PATHS = ["/masterplan"];

export function useEscapeIframe() {
    const location = useLocation();
    const { pathname, search, hash } = location;
    const { transition } = useRouteTransition();

    const [isEscaping] = useState(() => {
        // Iframe escape disabled as requested
        return false;

        /* Original logic:
        let isEmbedded = false;
        try {
            isEmbedded = window.self !== window.top;
        } catch {
            isEmbedded = true;
        }
        if (!isEmbedded) return false;
        return !EMBEDDABLE_PATHS.some((p) => pathname.startsWith(p));
        */
    });

    useEffect(() => {
        if (!isEscaping) return;

        const targetPath = pathname + search + hash;
        console.log("Masterplan escape attempt intercepted (Redirect blocked) for path:", targetPath);
    }, [isEscaping, pathname, search, hash]);

    return isEscaping;
}
