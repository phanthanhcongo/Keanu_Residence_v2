import React from "react";
import { useNavigate } from "react-router-dom";
import { MasterplanMap } from "../components/MasterplanMap";

export default function MasterplanV2() {
    const navigate = useNavigate();

    return (
        <main className="relative w-screen h-screen overflow-hidden bg-black flex flex-col select-none">
            <div className="hidden lg:block absolute top-6 left-8 z-30 pointer-events-auto">
                <img
                    alt="Keanu Residences"
                    src="/images/masterplan/keanu_logo.webp"
                    className="h-20 w-auto opacity-90 transition-opacity hover:opacity-100 cursor-pointer"
                    onClick={() => navigate("/")}
                />
            </div>

            <div className="hidden lg:block absolute top-6 right-8 z-30 pointer-events-auto">
                <button
                    onClick={() => navigate(-1)}
                    className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-mono text-[11px] tracking-[0.2em] uppercase rounded-full border border-white/20 transition-all duration-300 backdrop-blur-md"
                >
                    ← Back
                </button>
            </div>

            {/* Desktop View */}
            <div className="hidden lg:block w-full h-full">
                <MasterplanMap showInfoStrip />
            </div>

            {/* Mobile / Tablet View */}
            <div className="lg:hidden flex flex-col items-center justify-center w-full h-full px-6 text-center bg-gradient-to-b from-[#1A1A1A] via-[#0A0A0A] to-[#121110]">
                <div className="max-w-md mx-auto space-y-6">
                    <span className="inline-block font-display text-[10px] tracking-[0.25em] uppercase text-[#E0C496] mb-2 font-bold px-3.5 py-1 border border-[#E0C496]/20 bg-[#E0C496]/5 rounded-full backdrop-blur-sm">
                        Interactive Masterplan
                    </span>
                    <h2 className="font-playfair text-2xl sm:text-3xl text-white leading-snug font-light">
                        For the best interactive experience, please view the estate masterplan on a{" "}
                        <span className="italic text-[#E0C496] font-normal">desktop screen</span>.
                    </h2>
                    <p className="text-[13px] text-white/60 font-lato leading-relaxed font-light">
                        Our high-fidelity 3D aerial model and interactive villa selection require a larger viewport to display correctly.
                    </p>
                    <div className="pt-4">
                        <button
                            onClick={() => navigate("/")}
                            className="px-8 py-3.5 bg-[#E0C496] hover:bg-[#cdaf82] text-black font-display text-[12px] tracking-[0.15em] uppercase transition-colors font-bold shadow-lg shadow-[#E0C496]/10"
                        >
                            Return to Homepage
                        </button>
                    </div>
                </div>
            </div>
        </main>
    );
}
