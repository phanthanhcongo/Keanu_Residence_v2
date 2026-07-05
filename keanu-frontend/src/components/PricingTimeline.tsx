import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useCurrency } from "../contexts/CurrencyContext";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

type ApiVilla = {
    id: string;
    unitNumber: string;
    unitType: string;
    bedrooms: number;
    price: number;
    launchPrice: number | null;
    features?: Record<string, any>;
};

type Property = {
    type: string;       // grouping label e.g. "Type I - 4 Bedroom"
    unit: string;       // display label e.g. "Two"
    unitNumber: string; // raw "1".."10"
    basePrice: number;  // USD opening release price (admin-driven)
};

const NUMBER_WORDS: Record<number, string> = {
    1: "One", 2: "Two", 3: "Three", 4: "Four", 5: "Five",
    6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten",
};

function unitNumberToWord(unitNumber: string): string {
    const n = parseInt(unitNumber.replace(/[^\d]/g, ""), 10);
    return NUMBER_WORDS[n] || unitNumber;
}

// Match the type-grouping label used in the dropdown ("Type I - 4 Bedroom").
// The "bedroom" count for the grouping label includes the guest suite if any
// (i.e. 3 BR + Guest Suite => 4 Bedroom), to match how units are marketed.
function buildTypeLabel(villa: ApiVilla): string {
    const hasGuestSuite = !!villa.features?.guestSuite;
    const bedroomCount = villa.bedrooms + (hasGuestSuite ? 1 : 0);
    return `${villa.unitType} - ${bedroomCount} Bedroom`;
}

const currencies = ["USD", "IDR", "AUD", "HKD", "SGD", "AED", "EUR", "KRW", "CNY"] as const;

// Fallback rates (1 USD → currency) used until the live fetch completes / if it fails.
// Approximate snapshot values; live rates from open.er-api.com (USD-base) override on mount.
const FALLBACK_RATES: Record<string, number> = {
    USD: 1,
    IDR: 17_373.77,
    AUD: 1.3817,
    EUR: 0.851,
    SGD: 1.2682,
    HKD: 7.8355,
    AED: 3.6725,
    KRW: 1_311.0,
    CNY: 7.18,
};

const stages = [
    {
        name: "Opening Release",
        index: "100%",
        multiplier: 1.0,
        label: "Opening Price",
        desc: "Initial release pricing for selected residences.",
    },
    {
        name: "Post-Opening",
        index: "105%",
        multiplier: 1.05,
        label: "Early Position",
        desc: "Indicative pricing following launch allocation.",
    },
    {
        name: "Structural Completion",
        index: "110%",
        multiplier: 1.10,
        label: "Construction Progress",
        desc: "Indicative pricing aligned with visible construction progress and reduced delivery risk.",
    },
    {
        name: "Handover",
        index: "115%",
        multiplier: 1.15,
        label: "Completed Residence",
        desc: "Indicative pricing for completed residence at handover.",
    },
    {
        name: "2030 Estimation",
        index: "142%",
        multiplier: 1.42,
        label: "Value Scenario",
        desc: "Illustrative 2030 value scenario based on comparable evidence and assumptions.",
    },
];

function formatPrice(
    baseUsd: number,
    multiplier: number,
    currency: string,
    rates: Record<string, number>,
): string {
    const rate = rates[currency] ?? FALLBACK_RATES[currency] ?? 0;
    if (!rate) return "—";
    const val = baseUsd * multiplier * rate;

    if (currency === "IDR") {
        return `IDR ${(val / 1_000_000_000).toFixed(3)}B`;
    }

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(val);
}

export function PricingTimeline() {
    const { defaultCurrency } = useCurrency();
    const [activeIdx, setActiveIdx] = useState(0);
    const [hasAnimated, setHasAnimated] = useState(false);
    const [properties, setProperties] = useState<Property[]>([]);
    const [selectedType, setSelectedType] = useState<string>("");
    const [selectedUnit, setSelectedUnit] = useState<string>("");
    const [selectedCurrency, setSelectedCurrency] = useState("USD");
    const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
    const [loading, setLoading] = useState(true);

    // Apply the admin-configured default currency until the visitor picks one
    // from this component's own selector. `currencies` here is a superset of the
    // app-wide supported set, so any admin default is guaranteed to be valid.
    const userPickedCurrencyRef = useRef(false);
    useEffect(() => {
        if (userPickedCurrencyRef.current) return;
        if (defaultCurrency && (currencies as readonly string[]).includes(defaultCurrency)) {
            setSelectedCurrency(defaultCurrency);
        }
    }, [defaultCurrency]);

    const handleCurrencyChange = (value: string) => {
        userPickedCurrencyRef.current = true;
        setSelectedCurrency(value);
    };

    // Fetch live USD-base exchange rates
    useEffect(() => {
        let cancelled = false;
        fetch("https://open.er-api.com/v6/latest/USD")
            .then((res) => res.json())
            .then((data) => {
                if (cancelled) return;
                if (data && data.rates) {
                    setRates({ USD: 1, ...data.rates });
                }
            })
            .catch((err) => console.error("Failed to fetch currency rates", err));
        return () => {
            cancelled = true;
        };
    }, []);

    // Fetch villa list from API. Opening release prices, types, and unit
    // numbers all come from the admin-managed dataset, so any change in
    // the admin Residence Control reflects here on next load.
    useEffect(() => {
        let cancelled = false;
        async function fetchVillas() {
            try {
                const res = await fetch(`${API_BASE}/units/villas`);
                if (!res.ok) throw new Error(`Failed to fetch villas: ${res.status}`);
                const data: ApiVilla[] = await res.json();
                if (cancelled) return;
                const props: Property[] = data
                    .map((v) => {
                        const basePrice = Number(v.launchPrice ?? v.price ?? 0);
                        if (!Number.isFinite(basePrice) || basePrice <= 0) return null;
                        return {
                            type: buildTypeLabel(v),
                            unit: unitNumberToWord(v.unitNumber),
                            unitNumber: v.unitNumber,
                            basePrice,
                        } as Property;
                    })
                    .filter((p): p is Property => p !== null)
                    .sort((a, b) => {
                        const numA = parseInt(a.unitNumber, 10) || 0;
                        const numB = parseInt(b.unitNumber, 10) || 0;
                        return numA - numB;
                    });
                setProperties(props);
                if (props.length > 0) {
                    setSelectedType((cur) => cur || props[0].type);
                    setSelectedUnit((cur) => cur || props[0].unit);
                }
            } catch (err) {
                console.error("PricingTimeline failed to fetch villas:", err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        fetchVillas();
        return () => {
            cancelled = true;
        };
    }, []);

    const types = useMemo(
        () => Array.from(new Set(properties.map((p) => p.type))),
        [properties],
    );

    const availableUnits = useMemo(
        () => properties.filter((p) => p.type === selectedType),
        [properties, selectedType],
    );

    const activeProperty = useMemo(
        () =>
            properties.find(
                (p) => p.type === selectedType && p.unit === selectedUnit,
            ) || availableUnits[0],
        [properties, selectedType, selectedUnit, availableUnits],
    );

    // Snap to first available unit when the selected type changes
    useEffect(() => {
        if (availableUnits.length === 0) return;
        if (!availableUnits.find((u) => u.unit === selectedUnit)) {
            setSelectedUnit(availableUnits[0].unit);
        }
    }, [availableUnits, selectedUnit]);

    const triggerAnimation = async () => {
        if (hasAnimated) return;
        setHasAnimated(true);
        for (let i = 0; i < stages.length; i++) {
            setActiveIdx(i);
            await new Promise((r) => setTimeout(r, 400));
        }
        setActiveIdx(0);
    };

    if (loading || !activeProperty) {
        return (
            <section
                id="value-progression"
                className="px-6 md:px-16 py-16 md:py-24 bg-[#FAF8F2] border-t border-[#EBEAE5]"
            >
                <div className="max-w-7xl mx-auto text-center">
                    <span className="font-display text-[13px] tracking-[0.2em] uppercase text-[#8C7E6D] mb-4 block font-bold">
                        Release Value Pathway
                    </span>
                    <div className="h-32 flex items-center justify-center text-[#7A7A7A] font-lato text-sm">
                        {loading ? "Loading pricing…" : "Pricing unavailable. Please try again."}
                    </div>
                </div>
            </section>
        );
    }

    return (
        <motion.section
            id="value-progression"
            onViewportEnter={triggerAnimation}
            viewport={{ once: true, margin: "-100px" }}
            className="px-6 md:px-16 py-16 md:py-24 bg-[#FAF8F2] border-t border-[#EBEAE5]"
        >
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 0.8, ease: [0.21, 0.47, 0.32, 0.98] }}
                    className="text-center mb-10"
                >
                    <span className="font-display text-[13px] tracking-[0.2em] uppercase text-[#8C7E6D] mb-4 block font-bold">
                        Release Value Pathway
                    </span>
                    <h2 className="font-playfair text-[32px] sm:text-4xl md:text-5xl text-[#1A1A1A] leading-[1.15] font-light">
                        Early Access,
                        <br />
                        <span className="italic text-[#A69279] font-normal">
                            Stronger Position
                        </span>
                    </h2>
                    <p className="font-lato text-[13px] md:text-[14px] text-[#7A7A7A] leading-relaxed font-light max-w-2xl mx-auto mt-5">
                        Indicative pricing and value stages are shown for selected residences. Final pricing, assumptions, and availability confirmed privately.
                    </p>
                </motion.div>

                {/* Controls */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 0.8, delay: 0.15, ease: [0.21, 0.47, 0.32, 0.98] }}
                    className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 md:gap-6 max-w-4xl mx-auto mb-10 md:mb-14 bg-white border border-[#EBEAE5] shadow-sm shadow-black/5 p-4 md:p-5"
                >
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full md:w-auto">
                        <select
                            aria-label="Residence type"
                            className="appearance-none bg-transparent border border-[#D1CDC7] py-2.5 pl-4 pr-10 text-[#1A1A1A] font-lato text-[14px] focus:outline-none focus:border-[#A69279] cursor-pointer min-w-[180px] bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2024%2024%22%20stroke%3D%22%238C7E6D%22%3E%3Cpath%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m19%209-7%207-7-7%22%2F%3E%3C%2Fsvg%3E')] bg-[length:14px_14px] bg-[position:right_12px_center] bg-no-repeat"
                            value={selectedType}
                            onChange={(e) => setSelectedType(e.target.value)}
                        >
                            {types.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Unit"
                            className="appearance-none bg-transparent border border-[#D1CDC7] py-2.5 pl-4 pr-10 text-[#1A1A1A] font-lato text-[14px] focus:outline-none focus:border-[#A69279] cursor-pointer min-w-[120px] bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2024%2024%22%20stroke%3D%22%238C7E6D%22%3E%3Cpath%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m19%209-7%207-7-7%22%2F%3E%3C%2Fsvg%3E')] bg-[length:14px_14px] bg-[position:right_12px_center] bg-no-repeat"
                            value={selectedUnit}
                            onChange={(e) => setSelectedUnit(e.target.value)}
                        >
                            {availableUnits.map((u) => (
                                <option key={u.unit} value={u.unit}>
                                    Residence {u.unit}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
                        <span className="font-display text-[11px] tracking-[0.2em] uppercase text-[#8C7E6D] font-bold whitespace-nowrap">
                            Currency
                        </span>
                        <select
                            aria-label="Currency"
                            className="appearance-none bg-transparent border border-[#D1CDC7] py-2.5 pl-4 pr-10 text-[#1A1A1A] font-lato text-[14px] focus:outline-none focus:border-[#A69279] cursor-pointer bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2024%2024%22%20stroke%3D%22%238C7E6D%22%3E%3Cpath%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m19%209-7%207-7-7%22%2F%3E%3C%2Fsvg%3E')] bg-[length:14px_14px] bg-[position:right_12px_center] bg-no-repeat"
                            value={selectedCurrency}
                            onChange={(e) => handleCurrencyChange(e.target.value)}
                        >
                            {currencies.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>
                    </div>
                </motion.div>

                {/* Desktop / Tablet horizontal timeline */}
                <div className="hidden md:block relative pt-4 pb-44 max-w-6xl mx-auto">
                    {/* Connecting line */}
                    <div className="absolute top-[12px] left-[10%] right-[10%] h-[2px] bg-[#EBEAE5]">
                        <motion.div
                            className="h-full bg-gradient-to-r from-[#A69279] via-[#8C7E6D] to-transparent"
                            initial={{ width: "0%" }}
                            whileInView={{ width: "100%" }}
                            viewport={{ once: true }}
                            transition={{ duration: 2, ease: "easeInOut" }}
                        />
                    </div>

                    <div className="relative flex justify-between">
                        {stages.map((stage, idx) => {
                            const isActive = activeIdx === idx;
                            const isFirst = idx === 0;
                            const priceDisplay = formatPrice(
                                activeProperty.basePrice,
                                stage.multiplier,
                                selectedCurrency,
                                rates,
                            );

                            return (
                                <div
                                    key={idx}
                                    className="relative flex flex-col items-center w-1/5 cursor-pointer group"
                                    onMouseEnter={() => {
                                        if (hasAnimated) setActiveIdx(idx);
                                    }}
                                    onClick={() => setActiveIdx(idx)}
                                >
                                    {/* Dot */}
                                    <div className="relative z-10 w-4 h-4 mt-1 mb-8 flex items-center justify-center">
                                        <motion.div
                                            className={`w-3 h-3 rounded-full transition-colors duration-300 ${
                                                isActive
                                                    ? "bg-[#A69279] scale-125"
                                                    : "bg-[#D1CDC7] group-hover:bg-[#8C7E6D]"
                                            }`}
                                            animate={
                                                isFirst && !hasAnimated && activeIdx === 0
                                                    ? { scale: [1, 1.5, 1] }
                                                    : {}
                                            }
                                            transition={{
                                                duration: 1.5,
                                                repeat: isFirst && !hasAnimated && activeIdx === 0 ? Infinity : 0,
                                            }}
                                        />
                                        {isActive && (
                                            <div className="absolute inset-0 rounded-full border border-[#A69279] animate-ping opacity-20"></div>
                                        )}
                                    </div>

                                    {/* Always-visible label */}
                                    <div className="text-center transition-opacity duration-300 px-2 lg:px-4">
                                        <div className="font-display text-[11px] tracking-[0.2em] uppercase text-[#8C7E6D] font-bold mb-2">
                                            {stage.index}
                                        </div>
                                        <div
                                            className={`font-playfair text-[18px] lg:text-[20px] transition-colors leading-tight ${
                                                isActive ? "text-[#1A1A1A]" : "text-[#5A5A5A]"
                                            }`}
                                        >
                                            {stage.name}
                                        </div>
                                    </div>

                                    {/* Tooltip card */}
                                    <AnimatePresence>
                                        {isActive && (
                                            <motion.div
                                                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                                                transition={{ duration: 0.2 }}
                                                className="absolute top-32 w-64 lg:w-72 bg-white p-6 border border-[#EBEAE5] shadow-xl shadow-black/10 z-20 pointer-events-none"
                                            >
                                                <div className="font-display text-[10px] tracking-[0.2em] uppercase bg-[#F5F2EBE5] px-2.5 py-1 text-[#A69279] inline-block mb-4 font-bold">
                                                    {stage.label}
                                                </div>
                                                <div className="font-playfair text-[28px] lg:text-[32px] text-[#1A1A1A] mb-3 leading-none tracking-tight">
                                                    {priceDisplay}
                                                </div>
                                                <p className="font-lato text-[14px] text-[#5A5A5A] leading-[22px] font-light">
                                                    {stage.desc}
                                                </p>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Mobile vertical timeline */}
                <div className="md:hidden relative border-l border-[#EBEAE5] ml-3 space-y-10 py-4">
                    {stages.map((stage, idx) => {
                        const isActive = activeIdx === idx;
                        const isFirst = idx === 0;
                        const priceDisplay = formatPrice(
                            activeProperty.basePrice,
                            stage.multiplier,
                            selectedCurrency,
                            rates,
                        );

                        return (
                            <div
                                key={idx}
                                className="relative pl-8 cursor-pointer"
                                onClick={() => setActiveIdx(idx)}
                            >
                                {/* Dot */}
                                <div className={`absolute -left-[9px] w-4 h-4 flex items-center justify-center bg-[#FAF8F2] ${isFirst ? "top-[40px]" : "top-1"}`}>
                                    <div
                                        className={`w-3 h-3 rounded-full transition-all duration-300 ${
                                            isActive
                                                ? "bg-[#A69279] scale-125"
                                                : "bg-[#D1CDC7]"
                                        }`}
                                    />
                                    {isActive && (
                                        <div className="absolute inset-0 rounded-full border border-[#A69279] animate-ping opacity-20"></div>
                                    )}
                                </div>

                                <div className="flex items-baseline gap-3 mb-1 flex-wrap">
                                    <h3
                                        className={`font-playfair text-xl ${
                                            isActive ? "text-[#1A1A1A]" : "text-[#5A5A5A]"
                                        }`}
                                    >
                                        {stage.name}
                                    </h3>
                                    <span className="font-display text-[11px] tracking-[0.2em] uppercase text-[#8C7E6D] font-bold">
                                        {stage.index}
                                    </span>
                                </div>

                                <AnimatePresence>
                                    {isActive && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.25 }}
                                            className="overflow-hidden"
                                        >
                                            <div className="bg-white p-5 mt-4 border border-[#EBEAE5] shadow-sm">
                                                <div className="flex flex-col mb-3 gap-2">
                                                    <div className="font-display text-[10px] tracking-[0.2em] uppercase bg-[#F5F2EBE5] px-2.5 py-1 text-[#A69279] self-start font-bold">
                                                        {stage.label}
                                                    </div>
                                                    <div className="font-playfair text-[26px] text-[#1A1A1A] tracking-tight leading-none">
                                                        {priceDisplay}
                                                    </div>
                                                </div>
                                                <p className="font-lato text-[14px] text-[#5A5A5A] leading-[22px] font-light">
                                                    {stage.desc}
                                                </p>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })}
                </div>

                {/* Closing CTA */}
                <div className="text-center mt-10 md:mt-14">
                    <a
                        href="https://wa.me/6281125503262"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-8 py-4 border border-[#1A1A1A] text-[#1A1A1A] font-display text-[12px] md:text-[13px] tracking-[0.15em] uppercase hover:bg-[#1A1A1A] hover:text-white transition-colors font-bold"
                    >
                        Reserve at Current Price
                    </a>
                </div>
            </div>
        </motion.section>
    );
}
