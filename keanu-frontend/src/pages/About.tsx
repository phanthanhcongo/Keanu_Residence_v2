import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, MapPin, Download, Play, ArrowRight, FileText, Lock, Plus, Minus } from 'lucide-react';
import "./About.css";

// --- Components ---

const FadeIn = ({ children, delay = 0, className = "" }: { children: React.ReactNode, delay?: number, className?: string, key?: React.Key }) => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.8, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
        className={className}
    >
        {children}
    </motion.div>
);

const Hero = ({ onEnquire, onExplore }: { onEnquire: () => void, onExplore: () => void }) => {
    return (
        <section id="essence" className="relative h-screen w-full flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 bg-[#292524]">
                <img
                    src="/images/residences/Residence 1/2614CC - Brio - PLOT 1 - VIEW 10 - REV 5- Photos.webp"
                    alt="Keanu Residences Exterior"
                    className="w-full h-full object-cover opacity-60 mix-blend-overlay"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />
            </div>

            <div className="relative z-10 text-center px-6 max-w-4xl mx-auto">
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1, delay: 0.2 }}
                >
                    <span className="font-display text-[#C4956A] mb-8 block font-bold tracking-[0.32em] uppercase text-[12px] md:text-[13px]">
                        Essence of Keanu
                    </span>
                    <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl text-white font-light leading-[1.1] mb-8">
                        Beachfront Residences<br />in a Private Enclave
                    </h1>
                    <p className="font-serif text-lg md:text-xl text-white/85 font-light italic mb-12 tracking-wide">
                        Keramas, Bali
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <button
                            onClick={onEnquire}
                            className="bg-white text-[#1c1917] h-[52px] w-full sm:w-[280px] px-6 font-display text-[10px] tracking-[0.2em] uppercase hover:bg-white/90 transition-colors font-medium flex items-center justify-center"
                        >
                            Request Private Introduction
                        </button>
                        <button
                            onClick={onExplore}
                            className="bg-transparent border border-white/30 text-white h-[52px] w-full sm:w-[280px] px-6 font-display text-[10px] tracking-[0.2em] uppercase hover:border-white transition-colors font-medium flex items-center justify-center"
                        >
                            Explore the Residences
                        </button>
                    </div>
                </motion.div>
            </div>

            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.5, duration: 1 }}
                className="absolute bottom-10 left-1/2 -translate-x-1/2 text-white/50 animate-bounce cursor-pointer"
                onClick={() => {
                    const editorial = document.getElementById('editorial');
                    editorial?.scrollIntoView({ behavior: 'smooth' });
                }}
            >
                <ChevronDown size={24} />
            </motion.div>
        </section>
    );
};

const Editorial = () => {
    return (
        <section id="editorial" className="py-24 md:py-32 px-6 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-24 items-center">
                <div className="lg:col-span-5 order-2 lg:order-1">
                    <FadeIn>
                        <h2 className="text-4xl md:text-5xl lg:text-6xl leading-[1.1] mb-8 text-[#1c1917] font-serif">
                            More than a view,<br />
                            <span className="italic text-[#78716c]">A year-round address</span>
                        </h2>
                        <div className="space-y-6 text-[#57534e] font-light text-lg leading-relaxed">
                            <p>
                                Keanu is conceived as a private residential estate on Bali's sunrise coast — bringing together low-density planning, architectural coherence, and long-term liveability.
                            </p>
                            <p>
                                Every part of the estate is designed to support daily life: privacy, proportion, coastal durability, and a quieter rhythm of ownership.
                            </p>
                        </div>

                        <div className="mt-12 pt-12 grid grid-cols-2 gap-8">
                            <div>
                                <div className="text-2xl font-serif text-[#1c1917] mb-2">10</div>
                                <div className="text-[10px] tracking-widest uppercase text-[#8b857c] font-medium">Private Residences</div>
                            </div>
                            <div>
                                <div className="text-2xl font-serif text-[#1c1917] mb-2">Beachfront</div>
                                <div className="text-[10px] tracking-widest uppercase text-[#8b857c] font-medium">Setting</div>
                            </div>
                        </div>
                    </FadeIn>
                </div>

                <div className="lg:col-span-7 order-1 lg:order-2">
                    <FadeIn delay={0.2}>
                        <div className="aspect-[4/5] md:aspect-[3/2] lg:aspect-[4/5] overflow-hidden shadow-xl">
                            <img
                                src="/images/residences/Residence 1/2614CC - Brio - PLOT 1 - VIEW 9 - REV 5- Photos.webp"
                                alt="Interior architectural detail"
                                className="w-full h-full object-cover hover:scale-105 transition-transform duration-1000"
                            />
                        </div>
                    </FadeIn>
                </div>
            </div>
        </section>
    );
};

const Standards = () => {
    const features = [
        {
            title: "Gated residential estate",
            desc: "A low-density estate with controlled access, designed to preserve privacy, calm, and residential quality over time."
        },
        {
            title: "Residents' pavilion",
            desc: "A shared residential anchor for families, children, and neighbors — close to home, yet separate from private residences."
        },
        {
            title: "Shared standards",
            desc: "Estate standards support continuity in architecture, landscape, access, servicing, and daily residential use."
        },
        {
            title: "Privacy by design",
            desc: "Generous spacing, controlled access, and layered planting create privacy without isolation."
        }
    ];

    return (
        <section id="standards" className="py-24 md:py-32 bg-[#f5f4f2]">
            <div className="max-w-7xl mx-auto px-6 font-sans">
                <div className="max-w-3xl mx-auto text-center mb-20">
                    <FadeIn>
                        <span className="eyebrow text-[#8b857c] mb-6 block font-medium tracking-[0.2em] uppercase text-[10px]">The Estate</span>
                        <h2 className="text-4xl md:text-5xl mb-8 text-[#1c1917] font-serif">Community & Estate Standards</h2>
                        <p className="text-lg text-[#57534e] font-light leading-relaxed">
                            Keanu is conceived as a private residential estate, not a transient destination. Low density, controlled access, shared estate standards, and layered landscape planning protect privacy, spatial quality, and long-term residential value.
                        </p>
                    </FadeIn>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
                    {features.map((feature, idx) => (
                        <FadeIn key={idx} delay={idx * 0.1} className="flex flex-col">
                            <div className="h-px w-12 bg-[#1c1917] mb-6"></div>
                            <h3 className="text-xl font-serif text-[#1c1917] mb-4 italic">{feature.title}</h3>
                            <p className="text-[#78716c] font-light text-sm leading-relaxed">{feature.desc}</p>
                        </FadeIn>
                    ))}
                </div>
            </div>
        </section>
    );
};

const LocationSection = () => {
    const navigate = useNavigate();
    const [scale, setScale] = useState(1);
    return (
        <section id="location" className="py-24 md:py-32 px-6 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                <div>
                    <FadeIn>
                        <span className="eyebrow text-[#8b857c] mb-6 block font-medium tracking-[0.2em] uppercase text-[10px]">Location</span>
                        <h2 className="text-4xl md:text-5xl mb-8 text-[#1c1917] font-serif">At the heart of it all</h2>
                        <p className="text-lg text-[#57534e] font-light leading-relaxed mb-12">
                            Set on Bali's sunrise coast, Keanu Residences offers a quiet return home while remaining within practical reach of Sanur and Ubud. A short drive to essentials, international schools, and leading healthcare.
                        </p>

                        <div className="space-y-6 mb-12">
                            {[
                                { name: "Sanur", time: "30 mins", category: "Lifestyle" },
                                { name: "Dyatmika School", time: "15 mins", category: "Education" },
                                { name: "Bali International Hospital", time: "25 mins", category: "Healthcare" },
                                { name: "Ngurah Rai Int. Airport", time: "55 mins", category: "Transport" }
                            ].map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center pb-4">
                                    <div>
                                        <div className="text-[#1c1917] font-medium">{item.name}</div>
                                        <div className="text-[10px] text-[#8b857c] uppercase tracking-wider mt-1">{item.category}</div>
                                    </div>
                                    <div className="text-[#57534e] font-serif italic">{item.time}</div>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={() => navigate('/masterplan')}
                            className="flex items-center space-x-2 text-[10px] tracking-widest uppercase text-[#1c1917] hover:text-[#8b857c] transition-colors group font-medium"
                        >
                            <span>Open Interactive Map</span>
                            <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                        </button>
                    </FadeIn>
                </div>

                <div className="relative h-[500px] lg:h-[700px] overflow-hidden group cursor-grab active:cursor-grabbing shadow-xl bg-[#292524]">
                    <FadeIn delay={0.2} className="w-full h-full relative">
                        <motion.div
                            drag
                            dragConstraints={{
                                top: -600 * (scale - 1),
                                bottom: 600 * (scale - 1),
                                left: -600 * (scale - 1),
                                right: 600 * (scale - 1)
                            }}
                            dragElastic={0.1}
                            animate={{ scale }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="absolute inset-0 flex items-center justify-center"
                        >
                            <img
                                src="/images/masterplan/map.png"
                                alt="Map of Keanu Residences Location"
                                className="max-w-full max-h-full object-contain opacity-100 pointer-events-none select-none"
                            />
                        </motion.div>

                        <div className="absolute top-6 right-6 flex flex-col gap-2 z-20">
                            <button
                                onClick={() => setScale(prev => Math.min(prev + 0.5, 4))}
                                className="w-10 h-10 bg-white/90 backdrop-blur-md flex items-center justify-center text-[#1c1917] hover:bg-white transition-colors shadow-lg"
                            >
                                <Plus size={20} />
                            </button>
                            <button
                                onClick={() => setScale(prev => Math.max(prev - 0.5, 1))}
                                className="w-10 h-10 bg-white/90 backdrop-blur-md flex items-center justify-center text-[#1c1917] hover:bg-white transition-colors shadow-lg"
                            >
                                <Minus size={20} />
                            </button>
                        </div>

                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center group-hover:bg-white/20 transition-colors">
                                <MapPin className="text-white" size={24} />
                            </div>
                        </div>

                        <div className="absolute bottom-6 left-6 right-6 bg-white/90 backdrop-blur-md p-6 pointer-events-none">
                            <div className="text-[10px] tracking-widest uppercase text-[#8b857c] mb-1 font-medium">Keramas, Bali</div>
                            <div className="text-lg font-serif text-[#1c1917]">Sunrise Coast</div>
                        </div>
                    </FadeIn>
                </div>
            </div>
        </section>
    );
};

const Team = () => {
    const team = [
        {
            name: "Charlie Hearn",
            company: "Inspiral Studios",
            role: "Lead Architect",
            desc: "Shaping the estate masterplan and architectural language, giving Keanu its unified residential character",
            img: "/images/team/Charlie New Profile Picture.png"
        },
        {
            name: "PAZ Studio",
            company: "Interior Design Partner",
            role: "Interiors",
            desc: "Designing interiors defined by quiet proportion, tactile materials, and everyday comfort in a coastal setting",
            img: "/images/team/PAZ team.jpg"
        },
        {
            name: "Anton Clark",
            company: "Bali Landscape Company",
            role: "Landscape Architect",
            desc: "Conceiving the landscape as natural privacy infrastructure — integrating shade, screening, drainage, and coastal planting that matures gracefully over time",
            img: "/images/team/Anton Clark.jpeg"
        },
        {
            name: "Bernhard Thomson",
            company: "One Stop Solution",
            role: "Project Construction Manager",
            desc: "Ensuring predictability and disciplined delivery through rigorous coordination and risk management",
            img: "/images/team/Bernhard Thomson.png"
        }
    ];

    return (
        <section id="team" className="py-24 md:py-32 bg-[#1c1917] text-white">
            {/* The Creators */}
            <div className="max-w-7xl mx-auto px-6">
                <div className="max-w-3xl mb-20">
                    <FadeIn>
                        <span className="eyebrow text-[#a8a29e] mb-6 block font-medium tracking-[0.2em] uppercase text-[10px]">Clear Vision, Consistent Execution</span>
                        <h2 className="text-4xl md:text-5xl mb-8 font-serif">Authored by a Small, Intentional Team</h2>
                        <p className="text-lg text-[#d5d2cd] font-light leading-relaxed">
                            Keanu is shaped through collaboration between architecture, interiors, and landscape — each contributing to a cohesive and enduring residential environment.
                        </p>
                    </FadeIn>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                    {team.map((member, idx) => (
                        <FadeIn key={idx} delay={idx * 0.1}>
                            <div className="group">
                                <div className="aspect-[3/4] overflow-hidden mb-6 bg-transparent">
                                    <img
                                        src={member.img}
                                        alt={member.name}
                                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700 grayscale group-hover:grayscale-0"
                                    />
                                </div>
                                <div className="text-[10px] tracking-widest uppercase text-[#a8a29e] mb-2 font-medium">{member.company}</div>
                                <h3 className="text-xl font-serif mb-1 italic">{member.name}</h3>
                                <div className="text-sm text-[#d5d2cd] italic mb-4">{member.role}</div>
                                <p className="text-sm text-[#a8a29e] font-light leading-relaxed">{member.desc}</p>
                            </div>
                        </FadeIn>
                    ))}
                </div>
            </div>
        </section>
    );
};

const Advisors = ({ onEnquire }: { onEnquire: () => void }) => {
    const [videoHandle, setVideoHandle] = useState<any>(null);
    const containerRef = React.useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Cấu hình Wistia qua API
        const wq = (window as any)._wq || [];
        wq.push({
            id: "ssl55m1ec9",
            options: {
                plugin: {
                    "captions-v1": {
                        onByDefault: false,
                        visible: false
                    }
                },
                captionsButton: false,
                captions: false,
                clickToPlay: false,
                autoplay: false, // Tắt tự động chạy ban đầu
                muted: false,   // Bật âm thanh theo yêu cầu
                volume: 1
            },
            onReady: (video: any) => {
                setVideoHandle(video);
                video.removeCaptions();

                video.bind("captionschange", (on: boolean) => {
                    if (on) {
                        video.removeCaptions();
                    }
                });
            }
        });
    }, []);

    // Tự động play/pause dựa trên vị trí cuộn
    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const playerElement = containerRef.current?.querySelector('wistia-player') as any;

                if (entry.isIntersecting) {
                    if (videoHandle && typeof videoHandle.play === 'function') {
                        videoHandle.play();
                    } else if (playerElement && typeof playerElement.play === 'function') {
                        playerElement.play();
                    }
                } else {
                    if (videoHandle && typeof videoHandle.pause === 'function') {
                        videoHandle.pause();
                    } else if (playerElement && typeof playerElement.pause === 'function') {
                        playerElement.pause();
                    }
                }
            });
        }, { threshold: 0.1 }); // Play khi 10% video lọt vào màn hình

        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        return () => observer.disconnect();
    }, [videoHandle]);


    return (
        <section className="py-24 md:py-32 px-6 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                <div className="order-2 lg:order-1">
                    <FadeIn className="relative aspect-video bg-[#e6e4e0] overflow-hidden shadow-xl">
                        <div ref={containerRef} className="relative w-full h-full">
                            <div
                                dangerouslySetInnerHTML={{
                                    __html: `<wistia-player media-id="ssl55m1ec9" aspect="1.7777777777777777" playbar="false" play-button="false" small-play-button="false" volume-control="false" fullscreen-button="false" settings-control="false" captions-button="false" captions="false" click-to-play="false" autoplay="false" muted="false" volume="1" end-video-behavior="loop"></wistia-player>`
                                }}
                                className="w-full h-full"
                            />

                        </div>
                    </FadeIn>

                </div>


                <div className="order-1 lg:order-2">
                    <FadeIn delay={0.2}>
                        <span className="eyebrow text-[#8b857c] mb-6 block font-medium tracking-[0.2em] uppercase text-[10px]">Buyer Advisory</span>
                        <h2 className="text-4xl md:text-5xl mb-8 text-[#1c1917] font-serif">Guided Access, Clear Process</h2>
                        <p className="text-lg text-[#57534e] font-light leading-relaxed mb-8">
                            Keanu's advisory team supports buyers from first review through residence selection, documentation, and reservation. The process is private, structured, and designed to give clarity before decisions are made.
                        </p>

                        <ul className="space-y-4 mb-10">
                            {[
                                "Residence selection guidance",
                                "Masterplan and availability review",
                                "International buyer guidance",
                                "Ownership and documentation clarity",
                                "Transparent reservation process"
                            ].map((item, idx) => (
                                <li key={idx} className="flex items-start space-x-3">
                                    <div className="w-1.5 h-1.5 rounded-full bg-[#8c7b66] mt-2 flex-shrink-0" />
                                    <span className="text-[#57534e] text-sm">{item}</span>
                                </li>
                            ))}
                        </ul>

                        <button
                            onClick={onEnquire}
                            className="bg-[#1c1917] text-white px-8 py-4 text-[10px] tracking-widest uppercase hover:bg-[#292524] transition-colors font-medium"
                        >
                            REQUEST PRIVATE INTRODUCTION
                        </button>
                    </FadeIn>
                </div>
            </div>
        </section>
    );
};

const Dossier = ({ onEnquire }: { onEnquire: () => void }) => {
    const docs = [
        {
            title: "Project Brochure",
            desc: "Estate overview, residence types, design language, and private release context",
            btn: "View Brochure",
            link: "/images/ProjectDossier/KEANU Residences - A Collection of 10.  Keramas, Bali.pdf"
        },
        {
            title: "Project Factsheet",
            desc: "Project snapshot, residence areas, specifications, inclusions, and delivery overview",
            btn: "View Factsheet",
            link: "/images/ProjectDossier/KEANU Residences - Project Factsheet.pdf"
        },
        {
            title: "Ownership & Legal Guide",
            desc: "Leasehold structure, buyer pathways, tax considerations, and transactions process",
            btn: "View Guide",
            link: "/images/ProjectDossier/KEANU Residences - Ownership&Legal Guide.pdf"
        },
        {
            title: "Bali Luxury Market Report",
            desc: "Market context and luxury residential property analysis",
            btn: "View Report",
            link: "/images/ProjectDossier/Bali Luxury Market Report_REID.pdf"
        }
    ];

    return (
        <section id="dossier" className="py-24 md:py-32 bg-[#f5f4f2]">
            <div className="max-w-7xl mx-auto px-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-8">
                    <FadeIn>
                        <span className="eyebrow text-[#8b857c] mb-6 block font-medium tracking-[0.2em] uppercase text-[10px]">Materials</span>
                        <h2 className="text-4xl md:text-5xl text-[#1c1917] mb-4 font-serif">Project Dossier</h2>
                        <p className="text-[#78716c] font-serif italic text-xl">Selected project materials for private review</p>
                    </FadeIn>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {docs.map((doc, idx) => (
                        <FadeIn key={idx} delay={idx * 0.1}>
                            <div
                                onClick={() => {
                                    if (doc.link) {
                                        window.open(doc.link, '_blank');
                                    } else {
                                        onEnquire();
                                    }
                                }}
                                className="bg-white p-8 transition-colors group cursor-pointer h-full flex flex-col shadow-sm hover:shadow-md"
                            >
                                <div className="flex justify-end mb-12">
                                    <span className="text-[10px] tracking-widest uppercase bg-[#f5f4f2] px-2 py-1 text-[#78716c] flex items-center gap-1 font-medium">
                                        <Lock size={10} /> Private
                                    </span>
                                </div>
                                <div className="mt-auto">
                                    <h3 className="text-lg font-serif text-[#1c1917] mb-2 italic">{doc.title}</h3>
                                    <p className="text-sm text-[#78716c] font-light mb-6">{doc.desc}</p>
                                    <div className="flex items-center space-x-2 text-[10px] tracking-widest uppercase text-[#1c1917] group-hover:text-[#8c7b66] transition-colors font-medium">
                                        <Download size={14} />
                                        <span>{doc.btn}</span>
                                    </div>
                                </div>
                            </div>
                        </FadeIn>
                    ))}
                </div>

                <FadeIn delay={0.4} className="mt-16 text-center max-w-4xl mx-auto">
                    <div className="py-4 px-8 inline-block">
                        <p className="text-sm md:text-base text-[#78716c] font-light leading-relaxed">
                            Shared by private introduction. Full documentation, availability, and reservation terms are confirmed through direct discussion with the Keanu advisory team.
                        </p>
                    </div>
                </FadeIn>
            </div>
        </section>
    );
};

const FAQ = () => {
    const faqs = [
        {
            q: "Is Keanu intended for residential living or short-stay use?",
            a: "Keanu is conceived as a private residential estate, not a short-stay hospitality development. Owner use is flexible within estate standards, while the masterplan, services, and residential use policy are designed to support long-term living and continuity over time."
        },
        {
            q: "What makes Keanu different from hospitality-led developments?",
            a: "Keanu prioritises privacy, low density, and residential continuity over short-term turnover. The estate is planned around private residences, controlled access, landscape separation, and shared standards rather than hotel-style operations."
        },
        {
            q: "What ownership structure applies to the residences?",
            a: "Residences are offered within a documented leasehold framework designed for residential use and transfer. Detailed tenure terms, transaction mechanics, and supporting documentation are shared privately through the project dossier and formal sale process."
        },
        {
            q: "What estate standards are in place to protect long-term quality?",
            a: "Estate standards guide architecture, landscaping, access, servicing, noise, and residential use. They are designed to preserve privacy, spatial quality, and continuity across the estate over time."
        },
        {
            q: "How does the private introduction and allocation process work?",
            a: "Before launch, buyers may review the estate, explore residence types, shortlist preferred residences, and speak with a Keanu advisor. When selection opens, available residences may be confirmed through the platform and formal reservation process."
        },
        {
            q: "How Does reservation work on the Opening release day?",
            a: "A selected residence is held for a limited period while the reservation deposit is completed. Reservation terms are provided before confirmation, and availability is updated through the platform."
        }
    ];

    const [openIdx, setOpenIdx] = useState<number | null>(0);

    return (
        <section className="py-24 md:py-32 px-6 max-w-4xl mx-auto">
            <FadeIn>
                <div className="text-center mb-16">
                    <span className="eyebrow text-[#8b857c] mb-6 block font-medium tracking-[0.2em] uppercase text-[10px]">Enquiries</span>
                    <h2 className="text-4xl md:text-5xl text-[#1c1917] font-serif">Common Questions</h2>
                </div>

                <div className="space-y-4 font-sans">
                    {faqs.map((faq, idx) => (
                        <div key={idx} className="pb-4">
                            <button
                                className="w-full flex justify-between items-center py-4 text-left focus:outline-none group"
                                onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
                            >
                                <span className={`text-lg font-serif italic transition-colors ${openIdx === idx ? 'text-[#8c7b66]' : 'text-[#1c1917] group-hover:text-[#57534e]'}`}>
                                    {faq.q}
                                </span>
                                <span className="text-[#8b857c] ml-4 flex-shrink-0">
                                    {openIdx === idx ? <Minus size={18} /> : <Plus size={18} />}
                                </span>
                            </button>
                            <AnimatePresence>
                                {openIdx === idx && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.3, ease: "easeInOut" }}
                                        className="overflow-hidden"
                                    >
                                        <p className="pb-6 text-[#57534e] font-light leading-relaxed pr-8 text-sm">
                                            {faq.a}
                                        </p>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    ))}
                </div>
            </FadeIn>
        </section>
    );
};

const CTA = ({ onEnquire, onDossier }: { onEnquire: () => void, onDossier: () => void }) => {
    return (
        <section className="py-32 bg-[#1c1917] text-center px-6 relative overflow-hidden">
            <div className="absolute inset-0 opacity-20">
                <img
                    src="/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 13 - REV 5- Photos.webp"
                    alt="Keanu Residences Pool Side"
                    className="w-full h-full object-cover"
                />
            </div>
            <div className="relative z-10 max-w-3xl mx-auto">
                <FadeIn>
                    <h2 className="text-4xl md:text-5xl lg:text-6xl text-white font-light font-serif leading-[1.1] mb-8">
                        For those who value space, privacy, and long-term liveability.
                    </h2>
                    <p className="text-lg text-[#a8a29e] font-light mb-12 max-w-2xl mx-auto">
                        Keanu is shared by private introduction — a limited collection of beachfront residences for those seeking a more considered address on Bali's sunrise coast.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <button
                            onClick={onEnquire}
                            className="bg-white text-[#1c1917] px-6 py-4 sm:px-8 text-[10px] tracking-widest uppercase hover:bg-[#e6e4e0] transition-colors w-full sm:w-[300px] font-medium"
                        >
                            REQUEST PRIVATE INTRODUCTION
                        </button>
                        <button
                            onClick={onDossier}
                            className="bg-transparent border border-white/30 text-white px-6 py-4 sm:px-8 text-[10px] tracking-widest uppercase hover:border-white transition-colors w-full sm:w-[300px] font-medium"
                        >
                            VIEW PROJECT DOSSIER
                        </button>
                    </div>
                </FadeIn>
            </div>
        </section>
    );
};

export default function About() {
    const navigate = useNavigate();

    const handleEnquire = () => navigate('/contact');
    const handleExplore = () => navigate('/');
    const handleDossier = () => {
        // For now, dossier also leads to contact as it's private materials
        navigate('/contact');
    };

    return (
        <div className="about-page min-h-screen bg-[#faf9f8] selection:bg-[#8c7b66] selection:text-white font-sans">
            <Hero onEnquire={handleEnquire} onExplore={handleExplore} />
            <Editorial />
            <Standards />
            <Team />
            <Advisors onEnquire={handleEnquire} />
            <Dossier onEnquire={handleEnquire} />
            <FAQ />
            <CTA onEnquire={handleEnquire} onDossier={handleDossier} />
        </div>
    );
}
