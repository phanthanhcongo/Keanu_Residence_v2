import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

type ApiVilla = {
    id: string;
    unitNumber: string;
    unitType: string;
    bedrooms: number;
    size: number;
    status: string;
    features?: Record<string, any>;
};

// Geometry-only data: SVG path + pin/card positions for each plot on the
// masterplan illustration. This is layout, not residence data, so it stays
// hard-coded. Type / stories / beds / land / interior come from the API
// (admin-managed) at render time.
interface ResidenceGeometry {
    id: number;
    title: string;
    path: string;
    x: number;
    y: number;
    cardX: number;
    cardY: number;
}

interface ResidenceData extends ResidenceGeometry {
    type: string;
    stories: string;
    beds: string;
    landArea: string;
    interiorArea: string;
}

const residenceGeometry: ResidenceGeometry[] = [
    {
        id: 1,
        title: "Residence 1",
        path: "M 1713,506 1770,403 1661,376 Q 1646,372 1646,378 Q 1608,375 1610,388 L 1607,402 Q 1557,410 1557,456 Z",
        x: 1663,
        y: 441,
        cardX: 1488,
        cardY: 516,
    },
    {
        id: 2,
        title: "Residence 2",
        path: "M 1308,387 1364,400 Q 1372,406 1368,406 L 1358,419 1490,464 1581,381 1509,349 1417,327 1404,332 1384,327 Q 1358,325 1360,335 L 1350,352 Q 1315,364 1308,387 Z",
        x: 1400,
        y: 370,
        cardX: 1225,
        cardY: 474,
    },
    {
        id: 3,
        title: "Residence 3",
        path: "M 1052,360 1052,379 1218,422 1241,411 Q 1230,400 1260,402 1260,392 1307,387 1315,363 1350,353 L 1360,332 Q 1370,320 1382,327 L 1393,325 1393,320 1221,278 1209,283 Q 1189,275 1170,303 Z",
        x: 1222,
        y: 350,
        cardX: 1047,
        cardY: 432,
    },
    {
        id: 4,
        title: "Residence 4",
        path: "M 1211,269 1117,260 Q 1020,255 917,261 L 818,299 1049,377 Z",
        x: 1014,
        y: 316,
        cardX: 839,
        cardY: 387,
    },
    {
        id: 5,
        title: "Residence 5",
        path: "M 1263,723 1523,804 1690,538 1684,510 1652,502 Q 1665,488 1655,483 L 1566,461 Q 1550,462 1541,475 L 1524,469 Z",
        x: 1476,
        y: 632,
        cardX: 903,
        cardY: 470,
    },
    {
        id: 6,
        title: "Residence 6",
        path: "M 1030,572 1068,588 Q 1140,580 1148,587 L 1270,607 Q 1294,625 1294,633 L 1303,635 1477,479 1407,435 1359,421 1369,402 1300,385 1268,393 Q 1261,400 1261,404 L 1247,431 1219,424 1031,548 Z",
        x: 1253,
        y: 510,
        cardX: 1080,
        cardY: 645,
    },
    {
        id: 7,
        title: "Residence 7",
        path: "M 947,579 1179,431 1181,413 971,359 881,392 738,468 Q 761,465 781,473 L 806,480 Q 820,490 807,495 L 807,508 863,526 Q 880,540 872,556 Z",
        x: 949,
        y: 449,
        cardX: 1191,
        cardY: 425,
    },
    {
        id: 8,
        title: "Residence 8",
        path: "M 813,302 518,414 698,476 993,348 Z",
        x: 755,
        y: 389,
        cardX: 580,
        cardY: 486,
    },
    {
        id: 9,
        title: "Residence 9",
        path: "M 706,732 911,591 872,554 Q 869,524 858,524 L 807,507 807,496 Q 815,483 806,483 L 771,470 Q 735,467 735,471 L 696,481 Q 684,490 696,499 L 675,522 468,634 Z",
        x: 689,
        y: 601,
        cardX: 921,
        cardY: 601,
    },
    {
        id: 10,
        title: "Residence 10",
        path: "M 511,415 222,524 469,632 671,520 693,502 Q 680,483 732,468 Z",
        x: 477,
        y: 523,
        cardX: 302,
        cardY: 644,
    },
];

// Render labels derived from API data — match the marketing vocabulary
// used elsewhere on the site (lowercase "rooftop", "guest suite").
function deriveStories(villa: ApiVilla): string {
    const levels = villa.features?.levels as string | undefined;
    if (levels) {
        // Lowercase "rooftop" / "ocean-view rooftop terrace" to match the
        // existing card vocabulary on the masterplan tooltip.
        return levels
            .replace(/Ocean-View Rooftop Terrace/gi, "ocean-view rooftop")
            .replace(/Rooftop/gi, "rooftop")
            .replace(/Single-storey/gi, "1 Storey");
    }
    return villa.unitType === "Type III" ? "1 Storey" : "2 Storey + rooftop";
}

function deriveBeds(villa: ApiVilla): string {
    const config = villa.features?.configuration as string | undefined;
    if (config) {
        // CSV uses "3 BR + Guest Suite"; lowercase the suffix for the tooltip.
        return config.replace(/Guest Suite/gi, "guest suite");
    }
    const hasGuest = !!villa.features?.guestSuite;
    return `${villa.bedrooms} BR${hasGuest ? " + guest suite" : ""}`;
}

interface MasterplanMapProps {
    showInfoStrip?: boolean;
    // Identifies where this map is rendered so the residence detail page can
    // send the user back to the right spot:
    //  - "masterplan": the full-screen /masterplan page
    //  - "home": the mini masterplan embedded on the home page (#explore-estate)
    origin?: "masterplan" | "home";
}

export function MasterplanMap({ showInfoStrip = true, origin = "masterplan" }: MasterplanMapProps) {
    const navigate = useNavigate();
    const [hoveredId, setHoveredId] = useState<number | null>(null);
    const [unitMap, setUnitMap] = useState<Record<number, ApiVilla> | null>(null);

    // `unitMap === null` means the reservation status hasn't loaded yet. We use
    // this to gate the pins so they never paint in the wrong (available) state
    // first and then flip to dark — which caused the flash on reload.
    const isLoaded = unitMap !== null;

    useEffect(() => {
        const fetchVillas = async () => {
            try {
                const res = await fetch(`${API_BASE}/units/villas`);
                if (!res.ok) throw new Error("Failed to fetch villas");
                const data: ApiVilla[] = await res.json();
                const map: Record<number, ApiVilla> = {};
                data.forEach((v) => {
                    const num = parseInt(v.unitNumber.replace(/[^\d]/g, ""), 10);
                    if (!Number.isNaN(num)) map[num] = v;
                });
                setUnitMap(map);
            } catch (err) {
                console.error("Failed to fetch villas for masterplan:", err);
                // Even on error, mark as loaded so the map doesn't hang blank.
                setUnitMap({});
            }
        };
        fetchVillas();
    }, []);

    const handleResidenceClick = (res: ResidenceData) => {
        const villa = unitMap?.[res.id];
        // Only navigate once the real villa record has loaded. Falling back to
        // the geometry index (1-10) sent users to the wrong villa (e.g. /villa/1)
        // when they clicked before the API responded.
        if (!villa?.id) return;
        navigate(`/villa/${villa.id}`, { state: { from: origin === "home" ? "home-masterplan" : "masterplan" } });
    };

    // Merge layout geometry with admin-managed residence specs from the API.
    // If the API hasn't loaded yet (or fails), the tooltip simply omits the
    // missing details rather than displaying stale hard-coded values.
    const residenceList: ResidenceData[] = residenceGeometry.map((geom) => {
        const villa = unitMap?.[geom.id];
        return {
            ...geom,
            type: villa?.unitType ?? "",
            stories: villa ? deriveStories(villa) : "",
            beds: villa ? deriveBeds(villa) : "",
            landArea: villa?.features?.land != null ? `${villa.features.land} m²` : "",
            interiorArea: villa?.size != null ? `${villa.size} m²` : "",
        };
    });

    return (
        <div className="relative w-full h-full overflow-hidden select-none">
            <img
                alt="Aerial background"
                src="/images/masterplan/ms.jpg"
                className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />

            <svg
                viewBox="0 0 2000 1125"
                className="absolute inset-0 w-full h-full object-cover pointer-events-auto z-10"
                preserveAspectRatio="xMidYMid slice"
            >
                {residenceList.map((res) => {
                    const isHovered = hoveredId === res.id;
                    const villa = unitMap?.[res.id];
                    const statusUp = villa?.status?.toUpperCase();
                    const isSold = statusUp === "SOLD";
                    const isReserved = statusUp === "RESERVED";
                    const isUnavailable = isSold || isReserved;
                    return (
                        <path
                            key={res.id}
                            d={res.path}
                            className={isUnavailable ? "cursor-not-allowed transition-all duration-500 ease-out" : "cursor-pointer transition-all duration-500 ease-out"}
                            style={{
                                fill: isSold
                                    ? (isHovered ? "rgba(185, 28, 28, 0.15)" : "rgba(185, 28, 28, 0.05)")
                                    : isReserved
                                        ? (isHovered ? "rgba(107, 114, 128, 0.15)" : "rgba(107, 114, 128, 0.05)")
                                        : (isHovered ? "rgba(255, 255, 255, 0.15)" : "transparent"),
                                stroke: isSold
                                    ? (isHovered ? "#B91C1C" : "rgba(185, 28, 28, 0.4)")
                                    : isReserved
                                        ? (isHovered ? "#6B7280" : "rgba(107, 114, 128, 0.4)")
                                        : (isHovered ? "#F5F2EA" : "transparent"),
                                strokeWidth: isUnavailable ? (isHovered ? 2.5 : 1.5) : (isHovered ? 2 : 0),
                            }}
                            onMouseEnter={() => setHoveredId(res.id)}
                            onMouseLeave={() => setHoveredId(null)}
                            onClick={() => isLoaded && !isUnavailable && handleResidenceClick(res)}
                        />
                    );
                })}

                <foreignObject
                    x={1100 - 120}
                    y={650.156 - 22}
                    width="240"
                    height="44"
                    className="overflow-visible pointer-events-none"
                >
                    <div className="rounded-full border border-white/35 bg-white px-3 py-1.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-black shadow-[0_10px_28px_rgba(0,0,0,0.28)] backdrop-blur-sm">
                        Residents' Pavilion
                    </div>
                </foreignObject>

                <foreignObject
                    x={1150.56 - 120}
                    y={970.156 - 22}
                    width="180"
                    height="44"
                    className="overflow-visible pointer-events-none"
                >
                    <div className="rounded-full border border-white/35 bg-white px-3 py-1.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-black shadow-[0_10px_28px_rgba(0,0,0,0.28)] backdrop-blur-sm">
                        Estate Entry
                    </div>
                </foreignObject>

                {isLoaded && residenceList.map((res) => {
                    const villa = unitMap?.[res.id];
                    const statusUp = villa?.status?.toUpperCase();
                    const isSold = statusUp === "SOLD";
                    const isReserved = statusUp === "RESERVED";
                    const isUnavailable = isSold || isReserved;
                    return (
                        <foreignObject
                            key={`pin-${res.id}`}
                            x={res.x - 30}
                            y={res.y - 30}
                            width="60"
                            height="60"
                            className="overflow-visible"
                        >
                            <div
                                className={`w-full h-full flex items-center justify-center pointer-events-auto transition-transform duration-300 ${isUnavailable ? "cursor-not-allowed opacity-80" : "cursor-pointer hover:scale-95"
                                    }`}
                                onMouseEnter={() => setHoveredId(res.id)}
                                onMouseLeave={() => setHoveredId(null)}
                                onClick={() => !isUnavailable && handleResidenceClick(res)}
                            >
                                <button
                                    type="button"
                                    className={`relative flex h-12 w-12 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 scale-100 opacity-100 ${isUnavailable
                                            ? "bg-[#333] text-white/50 border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
                                            : "bg-white text-slate-900 shadow-[0_10px_30px_rgba(255,255,255,0.35)]"
                                        }`}
                                    aria-label={res.title}
                                    disabled={isUnavailable}
                                >
                                    {!isUnavailable && <span className="absolute inset-0 animate-ping rounded-full bg-white/70" />}
                                    {!isUnavailable && <span className="absolute -inset-2.5 rounded-full border border-white/45" />}
                                    {isSold && <span className="absolute -inset-1.5 rounded-full border border-red-500/30" />}
                                    {isReserved && <span className="absolute -inset-1.5 rounded-full border border-gray-500/30" />}
                                    <span className="relative font-sans">{res.id}</span>
                                    {isUnavailable && (
                                        <span className={`absolute -top-1 -right-1 text-[8px] text-white px-1.5 py-0.5 rounded font-mono uppercase scale-90 tracking-widest leading-none font-bold shadow-md ${isSold ? "bg-red-600" : "bg-gray-600"
                                            }`}>
                                            {isSold ? "SOLD" : "RESERVED"}
                                        </span>
                                    )}
                                </button>
                            </div>
                        </foreignObject>
                    );
                })}

                {showInfoStrip && (
                    <foreignObject
                        x={1032 - 375}
                        y={1040}
                        width="750"
                        height="60"
                        className="overflow-visible pointer-events-none"
                    >
                        <div className="flex justify-center">
                            <div className="bg-[#121110]/95 border border-[#E0C496]/30 backdrop-blur-xl px-8 py-3 rounded-full flex gap-8 items-center text-[#F5F2EA]/80 font-mono text-[10px] tracking-[0.18em] uppercase shadow-2xl pointer-events-auto">
                                <span>● Hover plot to explore</span>
                                <span className="text-[#E0C496]">● Click to enter Residence</span>
                                <span>● 10 Prime Estates</span>
                            </div>
                        </div>
                    </foreignObject>
                )}

                {residenceList.map((res) => {
                    const isVisible = hoveredId === res.id;
                    const villa = unitMap?.[res.id];
                    const statusUp = villa?.status?.toUpperCase();
                    const isSold = statusUp === "SOLD";
                    const isReserved = statusUp === "RESERVED";
                    const isUnavailable = isSold || isReserved;
                    return (
                        <foreignObject
                            key={`card-${res.id}`}
                            x={res.cardX}
                            y={res.cardY}
                            width="390"
                            height="450"
                            className="overflow-visible pointer-events-none"
                        >
                            <div
                                style={{
                                    opacity: isVisible ? 1 : 0,
                                    transform: isVisible
                                        ? "translate3d(0, -10px, 0)"
                                        : "translate3d(0, 10px, 0)",
                                    pointerEvents: isVisible ? "auto" : "none",
                                }}
                                className={`w-[350px] bg-[#F5F2EA] px-8 py-8 text-[#564334] shadow-[0_18px_45px_rgba(0,0,0,0.22)] transition-all duration-300 ease-out pointer-events-auto border-t-4 ${isSold
                                        ? "cursor-not-allowed opacity-95 border-red-600"
                                        : isReserved
                                            ? "cursor-not-allowed opacity-95 border-gray-500"
                                            : "cursor-pointer border-transparent hover:border-[#E0C496]"
                                    }`}
                                onMouseEnter={() => setHoveredId(res.id)}
                                onMouseLeave={() => setHoveredId(null)}
                                onClick={() => !isUnavailable && handleResidenceClick(res)}
                            >
                                <div className="space-y-2 relative">
                                    {isUnavailable && (
                                        <div className={`absolute top-0 right-0 border px-3 py-1 font-mono text-[10px] tracking-[0.2em] uppercase font-bold rounded-sm animate-pulse ${isSold
                                                ? "bg-red-600/10 border-red-600/30 text-red-700"
                                                : "bg-gray-600/10 border-gray-600/30 text-gray-700"
                                            }`}>
                                            {isSold ? "SOLD" : "RESERVED"}
                                        </div>
                                    )}
                                    <p className="text-[15px] uppercase tracking-[0.18em] font-semibold">{res.type || "—"}</p>
                                    {res.stories && (
                                        <p className="text-[14px] uppercase tracking-[0.18em] text-[#564334]/72 font-light">
                                            {res.stories}
                                        </p>
                                    )}
                                    {res.beds && (
                                        <p className="text-[14px] uppercase tracking-[0.18em] text-[#564334]/72 font-light">
                                            {res.beds}
                                        </p>
                                    )}
                                    <div className="space-y-1 pt-2 text-[12px] uppercase tracking-[0.16em] text-[#564334]/60">
                                        {res.landArea && <p>Land area: {res.landArea}</p>}
                                        {res.interiorArea && <p>Interior area: {res.interiorArea}</p>}
                                    </div>
                                    {isUnavailable && (
                                        <p className={`pt-4 text-[11px] font-mono tracking-wider font-semibold uppercase ${isSold ? "text-red-600" : "text-gray-600"
                                            }`}>
                                            ✕ This residence is {isSold ? "fully sold" : "reserved"}
                                        </p>
                                    )}
                                </div>
                                <div className="mt-12 flex items-end justify-end gap-2">
                                    <span className="text-[28px] uppercase tracking-[0.06em] font-light">Residence</span>
                                    <span className="font-serif text-[78px] leading-none -mb-2 font-normal">{res.id}</span>
                                </div>
                            </div>
                        </foreignObject>
                    );
                })}
            </svg>
        </div>
    );
}
