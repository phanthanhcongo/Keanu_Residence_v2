import React, { useState, useEffect } from "react";
import { useSocket } from "../contexts/SocketContext";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

type CountdownData = {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
};

export function Hero() {
    const [countdown, setCountdown] = useState<CountdownData>({
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
    });
    const [launchDate, setLaunchDate] = useState<Date | null>(null);
    const [loading, setLoading] = useState(true);
    const [isLive, setIsLive] = useState(false);
    const [isClosed, setIsClosed] = useState(false);
    const { socket } = useSocket();

    // Fetch the primary project's launch date once
    useEffect(() => {
        async function fetchCountdown() {
            try {
                const res = await fetch(`${API_BASE}/projects/primary`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const json = await res.json();
                const project = json.data || json;

                // If project is already LIVE or CLOSED, skip countdown
                if (project.status === "CLOSED") {
                    setIsClosed(true);
                    setLoading(false);
                    return;
                }
                if (project.status === "LIVE") {
                    setIsLive(true);
                    setLoading(false);
                    return;
                }

                // Combine launchDate + launchTime in the project's timezone
                if (project.launchDate) {
                    // Extract the date portion (YYYY-MM-DD)
                    const dateStr = project.launchDate.substring(0, 10);
                    const launchTime = project.launchTime || "18:00";

                    // Use timezone from API to calculate UTC target
                    const tz = project.timezone || "Asia/Makassar";
                    const launchLocal = new Date(`${dateStr}T${launchTime}:00`);
                    // Calculate offset between project timezone and UTC using Intl
                    const formatter = new Intl.DateTimeFormat("en-US", {
                        timeZone: tz,
                        year: "numeric", month: "2-digit", day: "2-digit",
                        hour: "2-digit", minute: "2-digit", second: "2-digit",
                        hour12: false,
                    });
                    const nowUtc = new Date();
                    const tzParts = formatter.formatToParts(nowUtc);
                    const get = (type: string) => tzParts.find(p => p.type === type)?.value || "0";
                    const nowInTz = new Date(
                        `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}`
                    );
                    const offsetMs = nowInTz.getTime() - nowUtc.getTime();
                    // Target in UTC = local launch time - offset
                    const target = new Date(launchLocal.getTime() - offsetMs);
                    setLaunchDate(target);
                }
            } catch (err) {
                console.error("Failed to fetch countdown:", err);
            } finally {
                setLoading(false);
            }
        }
        fetchCountdown();
    }, []);

    // Live countdown timer
    useEffect(() => {
        if (!launchDate || isLive) return;

        function calculateCountdown() {
            const now = new Date().getTime();
            const target = launchDate!.getTime();
            const diff = Math.max(0, target - now);

            // If countdown reaches zero, set live
            if (diff <= 0) {
                setIsLive(true);
                return;
            }

            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor(
                (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
            );
            const minutes = Math.floor(
                (diff % (1000 * 60 * 60)) / (1000 * 60)
            );
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            setCountdown({ days, hours, minutes, seconds });
        }

        calculateCountdown();
        const interval = setInterval(calculateCountdown, 1000);
        return () => clearInterval(interval);
    }, [launchDate, isLive]);

    // Listen for project:live WebSocket event
    useEffect(() => {
        if (!socket) return;

        const handleProjectLive = () => {
            console.log("Hero: project:live received, switching to LIVE state");
            setIsLive(true);
        };

        socket.on("project:live", handleProjectLive);

        return () => {
            socket.off("project:live", handleProjectLive);
        };
    }, [socket]);


    const pad = (n: number) => String(n).padStart(2, "0");

    return (
        <section className="relative flex flex-col items-center justify-center text-center overflow-hidden h-[calc(100svh-73px)] min-h-[calc(100svh-73px)] max-h-[calc(100svh-73px)] sm:h-[calc(100svh-81px)] sm:min-h-[calc(100svh-81px)] sm:max-h-[calc(100svh-81px)] bg-transparent px-4 py-4 sm:py-5 md:py-5 lg:py-6 [@media(max-height:820px)]:py-3 [@media(max-height:720px)]:py-2 [@media(max-height:640px)]:py-1">
            {/* Background Video */}
            <video
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-cover z-[1]"
            >
                <source src="/videos/Keanu_home.mp4" type="video/mp4" />
            </video>
            <div className="absolute inset-0 z-[2] bg-black/40 pointer-events-none" />
            <div className="absolute inset-0 z-[3] bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0.18)_42%,rgba(0,0,0,0.08)_100%)] pointer-events-none" />



            <div className="relative z-10 flex flex-col items-center justify-center w-full h-full min-h-0 px-4">
                <div className="flex flex-col items-center gap-4 sm:gap-5 md:gap-6 [@media(max-height:820px)]:gap-3 [@media(max-height:720px)]:gap-2.5">
                    {loading ? (
                        <span className="font-display text-xs tracking-[0.15em] uppercase text-white/60 animate-pulse">
                            Loading countdown...
                        </span>
                    ) : isClosed ? (
                        <div className="flex items-center gap-3">
                            <div className="w-1.5 h-1.5 rounded-full bg-white/60"></div>
                            <span className="font-display text-[10px] md:text-[11px] tracking-[0.3em] uppercase text-white font-medium">
                                Status: Closed
                            </span>
                        </div>
                    ) : isLive ? (
                        <div className="flex items-center gap-3">
                            <div className="relative flex items-center justify-center w-3 h-3">
                                <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_2px_rgba(52,211,153,0.7)] animate-pulse"></span>
                            </div>
                            <span className="font-display text-[10px] md:text-[11px] tracking-[0.3em] uppercase text-white font-medium">
                                Status: Open
                            </span>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3 sm:gap-4 md:gap-5 [@media(max-height:820px)]:gap-2.5 [@media(max-height:720px)]:gap-2">
                            <div className="flex items-center gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse"></div>
                                <span className="font-display text-[10px] md:text-[11px] tracking-[0.3em] uppercase text-white font-medium">
                                    Residence Selection Opens In
                                </span>
                            </div>
                            <div className="flex flex-row items-center justify-center gap-4 sm:gap-5 md:gap-8 lg:gap-10 [@media(max-height:820px)]:gap-5 [@media(max-height:720px)]:gap-4">
                                <CountdownItem value={pad(countdown.days)} label="Days" />
                                <div className="h-10 md:h-14 w-[1px] bg-white/20"></div>
                                <CountdownItem value={pad(countdown.hours)} label="Hours" />
                                <div className="h-10 md:h-14 w-[1px] bg-white/20"></div>
                                <CountdownItem value={pad(countdown.minutes)} label="Minutes" />
                                <div className="h-10 md:h-14 w-[1px] bg-white/20"></div>
                                <CountdownItem value={pad(countdown.seconds)} label="Seconds" />
                            </div>
                        </div>
                    )}

                    <img
                        src="/images/logos/Primary Logo/Keanu Primary Logo White.png"
                        alt="Keanu Residences Logo"
                        className="w-[min(66vw,450px)] lg:w-[min(62vw,520px)] xl:w-[min(60vw,580px)] object-contain [@media(max-height:820px)]:w-[min(52vw,400px)] [@media(max-height:720px)]:w-[min(46vw,340px)] [@media(max-height:640px)]:w-[min(40vw,300px)]"
                    />

                    <h2 className="font-cinzel text-[clamp(24px,4.2vw,48px)] text-white uppercase tracking-[0.2em] leading-tight [@media(max-height:820px)]:text-[clamp(22px,3.6vw,40px)] [@media(max-height:720px)]:text-[clamp(20px,3.2vw,34px)]">
                        {isClosed ? "Sold Out" : "A PRIVATE BEACHFRONT ESTATE"}
                    </h2>

                    <p className="font-lato max-w-[680px] mx-auto text-white/90 text-[12px] sm:text-[13px] md:text-[14px] leading-[18px] sm:leading-[20px] md:leading-[21px] font-light text-center [@media(max-height:820px)]:max-w-[620px] [@media(max-height:820px)]:text-[11px] [@media(max-height:820px)]:leading-[17px] [@media(max-height:720px)]:max-w-[580px] [@media(max-height:720px)]:text-[10px] [@media(max-height:720px)]:leading-[15px] [@media(max-height:640px)]:max-w-[540px] [@media(max-height:640px)]:text-[9px] [@media(max-height:640px)]:leading-[14px]">
                        {isClosed ? (
                            "All residences have been sold."
                        ) : (
                            <>
                                
                                <span className="block">
                                    A limited collection of 10 beachfront residences 
                                    within a private gated estate on Bali’s sunrise coast. 
                                    Designed for privacy, proportion, and long-term 
                                    residential living
                                </span>
                            </>
                        )}
                    </p>

                    <a
                        href="#available-villas"
                        className="inline-flex items-center justify-center border border-white/70 px-7 py-3 font-display text-[10px] md:text-[11px] tracking-[0.22em] uppercase text-white hover:bg-white hover:text-[#1A1A1A] transition-colors duration-300"
                    >
                        Explore Residences
                    </a>
                </div>
            </div>
        </section>
    );
}

function CountdownItem({ value, label }: { value: string; label: string }) {
    return (
        <div className="flex flex-col items-center w-full min-w-[50px] sm:min-w-[56px] md:w-[72px] [@media(max-height:720px)]:min-w-[44px]">
            <span className="font-cinzel text-[26px] sm:text-[34px] md:text-[40px] lg:text-[46px] font-normal leading-none md:leading-[38px] lg:leading-[44px] text-white mb-1.5 md:mb-2 [@media(max-height:820px)]:text-[32px] [@media(max-height:820px)]:leading-[30px] [@media(max-height:720px)]:text-[26px] [@media(max-height:720px)]:leading-[25px] [@media(max-height:720px)]:mb-1 [@media(max-height:640px)]:text-[22px] [@media(max-height:640px)]:leading-[21px]">
                {value}
            </span>
            <span className="font-display text-[8px] sm:text-[9px] md:text-[10px] tracking-widest sm:tracking-[0.18em] uppercase text-white/70 font-semibold [@media(max-height:820px)]:text-[8px] [@media(max-height:720px)]:text-[7px]">
                {label}
            </span>
        </div>
    );
}
