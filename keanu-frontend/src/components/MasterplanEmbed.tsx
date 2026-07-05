import React from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { MasterplanMap } from "./MasterplanMap";

export function MasterplanEmbed() {
    return (
        <section
            id="explore-estate"
            className="px-6 md:px-16 py-20 md:py-28 bg-[#F5F2EBE5] border-t border-[#EBEAE5]"
        >
            <div className="max-w-7xl mx-auto">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 0.8, ease: [0.21, 0.47, 0.32, 0.98] }}
                    className="text-center mb-10 md:mb-14"
                >
                    <span className="font-display text-[13px] tracking-[0.2em] uppercase text-[#8C7E6D] mb-5 block font-bold">
                        The Masterplan
                    </span>
                    <h2 className="font-playfair text-[32px] sm:text-4xl md:text-5xl text-[#1A1A1A] leading-[1.15] font-light mb-5">
                        Explore the Estate,
                        <br />
                        <span className="italic text-[#A69279] font-normal">
                             Residence by Residence
                        </span>
                    </h2>
                    <p className="font-lato max-w-[680px] mx-auto text-[#4A4A4A] text-[15px] md:text-[16px] leading-[26px] font-light">
                        A live, interactive view of Keanu's ten residences. Move through the estate, understand each residence's orientation, outlook, and begin to identify the position that feels right.
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 0.9, delay: 0.1, ease: [0.21, 0.47, 0.32, 0.98] }}
                    className="relative bg-[#0a0a0a] border border-[#EBEAE5] shadow-xl shadow-black/10 overflow-hidden"
                >
                    <div className="lg:hidden flex flex-col items-center justify-center bg-gradient-to-br from-[#1A1A1A] via-[#2C2826] to-[#1A1A1A] text-center px-6 py-14 text-white aspect-[16/10]">
                        <span className="block font-display text-[9px] tracking-[0.25em] uppercase text-white/50 mb-3 font-bold">
                            Interactive Masterplan
                        </span>
                        <h3 className="font-serif text-xl sm:text-2xl text-white mb-4 max-w-sm leading-snug font-light">
                            For the best interactive experience, please view the estate masterplan on a desktop screen.
                        </h3>
                        <p className="text-[12px] text-white/60 font-lato max-w-xs leading-relaxed font-light">
                            The high-fidelity rendering requires a larger viewport.
                        </p>
                    </div>

                    <div className="hidden lg:block relative w-full h-[800px]">
                        <MasterplanMap showInfoStrip={false} origin="home" />
                    </div>
                </motion.div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 mt-10 md:mt-14">
                    <Link
                        to="/masterplan"
                        className="hidden lg:inline-block px-8 py-4 border border-[#1A1A1A] text-[#1A1A1A] font-display text-[12px] md:text-[13px] tracking-[0.15em] uppercase hover:bg-[#1A1A1A] hover:text-white transition-colors font-bold"
                    >
                        Open Full-Screen Masterplan
                    </Link>
                    <a
                        href="https://wa.me/6281125503262"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hidden lg:inline-block font-display text-[12px] md:text-[13px] tracking-[0.15em] uppercase text-[#A69279] hover:text-[#1A1A1A] transition-colors font-bold"
                    >
                        Request Private Review →
                    </a>
                </div>
            </div>
        </section>
    );
}
