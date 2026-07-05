import React from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { cn } from "../utils/cn";
import { useCurrency } from "../contexts/CurrencyContext";
import { CachedImage } from "./CachedImage";

// Prices are stored in USD on the backend. Cards display them in the active
// display currency (the admin-configured default, or the visitor's own choice
// if they've picked one), converted with the live exchange rates.

export type ApiVilla = {
    id: string;
    unitNumber: string;
    unitType: string;
    size: number;
    bedrooms: number;
    bathrooms: number;
    price: number;
    launchPrice: number | null;
    status: string;
    shortlistCount: number;
    imageUrls: string[];
    features: Record<string, any>;
    project: {
        id: string;
        name: string;
        slug: string;
        location: string;
    };
};

// Format bedroom description with guest suite
function formatBedroomDesc(bedrooms: number, unitType: string, features?: Record<string, any>): string {
    if (bedrooms === 1) return "1 bedroom";

    const typeNumMap: Record<string, number> = { 'Type I': 1, 'Type II': 2, 'Type III': 3, 'Type IV': 4 };
    const typeNum = typeNumMap[unitType] || 0;

    // Check features or default by type
    const hasGuestSuite = features && features.guestSuite !== undefined ? !!features.guestSuite : [1, 3, 4].includes(typeNum);
    if (!hasGuestSuite) {
        return `${bedrooms} bedroom`;
    }

    // Types 1, 3 and 4 (Type I, III, IV) have separate guest suite
    const hasSeparateGuestSuite = [1, 3, 4].includes(typeNum);
    const guestSuiteText = hasSeparateGuestSuite ? "separate guest suite" : "guest suite";

    return `${bedrooms} bedroom + ${guestSuiteText}`;
}

function formatLevels(unitType: string, features?: Record<string, any>): string {
    if (features?.levels) return features.levels;
    // Fallback only used when API has no levels field. Matches CSV vocabulary:
    // Type III is single-storey; Types I/II/IV are 2 Storey + Rooftop.
    if (unitType === 'Type III') return 'Single-storey';
    return '2 Storey + Rooftop';
}

function formatVillaName(unitNumber: string): string {
    const numericPart = unitNumber.replace(/[^\d]/g, '');
    const padded = numericPart.length > 0 ? numericPart.padStart(2, '0') : unitNumber;
    return `Residence ${padded}`;
}

// Format a USD-native amount into the given display currency, keeping the
// compact whole-number style used on cards (no decimals).
function formatCardPrice(
    amountUSD: number | null | undefined,
    currency: string,
    rates: Record<string, number>,
): string {
    if (!amountUSD) return "Price on request";
    const rate = currency === "USD" ? 1 : (rates[currency] ?? 1);
    const converted = amountUSD * rate;
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(converted);
}

function getStatusStyle(status: string): string {
    switch (status.toUpperCase()) {
        case "AVAILABLE":
            return "bg-white/20 backdrop-blur-sm border-white/30 text-white";
        case "RESERVED":
            return "bg-[#6B7280]/90 backdrop-blur-md border-[#6B7280] text-white";
        case "SOLD":
            return "bg-[#B91C1C]/90 backdrop-blur-md border-[#B91C1C] text-white";
        case "LOCKED":
        case "PENDING":
            return "bg-[#475569]/90 backdrop-blur-md border-[#475569] text-white";
        case "UNAVAILABLE":
            return "bg-[#6B7280]/90 backdrop-blur-md border-[#6B7280] text-white";
        default:
            return "bg-white/20 backdrop-blur-sm border-white/30 text-white";
    }
}

function getStatusLabel(status: string): string {
    const statusUp = status.toUpperCase();
    if (statusUp === "LOCKED" || statusUp === "PENDING") return "HELD";
    if (statusUp === "UNAVAILABLE") return "NOT RELEASED";
    return status;
}

interface VillaCardProps {
    villa: ApiVilla;
    isMyPending: boolean;
    isMyShortlisted: boolean;
    backTo: string;
    onToggleShortlist?: (villaId: string) => void;
    shortlistBusy?: boolean;
}

export const VillaCard = React.memo(function VillaCard({ villa, isMyPending, isMyShortlisted, backTo, onToggleShortlist, shortlistBusy = false }: VillaCardProps) {
    const { currency, rates } = useCurrency();
    const statusUp = villa.status.toUpperCase();
    const isReserved = statusUp === "RESERVED";
    const isSold = statusUp === "SOLD";
    const isPendingStatus = statusUp === "LOCKED" || statusUp === "PENDING";
    const currentPrice = villa.price;
    const launchPrice = villa.launchPrice;
    const displayAmount = launchPrice ? Math.min(currentPrice || launchPrice, launchPrice) : currentPrice;
    const displayPrice = formatCardPrice(displayAmount, currency, rates);

    // Unavailable if reserved, sold, or pending by another user
    const isUnavailable = isReserved || isSold || (isPendingStatus && !isMyPending);

    const handleHeartClick = (e: React.MouseEvent) => {
        // The card itself is a <Link>; stop navigation when tapping the heart.
        e.preventDefault();
        e.stopPropagation();
        if (shortlistBusy) return;
        onToggleShortlist?.(villa.id);
    };

    // Clickable shortlist control. Keeps the original gold "Shortlisted" badge
    // when the current user has shortlisted, and shows the live total count
    // (from the DB via villa.shortlistCount) centered inside the heart.
    // The number is only rendered when at least one person has shortlisted.
    const showCount = villa.shortlistCount > 0;

    const shortlistHeart = (
        <button
            type="button"
            onClick={handleHeartClick}
            disabled={shortlistBusy}
            aria-pressed={isMyShortlisted}
            aria-label={isMyShortlisted ? "Remove from shortlist" : "Add to shortlist"}
            title={
                showCount
                    ? `${villa.shortlistCount} ${villa.shortlistCount === 1 ? "person has" : "people have"} shortlisted this residence`
                    : "Add to shortlist"
            }
            className={cn(
                "flex items-center justify-center gap-1 lg:gap-1.5 px-2 lg:px-3 border font-display text-[10px] lg:text-[11px] tracking-[0.1em] lg:tracking-[0.15em] uppercase shadow-lg font-bold transition-all duration-200 hover:brightness-110 active:scale-95 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 h-full box-border leading-none pt-0.5",
                isMyShortlisted
                    ? "bg-[#C9A96E] border-[#E8D5A3] text-[#1A1A1A]"
                    : "bg-black/30 backdrop-blur-sm border-white/40 text-white hover:bg-black/45",
                shortlistBusy && "animate-pulse"
            )}
        >
            <Heart fill={isMyShortlisted ? "currentColor" : "none"} className="w-[11px] h-[11px] lg:w-[13px] lg:h-[13px] -mt-0.5" />
            <span>Shortlist{isMyShortlisted ? "ed" : ""}</span>
            {showCount && (
                <span className="font-bold tabular-nums">
                    {villa.shortlistCount}
                </span>
            )}
        </button>
    );

    const cardContent = (
        <>
            <CachedImage
                src={villa.imageUrls?.[0] || "/images/unit_primary/Villa exterior with pool at dusk.png"}
                alt={formatVillaName(villa.unitNumber)}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1.5s] ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent z-0 pointer-events-none" />

            {/* Shortlist heart with total count — always on top-right, above any overlay */}
            {onToggleShortlist && (
                <div className="absolute top-4 right-4 md:top-4 md:right-4 lg:top-5 lg:right-5 z-30 flex h-[24px] lg:h-[28px] items-center">
                    {shortlistHeart}
                </div>
            )}

            {isReserved ? (
                <div className="absolute inset-0 bg-[#6B7280]/75 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center gap-2 lg:gap-3">
                    <span className="font-cinzel text-white text-lg md:text-xl lg:text-2xl xl:text-3xl tracking-[0.2em] uppercase drop-shadow-lg">
                        Reserved
                    </span>
                </div>
            ) : isSold ? (
                <div className="absolute inset-0 bg-[#6B7280]/75 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center gap-2 lg:gap-3">
                    <span className="font-cinzel text-white text-lg md:text-xl lg:text-2xl xl:text-3xl tracking-[0.2em] uppercase drop-shadow-lg">
                        Sold
                    </span>

                </div>
            ) : isPendingStatus && !isMyPending ? (
                <div className="absolute inset-0 bg-[#6B7280]/75 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center gap-2 lg:gap-3">
                    <span className="font-cinzel text-white text-lg md:text-xl lg:text-2xl xl:text-3xl tracking-[0.2em] uppercase drop-shadow-lg">
                        Held
                    </span>
                </div>
            ) : isMyPending ? (
                <div className="absolute inset-0 bg-black/40 z-10 flex flex-col items-center justify-center gap-2.5 lg:gap-4">
                    <span className="inline-block px-4 py-2 md:px-4 md:py-2 lg:px-5 lg:py-2.5 bg-[#C9A96E] text-[#1A1A0A] font-display text-[11px] md:text-[11px] lg:text-[13px] tracking-[0.15em] uppercase font-bold shadow-lg animate-pulse">
                        Continue Checkout →
                    </span>
                    <span className="font-lato text-white text-[10px] md:text-[10px] lg:text-[12px] tracking-[0.15em] uppercase font-bold">
                        Your reservation is active
                    </span>
                </div>
            ) : (
                <>
                    <div className="absolute top-4 left-4 md:top-4 md:left-4 lg:top-5 lg:left-5 z-10 flex h-[24px] lg:h-[28px] items-center">
                        <span className={cn(
                            "flex items-center justify-center px-2 lg:px-3 border font-display text-[10px] lg:text-[11px] tracking-[0.1em] lg:tracking-[0.15em] uppercase font-bold h-full box-border leading-none pt-0.5",
                            getStatusStyle(villa.status)
                        )}>
                            {getStatusLabel(villa.status)}
                        </span>
                    </div>

                    <div className="absolute bottom-10 left-5 right-5 md:bottom-10 md:left-5 md:right-5 lg:bottom-12 lg:left-6 lg:right-6 xl:bottom-[60px] xl:left-8 xl:right-8 z-10">
                        <h3 className="font-cinzel text-2xl sm:text-3xl md:text-2xl lg:text-3xl xl:text-4xl text-white mb-1.5 md:mb-1 xl:mb-2 uppercase tracking-wide font-normal leading-tight">
                            {formatVillaName(villa.unitNumber)}
                        </h3>
                        <p className="font-display text-[11px] md:text-[11px] lg:text-[12px] xl:text-[13px] tracking-[0.15em] lg:tracking-[0.2em] uppercase text-white font-semibold mb-1.5 md:mb-1 xl:mb-2">
                            {villa.unitType}
                        </p>
                        <p className="font-lato text-[12px] md:text-[11px] lg:text-[12px] xl:text-[14px] text-white font-medium mb-0.5 xl:mb-1">
                            {formatBedroomDesc(villa.bedrooms, villa.unitType, villa.features)}
                        </p>
                        <p className="font-lato text-[12px] md:text-[11px] lg:text-[12px] xl:text-[14px] text-white/90 font-medium mb-1 xl:mb-1.5">
                            {formatLevels(villa.unitType, villa.features)}
                        </p>
                        <p className="font-lato text-[11px] md:text-[10px] lg:text-[11px] xl:text-[13px] tracking-wide uppercase text-white/90 font-medium">
                            Interior {villa.size} m2 | Land {villa.features?.land || '—'} m2
                        </p>
                        <div className="mt-2 lg:mt-3 flex flex-col gap-0.5">
                            <p className="font-display text-[11px] md:text-[10px] lg:text-[11px] xl:text-[12px] tracking-[0.16em] uppercase text-white font-bold">
                                From {displayPrice}
                            </p>
                        </div>
                    </div>
                </>
            )}
        </>
    );

    if (isUnavailable) {
        return (
            <div className="relative aspect-[3/4] md:aspect-[4/5] overflow-hidden bg-[#EAE8E2] sm:shadow cursor-not-allowed select-none">
                {cardContent}
            </div>
        );
    }

    return (
        <Link
            to={`/villa/${villa.id}`}
            state={{ from: "collection", backTo }}
            className="group relative aspect-[3/4] md:aspect-[4/5] overflow-hidden bg-[#EAE8E2] block sm:shadow hover:shadow-lg transition-all"
        >
            {cardContent}
        </Link>
    );
});
