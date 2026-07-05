import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertCircle } from 'lucide-react';

interface ToastProps {
    message: string;
    isVisible: boolean;
    onClose: () => void;
}

export default function Toast({ message, isVisible, onClose }: ToastProps) {
    useEffect(() => {
        if (isVisible) {
            const timer = setTimeout(onClose, 4000);
            return () => clearTimeout(timer);
        }
    }, [isVisible, onClose]);

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0, x: 100 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 100 }}
                    transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                    className="fixed top-24 right-6 z-[9999] bg-white border border-[#EBEAE5] shadow-2xl p-5 min-w-[320px] max-w-[400px] flex items-start gap-4"
                >
                    <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                        <AlertCircle className="text-amber-600" size={20} />
                    </div>
                    <div className="flex-1 pt-0.5">
                        <h4 className="font-cinzel text-[11px] tracking-[0.15em] uppercase text-[#1A1A1A] mb-1 font-bold">
                            Notification
                        </h4>
                        <p className="font-lato text-[13px] text-[#5A5A5A] leading-relaxed">
                            {message}
                        </p>
                    </div>
                    <button 
                        onClick={onClose}
                        className="text-[#A89B8C] hover:text-[#1A1A1A] transition-colors mt-0.5"
                    >
                        <X size={18} />
                    </button>
                    {/* Progress bar */}
                    <motion.div 
                        initial={{ scaleX: 1 }}
                        animate={{ scaleX: 0 }}
                        transition={{ duration: 4, ease: "linear" }}
                        className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#A5815F] origin-left"
                    />
                </motion.div>
            )}
        </AnimatePresence>
    );
}
