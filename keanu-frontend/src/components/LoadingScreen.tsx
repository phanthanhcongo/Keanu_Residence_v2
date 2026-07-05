import React from "react";

interface LoadingScreenProps {
    message?: string;
    fullScreen?: boolean;
    backgroundColor?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ 
    message, 
    fullScreen = true,
    backgroundColor = "bg-[#F5F2EBE5]"
}) => {
    return (
        <div className={`${fullScreen ? 'fixed inset-0 z-[60]' : 'h-full w-full'} ${backgroundColor} flex flex-col items-center justify-center`}>
            <div className="relative mb-6">
                <div className="w-8 h-8 border-2 border-[#A89B8C] border-t-transparent rounded-full animate-spin"></div>
            </div>
            {message && (
                <span className="font-display text-[10px] tracking-[0.25em] uppercase text-[#8B95A1] animate-pulse font-medium text-center px-6">
                    {message}
                </span>
            )}
        </div>
    );
};
