import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import { cn } from "../utils/cn";
import { useSocket } from "../contexts/SocketContext";
import { useAuth } from "../contexts/AuthContext";
import { useTracking } from "../hooks/useTracking";
import { TrackingAction } from "../services/trackingService";
import { getReservations } from "../services/reservationService";
import { getShortlist, addToShortlist, removeFromShortlist } from "../services/shortlistService";
import { VillaCard, ApiVilla } from "./VillaCard";

const API_BASE = import.meta.env.VITE_API_URL || "/api";


const filters = ["ALL", "Type I", "Type II", "Type III", "Type IV"];

const getInitialFilter = () => {
    const params = new URLSearchParams(window.location.search);
    const filter = params.get("filter");
    return filters.includes(filter || "") ? filter! : "ALL";
};

interface VillaGridProps {
    initialVillas?: ApiVilla[];
}

export function VillaGrid({ initialVillas }: VillaGridProps) {
    const [activeFilter, setActiveFilter] = useState(getInitialFilter);
    const [apiVillas, setApiVillas] = useState<ApiVilla[]>(initialVillas || []);
    const [loading, setLoading] = useState(!initialVillas);
    const [error, setError] = useState(false);
    const { socket } = useSocket();
    const { isAuthenticated } = useAuth();
    const { trackAction } = useTracking();
    const navigate = useNavigate();
    const [myPendingVillaIds, setMyPendingVillaIds] = useState<Set<string>>(new Set());
    const [myShortlistedVillaIds, setMyShortlistedVillaIds] = useState<Set<string>>(new Set());
    const [shortlistBusyIds, setShortlistBusyIds] = useState<Set<string>>(new Set());
    const [toast, setToast] = useState<{ show: boolean; message: string; type: "success" | "info" }>({ show: false, message: "", type: "success" });

    const showToast = useCallback((message: string, type: "success" | "info" = "success") => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 3000);
    }, []);



    // Track filter changes
    useEffect(() => {
        if (activeFilter !== "ALL") {
            trackAction({
                action: TrackingAction.FILTER_UNIT,
                metadata: { filter: activeFilter }
            });
        }
    }, [activeFilter, trackAction]);

    const fetchVillas = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE}/units/villas`);
            if (!res.ok) throw new Error("Failed to fetch villas");
            const data: ApiVilla[] = await res.json();
            setApiVillas(data);
            setError(false);
        } catch (err) {
            console.error("Failed to fetch villas from API:", err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    // Initial fetch
    useEffect(() => {
        if (!initialVillas) {
            fetchVillas();
        }
    }, [fetchVillas, initialVillas]);

    // Fetch current user's pending reservations to know which locked units are theirs
    useEffect(() => {
        if (!isAuthenticated) return;
        async function fetchMyPending() {
            try {
                const response = await getReservations({ status: 'PENDING' });
                const reservations = Array.isArray(response.data) ? response.data : [];
                const villaIds = new Set<string>(reservations.map((r: any) => r.unit?.id).filter(Boolean));
                setMyPendingVillaIds(villaIds);
            } catch {
                // silently ignore
            }
        }
        fetchMyPending();
    }, [isAuthenticated]);

    // Fetch current user's shortlisted villas for "SHORTLISTED" marker on cards
    useEffect(() => {
        if (!isAuthenticated) {
            setMyShortlistedVillaIds(new Set());
            return;
        }

        async function fetchMyShortlist() {
            try {
                const response = await getShortlist();
                const shortlistItems = Array.isArray(response.data) ? response.data : [];
                const villaIds = new Set<string>(
                    shortlistItems
                        .map((item: any) => item.unitId || item.unit?.id)
                        .filter(Boolean)
                );
                setMyShortlistedVillaIds(villaIds);
            } catch {
                // silently ignore shortlist fetch errors
            }
        }

        fetchMyShortlist();
    }, [isAuthenticated]);

    // Toggle shortlist directly from a home card (optimistic: flips the heart
    // colour and adjusts the total count immediately, then reconciles on error).
    const handleToggleShortlist = useCallback(async (villaId: string) => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        if (shortlistBusyIds.has(villaId)) return;

        const wasShortlisted = myShortlistedVillaIds.has(villaId);
        const delta = wasShortlisted ? -1 : 1;

        setShortlistBusyIds((prev) => new Set(prev).add(villaId));

        // Optimistic UI: update my-set + the unit's total count
        setMyShortlistedVillaIds((prev) => {
            const next = new Set(prev);
            if (wasShortlisted) next.delete(villaId);
            else next.add(villaId);
            return next;
        });
        setApiVillas((prev) =>
            prev.map((v) =>
                v.id === villaId
                    ? { ...v, shortlistCount: Math.max(0, v.shortlistCount + delta) }
                    : v
            )
        );

        try {
            if (wasShortlisted) {
                await removeFromShortlist(villaId);
                showToast("Removed from Shortlist", "info");
            } else {
                await addToShortlist(villaId);
                showToast("Added to Shortlist", "success");
            }
            trackAction({
                action: TrackingAction.SHORTLISTED_UNIT,
                entityId: villaId,
                entity: "Residence",
                metadata: { type: wasShortlisted ? "remove" : "add" },
            });
        } catch (err) {
            // Roll back the optimistic changes on failure
            console.error("Shortlist toggle failed:", err);
            setMyShortlistedVillaIds((prev) => {
                const next = new Set(prev);
                if (wasShortlisted) next.add(villaId);
                else next.delete(villaId);
                return next;
            });
            setApiVillas((prev) =>
                prev.map((v) =>
                    v.id === villaId
                        ? { ...v, shortlistCount: Math.max(0, v.shortlistCount - delta) }
                        : v
                )
            );
        } finally {
            setShortlistBusyIds((prev) => {
                const next = new Set(prev);
                next.delete(villaId);
                return next;
            });
        }
    }, [isAuthenticated, navigate, myShortlistedVillaIds, shortlistBusyIds, trackAction]);

    // Listen for project status changes to re-fetch villa list
    useEffect(() => {
        if (!socket) return;

        const handleProjectLive = () => {
            console.log("VillaGrid: project:live received, re-fetching villas");
            fetchVillas();
        };

        const handleProjectStatusChanged = () => {
            console.log("VillaGrid: project:status-changed received, re-fetching villas");
            fetchVillas();
        };

        socket.on("project:live", handleProjectLive);
        socket.on("project:status-changed", handleProjectStatusChanged);

        return () => {
            socket.off("project:live", handleProjectLive);
            socket.off("project:status-changed", handleProjectStatusChanged);
        };
    }, [socket, fetchVillas]);

    // Listen for unit-level status changes (lock, unlock, expire, cancel, reserve)
    useEffect(() => {
        if (!socket) return;

        const updateUnitStatus = (unitId: string, newStatus: string) => {
            setApiVillas((prev) =>
                prev.map((v) =>
                    v.id === unitId ? { ...v, status: newStatus } : v
                )
            );
        };

        const handleUnitLocked = (data: { unitId: string }) => {
            updateUnitStatus(data.unitId, "LOCKED");
        };

        const handleUnitUnlocked = (data: { unitId: string }) => {
            updateUnitStatus(data.unitId, "AVAILABLE");
        };

        const handleUnitReserved = (data: { unitId: string }) => {
            updateUnitStatus(data.unitId, "RESERVED");
        };

        const handleReservationExpired = (data: { unitId: string }) => {
            updateUnitStatus(data.unitId, "AVAILABLE");
        };

        const handleReservationCancelled = (data: { unitId: string }) => {
            updateUnitStatus(data.unitId, "AVAILABLE");
        };

        const handleReservationUpdated = (data: { unitId: string; status: string }) => {
            if (data.status === "CONFIRMED") {
                updateUnitStatus(data.unitId, "RESERVED");
            }
        };

        // Live-update the total heart count when anyone shortlists/unshortlists
        const handleShortlistCountChanged = (data: { unitId: string; shortlistCount: number }) => {
            setApiVillas((prev) =>
                prev.map((v) =>
                    v.id === data.unitId
                        ? { ...v, shortlistCount: Math.max(0, data.shortlistCount) }
                        : v
                )
            );
        };

        socket.on("unit:locked", handleUnitLocked);
        socket.on("unit:unlocked", handleUnitUnlocked);
        socket.on("unit:reserved", handleUnitReserved);
        socket.on("reservation:expired", handleReservationExpired);
        socket.on("reservation:cancelled", handleReservationCancelled);
        socket.on("reservation:updated", handleReservationUpdated);
        socket.on("unit:shortlist-count-changed", handleShortlistCountChanged);

        return () => {
            socket.off("unit:locked", handleUnitLocked);
            socket.off("unit:unlocked", handleUnitUnlocked);
            socket.off("unit:reserved", handleUnitReserved);
            socket.off("reservation:expired", handleReservationExpired);
            socket.off("reservation:cancelled", handleReservationCancelled);
            socket.off("reservation:updated", handleReservationUpdated);
            socket.off("unit:shortlist-count-changed", handleShortlistCountChanged);
        };
    }, [socket]);

    // Sort all API villas on mount/fetch once
    const sortedApiVillas = useMemo(() => {
        return [...apiVillas].sort((a, b) => {
            const numA = parseInt(a.unitNumber, 10) || 0;
            const numB = parseInt(b.unitNumber, 10) || 0;
            return numA - numB;
        });
    }, [apiVillas]);

    // Check if there are any visible villas for the active filter
    const hasMatchingVillas = useMemo(() => {
        if (activeFilter === "ALL") return apiVillas.length > 0;
        return apiVillas.some((villa) => villa.unitType === activeFilter);
    }, [apiVillas, activeFilter]);

    // If the API request failed or returned no residences, surface a clear
    // empty/error state instead of falling back to outdated static data.
    const showEmptyState = !loading && (error || apiVillas.length === 0 || !hasMatchingVillas);

    return (
        <section
            id="available-villas"
            className="scroll-mt-[56px] sm:scroll-mt-[64px] px-4 sm:px-8 md:px-8 lg:px-16 pt-20 pb-12 md:pt-20 md:pb-16 lg:pt-24 lg:pb-24 bg-[#F5F2EBE5]"
        >
            {/* Shortlist toast notification */}
            <div
                className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 shadow-lg border transition-all duration-500 ease-out ${toast.show
                    ? "translate-x-0 opacity-100"
                    : "translate-x-[120%] opacity-0"
                    } ${toast.type === "success"
                        ? "bg-[#2C3E2D] border-[#4A6B4C] text-white"
                        : "bg-[#3D3928] border-[#6B6340] text-white"
                    }`}
            >
                <Heart size={16} fill="currentColor" className={toast.type === "success" ? "text-[#C9A96E] flex-shrink-0" : "text-[#A89B8C] flex-shrink-0"} />
                <span className="font-display text-[11px] tracking-[0.15em] uppercase">
                    {toast.message}
                </span>
            </div>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 md:mb-8 lg:mb-12 border-b-2 border-[#D1CDC7] pb-6 gap-5 md:gap-0">
                <div>
                    <h2 className="font-cinzel text-2xl sm:text-3xl md:text-2xl lg:text-3xl xl:text-4xl text-[#1A1A1A] mb-2 uppercase tracking-wide">
                        Available Residences
                    </h2>
                    <p className="font-lato text-[12px] md:text-[11px] lg:text-[12px] xl:text-[13px] tracking-[0.15em] uppercase text-[#7A7A7A] font-medium">
                        Private Introduction
                    </p>
                </div>
                <div className="flex items-center flex-wrap gap-x-5 gap-y-3 md:gap-x-4 lg:gap-x-6">
                    {filters.map((filter) => (
                        <button
                            key={filter}
                            onClick={() => setActiveFilter(filter)}
                            className={cn(
                                "font-display text-[12px] md:text-[11px] lg:text-[12px] xl:text-[13px] tracking-[0.1em] uppercase whitespace-nowrap pb-1 transition-colors font-medium",
                                activeFilter === filter
                                    ? "text-[#A69279] border-b-2 border-[#A69279]"
                                    : "text-[#7A7A7A] hover:text-[#A69279]"
                            )}
                        >
                            {filter}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-4 lg:gap-6">
                    {[...Array(6)].map((_, i) => (
                        <div
                            key={i}
                            className="aspect-[3/4] md:aspect-[4/5] bg-[#EAE8E2] animate-pulse"
                        />
                    ))}
                </div>
            ) : showEmptyState ? (
                <div className="flex flex-col items-center justify-center min-h-[300px] text-center py-16">
                    <h3 className="font-serif text-2xl text-[#1A1A1A] mb-3">
                        {error ? "Unable to load residences" : "No residences match your filter"}
                    </h3>
                    <p className="text-sm text-[#5A5A5A] font-light mb-6 max-w-sm">
                        {error
                            ? "We couldn't reach the residence service. Please try again in a moment."
                            : "Try selecting a different residence type."}
                    </p>
                    {error && (
                        <button
                            onClick={fetchVillas}
                            className="px-6 py-3 border border-[#1A1A1A] font-display text-[10px] tracking-[0.15em] uppercase text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white transition-colors"
                        >
                            Try Again
                        </button>
                    )}
                </div>
            ) : (
                /* Live API data with CSS-based display filtering (keeps elements mounted to prevent image re-decodes/flashing) */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-4 lg:gap-6">
                    {sortedApiVillas.map((villa) => {
                        const matchesFilter = activeFilter === "ALL" || villa.unitType === activeFilter;
                        return (
                            <div
                                key={villa.id}
                                style={{ display: matchesFilter ? "block" : "none" }}
                            >
                                <VillaCard
                                    villa={villa}
                                    isMyPending={
                                        (villa.status.toUpperCase() === "LOCKED" ||
                                            villa.status.toUpperCase() === "PENDING") &&
                                        myPendingVillaIds.has(villa.id)
                                    }
                                    isMyShortlisted={myShortlistedVillaIds.has(villa.id)}
                                    onToggleShortlist={handleToggleShortlist}
                                    shortlistBusy={shortlistBusyIds.has(villa.id)}
                                    backTo={activeFilter !== "ALL"
                                        ? `/?filter=${encodeURIComponent(activeFilter)}#available-villas`
                                        : "/#available-villas"}
                                />
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
