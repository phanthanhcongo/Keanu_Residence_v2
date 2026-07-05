import React from "react";
import { Routes, Route, Outlet, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import AdminLayout from "../layouts/AdminLayout";
import Auth from "../components/Auth";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { PageTracker } from "../components/PageTracker";
import { useEscapeIframe } from "../hooks/useEscapeIframe";
import { LoadingScreen } from "../components/LoadingScreen";
import ScrollToTop from "../components/ScrollToTop";

// Public Pages
import Home from "../pages/Home";
import MasterplanV2 from "../pages/MasterplanV2";
import VillaDetail from "../pages/VillaDetail";
import Shortlist from "../pages/Shortlist";
import Login from "../pages/Login";
import ForgotPassword from "../pages/ForgotPassword";
import Register from "../pages/Register";
import OTPVerify from "../pages/OTPVerify";
import BookingReview from "../pages/BookingReview";
import Payment from "../pages/Payment";
import PaymentSuccess from "../pages/PaymentSuccess";
import CheckoutFailed from "../pages/CheckoutFailed";
import Profile from "../pages/Profile";
import PaymentHistory from "../pages/PaymentHistory";
import Contact from "../pages/Contact";
import About from "../pages/About";
import Privacy from "../pages/Privacy";
import Onboarding from "../pages/Onboarding";
import Onboarding2 from "../pages/Onboarding2";
import Onboarding3 from "../pages/Onboarding3";
import ReservationSecured from "../pages/ReservationSecured";
import BookConsultant from "../pages/BookConsultant";
import Enquiry from "../pages/Enquiry";

// Admin Pages
import Dashboard from "../pages/admin/Dashboard";
import Users from "../pages/admin/Users";
import Projects from "../pages/admin/Projects";
import Villas from "../pages/admin/Villas";
import Reservations from "../pages/admin/Reservations";
import LaunchTime from "../pages/admin/LaunchTime";
import ActivityLogs from "../pages/admin/ActivityLogs";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <LoadingScreen />;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <>{children}</>;
}

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN", "SALES"];

function AdminRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, isLoading, user } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <LoadingScreen />;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Role check: only admin-tier users may access the admin area.
    if (!user?.role || !ADMIN_ROLES.includes(user.role.toUpperCase())) {
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
}

export default function AppRoutes() {
    const isEscaping = useEscapeIframe();
    const { pathname } = useLocation();

    if (isEscaping) {
        return (
            <div className="min-h-screen bg-[#0a0a0a] w-full h-full">
                {/* Empty black screen to seamlessly blend with the masterplan iframe background while we wait for the parent to navigate */}
            </div>
        );
    }

    // Centralized Layout Logic for persistence
    const isAdmin = pathname.startsWith("/admin");
    const isAuthPage = ["/login", "/register", "/forgot-password", "/otp-verify"].includes(pathname);
    const isCheckout = pathname.startsWith("/checkout");
    const isOnboarding = pathname.startsWith("/onboarding");
    const isMasterplan = pathname.startsWith("/masterplan");

    const isEnquiryPage = pathname === "/enquiry";

    // Header/Footer exclusions
    const showMainHeader = !isAdmin && !isAuthPage && !isCheckout && !isOnboarding && !isEnquiryPage && !isMasterplan;
    const showMainFooter = showMainHeader;

    return (
        <Auth>
            <PageTracker />
            <ScrollToTop />
            
            <div className="min-h-screen bg-[#F5F2EBE5] selection:bg-[#A89B8C] selection:text-white flex flex-col">
                {showMainHeader && <Header />}
                
                <main className="flex-1 flex flex-col">
                    <Routes>
                        <Route path="/privacy" element={<Privacy />} />
                        
                        {/* Auth Routes */}
                        <Route path="/login" element={<Login />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/otp-verify" element={<OTPVerify />} />

                        {/* Main Application Routes */}
                        <Route path="/" element={<Home />} />
                        <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
                        <Route path="/onboarding-2" element={<ProtectedRoute><Onboarding2 /></ProtectedRoute>} />
                        <Route path="/onboarding-3" element={<ProtectedRoute><Onboarding3 /></ProtectedRoute>} />
                        <Route path="/masterplan" element={<ProtectedRoute><MasterplanV2 /></ProtectedRoute>} />

                        <Route path="/villa/:id" element={<ProtectedRoute><VillaDetail /></ProtectedRoute>} />
                        <Route path="/shortlist" element={<ProtectedRoute><Shortlist /></ProtectedRoute>} />
                        <Route path="/reservation-secured/:id" element={<ReservationSecured />} />
                        <Route path="/checkout/review/:id" element={<ProtectedRoute><BookingReview /></ProtectedRoute>} />
                        <Route path="/checkout/payment/:id" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
                        <Route path="/checkout/success/:id" element={<ProtectedRoute><PaymentSuccess /></ProtectedRoute>} />
                        <Route path="/checkout/failed/:id" element={<ProtectedRoute><CheckoutFailed /></ProtectedRoute>} />
                        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                        <Route path="/payment-history" element={<ProtectedRoute><PaymentHistory /></ProtectedRoute>} />
                        <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
                        <Route path="/about" element={<ProtectedRoute><About /></ProtectedRoute>} />
                        <Route path="/book-consultant" element={<ProtectedRoute><BookConsultant /></ProtectedRoute>} />
                        <Route path="/enquiry" element={<Enquiry />} />

                        {/* Admin Routes */}
                        <Route path="/admin" element={<AdminRoute><AdminLayout><Outlet /></AdminLayout></AdminRoute>}>
                            <Route index element={<Dashboard />} />
                            <Route path="users" element={<Users />} />
                            <Route path="projects" element={<Projects />} />
                            <Route path="villas" element={<Villas />} />
                            <Route path="reservations" element={<Reservations />} />
                            <Route path="launch-time" element={<LaunchTime />} />
                            <Route path="activity-logs" element={<ActivityLogs />} />
                        </Route>
                    </Routes>
                </main>

                {showMainFooter && <Footer />}
            </div>
        </Auth>
    );
}
