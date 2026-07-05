import React, { useEffect, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { Hero } from "../components/Hero";
import { VillaGrid } from "../components/VillaGrid";
import { Location } from "../components/Location";
import { MasterplanEmbed } from "../components/MasterplanEmbed";
import { PricingTimeline } from "../components/PricingTimeline";
import { LoadingScreen } from "../components/LoadingScreen";
import { ApiVilla } from "../components/VillaCard";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

const preloadImage = (src: string): Promise<boolean> => {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = src;
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
    });
};

export default function Home() {
    const location = useLocation();
    const navType = useNavigationType();
    const [villas, setVillas] = useState<ApiVilla[]>([]);
    const [pageLoading, setPageLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        async function loadHomeData() {
            try {
                const res = await fetch(`${API_BASE}/units/villas`);
                if (!res.ok) throw new Error("Failed to fetch villas");
                const data: ApiVilla[] = await res.json();
                
                if (isMounted) {
                    setVillas(data);
                }

                // Get first image of each villa
                const imageUrls = data
                    .map(v => v.imageUrls?.[0])
                    .filter(Boolean) as string[];

                // Preload all primary images in parallel
                await Promise.all(imageUrls.map(url => preloadImage(url)));
            } catch (err) {
                console.error("Home: Error preloading data & images:", err);
            } finally {
                if (isMounted) {
                    setPageLoading(false);
                }
            }
        }
        loadHomeData();
        return () => {
            isMounted = false;
        };
    }, []);

    useEffect(() => {
        const checkToken = () => {
            const token = localStorage.getItem("accessToken");
            if (!token) {
                return;
            }

            try {
                // Decode JWT payload
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const payload = JSON.parse(window.atob(base64));
                
                const now = Math.floor(Date.now() / 1000);
                const timeLeft = payload.exp - now;

                if (timeLeft > 0) {
                    // Token is valid
                } else {
                    // Token expired
                }
            } catch (error) {
                // Invalid token format
            }
        };

        // Run immediately then every 5s
        checkToken();
        const interval = setInterval(checkToken, 5000);

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (navType === "POP" || navType === "REPLACE") {
            return;
        }
        if (!location.hash) {
            window.scrollTo(0, 0);
            return;
        }

        const targetId = location.hash.substring(1);

        // Images and fonts above the target (Hero, villa grid) load after the
        // initial paint and shift the layout downward. A single scrollIntoView
        // therefore lands in the wrong place (e.g. jumps up to the residences
        // list). So we re-scroll repeatedly until the target's position stays
        // stable for a few frames, or until a max duration elapses.
        let rafId = 0;
        let timeoutId = 0;
        let cancelled = false;
        let lastTop: number | null = null;
        let stableFrames = 0;
        const startedAt = Date.now();
        const MAX_DURATION = 1500;

        const tick = () => {
            if (cancelled) return;
            const element = document.getElementById(targetId);
            if (!element) {
                rafId = window.requestAnimationFrame(tick);
                return;
            }
            element.scrollIntoView();
            const top = Math.round(element.getBoundingClientRect().top);

            if (lastTop !== null && Math.abs(top - lastTop) <= 1) {
                stableFrames += 1;
            } else {
                stableFrames = 0;
            }
            lastTop = top;

            // Stop once the position has settled or we've waited long enough.
            if (stableFrames >= 5 || Date.now() - startedAt > MAX_DURATION) {
                return;
            }
            rafId = window.requestAnimationFrame(tick);
        };

        // Kick off after the first paint so the element exists in the DOM.
        timeoutId = window.setTimeout(() => {
            rafId = window.requestAnimationFrame(tick);
        }, 0);

        // Once everything (images/fonts) has finished loading, correct once more.
        const onLoad = () => {
            const element = document.getElementById(targetId);
            if (element) element.scrollIntoView();
        };
        window.addEventListener("load", onLoad);

        return () => {
            cancelled = true;
            window.clearTimeout(timeoutId);
            window.cancelAnimationFrame(rafId);
            window.removeEventListener("load", onLoad);
        };
    }, [location.pathname, location.hash, navType]);

    if (pageLoading) {
        return <LoadingScreen message="Securing residence portals..." />;
    }

    return (
        <div className="font-lato font-light text-[16px] leading-[26px] tracking-normal">
            <Hero />
            <VillaGrid initialVillas={villas} />
            <MasterplanEmbed />
            <PricingTimeline />
        </div>
    );
}
