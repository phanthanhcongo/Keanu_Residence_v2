import React, { useState, useEffect } from "react";
import { Mail, Phone, MessageSquare, MapPin, Send, CheckCircle2, Clock, Globe, Instagram, Compass } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { submitEnquiry } from "../services/enquiryService";

const WhatsAppIcon = ({ size = 18, className = "" }: { size?: number; className?: string }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
    >
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-4.821 4.754a8.117 8.117 0 01-4.077-1.102l-.293-.174-3.033.797.811-2.957-.19-.303a8.125 8.125 0 01-1.247-4.322c0-4.484 3.649-8.133 8.137-8.133 2.173 0 4.215.846 5.751 2.382a8.077 8.077 0 012.382 5.752c0 4.486-3.649 8.133-8.135 8.133m7.348-15.485A10.82 10.82 0 0012.67 1.051C6.671 1.051 1.801 5.922 1.8 11.921c0 1.916.501 3.787 1.451 5.432L1.05 22.846l5.541-1.453a10.79 10.79 0 005.178 1.327h.005c5.998 0 10.87-4.87 10.873-10.869a10.817 10.817 0 00-3.13-7.69z" />
    </svg>
);

export default function Contact() {
    const { user } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
        subject: "General Inquiry",
        message: "",
        phone: "" // Added phone field as it's required by the API
    });

    // Autofill user data if logged in
    useEffect(() => {
        if (user) {
            setFormData(prev => ({
                ...prev,
                fullName: prev.fullName || `${user.firstName} ${user.lastName} `.trim(),
                email: prev.email || user.email,
                phone: prev.phone || user.phoneNumber || ""
            }));
        }
    }, [user]);

    const contactMethods = [
        {
            title: "ADVISORY LINE",
            value: "+62 811-2550-3262",
            link: "https://wa.me/6281125503262?text=Keanu%20Residences",
            icon: WhatsAppIcon,
            desc: "Available for private introductions and residence enquiries"
        },
        {
            title: "PRIVATE ENQUIRIES",
            value: "+62 811-2550-3262",
            link: "mailto:residences@keanubali.com",
            icon: Mail,
            desc: "For residence information, availability and private review"
        },
        {
            title: "ADVISORY OFFICE",
            value: "Nexus, Gianyar\nBali, Indonesia",
            link: undefined,
            icon: MapPin,
            desc: "Private meeting by appointment"
        },
        {
            title: "PROJECT LOCATION",
            value: "Keramas, Gianyar\nBali, Indonesia",
            link: undefined,
            icon: Compass,
            desc: "Site visits by private appointment"
        }
    ];

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (error) setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        try {
            await submitEnquiry({
                fullName: formData.fullName,
                email: formData.email,
                phone: formData.phone,
                inquiryType: formData.subject,
                message: formData.message
            });
            setIsSuccess(true);
        } catch (err: any) {
            console.error("Failed to submit enquiry:", err);
            setError(err.message || "Something went wrong. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F5F2EBE5] selection:bg-[#A89B8C] selection:text-white">

            <main>
                {/* Hero Section */}
                <section className="px-6 md:px-12 lg:px-16 pt-20 pb-16 md:pt-32 md:pb-24 text-center border-b border-[#EBEAE5]">
                    <span className="font-display text-[11px] tracking-[0.3em] uppercase text-[#A89B8C] block mb-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
                        Connect With Us
                    </span>
                    <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl text-[#1A1A1A] leading-tight uppercase tracking-tight animate-in fade-in slide-in-from-bottom-4 duration-1000">
                        Contact <span className="italic">Keanu</span>
                    </h1>
                </section>

                <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 py-16 md:py-24">
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_450px] gap-16 lg:gap-24">

                        {/* Left Side: Contact Info & Methods */}
                        <div className="space-y-16">
                            <div className="max-w-xl">
                                <h2 className="font-serif text-3xl md:text-4xl text-[#1A1A1A] mb-6 italic">
                                    Your private advisor team is here to assist with private introductions, residence selection, ownership questions, and site visits.
                                </h2>
                                <p className="text-[#333333] text-sm md:text-base font-normal leading-relaxed">
                                    Whether you are inquiring about a specific residence, arranging a private viewing, or seeking guidance on ownership structure, our team provides a discreet and personalised response
                                </p>
                            </div>
                            {/* contact */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {contactMethods.map((method) => (
                                    <a
                                        key={method.title}
                                        href={method.link}
                                        target={method.link?.startsWith('http') ? "_blank" : undefined}
                                        rel={method.link?.startsWith('http') ? "noopener noreferrer" : undefined}
                                        className={`p-8 bg-white border border-[#EBEAE5] shadow-sm hover:border-[#A89B8C] transition-colors group block ${method.link ? 'cursor-pointer' : 'cursor-default'}`}
                                    >
                                        <div className="w-10 h-10 rounded-full bg-[#F9F9F7] flex items-center justify-center text-[#A89B8C] mb-6 group-hover:bg-[#1A1A1A] group-hover:text-white transition-all">
                                            <method.icon size={18} strokeWidth={1.5} />
                                        </div>

                                        <h3 className="font-display text-[10px] tracking-[0.2em] uppercase text-[#8C7E6A] mb-2 font-bold group-hover:text-[#1A1A1A] transition-colors">
                                            {method.title}
                                        </h3>

                                        {method.value && (
                                            <p className="font-display text-sm text-[#1A1A1A] mb-3 break-words font-medium group-hover:text-[#A89B8C] transition-colors whitespace-pre-line">
                                                {method.value}
                                            </p>
                                        )}

                                        <p className="text-xs text-[#333333] font-normal leading-relaxed">
                                            {method.desc}
                                        </p>
                                    </a>
                                ))}
                            </div>

                            {/* Image block below the contact list */}
                            <div className="group relative overflow-hidden bg-white border border-[#EBEAE5] p-3 shadow-sm transition-all duration-500 hover:border-[#A89B8C]">
                                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F9F9F7]">
                                    <img
                                        src="/images/residences/Residence 1/2614CC - Brio - PLOT 1 - VIEW 9 - REV 5- Photos.webp"
                                        alt="Keanu Residences Private Sanctuary"
                                        className="h-full w-full object-cover transition-transform duration-[1.5s] ease-out group-hover:scale-105"
                                        loading="lazy"
                                    />
                                    {/* Subtle elegant gradient overlay */}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent opacity-60 group-hover:opacity-75 transition-opacity duration-500" />

                                    {/* Text overlay on the image */}
                                    <div className="absolute bottom-6 left-6 right-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4 text-white">
                                        <div>
                                            <span className="font-display text-[9px] tracking-[0.25em] uppercase text-[#A89B8C] font-bold block mb-1">
                                                Private Sanctuary
                                            </span>
                                            <h4 className="font-serif text-xl md:text-2xl text-white font-medium leading-tight italic">
                                                Where luxury meets untouched coastal beauty
                                            </h4>
                                        </div>
                                        <span className="font-display text-[9px] tracking-[0.2em] uppercase text-white/95 border border-white/20 px-3 py-1.5 backdrop-blur-sm self-start md:self-auto bg-black/10">
                                            East Coast, Bali
                                        </span>
                                    </div>
                                </div>
                            </div>


                        </div>

                        {/* Right Side: Contact Form */}
                        <aside className="lg:sticky lg:top-8 lg:self-start">
                            <div className="bg-white border border-[#EBEAE5] p-8 md:p-12 shadow-lg">
                                {isSuccess ? (
                                    <div className="py-12 text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
                                        <div className="w-16 h-16 bg-[#F9F9F7] rounded-full flex items-center justify-center mx-auto mb-8">
                                            <CheckCircle2 size={32} className="text-[#A89B8C]" strokeWidth={1} />
                                        </div>
                                        <h3 className="font-serif text-3xl text-[#1A1A1A] mb-4 italic">Message Sent</h3>
                                        <p className="text-sm text-[#333333] font-normal leading-relaxed mb-8">
                                            Thank you for reaching out. An advisor will contact you shortly to discuss your requirements.
                                        </p>
                                        <button
                                            onClick={() => setIsSuccess(false)}
                                            className="text-[10px] tracking-[0.2em] uppercase text-[#A89B8C] hover:text-[#1A1A1A] underline underline-offset-4"
                                        >
                                            Send another message
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <h3 className="font-serif text-3xl text-[#1A1A1A] mb-8 italic">Request Private Introduction</h3>
                                        <form onSubmit={handleSubmit} className="space-y-6">
                                            <div className="space-y-1.5">
                                                <label className="font-display text-[9px] tracking-[0.2em] uppercase text-[#8C7E6A] font-bold">Full Name</label>
                                                <input
                                                    required
                                                    readOnly={!!user}
                                                    type="text"
                                                    name="fullName"
                                                    value={formData.fullName}
                                                    onChange={handleChange}
                                                    className={`w-full bg-[#F9F9F7] border border-[#EBEAE5] px-4 py-3 text-sm focus:outline-none focus:border-[#8C7E6A] transition-all font-normal placeholder:text-[#888888] ${user ? 'cursor-not-allowed opacity-75' : ''} `}
                                                    placeholder="Alex Keanu"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="font-display text-[9px] tracking-[0.2em] uppercase text-[#8C7E6A] font-bold">Email Address</label>
                                                <input
                                                    required
                                                    readOnly={!!user}
                                                    type="email"
                                                    name="email"
                                                    value={formData.email}
                                                    onChange={handleChange}
                                                    className={`w-full bg-[#F9F9F7] border border-[#EBEAE5] px-4 py-3 text-sm focus:outline-none focus:border-[#8C7E6A] transition-all font-normal placeholder:text-[#888888] ${user ? 'cursor-not-allowed opacity-75' : ''} `}
                                                    placeholder="alex@example.com"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="font-display text-[9px] tracking-[0.2em] uppercase text-[#8C7E6A] font-bold">Phone Number</label>
                                                <input
                                                    required
                                                    type="tel"
                                                    name="phone"
                                                    value={formData.phone}
                                                    onChange={handleChange}
                                                    className={`w-full bg-[#F9F9F7] border border-[#EBEAE5] px-4 py-3 text-sm focus:outline-none focus:border-[#8C7E6A] transition-all font-normal placeholder:text-[#888888]`}
                                                    placeholder="+62 812..."
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="font-display text-[9px] tracking-[0.2em] uppercase text-[#8C7E6A] font-bold">Subject</label>
                                                <select
                                                    name="subject"
                                                    value={formData.subject}
                                                    onChange={handleChange}
                                                    className="w-full bg-[#F9F9F7] border border-[#EBEAE5] px-4 py-3 pr-10 text-sm focus:outline-none focus:border-[#8C7E6A] transition-all font-normal appearance-none text-[#333333] bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2024%2024%22%20stroke%3D%22%238C7E6A%22%3E%3Cpath%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m19%209-7%207-7-7%22%2F%3E%3C%2Fsvg%3E')] bg-[length:14px_14px] bg-[position:right_12px_center] bg-no-repeat"
                                                >
                                                    <option value="General Inquiry">General Inquiry</option>
                                                    <option value="Sales & Acquisition">Sales & Acquisition</option>
                                                    <option value="Partnership">Partnership</option>
                                                    <option value="Site Visit Request">Site Visit Request</option>
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="font-display text-[9px] tracking-[0.2em] uppercase text-[#8C7E6A] font-bold">Message</label>
                                                <textarea
                                                    required
                                                    name="message"
                                                    value={formData.message}
                                                    onChange={handleChange}
                                                    rows={4}
                                                    className="w-full bg-[#F9F9F7] border border-[#EBEAE5] px-4 py-3 text-sm focus:outline-none focus:border-[#8C7E6A] transition-all font-normal resize-none placeholder:text-[#888888]"
                                                    placeholder="How may we assist you?"
                                                />
                                            </div>
                                            {error && (
                                                <p className="text-red-500 text-xs italic">{error}</p>
                                            )}
                                            <button
                                                disabled={isSubmitting}
                                                type="submit"
                                                className="w-full bg-[#1A1A1A] text-white py-5 font-display text-[10px] tracking-[0.3em] uppercase hover:bg-black transition-all flex items-center justify-center gap-3 disabled:bg-[#5A5A5A]"
                                            >
                                                {isSubmitting ? (
                                                    <span className="animate-pulse">Sending...</span>
                                                ) : (
                                                    <>
                                                        Request Private Introduction

                                                    </>
                                                )}
                                            </button>
                                        </form>
                                    </>
                                )}
                            </div>
                        </aside>
                    </div>
                </div>
            </main>
        </div>
    );
}
