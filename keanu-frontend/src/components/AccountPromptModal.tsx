import React from "react";
import { useScrollLock } from "../hooks/useScrollLock";

interface AccountPromptModalProps {
    isOpen: boolean;
    onLogin: () => void;
    onRegister: () => void;
}

export function AccountPromptModal({ isOpen, onLogin, onRegister }: AccountPromptModalProps) {
    useScrollLock(isOpen);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Dark Premium Backdrop */}
            <div className="absolute inset-0 bg-[#1A1A1A]/80 backdrop-blur-md animate-in fade-in duration-300" />

            {/* Modal Container */}
            <div className="relative w-full max-w-md bg-[#F5F2EBE5] shadow-2xl border border-[#EBEAE5] p-8 md:p-12 overflow-hidden animate-in zoom-in-95 fade-in duration-300 text-center flex flex-col items-center">
                {/* Logo Submark */}
                <img
                    src="/images/logos/Submark/Keanu Submark Logo Brown.png"
                    alt="Keanu Logo"
                    className="w-12 h-auto object-contain mb-8"
                />

                {/* Subtitle */}
                <p className="font-lato text-[10px] tracking-[0.25em] uppercase text-[#A89B8C] mb-3 font-semibold">
                    Keanu Residences
                </p>

                {/* Title */}
                <h3 className="font-cinzel text-2xl md:text-3xl text-[#1A1A1A] mb-4 uppercase tracking-wide">
                    Do you already have an account ?
                </h3>

                {/* Divider */}
                <div className="w-12 h-[1px] bg-[#A89B8C] mb-6"></div>

                {/* Description */}
                <p className="font-lato text-sm text-[#5A5A5A] leading-relaxed mb-10 font-light">
                    Welcome to the private portal of Keanu Residences. Please sign in to access your portfolio, or create a private account to begin your Keanu Introduction.
                </p>

                {/* Action Buttons */}
                <div className="w-full flex flex-col gap-3">
                    <button
                        onClick={onLogin}
                        className="w-full py-4 bg-[#5C4A3A] text-white font-cinzel text-xs tracking-[0.2em] uppercase hover:bg-[#4A3E31] transition-colors shadow-md font-semibold"
                    >
                        Yes, Sign In
                    </button>
                    <button
                        onClick={onRegister}
                        className="w-full py-4 border border-[#5C4A3A] text-[#5C4A3A] font-cinzel text-xs tracking-[0.2em] uppercase hover:bg-[#5C4A3A] hover:text-white transition-colors font-semibold"
                    >
                        No, Register
                    </button>
                </div>

                {/* Footer Notice */}
                <p className="mt-8 text-[9px] text-[#A89B8C] font-lato uppercase tracking-widest leading-relaxed">
                    Access is restricted to authorized partners and private clients.
                </p>
            </div>
        </div>
    );
}
