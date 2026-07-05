import React, { useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { LoadingScreen } from "./LoadingScreen";
import { AccountPromptModal } from "./AccountPromptModal";

interface AuthProps {
    children: React.ReactNode;
}

const PUBLIC_ROUTES = ["/login", "/register", "/otp-verify", "/forgot-password", "/privacy"];

export default function Auth({ children }: AuthProps) {
    const { isAuthenticated, isLoading, user } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const wasLoggedIn = localStorage.getItem("wasLoggedIn") === "true";

    useEffect(() => {
        if (isLoading) return;
        // Unauthenticated user on a protected route with prior login → send to login
        if (!isAuthenticated && !PUBLIC_ROUTES.includes(location.pathname) && wasLoggedIn) {
            navigate("/login", { state: { from: location.pathname } });
        }
        // Authenticated user on a public auth route → send to home
        // Keep OTP verify page out of this auto-redirect to avoid racing with
        // post-verification navigation (onboarding / home).
        if (
            isAuthenticated &&
            PUBLIC_ROUTES.includes(location.pathname) &&
            !["/otp-verify", "/privacy"].includes(location.pathname)
        ) {
            navigate("/", { replace: true });
        }
    }, [isAuthenticated, isLoading, location.pathname, navigate, user, wasLoggedIn]);

    if (isLoading) {
        return <LoadingScreen />;
    }

    const showPrompt = !isAuthenticated && !PUBLIC_ROUTES.includes(location.pathname) && !wasLoggedIn;

    if (showPrompt) {
        const isAuthPage = ["/login", "/register"].includes(location.pathname);
        return (
            <>
                {!isAuthPage && <LoadingScreen message="Verification required" />}
                <AccountPromptModal
                    isOpen={true}
                    onLogin={() => {
                        navigate("/login", { state: { from: location.state?.from || location.pathname } });
                    }}
                    onRegister={() => {
                        navigate("/register");
                    }}
                />
            </>
        );
    }

    return <>{children}</>;
}
