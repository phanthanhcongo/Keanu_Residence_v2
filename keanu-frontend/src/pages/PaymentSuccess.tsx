import React, { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { Clock, Download, ChevronLeft } from "lucide-react";
import confetti from "canvas-confetti";
import jsPDF from "jspdf";
import { checkReservationPaymentStatus, getReservation } from "../services/reservationService";
import { useCurrency } from "../contexts/CurrencyContext";
import { LoadingScreen } from "../components/LoadingScreen";

type ReservationData = {
    id: string;
    createdAt: string;
    depositAmount: number;
    status: string;
    paymentStatus: string;
    unit: {
        id: string;
        unitNumber: string;
        unitType: string;
        imageUrls?: string[];
        project?: {
            name: string;
            estimatedCompletion?: string;
        };
    };
};

// Short reservation display ID from UUID
function shortReservationId(id: string): string {
    if (!id) return "KR-XXXX-X";
    const parts = id.replace(/-/g, "").toUpperCase();
    return `KR-${parts.slice(0, 4)}-${parts.slice(4, 5)}`;
}



export default function PaymentSuccess() {
    const { formatPrice } = useCurrency();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [reservation, setReservation] = useState<ReservationData | null>(null);
    const [loading, setLoading] = useState(true);
    const [revealed, setRevealed] = useState(false);
    const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);
    const receiptRef = useRef<HTMLDivElement | null>(null);
    const redirectStatus = searchParams.get("redirect_status");
    const paymentIntentFromRedirect = searchParams.get("payment_intent");

    // Intercept browser back button — redirect to Home instead of payment pages
    useEffect(() => {
        window.history.pushState(null, "", window.location.href);
        const handlePopState = () => {
            navigate("/", { replace: true });
        };
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, [navigate]);

    useEffect(() => {
        let isActive = true;

        const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        const toFailedCheckout = (reason: string) => {
            if (!id) {
                navigate("/", { replace: true });
                return;
            }
            const query = new URLSearchParams({ reason }).toString();
            navigate(`/checkout/failed/${id}?${query}`, { replace: true });
        };

        async function fetchReservation() {
            if (!id) {
                setLoading(false);
                return;
            }

            if (redirectStatus && redirectStatus !== "succeeded" && redirectStatus !== "processing") {
                toFailedCheckout("Checkout failed. Your payment was not completed.");
                return;
            }

            try {
                let latestReservation: ReservationData | null = null;

                for (let attempt = 0; attempt < 8; attempt++) {
                    // Force backend sync (Stripe -> reservation -> unit status)
                    await checkReservationPaymentStatus(
                        id,
                        paymentIntentFromRedirect || undefined,
                    ).catch(() => null);

                    const res = await getReservation(id);
                    latestReservation = res;

                    if (res?.paymentStatus === "SUCCEEDED" && res?.status === "CONFIRMED") {
                        if (isActive) {
                            setReservation(res);
                        }
                        return;
                    }

                    if (res?.paymentStatus === "FAILED" || res?.status === "FAILED" || res?.status === "CANCELLED") {
                        toFailedCheckout("Checkout failed. Your card was not charged.");
                        return;
                    }

                    if (attempt < 7) {
                        await sleep(1000);
                    }
                }

                if (latestReservation?.paymentStatus === "SUCCEEDED" && latestReservation?.status === "CONFIRMED") {
                    if (isActive) {
                        setReservation(latestReservation);
                    }
                    return;
                }

                // Stripe redirected with succeeded, but backend sync may still be in progress.
                // Do not force-fail in this state to avoid false negative UX.
                if ((redirectStatus === "succeeded" || redirectStatus === "processing") && latestReservation) {
                    if (isActive) {
                        setReservation(latestReservation);
                    }
                    return;
                }

                toFailedCheckout("We could not verify your payment. Please try again.");
            } catch (err) {
                console.error("Failed to fetch reservation:", err);
                toFailedCheckout("Unable to verify checkout status. Please try again.");
            } finally {
                if (isActive) {
                    setLoading(false);
                }
            }
        }

        fetchReservation();

        return () => {
            isActive = false;
        };
    }, [id, navigate, paymentIntentFromRedirect, redirectStatus]);

    // Trigger card reveal + gold confetti after load
    useEffect(() => {
        if (loading) return;

        // Stagger: slight delay so background renders first
        const revealTimer = setTimeout(() => setRevealed(true), 100);

        // Gold confetti burst — elegant, luxury palette
        const fireConfetti = () => {
            const colors = ["#C9A96E", "#E8D5A3", "#F5ECD7", "#8B7355", "#ffffff"];

            // Left burst
            confetti({
                particleCount: 60,
                angle: 60,
                spread: 55,
                origin: { x: 0, y: 0.65 },
                colors,
                gravity: 0.9,
                scalar: 1.1,
                drift: 0.5,
            });

            // Right burst
            confetti({
                particleCount: 60,
                angle: 120,
                spread: 55,
                origin: { x: 1, y: 0.65 },
                colors,
                gravity: 0.9,
                scalar: 1.1,
                drift: -0.5,
            });
        };

        const confettiTimer1 = setTimeout(fireConfetti, 400);
        const confettiTimer2 = setTimeout(fireConfetti, 1200);

        return () => {
            clearTimeout(revealTimer);
            clearTimeout(confettiTimer1);
            clearTimeout(confettiTimer2);
            confetti.reset();
        };
    }, [loading]);

    const loadImageForPdf = (src: string) => {
        return new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });
    };

    const cropImageToPanel = (img: HTMLImageElement, width: number, height: number) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        const imgRatio = img.width / img.height;
        const panelRatio = width / height;
        let sourceW = img.width;
        let sourceH = img.height;
        let sourceX = 0;
        let sourceY = 0;

        if (imgRatio > panelRatio) {
            sourceW = img.height * panelRatio;
            sourceX = (img.width - sourceW) / 2;
        } else {
            sourceH = img.width / panelRatio;
            sourceY = (img.height - sourceH) / 2;
        }

        ctx.drawImage(img, sourceX, sourceY, sourceW, sourceH, 0, 0, width, height);
        return canvas.toDataURL("image/jpeg", 0.92);
    };

    const handleDownloadReceipt = async () => {
        if (isDownloadingReceipt) return;

        try {
            setIsDownloadingReceipt(true);
            const receiptImage = await loadImageForPdf(villaImage);
            const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: [768, 550] });

            pdf.setFillColor(28, 25, 23);
            pdf.rect(0, 0, 768, 550, "F");
            pdf.setFillColor(58, 61, 48);
            pdf.rect(323, 0, 445, 550, "F");

            if (receiptImage) {
                try {
                    const croppedImage = cropImageToPanel(receiptImage, 323, 550);
                    if (croppedImage) {
                        pdf.addImage(croppedImage, "JPEG", 0, 0, 323, 550);
                    } else {
                        throw new Error("Unable to crop receipt image");
                    }
                } catch (imageError) {
                    console.warn("Receipt image skipped:", imageError);
                    pdf.setFillColor(35, 38, 33);
                    pdf.rect(0, 0, 323, 550, "F");
                    pdf.setFillColor(78, 82, 67);
                    pdf.triangle(0, 0, 323, 0, 0, 550, "F");
                    pdf.setFillColor(99, 84, 61);
                    pdf.circle(250, 95, 120, "F");
                }
            } else {
                pdf.setFillColor(35, 38, 33);
                pdf.rect(0, 0, 323, 550, "F");
                pdf.setFillColor(78, 82, 67);
                pdf.triangle(0, 0, 323, 0, 0, 550, "F");
                pdf.setFillColor(99, 84, 61);
                pdf.circle(250, 95, 120, "F");
            }

            pdf.setFillColor(0, 0, 0);
            pdf.setGState(pdf.GState({ opacity: 0.42 }));
            pdf.rect(0, 0, 323, 550, "F");
            pdf.setGState(pdf.GState({ opacity: 1 }));

            pdf.setDrawColor(95, 83, 65);
            pdf.setLineWidth(1);
            pdf.line(323, 0, 323, 550);

            pdf.setTextColor(255, 255, 255);
            pdf.setFont("times", "normal");
            pdf.setFontSize(24);
            pdf.text(residenceName.toUpperCase(), 24, 498);
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(9);
            pdf.setTextColor(255, 255, 255);
            pdf.text((unit?.project?.name || "Keanu Residences").toUpperCase(), 24, 472);

            pdf.setDrawColor(120, 125, 105);
            pdf.setFillColor(52, 55, 45);
            pdf.rect(363, 40, 124, 24, "FD");
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(8);
            pdf.setTextColor(226, 226, 218);
            pdf.text("STATUS: CONFIRMED", 425, 56, { align: "center" });

            pdf.setFont("times", "normal");
            pdf.setFontSize(38);
            pdf.text("Reservation", 363, 112);
            pdf.text("Secured", 363, 153);

            pdf.setDrawColor(201, 169, 110);
            pdf.setLineWidth(1.2);
            pdf.line(363, 168, 430, 168);

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(14);
            pdf.setTextColor(190, 190, 180);
            pdf.text("Welcome to Keanu. Your place in our private enclave", 363, 196);
            pdf.text("has been successfully reserved.", 363, 218);

            const drawLabel = (label: string, value: string, x: number, y: number) => {
                pdf.setFont("helvetica", "normal");
                pdf.setFontSize(9);
                pdf.setTextColor(145, 145, 135);
                pdf.text(label.toUpperCase(), x, y);
                pdf.setFont("times", "normal");
                pdf.setFontSize(16);
                pdf.setTextColor(238, 238, 232);
                pdf.text(value, x, y + 22);
            };

            drawLabel("Reservation ID", displayId, 363, 268);
            drawLabel("Deposit Amount", formatPrice(depositAmount), 548, 268);
            drawLabel("Estimated Completion", estimatedCompletion, 363, 338);

            pdf.setFillColor(65, 68, 56);
            pdf.rect(363, 374, 345, 146, "F");
            pdf.setDrawColor(82, 85, 72);
            pdf.rect(363, 374, 345, 146);

            pdf.setDrawColor(150, 150, 140);
            pdf.setLineWidth(1.2);
            pdf.circle(386, 399, 6);
            pdf.line(386, 399, 386, 395);
            pdf.line(386, 399, 390, 401);

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(10);
            pdf.setTextColor(210, 210, 202);
            pdf.text("NEXT STEPS", 402, 402);
            pdf.setFontSize(9.5);
            pdf.setTextColor(170, 170, 160);
            const nextStepX = 380;
            pdf.text("Your private advisor will be in touch shortly to guide you through", nextStepX, 424);
            pdf.text("the next steps and documentation.", nextStepX, 440);
            pdf.text("Our concierge will contact you within 24 hours.", nextStepX, 462);
            pdf.text("Formal sales documentation will be shared privately.", nextStepX, 484);
            pdf.text("Schedule your site visit or virtual walkthrough.", nextStepX, 506);

            pdf.save(`Keanu-Receipt-${displayId}.pdf`);
        } catch (error) {
            console.error("Failed to download receipt:", error);
            alert("Unable to download receipt. Please try again.");
        } finally {
            setIsDownloadingReceipt(false);
        }
    };

    if (loading) {
        return <LoadingScreen message="Confirming Reservation" />;
    }

    const unit = reservation?.unit;
    const villaImage =
        unit?.imageUrls?.[0] ||
        "/images/unit_primary/Villa exterior with pool at dusk.png";
    const residenceName = unit ? `Residence ${unit.unitNumber}` : "Your Residence";
    const displayId = shortReservationId(reservation?.id || "");
    const depositAmount = reservation?.depositAmount ?? 10000;
    const estimatedCompletion =
        unit?.project?.estimatedCompletion || "Q1 2028 (PBG Secured)";

    return (
        <div
            className="min-h-screen w-full relative flex flex-col"
            style={{
                backgroundImage: "url('/images/reservation/bg_reservation_secure.png')",
                backgroundSize: "cover",
                backgroundPosition: "center",
            }}
        >
            {/* Dark overlay */}
            <div className="absolute inset-0 bg-black/55 z-0" />


            {/* Synchronized Checkout Header (Dark Version) */}
            <div className="py-8 px-6 md:px-16 flex flex-col md:flex-row items-center justify-between w-full relative z-[60] gap-6 md:gap-0 bg-transparent">
                <div className="flex items-center justify-between w-full md:w-auto">
                    <Link
                        to="/"
                        className="flex items-center gap-2 text-white hover:bg-white/10 transition-all font-display text-[10px] tracking-[0.2em] uppercase border border-white/30 px-4 py-2 rounded-sm font-bold shadow-sm bg-black/20"
                    >
                        <ChevronLeft size={16} />
                        <span>Back to Home</span>
                    </Link>
                </div>

                <div className="flex items-center gap-6 md:gap-8">
                    <span className="font-display text-[10px] tracking-[0.2em] uppercase text-white/50 font-bold">01 Review</span>
                    <span className="font-display text-[10px] tracking-[0.2em] uppercase text-white/50 font-bold">02 Payment</span>
                    <span className="font-display text-[10px] tracking-[0.2em] uppercase text-white font-black border-b-2 border-white pb-1">03 Confirmation</span>
                </div>
            </div>

            {/* Main content — vertically and horizontally centered */}
            <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
                <div className="w-full max-w-3xl">
                    {/* Split Card — animates in on reveal */}
                    <div
                        ref={receiptRef}
                        className="flex flex-col md:flex-row shadow-2xl transition-all duration-700 ease-out"
                        style={{
                            opacity: revealed ? 1 : 0,
                            transform: revealed ? "translateY(0px)" : "translateY(32px)",
                        }}
                    >
                        {/* Left — Villa Image */}
                        <div className="relative md:w-[42%] aspect-[3/4] md:aspect-auto min-h-[280px] flex-shrink-0 overflow-hidden">
                            <img
                                src={villaImage}
                                alt={residenceName}
                                className="absolute inset-0 w-full h-full object-cover"
                            />
                            {/* Bottom overlay on image */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                            <div className="absolute bottom-0 left-0 right-0 p-6">
                                <p className="font-display text-[9px] tracking-[0.2em] uppercase text-white/60 mb-1">
                                    {unit?.project?.name || "Keanu Residences"}
                                </p>
                                <h2 className="font-cinzel text-white text-xl md:text-2xl uppercase tracking-wide">
                                    {residenceName}
                                </h2>
                            </div>
                        </div>

                        {/* Right — Details Panel */}
                        <div className="flex-1 bg-[#3A3D30] p-8 md:p-10 flex flex-col justify-between">
                            <div>
                                {/* Status badge */}
                                <span
                                    className="inline-block border border-white/30 text-white/80 font-display text-[9px] tracking-[0.2em] uppercase px-3 py-1 mb-6 transition-all duration-500 ease-out"
                                    style={{ opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(12px)", transitionDelay: "200ms" }}
                                >
                                    Status: Confirmed
                                </span>

                                <h1
                                    className="font-cinzel text-white text-3xl md:text-4xl leading-tight mb-4 transition-all duration-600 ease-out"
                                    style={{ opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(16px)", transitionDelay: "350ms" }}
                                >
                                    Reservation<br />Secured
                                </h1>

                                <p
                                    className="font-lato text-white/60 text-sm leading-relaxed mb-8 transition-all duration-500 ease-out"
                                    style={{ opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(12px)", transitionDelay: "500ms" }}
                                >
                                    Welcome to Keanu. Your place in our private enclave
                                    has been successfully reserved.
                                </p>

                                {/* Details grid */}
                                <div
                                    className="grid grid-cols-2 gap-x-6 gap-y-5 mb-8 transition-all duration-500 ease-out"
                                    style={{ opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(12px)", transitionDelay: "650ms" }}
                                >
                                    <div>
                                        <p className="font-display text-[9px] tracking-[0.2em] uppercase text-white/40 mb-1">
                                            Reservation ID
                                        </p>
                                        <p className="font-cinzel text-white/90 text-base tracking-wide">
                                            {displayId}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="font-display text-[9px] tracking-[0.2em] uppercase text-white/40 mb-1">
                                            Deposit Amount
                                        </p>
                                        <p className="font-cinzel text-white/90 text-base tracking-wide">
                                            {formatPrice(depositAmount)}
                                        </p>
                                    </div>
                                    <div className="col-span-2">
                                        <p className="font-display text-[9px] tracking-[0.2em] uppercase text-white/40 mb-1">
                                            Estimated Completion
                                        </p>
                                        <p className="font-cinzel text-white/90 text-base tracking-wide">
                                            {estimatedCompletion}
                                        </p>
                                    </div>
                                </div>

                                {/* Next Steps box */}
                                <div
                                    className="bg-white/5 border border-white/10 p-5 mb-8 transition-all duration-500 ease-out"
                                    style={{ opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(12px)", transitionDelay: "800ms" }}
                                >
                                    <div className="flex items-center gap-2 mb-3">
                                        <Clock size={13} className="text-white/50" />
                                        <p className="font-display text-[10px] tracking-[0.15em] uppercase text-white/70">
                                            Next Steps
                                        </p>
                                    </div>
                                    <ul className="space-y-1.5">
                                        {[
                                            "Your private advisor will be in touch shortly to guide you through the next steps and documentation.",
                                            "Our concierge will contact you within 24 hours.",
                                            "Formal sales documentation will be shared privately.",
                                            "Schedule your site visit or virtual walkthrough.",
                                        ].map((step) => (
                                            <li
                                                key={step}
                                                className="font-lato text-white/50 text-[11px] leading-relaxed"
                                            >
                                                {step}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div
                                className="flex flex-col sm:flex-row gap-3 transition-all duration-500 ease-out"
                                style={{ opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(12px)", transitionDelay: "950ms" }}
                            >
                                <button
                                    onClick={handleDownloadReceipt}
                                    disabled={isDownloadingReceipt}
                                    className="flex items-center justify-center gap-2 flex-1 py-3 px-6 bg-[#8B7355] hover:bg-[#7A6448] text-white font-display text-[10px] tracking-[0.2em] uppercase transition-colors"
                                >
                                    <Download size={13} />
                                    {isDownloadingReceipt ? "Preparing..." : "Download Receipt"}
                                </button>
                                <Link
                                    to="/"
                                    className="flex items-center justify-center flex-1 py-3 px-6 border border-white/30 text-white/80 hover:bg-white/10 font-display text-[10px] tracking-[0.2em] uppercase transition-colors"
                                >
                                  Home
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                canvas {
                    pointer-events: none !important;
                }
                @media print {
                    .canvas-confetti { display: none !important; }
                    body { background: white !important; color: black !important; }
                    .min-h-screen { min-height: auto !important; height: auto !important; background: none !important; }
                    .bg-black\\/55, .absolute.inset-0 { display: none !important; }
                    .relative.z-10 { position: static !important; }
                    .max-w-3xl { max-width: 100% !important; margin: 0 !important; width: 100% !important; }
                    .bg-\\[\\#3A3D30\\] { background: #f9f9f9 !important; border: 1px solid #eee !important; color: #1a1a1a !important; }
                    .text-white, .text-white\\/90, .text-white\\/80, .text-white\\/70, .text-white\\/60, .text-white\\/50, .text-white\\/40 { color: #1a1a1a !important; }
                    .border-white\\/30, .border-white\\/10 { border-color: #ddd !important; }
                    .bg-white\/5 { background: #f0f0f0 !important; border: 1px solid #ddd !important; }
                    button, a { color: #1a1a1a !important; text-decoration: none !important; }
                    img { max-width: 300px !important; margin-bottom: 20px !important; }
                    .flex-col.md\\:flex-row { flex-direction: column !important; }
                    .md\\:w-\\[42\\%\\] { width: 100% !important; }
                    .aspect-\\[3\\/4\\] { aspect-ratio: 16/9 !important; }
                    .p-8, .p-10 { padding: 20px !important; }
                    .shadow-2xl { shadow: none !important; }
                }
            `}</style>
        </div>
    );
}
