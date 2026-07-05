const API_URL = import.meta.env.VITE_API_URL || "/api";

export class ApiError extends Error {
    code?: string;
    details?: string[];

    constructor(message: string, code?: string, details?: string[]) {
        super(message);
        this.name = "ApiError";
        this.code = code;
        this.details = details;
    }
}


/**
 * Helper to save token
 */
export function saveAccessToken(token: string) {
    localStorage.setItem("accessToken", token);
}

export function saveRefreshToken(token: string) {
    localStorage.setItem("refreshToken", token);
}

export function getRefreshToken() {
    return localStorage.getItem("refreshToken");
}

export function clearTokens() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
}


/**
 * Get standard headers including the Bearer token from localStorage
 */
export function getAuthHeaders(): HeadersInit {
    const token = localStorage.getItem("accessToken");
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

/**
 * Singleton promise to prevent multiple concurrent refresh calls.
 * When several API requests get 401 at the same time, only the FIRST
 * one triggers the actual refresh. All others await the same promise.
 */
let refreshPromise: Promise<boolean> | null = null;

/**
 * Silently refresh the access token using the httpOnly refresh cookie.
 * Uses a singleton promise so only one refresh request is in-flight at a time.
 */
async function tryRefreshToken(): Promise<boolean> {
    // If a refresh is already in progress, wait for it instead of firing another
    if (refreshPromise) {
        return refreshPromise;
    }



    // First caller creates the promise; all subsequent callers will hit the branch above
    refreshPromise = (async () => {
        try {
            const refreshToken = getRefreshToken();
            if (!refreshToken) {
                refreshPromise = null;
                return false; // No token to refresh
            }

            const res = await fetch(`${API_URL}/auth/refresh`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ refreshToken }),
            });

            if (!res.ok) {
                return false;
            }
            
            const data = await res.json().catch(() => ({}));

            if (data?.accessToken) {
                if (data.accessToken) {
                    saveAccessToken(data.accessToken);
                }
                if (data.refreshToken) {
                    saveRefreshToken(data.refreshToken);
                }
                return true;
            }

            return false;
        } catch (error) {
            return false;
        }
    })();


    try {
        const result = await refreshPromise;
        return result;
    } finally {
        // Clear the singleton so future 401s can trigger a new refresh
        refreshPromise = null;
    }
}

/**
 * Generic response handler that handles 401s by attempting a silent refresh
 */
export async function handleResponse<T>(
    res: Response, 
    retryFn?: () => Promise<Response>,
    parseJson: boolean = true
): Promise<T | Response> {
    // If 401 Unauthorized and we have a retry function, try refreshing the token once
    if (res.status === 401 && retryFn) {
        const refreshed = await tryRefreshToken();
        
        if (refreshed) {
            // Call the retry function to get a fresh response
            const retryRes = await retryFn();
            // Process the retried response (without a retryFn to prevent infinite recursion)
            return handleResponse<T>(retryRes, undefined, parseJson);
        }
        

        // Refresh failed – clear local token and notify app to redirect to login
        localStorage.removeItem("accessToken");
        window.dispatchEvent(new Event("auth-expired"));
    }

    if (!parseJson) return res;

    // Parse JSON
    const data = await res.json().catch(() => ({}));

    // Handle other non-OK status codes
    if (!res.ok) {
        const message =
            data?.error?.message ||
            data?.message ||
            (Array.isArray(data?.message) ? data.message.join(", ") : null) ||
            "Something went wrong";
        throw new ApiError(
            Array.isArray(message) ? message.join(", ") : message,
            data?.error?.code || data?.code,
            data?.error?.details || data?.details
        );
    }

    return data as T;
}

/**
 * Wrapper around fetch that includes auth headers, credentials, and silent refresh logic
 */
export async function fetchWithAuth<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    // Absolute URL or relative to API_URL
    const url = endpoint.startsWith("http") ? endpoint : `${API_URL}${endpoint}`;

    // Function to perform the fetch call (for initial call and optional retry)
    const call = () => {
        const headers = getAuthHeaders() as any;
        if (options.body instanceof FormData) {
            delete headers["Content-Type"];
        }

        return fetch(url, {
            ...options,
            headers: {
                ...headers,
                ...options.headers,
            },
        });
    };

    const res = await call();
    return handleResponse<T>(res, call) as Promise<T>;
}

/**
 * Perform a fetch with auth but return the raw Response object (with silent refresh support)
 */
export async function fetchResponseWithAuth(
    endpoint: string,
    options: RequestInit = {}
): Promise<Response> {
    const url = endpoint.startsWith("http") ? endpoint : `${API_URL}${endpoint}`;
    const call = () => {
        const headers = getAuthHeaders() as any;
        if (options.body instanceof FormData) {
            delete headers["Content-Type"];
        }

        return fetch(url, {
            ...options,
            headers: {
                ...headers,
                ...options.headers,
            },
        });
    };

    const res = await call();
    return handleResponse<Response>(res, call, false) as Promise<Response>;
}
