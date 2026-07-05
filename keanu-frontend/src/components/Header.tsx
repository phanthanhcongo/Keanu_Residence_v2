import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, User, CreditCard, Globe, LayoutGrid, LogOut } from "lucide-react";
import { UserProfileDropdown } from "./UserProfileDropdown";
import { EnquiryModal } from "./EnquiryModal";
import { useTracking } from "../hooks/useTracking";
import { TrackingAction } from "../services/trackingService";
import { useAuth } from "../contexts/AuthContext";

export const Header = React.memo(() => {
  const { trackAction } = useTracking();
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isMasterplan = pathname.startsWith("/masterplan");

  const navLinks = [
    { to: "/", label: "Residences" },
    { to: "/masterplan", label: "Masterplan" },
    { to: "/about", label: "Explore" },
    { to: "/about#dossier", label: "Project Dossier" },
    { to: "/shortlist", label: "Shortlist" },
  ];

  const accountLinks = useMemo(() => {
    const links = [
      { to: "/profile", label: "Account Details", icon: User },
      { to: "/payment-history", label: "Reservations & Payments", icon: CreditCard },
      { to: "/contact", label: "Contact Us", icon: Globe },
    ];

    if (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN" || user?.role === "SALES") {
      links.unshift({ to: "/admin", label: "Admin Panel", icon: LayoutGrid });
    }

    return links;
  }, [user?.role]);

  useEffect(() => {
    // Prevent stale mobile overlay after navigation.
    setIsMenuOpen(false);
  }, [pathname]);

  // Disable body scroll when mobile menu is open
  useEffect(() => {
    if (isMenuOpen) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "unset";
      document.body.style.overflow = "unset";
    }
    return () => {
      document.documentElement.style.overflow = "unset";
      document.body.style.overflow = "unset";
    };
  }, [isMenuOpen]);

  const handleMobileLogout = async () => {
    setIsMenuOpen(false);
    await logout();
    navigate("/login");
  };


  return (
    <>
      <nav className="w-full z-50 flex items-center justify-between gap-4 px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 py-4 sm:py-5 sticky top-0 bg-[#F5F2EBE5] border-b border-[#EBEAE5] transition-all duration-300">
        {/* Left: Logo */}          

        <Link to="/" className="flex items-center" onClick={() => setIsMenuOpen(false)}>
          <img
            src="/images/logos/Submark/Keanu Submark Logo Brown.png"
            alt="Keanu Logo"
            className="w-9 sm:w-10 h-auto object-contain"
          />
        </Link>

        {/* Right: Desktop Nav Links */}
        <div className="hidden lg:flex items-center gap-6 xl:gap-10 2xl:gap-12 min-w-0">
          {navLinks.map((link) => {
            const linkPath = link.to.split('#')[0];
            const linkHash = link.to.includes('#') ? link.to.split('#')[1] : null;
            const isActive = linkHash
              ? pathname === linkPath && window.location.hash === `#${linkHash}`
              : link.to === pathname;
            return (
              <Link
                key={link.label}
                to={link.to}
                className={`font-display text-[12px] xl:text-[13px] tracking-[0.13em] xl:tracking-[0.15em] uppercase transition-all font-medium pb-0.5 border-b-2 whitespace-nowrap ${isActive
                  ? "text-[#1A1A1A] font-bold border-[#1A1A1A]"
                  : "text-[#4A4A4A] hover:text-[#1A1A1A] border-transparent"}`}
              >
                {link.label}
              </Link>
            );
          })}
          <button
            onClick={() => {
              setIsEnquiryOpen(true);
              trackAction({ action: TrackingAction.ENQUIRE_CLICK });
            }}
            className="font-display text-[12px] xl:text-[13px] tracking-[0.13em] xl:tracking-[0.15em] uppercase transition-colors px-5 xl:px-8 py-3 xl:py-3.5 font-bold bg-[#E6E1D6] text-[#1A1A1A] hover:bg-[#D5D0C5] whitespace-nowrap"
          >
            Enquire
          </button>
          {isAuthenticated ? (
            <div className="ml-1 xl:ml-2 border-l pl-5 xl:pl-8 border-[#EBEAE5] shrink-0">
              <UserProfileDropdown isDarkTheme={false} />
            </div>
          ) : (
            <div className="ml-1 xl:ml-2 border-l pl-5 xl:pl-8 border-[#EBEAE5] shrink-0">
              <Link
                to="/login"
                className="font-display text-[12px] xl:text-[13px] tracking-[0.13em] xl:tracking-[0.15em] uppercase transition-colors px-5 xl:px-8 py-3 xl:py-3.5 font-bold border border-[#5C4A3A] text-[#5C4A3A] hover:bg-[#5C4A3A] hover:text-white whitespace-nowrap"
              >
                Sign In
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Toggle Button */}
        <button
          className="lg:hidden p-2 -mr-1 focus:outline-none text-[#1A1A1A]"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </nav>

      {/* Mobile Menu Overlay */}
      {
        isMenuOpen && (
          <div className="fixed inset-0 z-40 bg-[#F5F2EBE5] flex flex-col pt-24 px-5 sm:px-8 pb-6 animate-fade-in lg:hidden">
            <div className="flex flex-col gap-8 text-center flex-1 mt-10">
              {navLinks.map((link) => {
                const isActive = link.to === pathname;
                return (
                  <Link
                    key={link.label}
                    to={link.to}
                    onClick={() => setIsMenuOpen(false)}
                    className={`font-display text-sm tracking-[0.2em] uppercase transition-all font-bold pb-1 border-b-2 w-fit mx-auto ${isActive ? "text-[#A69279] border-[#A69279]" : "text-[#6B7280] hover:text-[#A69279] border-transparent"}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex flex-col gap-5 mt-auto border-t border-[#EBEAE5] pt-6">
              <div className="text-center">
                <p className="font-display text-[10px] tracking-[0.18em] uppercase text-[#8C7E6D] mb-3">
                  Account
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {isAuthenticated ? (
                    <>
                      {accountLinks.map((link) => {
                        const isActive = pathname.startsWith(link.to);
                        return (
                          <Link
                            key={link.label}
                            to={link.to}
                            onClick={() => setIsMenuOpen(false)}
                            className={`flex items-center justify-center gap-2.5 py-3 px-4 border font-display text-[11px] tracking-[0.14em] uppercase font-semibold transition-colors ${isActive
                              ? "border-[#A69279] text-[#A69279] bg-white"
                              : "border-[#EBEAE5] text-[#4A4A4A] bg-white/70 hover:text-[#A69279] hover:border-[#A69279]"
                              }`}
                          >
                            <link.icon size={14} />
                            <span>{link.label}</span>
                          </Link>
                        );
                      })}

                      <button
                        onClick={handleMobileLogout}
                        className="flex items-center justify-center gap-2.5 py-3 px-4 border border-[#F2D7D7] text-[#B04444] bg-white font-display text-[11px] tracking-[0.14em] uppercase font-semibold hover:bg-red-50 transition-colors"
                      >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <Link
                      to="/login"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center justify-center gap-2.5 py-3 px-4 border border-[#5C4A3A] text-white bg-[#5C4A3A] font-display text-[11px] tracking-[0.14em] uppercase font-semibold hover:bg-[#4A3E31] transition-colors"
                    >
                      <span>Sign In</span>
                    </Link>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsEnquiryOpen(true);
                  trackAction({ action: TrackingAction.ENQUIRE_CLICK });
                }}
                className="w-full font-display text-sm tracking-[0.2em] uppercase transition-colors bg-[#E6E1D6] text-[#1A1A1A] hover:bg-[#D5D0C5] py-4"
              >
                Enquire
              </button>
            </div>
          </div>
        )
      }

      <EnquiryModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
      />
    </>
  );
});
