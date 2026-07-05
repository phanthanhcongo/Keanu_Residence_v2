import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

interface RouteTransitionValue {
    /**
     * Run `action` behind a full-screen fade overlay.
     * Use for navigation events that should feel like a soft transition rather
     * than an abrupt jump (e.g. cross-frame redirects from the brio iframe).
     */
    transition: (action: () => void) => void;
}

const RouteTransitionContext = createContext<RouteTransitionValue>({
    transition: (action) => action(),
});

export const useRouteTransition = () => useContext(RouteTransitionContext);

const FADE_IN_MS = 320;
const FADE_HOLD_MS = 80;

import { LoadingScreen } from "../components/LoadingScreen";

export const RouteTransitionProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [active, setActive] = useState(false);

    const transition = useCallback((action: () => void) => {
        setActive(true);

        // Wait for the overlay to finish fading in before swapping the route,
        // so the user never sees a flicker of the old page next to the new one.
        window.setTimeout(() => {
            try {
                action();
            } finally {
                // Hold a beat once the new page is mounted, then fade the overlay out.
                window.setTimeout(() => setActive(false), FADE_HOLD_MS);
            }
        }, FADE_IN_MS);
    }, []);

    return (
        <RouteTransitionContext.Provider value={{ transition }}>
            {children}
            <AnimatePresence>
                {active && (
                    <motion.div
                        key="route-transition-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: FADE_IN_MS / 1000, ease: [0.21, 0.47, 0.32, 0.98] }}
                        className="fixed inset-0 z-[100]"
                        aria-hidden="true"
                    >
                        <LoadingScreen />
                    </motion.div>
                )}
            </AnimatePresence>
        </RouteTransitionContext.Provider>
    );
};
