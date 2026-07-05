import React, { useState, useEffect, useRef } from "react";
import { X, Loader2, Clock, ChevronDown } from "lucide-react";
import { toUserErrorMessage } from "../../../utils/errorMessage";
import { useScrollLock } from "../../../hooks/useScrollLock";

interface ProjectModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: any) => Promise<void>;
    initialData?: any;
    title: string;
}

export default function ProjectModal({ isOpen, onClose, onSave, initialData, title }: ProjectModalProps) {
    const [formData, setFormData] = useState({
        name: "",
        slug: "",
        developer: "",
        launchDate: "",
        launchTime: "00:00",
        timezone: "UTC",
        status: "UPCOMING",
        depositAmount: 0,
        defaultCurrency: "USD",
        reservationDuration: 10,
        isPrimary: false,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Currencies the public site can default to. Must match the backend
    // SUPPORTED_CURRENCIES list and the frontend SupportedCurrency union.
    const CURRENCY_OPTIONS: { value: string; label: string; flagCode: string }[] = [
        { value: "USD", label: "USD — US Dollar", flagCode: "us" },
        { value: "AUD", label: "AUD — Australian Dollar", flagCode: "au" },
        { value: "EUR", label: "EUR — Euro", flagCode: "eu" },
        { value: "SGD", label: "SGD — Singapore Dollar", flagCode: "sg" },
        { value: "HKD", label: "HKD — Hong Kong Dollar", flagCode: "hk" },
        { value: "AED", label: "AED — UAE Dirham", flagCode: "ae" },
        { value: "IDR", label: "IDR — Indonesian Rupiah", flagCode: "id" },
    ];
    const [isCurrencyDropdownOpen, setIsCurrencyDropdownOpen] = useState(false);
    const currencyDropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (currencyDropdownRef.current && !currencyDropdownRef.current.contains(event.target as Node)) {
                setIsCurrencyDropdownOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    type ProjectFieldErrors = Partial<Record<
        | "name" | "slug" | "developer" | "launchDate" | "launchTime"
        | "depositAmount" | "reservationDuration",
        string
    >>;
    const [fieldErrors, setFieldErrors] = useState<ProjectFieldErrors>({});

    const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

    const getCurrentTimeInTimezone = (timezone: string): string => {
        try {
            const formatter = new Intl.DateTimeFormat("en-US", {
                timeZone: timezone,
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            });
            const parts = formatter.formatToParts(new Date());
            const hourPart = parts.find(p => p.type === 'hour')?.value || '00';
            const minutePart = parts.find(p => p.type === 'minute')?.value || '00';
            
            let hr = parseInt(hourPart, 10);
            if (hr === 24) hr = 0; // Normalize 24 to 00
            const cleanHour = String(hr).padStart(2, '0');
            const cleanMinute = minutePart.padStart(2, '0');
            return `${cleanHour}:${cleanMinute}`;
        } catch (e) {
            // Fallback to local time if invalid timezone
            const now = new Date();
            return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        }
    };

    const getCurrentDateTimeInTimezone = (timezone: string) => {
        try {
            const formatter = new Intl.DateTimeFormat("en-US", {
                timeZone: timezone,
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            });
            const parts = formatter.formatToParts(new Date());
            const year = parts.find(p => p.type === 'year')?.value || '1970';
            const month = parts.find(p => p.type === 'month')?.value || '01';
            const day = parts.find(p => p.type === 'day')?.value || '01';
            const hour = parts.find(p => p.type === 'hour')?.value || '00';
            const minute = parts.find(p => p.type === 'minute')?.value || '00';

            let hr = parseInt(hour, 10);
            if (hr === 24) hr = 0; // Normalize 24 to 00
            const cleanHour = String(hr).padStart(2, '0');

            return {
                dateStr: `${year}-${month}-${day}`, // YYYY-MM-DD
                timeStr: `${cleanHour}:${minute}`,   // HH:MM
            };
        } catch (e) {
            const now = new Date();
            const y = now.getFullYear();
            const m = String(now.getMonth() + 1).padStart(2, '0');
            const d = String(now.getDate()).padStart(2, '0');
            const hh = String(now.getHours()).padStart(2, '0');
            const mm = String(now.getMinutes()).padStart(2, '0');
            return {
                dateStr: `${y}-${m}-${d}`,
                timeStr: `${hh}:${mm}`,
            };
        }
    };

    const validateField = (
        name: keyof ProjectFieldErrors | string,
        value: any,
        ctx: typeof formData,
    ): string | undefined => {
        switch (name) {
            case "name": {
                const v = String(value ?? "").trim();
                if (!v) return "Project name is required";
                if (v.length > 120) return "Project name is too long (max 120 chars)";
                return undefined;
            }
            case "slug": {
                const v = String(value ?? "").trim();
                if (!v) return "Slug is required";
                if (!SLUG_REGEX.test(v)) return "Use lowercase letters, numbers, and hyphens only (e.g. ocean-breeze)";
                if (v.length > 120) return "Slug is too long (max 120 chars)";
                return undefined;
            }
            case "developer": {
                const v = String(value ?? "").trim();
                if (!v) return "Developer is required";
                if (v.length > 120) return "Developer name is too long";
                return undefined;
            }
            case "launchDate": {
                const v = String(value ?? "");
                if (!v) return "Launch date is required";
                const parsed = new Date(v);
                if (Number.isNaN(parsed.getTime())) return "Invalid launch date";
                if (ctx.status === "UPCOMING") {
                    const { dateStr } = getCurrentDateTimeInTimezone(ctx.timezone || "UTC");
                    if (v < dateStr) {
                        return "Upcoming projects must launch today or later in the selected timezone";
                    }
                }
                return undefined;
            }
            case "launchTime": {
                const v = String(value ?? "");
                if (!v) return "Launch time is required";
                if (!TIME_REGEX.test(v)) return "Time must be in HH:MM format";
                if (ctx.status === "UPCOMING" && ctx.launchDate) {
                    const { dateStr, timeStr } = getCurrentDateTimeInTimezone(ctx.timezone || "UTC");
                    if (ctx.launchDate === dateStr && v < timeStr) {
                        return "Launch time cannot be in the past for today's launch";
                    }
                }
                return undefined;
            }
            case "depositAmount": {
                const num = Number(value);
                if (!Number.isFinite(num) || num < 0) return "Deposit must be zero or a positive number";
                if (num > 1_000_000_000) return "Deposit is too large";
                return undefined;
            }
            case "reservationDuration": {
                const num = Number(value);
                if (!Number.isInteger(num) || num < 1) return "Reservation duration must be at least 1 minute";
                if (num > 1440) return "Reservation duration cannot exceed 1440 minutes (24h)";
                return undefined;
            }
            default:
                return undefined;
        }
    };

    useEffect(() => {
        if (isOpen && initialData) {
            setFormData({
                name: initialData.name || "",
                slug: initialData.slug || "",
                developer: initialData.developer || "",
                launchDate: initialData.launchDate ? new Date(initialData.launchDate).toISOString().split('T')[0] : "",
                launchTime: initialData.launchTime || "00:00",
                timezone: initialData.timezone || "UTC",
                status: initialData.status || "UPCOMING",
                depositAmount: initialData.depositAmount || 0,
                defaultCurrency: initialData.defaultCurrency || "USD",
                reservationDuration: initialData.reservationDuration || 10,
                isPrimary: initialData.isPrimary || false,
            });
            setError(null);
            setFieldErrors({});
        } else if (isOpen && !initialData) {
            setFormData({
                name: "",
                slug: "",
                developer: "",
                launchDate: "",
                launchTime: "00:00",
                timezone: "UTC",
                status: "UPCOMING",
                depositAmount: 0,
                defaultCurrency: "USD",
                reservationDuration: 10,
                isPrimary: false,
            });
            setError(null);
            setFieldErrors({});
        } else if (isOpen && !initialData) {
            setFormData({
                name: "",
                slug: "",
                developer: "",
                launchDate: "",
                launchTime: "00:00",
                timezone: "UTC",
                status: "UPCOMING",
                depositAmount: 0,
                defaultCurrency: "USD",
                reservationDuration: 10,
                isPrimary: false,
            });
            setError(null);
            setFieldErrors({});
        }
    }, [isOpen, initialData]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | { name: string; value: any; type?: string; checked?: boolean }>) => {
        const { name, value, type, checked } = e.target as any;
        setFormData(prev => {
            const nextVal = type === 'checkbox'
                ? checked
                : (name === 'depositAmount' || name === 'reservationDuration' ? Number(value) : value);
            const newForm = { ...prev, [name]: nextVal };
            if (name === 'name' && !initialData) {
                newForm.slug = String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
            }

            // Realtime validation for the edited field; and re-check slug if auto-updated
            const msg = validateField(name, nextVal, newForm);
            setFieldErrors(fe => {
                const updated: ProjectFieldErrors = { ...fe, [name]: msg };
                if (name === 'name' && !initialData) {
                    updated.slug = validateField('slug', newForm.slug, newForm);
                }
                // Coordinated validation for launch properties
                if (name === 'launchDate' || name === 'launchTime' || name === 'timezone' || name === 'status') {
                    updated.launchDate = validateField('launchDate', newForm.launchDate, newForm);
                    updated.launchTime = validateField('launchTime', newForm.launchTime, newForm);
                }
                return updated;
            });
            return newForm;
        });
        if (error) setError(null);
    };

    const handleSetCurrentTime = () => {
        const currentTime = getCurrentTimeInTimezone(formData.timezone);
        setFormData(prev => ({
            ...prev,
            launchTime: currentTime,
        }));
        setFieldErrors(fe => ({
            ...fe,
            launchTime: undefined,
        }));
        if (error) setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const fieldsToCheck: (keyof ProjectFieldErrors)[] = [
            "name", "slug", "developer", "launchDate", "launchTime", "depositAmount", "reservationDuration",
        ];
        const next: ProjectFieldErrors = {};
        for (const name of fieldsToCheck) {
            const msg = validateField(name, (formData as any)[name], formData);
            if (msg) next[name] = msg;
        }
        if (Object.keys(next).length > 0) {
            setFieldErrors(next);
            setError("Please fix the highlighted fields before saving.");
            return;
        }
        setFieldErrors({});

        setLoading(true);
        try {
            // Convert date to ISO timestamp to satisfy backend API requirements
            const dateStr = `${formData.launchDate}T00:00:00.000Z`;
            await onSave({
                ...formData,
                name: formData.name.trim(),
                slug: formData.slug.trim(),
                developer: formData.developer.trim(),
                launchDate: dateStr,
            });
            onClose();
        } catch (err: any) {
            setError(toUserErrorMessage(err, "Failed to save project"));
        } finally {
            setLoading(false);
        }
    };

    useScrollLock(isOpen);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h2 className="text-xl font-serif text-[#1C1C1C]">{title}</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {error && (
                        <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">
                            {error}
                        </div>
                    )}

                    <form id="project-form" onSubmit={handleSubmit} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-700">Project Name</label>
                                <input required type="text" name="name" value={formData.name} onChange={handleChange} aria-invalid={!!fieldErrors.name} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none ${fieldErrors.name ? "border-red-400" : "border-gray-200"}`} placeholder="e.g. Ocean Breeze" />
                                {fieldErrors.name && (<p className="text-[11px] text-red-500 italic">{fieldErrors.name}</p>)}
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-700">Slug</label>
                                <input required type="text" name="slug" value={formData.slug} onChange={handleChange} aria-invalid={!!fieldErrors.slug} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none bg-gray-50 ${fieldErrors.slug ? "border-red-400" : "border-gray-200"}`} placeholder="ocean-breeze" />
                                {fieldErrors.slug && (<p className="text-[11px] text-red-500 italic">{fieldErrors.slug}</p>)}
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-gray-700">Developer</label>
                                <input required type="text" name="developer" value={formData.developer} onChange={handleChange} aria-invalid={!!fieldErrors.developer} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none ${fieldErrors.developer ? "border-red-400" : "border-gray-200"}`} placeholder="e.g. Keanu Group" />
                                {fieldErrors.developer && (<p className="text-[11px] text-red-500 italic">{fieldErrors.developer}</p>)}
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center h-5">
                                    <label className="text-sm font-bold text-gray-700">Launch Date</label>
                                </div>
                                <input required type="date" name="launchDate" value={formData.launchDate} onChange={handleChange} aria-invalid={!!fieldErrors.launchDate} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none ${fieldErrors.launchDate ? "border-red-400" : "border-gray-200"}`} />
                                {fieldErrors.launchDate && (<p className="text-[11px] text-red-500 italic">{fieldErrors.launchDate}</p>)}
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center h-5">
                                    <label className="text-sm font-bold text-gray-700">Launch Time (HH:MM)</label>
                                    <button 
                                        type="button" 
                                        onClick={handleSetCurrentTime} 
                                        className="text-xs text-[#A89882] hover:text-[#978670] font-bold flex items-center gap-1 transition-colors"
                                    >
                                        <Clock className="w-3.5 h-3.5" />
                                        Set Current Time ({formData.timezone})
                                    </button>
                                </div>
                                <input required type="time" name="launchTime" value={formData.launchTime} onChange={handleChange} aria-invalid={!!fieldErrors.launchTime} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none ${fieldErrors.launchTime ? "border-red-400" : "border-gray-200"}`} />
                                {fieldErrors.launchTime && (<p className="text-[11px] text-red-500 italic">{fieldErrors.launchTime}</p>)}
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-700">Timezone</label>
                                <select name="timezone" value={formData.timezone} onChange={handleChange} className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:border-[#A89882] outline-none">
                                    <option value="UTC">UTC</option>
                                    <option value="America/New_York">Eastern Time – New York (UTC-5 / UTC-4)</option>
                                    <option value="Asia/Dubai">Gulf Standard Time – Dubai (UTC+4)</option>
                                    <option value="Asia/Ho_Chi_Minh">Vietnam Time – Ho Chi Minh City (UTC+7)</option>
                                    <option value="Asia/Makassar">Central Indonesia Time – Bali (UTC+8)</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-700">Status</label>
                                <select name="status" value={formData.status} onChange={handleChange} className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:border-[#A89882] outline-none">
                                    <option value="UPCOMING">Upcoming</option>
                                    <option value="LIVE">Live</option>
                                    <option value="CLOSED">Closed</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-700">Deposit Amount (USD)</label>
                                <input required type="number" min="0" step="0.01" name="depositAmount" value={formData.depositAmount} onChange={handleChange} aria-invalid={!!fieldErrors.depositAmount} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none ${fieldErrors.depositAmount ? "border-red-400" : "border-gray-200"}`} />
                                {fieldErrors.depositAmount && (<p className="text-[11px] text-red-500 italic">{fieldErrors.depositAmount}</p>)}
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-700">Reservation Duration (Mins)</label>
                                <input required type="number" min="1" max="1440" name="reservationDuration" value={formData.reservationDuration} onChange={handleChange} aria-invalid={!!fieldErrors.reservationDuration} className={`w-full px-4 py-2 border rounded-lg focus:border-[#A89882] outline-none ${fieldErrors.reservationDuration ? "border-red-400" : "border-gray-200"}`} />
                                {fieldErrors.reservationDuration && (<p className="text-[11px] text-red-500 italic">{fieldErrors.reservationDuration}</p>)}
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-gray-700">Default Currency</label>
                                <div className="relative" ref={currencyDropdownRef}>
                                    <button
                                        type="button"
                                        onClick={() => setIsCurrencyDropdownOpen(!isCurrencyDropdownOpen)}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:border-[#A89882] outline-none flex items-center justify-between bg-white text-sm"
                                    >
                                        <div className="flex items-center gap-2">
                                            {(() => {
                                                const selectedOpt = CURRENCY_OPTIONS.find(opt => opt.value === formData.defaultCurrency) || CURRENCY_OPTIONS[0];
                                                return (
                                                    <>
                                                        <img
                                                            src={`https://flagcdn.com/w40/${selectedOpt.flagCode}.png`}
                                                            alt={selectedOpt.label}
                                                            className="w-5 h-auto object-contain rounded-[1px] shadow-sm"
                                                        />
                                                        <span>{selectedOpt.label}</span>
                                                    </>
                                                );
                                            })()}
                                        </div>
                                        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isCurrencyDropdownOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                    
                                    {isCurrencyDropdownOpen && (
                                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
                                            {CURRENCY_OPTIONS.map((opt) => (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => {
                                                        handleChange({ target: { name: 'defaultCurrency', value: opt.value } } as any);
                                                        setIsCurrencyDropdownOpen(false);
                                                    }}
                                                    className={`w-full flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 text-sm transition-colors text-left ${formData.defaultCurrency === opt.value ? 'bg-gray-50 font-bold' : ''}`}
                                                >
                                                    <img
                                                        src={`https://flagcdn.com/w40/${opt.flagCode}.png`}
                                                        alt={opt.label}
                                                        className="w-5 h-auto object-contain rounded-[1px] shadow-sm"
                                                    />
                                                    <span>{opt.label}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <span className="text-xs text-[#4B5563] font-medium block mt-1">
                                    Currency shown by default to all visitors on the public site (primary project only). Visitors who have already picked their own currency keep their choice.
                                </span>
                            </div>
                            <div className="md:col-span-2 p-4 bg-[#F5F5F4] rounded-xl border border-[#EBEAE6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <label className="text-sm font-bold text-[#1C1C1C] block">Primary Project</label>
                                    <span className="text-xs text-[#4B5563] font-medium">Designate this as the main project to be featured.</span>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" name="isPrimary" checked={formData.isPrimary} onChange={handleChange} className="sr-only peer" />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#A89882]"></div>
                                </label>
                            </div>
                        </div>
                    </form>
                </div>

                <div className="p-6 border-t border-gray-100 bg-gray-50 flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-auto">
                    <button type="button" onClick={onClose} disabled={loading} className="w-full sm:w-auto px-6 py-2 border border-gray-200 text-gray-600 font-bold rounded-lg hover:bg-white transition-colors disabled:opacity-50">
                        Cancel
                    </button>
                    <button type="submit" form="project-form" disabled={loading} className="w-full sm:w-auto px-6 py-2 bg-[#A89882] text-white font-bold rounded-lg hover:bg-[#978670] transition-colors shadow-lg shadow-[#A89882]/20 flex items-center justify-center gap-2 disabled:opacity-50">
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        Save Project
                    </button>
                </div>
            </div>
        </div>
    );
}
