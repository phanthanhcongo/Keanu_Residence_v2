import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    Plus,
    CheckCircle2,
    Circle,
    MessageCircle,
    Trash2,
} from "lucide-react";
import {
    getShortlist,
    removeFromShortlist,
    ShortlistItem,
} from "../services/shortlistService";
import { toUserErrorMessage } from "../utils/errorMessage";
import { useCurrency } from "../contexts/CurrencyContext";
import { CurrencySwitcher } from "../components/CurrencySwitcher";

/* ── readiness steps ── */
const readinessSteps = [
    {
        label: "Profile Complete",
        desc: "Identity and contact details confirmed",
        done: true,
        highlight: false,
        action: null as string | null,
    },
    {
        label: "Mobile verified",
        desc: "Required for secure reservation confirmation",
        done: true,
        highlight: false,
        action: null as string | null,
    }
];

/* helpers */
function formatVillaName(unitNumber: string): string {
    const numericPart = unitNumber.replace(/[^\d]/g, '');
    const padded = numericPart.length > 0 ? numericPart.padStart(2, '0') : unitNumber;
    return `Residence ${padded}`;
}

function formatVillaType(unitType: string | undefined): string {
    if (!unitType) return "Type I";
    const cleanType = unitType.trim();
    if (cleanType.toLowerCase().startsWith("type")) {
        return "Type" + cleanType.slice(4).toUpperCase();
    }
    return cleanType;
}

function formatBedroomDesc(bedrooms: number, unitType: string, features?: Record<string, any>): string {
    if (bedrooms === 1) return "1 bedroom";

    const typeNumMap: Record<string, number> = { 'Type I': 1, 'Type II': 2, 'Type III': 3, 'Type IV': 4 };
    const typeNum = typeNumMap[unitType] || 0;

    const hasGuestSuite = features && features.guestSuite !== undefined ? !!features.guestSuite : [1, 3, 4].includes(typeNum);
    if (!hasGuestSuite) {
        return `${bedrooms} bedroom`;
    }

    const hasSeparateGuestSuite = [1, 3, 4].includes(typeNum);
    const guestSuiteText = hasSeparateGuestSuite ? "separate guest suite" : "guest suite";

    return `${bedrooms} bedroom + ${guestSuiteText}`;
}

function getStatusLabel(status: string | undefined): string {
    if (!status) return "AVAILABLE";
    const statusUp = status.toUpperCase();
    if (statusUp === "UNAVAILABLE") return "NOT RELEASED";
    if (statusUp === "LOCKED" || statusUp === "PENDING") return "HELD";
    return statusUp;
}

function formatLevels(unitType: string, features?: Record<string, any>): string {
    if (features?.levels) return features.levels;
    if (unitType === 'Type III') return 'Single-storey';
    return '2 Storey + Rooftop';
}

// Prices are stored in USD on the backend. Use the live FX rate from
// CurrencyContext to render in any selected currency.
function formatPriceFromUSD(amountUSD: number | null | undefined, currency: string, rates: Record<string, number>): string {
    if (!amountUSD) return "Price on request";
    if (currency === "USD") {
        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(amountUSD);
    }

    const rate = rates[currency] ?? 1;
    const converted = amountUSD * rate;
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(converted);
}

function formatShortPriceFromUSD(amountUSD: number | null | undefined, currency: string, rates: Record<string, number>): string {
    if (!amountUSD) return "Price on request";

    let converted = amountUSD;
    if (currency !== "USD") {
        const rate = rates[currency] ?? 1;
        converted = amountUSD * rate;
    }

    if (currency === "IDR") {
        const billion = converted / 1_000_000_000;
        return `Rp ${billion.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}B`;
    }

    // For other currencies, format in Millions if >= 1,000,000
    if (converted >= 1_000_000) {
        const million = converted / 1_000_000;
        const formatted = new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(1.00); // returns "$1.00", "A$1.00", "€1.00"

        // Extract prefix before the number
        const prefix = formatted.split("1.00")[0] || "";
        const suffix = formatted.split("1.00")[1] || "";
        return `${prefix}${million.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M${suffix}`;
    }

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(converted);
}

export default function Shortlist() {
    const { currency, rates } = useCurrency();
    const [items, setItems] = useState<ShortlistItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [removingId, setRemovingId] = useState<string | null>(null);

    useEffect(() => {
        async function fetchShortlist() {
            try {
                const response = await getShortlist();
                setItems(response.data);
                setError(null);
            } catch (err: any) {
                console.error("Failed to fetch shortlist:", err);
                setError(toUserErrorMessage(err, "Failed to load shortlist"));
            } finally {
                setLoading(false);
            }
        }
        fetchShortlist();
    }, []);

    const handleRemove = async (unitId: string) => {
        setRemovingId(unitId);
        try {
            await removeFromShortlist(unitId);
            setItems((prev) => prev.filter((item) => item.unitId !== unitId));
        } catch (err: any) {
            console.error("Failed to remove from shortlist:", err);
        } finally {
            setRemovingId(null);
        }
    };

    const handleViewDetails = (item: ShortlistItem, e: React.MouseEvent) => {
        if (item.unit.status?.toLowerCase() === 'reserved' || item.unit.status?.toLowerCase() === 'sold') {
            e.preventDefault();
        }
    };

    return (
        <>
            <section className="px-6 md:px-12 lg:px-16 py-10 md:py-14">
                {/* ── Two‑column layout ── */}
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] min-h-[70vh]">
                    {/* ═══ Left: Header & Residence Cards ═══ */}
                    <div className="lg:pr-14">
                        {/* ── Header ── */}
                        <div className="mb-14">
                            <span className="font-display text-[13px] tracking-[0.15em] uppercase text-[#A89279] block mb-3 font-medium">
                                Private Selection
                            </span>
                            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6 border-b border-[#EBEAE5] pb-6">
                                <div>
                                    <h1 className="font-serif text-5xl md:text-6xl text-[#2C352E] leading-tight mb-2">
                                        Selected Residences
                                    </h1>
                                    {!loading && items.length > 0 && (
                                        <p className="font-display text-[11px] tracking-[0.15em] uppercase text-[#9FA09D] font-bold">
                                            <span>{items.length} Residences Selected</span>
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-4 self-start md:self-end">
                                    <span className="font-display text-[11px] tracking-[0.15em] uppercase text-[#8C7E6D] font-bold">
                                        Currency:
                                    </span>
                                    <CurrencySwitcher size="compact" />
                                </div>
                            </div>
                        </div>

                        {loading ? (
                            /* Loading skeleton */
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                                {[...Array(3)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="border border-[#EBEAE5] bg-white flex flex-col"
                                    >
                                        <div className="aspect-[4/3] bg-[#EAE8E2] animate-pulse" />
                                        <div className="p-5 space-y-3">
                                            <div className="h-4 bg-[#EAE8E2] animate-pulse rounded w-2/3" />
                                            <div className="h-3 bg-[#EAE8E2] animate-pulse rounded w-1/2" />
                                            <div className="h-3 bg-[#EAE8E2] animate-pulse rounded w-1/3" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : error ? (
                            /* Error state */
                            <div className="flex flex-col items-center justify-center min-h-[300px] text-center">
                                <p className="text-sm text-[#5A5A5A] mb-4">{error}</p>
                                <button
                                    onClick={() => window.location.reload()}
                                    className="px-6 py-3 border border-[#1A1A1A] font-display text-[10px] tracking-[0.15em] uppercase text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white transition-colors"
                                >
                                    Try Again
                                </button>
                            </div>
                        ) : items.length === 0 ? (
                            /* Empty state */
                            <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
                                <div className="w-16 h-16 flex items-center justify-center border border-[#EBEAE5] mb-6">
                                    <Plus size={24} className="text-[#A89B8C]" />
                                </div>
                                <h3 className="font-serif text-2xl text-[#1A1A1A] mb-3">
                                    Your Shortlist is Empty
                                </h3>
                                <p className="text-sm text-[#5A5A5A] font-light mb-8 max-w-sm">
                                    Explore our residences and add your favourite ones to start building your private selection.
                                </p>
                                <Link
                                    to="/#available-villas"
                                    className="px-8 py-4 bg-[#1A1A1A] text-white font-display text-[10px] tracking-[0.15em] uppercase hover:bg-[#333] transition-colors"
                                >
                                    Browse Residences
                                </Link>
                            </div>
                        ) : (
                            /* Shortlist cards */
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-8">
                                    {items.map((item) => (
                                        <div
                                            key={item.id}
                                            className="group bg-white flex flex-col border border-[#EBEAE5]"
                                        >
                                            {/* Image */}
                                            <Link
                                                to={item.unit.status?.toLowerCase() === 'reserved' || item.unit.status?.toLowerCase() === 'sold' ? "#" : `/villa/${item.unit.id}`}
                                                onClick={(e) => {
                                                    if (item.unit.status?.toLowerCase() === 'reserved' || item.unit.status?.toLowerCase() === 'sold') {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                className={`relative aspect-[4/3] overflow-hidden bg-[#F5F2EB] block ${item.unit.status?.toLowerCase() === 'reserved' || item.unit.status?.toLowerCase() === 'sold' ? 'cursor-default' : ''}`}
                                            >
                                                <img
                                                    src={
                                                        item.unit.imageUrls?.[0] ||
                                                        "/images/unit_images/3.png"
                                                    }
                                                    alt={formatVillaName(item.unit.unitNumber)}
                                                    className={`w-full h-full object-cover transition-transform duration-700 ${item.unit.status?.toLowerCase() === 'reserved' || item.unit.status?.toLowerCase() === 'sold' ? '' : 'group-hover:scale-105'}`}
                                                    referrerPolicy="no-referrer"
                                                />
                                                <div className="absolute top-4 right-4 px-3 py-1 bg-[#2C352E]/70 backdrop-blur-sm text-white font-display text-[10px] tracking-[0.1em] uppercase">
                                                    {getStatusLabel(item.unit.status)}
                                                </div>
                                            </Link>

                                            {/* Info */}
                                            <div className="p-4 md:px-3 md:py-4 flex flex-col flex-1">
                                                <div className="flex items-baseline justify-between mb-6">
                                                    <h3 className="font-serif text-[26px] text-[#2C352E] font-medium">
                                                        {formatVillaName(item.unit.unitNumber)}
                                                    </h3>
                                                    <span className="font-display text-[15px] font-medium text-[#9FA09D] whitespace-nowrap">
                                                        {formatShortPriceFromUSD(item.unit.launchPrice || item.unit.price, currency, rates)}
                                                    </span>
                                                </div>

                                                {/* Grouped & Balanced Detailed Specifications */}
                                                <div className="flex flex-col gap-y-2 text-[10px] md:text-[11px] font-display tracking-[0.08em] uppercase text-[#7A7A7A] mb-8 font-semibold">
                                                    {/* Row 1: Style & Structure */}
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[#1A1A1A]">{formatVillaType(item.unit.unitType)}</span>
                                                        <span className="text-[#D5D3CC]">·</span>
                                                        <span>{formatLevels(formatVillaType(item.unit.unitType), item.unit.features)}</span>
                                                    </div>
                                                    
                                                    {/* Row 2: Living Spaces */}
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[#1A1A1A]">{formatBedroomDesc(item.unit.bedrooms, formatVillaType(item.unit.unitType), item.unit.features)}</span>
                                                        <span className="text-[#D5D3CC]">·</span>
                                                        <span>{item.unit.bathrooms} Bath</span>
                                                    </div>
                                                    
                                                    {/* Row 3: Land & Build Area */}
                                                    <div className="flex items-center gap-2">
                                                        <span>Land {item.unit.features?.land ? `${item.unit.features.land} m²` : "—"}</span>
                                                        <span className="text-[#D5D3CC]">·</span>
                                                        <span>Int {item.unit.size} m²</span>
                                                    </div>
                                                    
                                                    {/* Row 4: Environment Setting */}
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[#A89279] font-bold">{item.unit.bedrooms > 4 ? 'Ocean View' : 'Garden View'}</span>
                                                    </div>
                                                </div>

                                                <div className="mt-auto flex items-center justify-between gap-3 pt-7 border-t border-[#EBEAE5]">
                                                    {item.unit.status?.toLowerCase() === 'reserved' || item.unit.status?.toLowerCase() === 'sold' ? (
                                                        <div className="flex items-center gap-2 font-display text-[10px] tracking-[0.2em] uppercase text-[#9FA09D] font-bold">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-[#9FA09D]"></span>
                                                            NOT RELEASED
                                                        </div>
                                                    ) : (
                                                        <Link
                                                            to={`/villa/${item.unit.id}`}
                                                            onClick={(e) => handleViewDetails(item, e)}
                                                            className="flex items-center gap-2 font-display text-[10px] tracking-[0.2em] uppercase text-[#2C352E] hover:text-[#A5815F] transition-colors font-bold"
                                                        >
                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mb-0.5">
                                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                                                <circle cx="12" cy="12" r="3" />
                                                            </svg>
                                                            <div className="flex flex-col items-start text-left leading-[1.6]">
                                                                <span>VIEW</span>
                                                                <span>RESIDENCE</span>
                                                            </div>
                                                        </Link>
                                                    )}
                                                    <button
                                                        onClick={() => handleRemove(item.unitId)}
                                                        disabled={removingId === item.unitId}
                                                        className="px-5 py-2 border border-[#A5815F] font-display text-[10px] tracking-[0.2em] uppercase text-[#A5815F] hover:bg-red-500 hover:text-white hover:border-red-500 transition-all font-bold disabled:opacity-50"
                                                    >
                                                        {removingId === item.unitId ? "Removing..." : "REMOVE"}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {/* Explore More tile */}
                                    <Link
                                        to="/#available-villas"
                                        className="group flex flex-col items-center justify-center gap-4 min-h-[420px] border border-dashed border-[#D5D3CC] hover:border-[#A89279] transition-colors cursor-pointer"
                                    >
                                        <div className="w-12 h-12 flex items-center justify-center border border-[#D5D3CC] group-hover:border-[#A89279] transition-colors">
                                            <Plus size={20} className="text-[#A89279]" />
                                        </div>
                                        <span className="font-display text-[12px] tracking-[0.15em] uppercase text-[#A89279] font-bold">
                                            Explore More Residences
                                        </span>
                                    </Link>
                                </div>

                                {/* ═══ Quick Comparison Section ═══ */}
                                {items.length > 1 && (
                                    <div className="mt-20 pt-16 border-t border-[#EBEAE5]">
                                        <span className="font-display text-[13px] tracking-[0.15em] uppercase text-[#A89279] block mb-3 font-medium">
                                            Side-by-Side Analysis
                                        </span>
                                        <h2 className="font-serif text-3xl md:text-4xl text-[#2C352E] mb-10 leading-tight">
                                            Quick Comparison
                                        </h2>
                                        
                                        <div className="overflow-x-auto pb-4 -mx-6 px-6 md:mx-0 md:px-0 scrollbar-thin">
                                            <div className="min-w-[700px] grid" style={{ gridTemplateColumns: `180px repeat(${items.length}, 1fr)` }}>
                                                {/* Header Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#9FA09D] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Residence
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="font-serif text-[17px] text-[#2C352E] font-medium py-4 px-6 border-b border-[#EBEAE5] bg-white flex flex-col justify-end">
                                                        <span className="text-[10px] font-display tracking-[0.15em] uppercase text-[#A89279] block mb-1">
                                                            {formatVillaType(item.unit.unitType)}
                                                        </span>
                                                        {formatVillaName(item.unit.unitNumber)}
                                                    </div>
                                                ))}

                                                {/* Price Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Price
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="font-display text-[14px] text-[#A5815F] font-bold py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center">
                                                        {formatShortPriceFromUSD(item.unit.launchPrice || item.unit.price, currency, rates)}
                                                    </div>
                                                ))}

                                                {/* Type Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Type
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="text-sm text-[#4A4A4A] font-display py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center font-medium">
                                                        {formatVillaType(item.unit.unitType)}
                                                    </div>
                                                ))}

                                                {/* Levels Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Levels
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="text-sm text-[#4A4A4A] py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center font-light">
                                                        {formatLevels(formatVillaType(item.unit.unitType), item.unit.features)}
                                                    </div>
                                                ))}

                                                {/* Bedrooms Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Bedrooms
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="text-sm text-[#4A4A4A] py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center font-light leading-relaxed">
                                                        {formatBedroomDesc(item.unit.bedrooms, formatVillaType(item.unit.unitType), item.unit.features)}
                                                    </div>
                                                ))}

                                                {/* Bathrooms Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Bathrooms
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="text-sm text-[#4A4A4A] py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center font-light font-medium">
                                                        {item.unit.bathrooms} Bathrooms
                                                    </div>
                                                ))}

                                                {/* Land Area Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Land Area
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="text-sm text-[#4A4A4A] py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center font-light">
                                                        {item.unit.features?.land ? `${item.unit.features.land} m²` : "—"}
                                                    </div>
                                                ))}

                                                {/* Interior Area Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 border-b border-[#EBEAE5] flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Interior Area
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="text-sm text-[#4A4A4A] py-4 px-6 border-b border-[#EBEAE5] bg-white flex items-center font-light">
                                                        {item.unit.size} m²
                                                    </div>
                                                ))}

                                                {/* Actions Row */}
                                                <div className="font-display text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] font-bold py-4 flex items-center bg-[#FDFDFB] sticky left-0 z-10">
                                                    Actions
                                                </div>
                                                {items.map((item) => (
                                                    <div key={item.id} className="py-4 px-6 flex items-center gap-3 bg-white">
                                                        <Link
                                                            to={`/villa/${item.unit.id}`}
                                                            className="font-display text-[10px] tracking-[0.15em] uppercase text-[#2C352E] hover:text-[#A5815F] font-bold underline"
                                                        >
                                                            View
                                                        </Link>
                                                        <button
                                                            onClick={() => handleRemove(item.unitId)}
                                                            className="font-display text-[10px] tracking-[0.15em] uppercase text-red-500 hover:text-red-700 font-bold underline"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {/* ═══ Right Sidebar ═══ */}
                    <aside className="flex flex-col gap-5 mt-6 lg:mt-0 lg:sticky lg:top-28 lg:self-start">
                        {/* ── Reservation Readiness ── */}
                        <div className="bg-white border border-[#EBEAE5] p-7">
                            <h3 className="font-serif text-xl text-[#1A1A1A] mb-1">
                                Reservation Readiness
                            </h3>
                            <p className="text-[13px] text-[#8C7E6D] mb-6 leading-relaxed">
                                Complete these steps so reservation can proceed when selection opens
                            </p>

                            <div className="flex flex-col gap-5">
                                {readinessSteps.map((step) => (
                                    <div key={step.label} className="flex items-start gap-3">
                                        {step.done ? (
                                            <CheckCircle2
                                                size={20}
                                                className="text-[#A89B8C] mt-0.5 shrink-0"
                                            />
                                        ) : step.highlight ? (
                                            <div className="w-5 h-5 rounded-full border-2 border-[#C4956A] flex items-center justify-center mt-0.5 shrink-0">
                                                <div className="w-2 h-2 rounded-full bg-[#C4956A]" />
                                            </div>
                                        ) : (
                                            <Circle
                                                size={20}
                                                className="text-[#D5D3CC] mt-0.5 shrink-0"
                                            />
                                        )}

                                        <div>
                                            <span
                                                className={`font-display text-[13px] tracking-[0.05em] uppercase block mb-0.5 ${step.done || step.highlight
                                                    ? "text-[#1A1A1A] font-bold"
                                                    : "text-[#4A4A4A] font-medium"
                                                    }`}
                                            >
                                                {step.label}
                                            </span>
                                            <span className="text-[12px] text-[#7A7A7A] leading-relaxed block">
                                                {step.desc}
                                            </span>
                                            {step.action && (
                                                <button className="text-[11px] text-[#1A1A1A] underline mt-1 hover:text-[#A89B8C] transition-colors">
                                                    {step.action}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* ── Private Advisor ── */}
                        <div className="bg-[#FAFAF8] border border-[#EBEAE5] p-7">
                            <h4 className="font-serif text-lg italic text-[#1A1A1A] mb-2">
                                Private Advisor
                            </h4>
                            <p className="text-[13px] text-[#7A7A7A] leading-relaxed mb-5">
                                Need assistance refining your shortlist? Your Keanu advisor is available for a private consultation
                            </p>
                            <a
                                href="https://wa.me/6281125503262?text=Hi%2C%20I%27d%20like%20to%20schedule%20a%20private%20consultation%20about%20Keanu%20residences."
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full flex items-center justify-center gap-2 py-4 bg-[#C4956A] text-white font-display text-[13px] tracking-[0.15em] uppercase hover:bg-[#b3845c] transition-colors font-semibold"
                            >
                                <MessageCircle size={15} />
                                Schedule a private call
                            </a>
                        </div>
                    </aside>
                </div>
            </section>
        </>
    );
}
