import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
export type SupportedCurrency = 'USD' | 'AUD' | 'EUR' | 'SGD' | 'HKD' | 'AED' | 'IDR';

interface CurrencyRateMessage {
    base: string;
    rates: Record<string, number>;
    timestamp: number;
}

interface CurrencyContextValue {
    /** Currently selected display currency */
    currency: SupportedCurrency;
    /** Change the active display currency */
    setCurrency: (c: SupportedCurrency) => void;
    /** Latest exchange rates (relative to USD) */
    rates: Record<string, number>;
    /** Format a USD amount into the currently selected currency string */
    formatPrice: (amountUSD: number) => string;
    /** WebSocket connection state */
    isConnected: boolean;
    /** Admin-configured default currency from the primary project */
    defaultCurrency: SupportedCurrency;
}

/* ------------------------------------------------------------------ */
/*  Locale / symbol mapping                                            */
/* ------------------------------------------------------------------ */
const CURRENCY_CONFIG: Record<SupportedCurrency, { locale: string; fractionDigits: number }> = {
    USD: { locale: 'en-US', fractionDigits: 2 },
    AUD: { locale: 'en-AU', fractionDigits: 2 },
    EUR: { locale: 'de-DE', fractionDigits: 2 },
    SGD: { locale: 'en-SG', fractionDigits: 2 },
    HKD: { locale: 'zh-HK', fractionDigits: 2 },
    AED: { locale: 'ar-AE', fractionDigits: 2 },
    IDR: { locale: 'id-ID', fractionDigits: 2 },
};

const FALLBACK_RATES: Record<string, number> = {
    AUD: 1.3817,
    EUR: 0.851,
    SGD: 1.2682,
    HKD: 7.8355,
    AED: 3.6725,
    IDR: 17373.77,
};

// Versioned storage key. Bumping the version invalidates older preferences
// (e.g. when prices switched from IDR-native to USD-native, anyone who had
// pinned IDR would otherwise stay on IDR forever).
const STORAGE_KEY = 'keanu_currency_v2';
const LEGACY_STORAGE_KEYS = ['keanu_currency'];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */
const normalizeSocketBaseUrl = (rawUrl?: string): string => {
    const fallbackUrl = '';
    const base = (rawUrl || fallbackUrl).trim().replace(/\/+$/, '');
    return base.replace(/\/api$/i, '');
};

const SOCKET_BASE_URL = normalizeSocketBaseUrl(
    import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL,
);

const API_BASE = import.meta.env.VITE_API_URL || '/api';

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */
const CurrencyContext = createContext<CurrencyContextValue>({
    currency: 'USD',
    setCurrency: () => {},
    rates: { ...FALLBACK_RATES },
    formatPrice: (amount) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount),
    isConnected: false,
    defaultCurrency: 'USD',
});

export const useCurrency = () => useContext(CurrencyContext);

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */
export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Tracks whether the visitor has explicitly chosen a currency. If they have,
    // their choice always wins and the admin default is ignored. If they haven't,
    // we apply the admin-configured default from the primary project.
    const hasUserPreferenceRef = React.useRef(false);

    const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
        try {
            // Clean up any legacy keys so they don't resurface on a future bump.
            for (const legacy of LEGACY_STORAGE_KEYS) {
                if (localStorage.getItem(legacy) !== null) {
                    localStorage.removeItem(legacy);
                }
            }
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored && stored in CURRENCY_CONFIG) {
                hasUserPreferenceRef.current = true;
                return stored as SupportedCurrency;
            }
        } catch { /* ignore */ }
        return 'USD';
    });

    const [rates, setRates] = useState<Record<string, number>>({ ...FALLBACK_RATES });
    const [isConnected, setIsConnected] = useState(false);
    // The admin-configured default (primary project). Exposed so components with
    // their own currency selector (e.g. PricingTimeline) can use the same default.
    const [defaultCurrency, setDefaultCurrency] = useState<SupportedCurrency>('USD');

    const setCurrency = useCallback((c: SupportedCurrency) => {
        // An explicit selection becomes the user's pinned preference.
        hasUserPreferenceRef.current = true;
        setCurrencyState(c);
        try {
            localStorage.setItem(STORAGE_KEY, c);
        } catch { /* ignore */ }
    }, []);

    /* ---- Admin-configured default currency ---- */
    // Fetch the admin default from the primary project and expose it. When the
    // visitor has NOT picked a currency yet, also steer the active currency to
    // that default (instead of hardcoded USD). We never persist it, so it stays
    // a changeable default and never overrides an explicit user choice.
    //
    // We re-fetch when the tab regains focus/visibility so that a change made in
    // the admin panel is reflected on the public site without a hard reload
    // (fixing "the second change doesn't apply").
    useEffect(() => {
        let cancelled = false;

        const applyDefault = async () => {
            try {
                const res = await fetch(`${API_BASE}/projects/primary`, {
                    cache: 'no-store',
                });
                if (!res.ok) return;
                const json = await res.json();
                const project = json?.data ?? json;
                const def = project?.defaultCurrency;
                if (
                    !cancelled &&
                    typeof def === 'string' &&
                    def in CURRENCY_CONFIG
                ) {
                    setDefaultCurrency(def as SupportedCurrency);
                    // Only steer the active currency if the user hasn't chosen one.
                    if (!hasUserPreferenceRef.current) {
                        setCurrencyState(def as SupportedCurrency);
                    }
                }
            } catch {
                /* ignore — keep the USD fallback */
            }
        };

        applyDefault();

        const onVisible = () => {
            if (document.visibilityState === 'visible') applyDefault();
        };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', applyDefault);

        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', applyDefault);
        };
    }, []);

    /* ---- Socket.IO connection (same protocol as backend gateway) ---- */
    useEffect(() => {
        const socketUrl = `${SOCKET_BASE_URL}/currency`;

        const socket: Socket = io(socketUrl, {
            withCredentials: true,
            autoConnect: true,
            transports: ['polling', 'websocket'],
            timeout: 10000,
            reconnection: true,
            reconnectionDelay: 3000,
        });

        socket.on('connect', () => {
            console.log('[CURRENCY] Connected to socket /currency');
            setIsConnected(true);
        });

        socket.on('disconnect', () => {
            console.log('[CURRENCY] Disconnected from socket /currency');
            setIsConnected(false);
        });

        socket.on('connect_error', (error) => {
            console.error(`[CURRENCY] Socket connect_error: ${error.message}`);
            setIsConnected(false);
        });

        // Listen for rate broadcasts from the backend gateway
        socket.on('currency:rate', (data: CurrencyRateMessage) => {
            if (data?.rates && typeof data.rates === 'object') {
                console.log(
                    `[FRONTEND] Currency rates updated via WebSocket at ${new Date().toLocaleTimeString()}`,
                    data.rates,
                );
                setRates((prev) => ({ ...prev, ...data.rates }));
            }
        });

        return () => {
            socket.removeAllListeners();
            socket.close();
        };
    }, []);

    /* ---- Format helper ---- */
    const formatPrice = useCallback(
        (amountUSD: number): string => {
            if (currency === 'USD') {
                return new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'USD',
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                }).format(amountUSD);
            }

            const rate = rates[currency] ?? 1;
            const converted = amountUSD * rate;
            const cfg = CURRENCY_CONFIG[currency];

            return new Intl.NumberFormat(cfg.locale, {
                style: 'currency',
                currency,
                minimumFractionDigits: cfg.fractionDigits,
                maximumFractionDigits: cfg.fractionDigits,
            }).format(converted);
        },
        [currency, rates],
    );

    return (
        <CurrencyContext.Provider value={{ currency, setCurrency, rates, formatPrice, isConnected, defaultCurrency }}>
            {children}
        </CurrencyContext.Provider>
    );
};
