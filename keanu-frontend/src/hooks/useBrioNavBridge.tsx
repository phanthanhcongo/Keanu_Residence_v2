import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRouteTransition } from "../contexts/RouteTransitionContext";
import Toast from "../components/Toast";

const BRIO_ORIGIN = "https://brio-keanu.vercel.app";
const API_BASE = import.meta.env.VITE_API_URL || "/api";

type BrioMessage =
    | { type: "keanu:navigate"; path: string }
    | { type: "keanu:open-villa"; id: string | number }
    | { type: "keanu:open-shortlist" }
    | { type: "keanu:enquire" };

/**
 * Listens for postMessage events from the brio masterplan iframe and routes
 * them through react-router so a click inside brio lands on the right page in
 * our app instead of dead-ending in the iframe.
 *
 * Brio side (sender) should call:
 *   window.parent.postMessage({ type: "keanu:open-villa", id: 3 }, "*");
 *   window.parent.postMessage({ type: "keanu:navigate", path: "/shortlist" }, "*");
 *
 * Origin is verified against BRIO_ORIGIN; messages from any other source are
 * ignored.
 */
export function useBrioNavBridge() {
    const navigate = useNavigate();
    const { transition } = useRouteTransition();
    const [toastMessage, setToastMessage] = useState("");
    const [isToastVisible, setIsToastVisible] = useState(false);

    const showToast = (message: string) => {
        setToastMessage(message);
        setIsToastVisible(true);
    };

    const renderToast = () => (
        <Toast
            message={toastMessage}
            isVisible={isToastVisible}
            onClose={() => setIsToastVisible(false)}
        />
    );

    useEffect(() => {
        const checkVillaAndNavigate = async (villaId: string) => {
            try {
                const res = await fetch(`${API_BASE}/units/${villaId}`);
                if (res.ok) {
                    const json = await res.json();
                    if (json && (json.data || json.id || json)) {
                        console.log("Villa verified in DB, navigating smoothly:", villaId);
                        navigate(`/villa/${villaId}`);
                    } else {
                        showToast(`Villa ${villaId} was not found.`);
                    }
                } else {
                    console.log("Villa does not exist in DB:", villaId);
                    showToast(`Villa ${villaId} was not found.`);
                }
            } catch (err) {
                console.error("Failed to check villa in DB:", err);
                showToast("Failed to verify villa availability.");
            }
        };

        const handleMessage = (event: MessageEvent) => {
            if (event.origin !== BRIO_ORIGIN && event.origin !== window.location.origin) return;

            const data = event.data as BrioMessage | null;
            if (!data || typeof data !== "object" || typeof data.type !== "string") {
                return;
            }

            const go = (path: string) => transition(() => navigate(path));

            switch (data.type) {
                case "keanu:navigate":
                    if (typeof data.path === "string" && data.path.startsWith("/")) {
                        if (data.path.startsWith("/villa/")) {
                            const match = data.path.match(/\/villa\/([a-zA-Z0-9-]+)/);
                            if (match && match[1]) {
                                checkVillaAndNavigate(match[1]);
                            }
                        } else {
                            go(data.path);
                        }
                    }
                    break;
                case "keanu:open-villa":
                    if (data.id != null) {
                        checkVillaAndNavigate(String(data.id));
                    }
                    break;
                case "keanu:open-shortlist":
                    go("/shortlist");
                    break;
                case "keanu:enquire":
                    // Drop a hash that the page can read to auto-open the enquiry modal
                    go("/#enquire");
                    break;
            }
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [navigate, transition]);

    return { renderToast };
}
