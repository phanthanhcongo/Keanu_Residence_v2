import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { jsPDF } from "jspdf";
import { Download } from "lucide-react";

const privacySections = [
    {
        title: "1. Who we are",
        body: [
            "Keanu Residences operates this website to present private residential opportunities in Bali, manage buyer enquiries, support account access, shortlist activity, reservations, and related advisory services.",
            "For privacy questions or requests, please contact us at residences@keanubali.com or by phone at +62 811 9001 0008.",
        ],
    },
    {
        title: "2. Information we collect",
        body: [
            "We collect information you provide directly, including your name, email address, phone number, password, enquiry details, residence preferences, profile details, consultation requests, and any message or document you choose to submit.",
            "When you use account, shortlist, reservation, checkout, or profile features, we may process account status, OTP verification data, selected residences, reservation records, payment status, transaction references, and customer support history.",
            "We also collect technical and usage information such as IP address, browser and device information, pages viewed, actions taken on the website, referral information, session identifiers, cookies, local storage tokens, and security logs.",
        ],
    },
    {
        title: "3. How we use your information",
        body: [
            "We use your information to create and secure your account, verify your email address, respond to enquiries, arrange private consultations, manage residence shortlists, process reservation workflows, provide payment checkout, send service updates, improve the website, prevent fraud, and comply with legal or accounting obligations.",
            "Where you consent to receive updates about Keanu Residences, we may use your contact details to send relevant information about residences, availability, site visits, and related services. You may opt out of marketing communications at any time.",
        ],
    },
    {
        title: "4. Legal basis and consent",
        body: [
            "We process personal data where it is necessary to provide requested services, perform a contract or pre-contract steps, comply with legal obligations, protect the security of the website, pursue legitimate business interests, or where you have given consent.",
            "For visitors and customers in Indonesia, we aim to handle personal data in line with Indonesia's Personal Data Protection Law, including principles of transparency, limited purpose, security, and respect for data subject rights.",
        ],
    },
    {
        title: "5. Payments",
        body: [
            "Reservation payments are handled through Stripe. We do not store complete card numbers on our website. Stripe may process payment details, billing information, fraud checks, and transaction data under its own privacy and security terms.",
            "We may store payment status, reservation identifiers, transaction references, and related records needed to confirm, support, audit, or reconcile a reservation.",
        ],
    },
    {
        title: "6. Cookies and similar technologies",
        body: [
            "The website uses cookies, browser storage, and similar technologies to keep you signed in, refresh secure sessions, remember account state, protect the website, and understand how visitors interact with pages and residences.",
            "You can control cookies through your browser settings, but disabling essential cookies may prevent login, reservation, checkout, or profile features from working correctly.",
        ],
    },
    {
        title: "7. Sharing your information",
        body: [
            "We share personal data only where needed to operate the website and services. This may include hosting and infrastructure providers, email or OTP delivery providers, CRM and enquiry management tools, payment providers, analytics or activity logging systems, professional advisers, and authorities where required by law.",
            "We do not sell your personal data.",
        ],
    },
    {
        title: "8. International transfers",
        body: [
            "Because Keanu Residences may use cloud, payment, communication, and operational providers outside your country, your information may be processed in Indonesia or other jurisdictions. Where this happens, we use appropriate contractual, technical, and organisational safeguards.",
        ],
    },
    {
        title: "9. Data retention",
        body: [
            "We keep personal data only for as long as reasonably necessary for the purposes described in this policy. Account data is generally kept while your account remains active. Enquiry, reservation, payment, tax, legal, and support records may be retained for up to seven years or longer where required by law.",
            "When information is no longer needed, we delete, anonymise, or securely archive it according to operational and legal requirements.",
        ],
    },
    {
        title: "10. Security",
        body: [
            "We use technical and organisational measures designed to protect personal data, including encrypted transport, access controls, authentication controls, session security, and monitoring for misuse.",
            "No online service can be guaranteed to be completely secure. You are responsible for keeping your login credentials confidential and for notifying us if you believe your account has been compromised.",
        ],
    },
    {
        title: "11. Your rights",
        body: [
            "Depending on your location, you may have rights to request access to your personal data, correction, deletion, restriction, objection, portability, withdrawal of consent, or information about how your data is processed.",
            "To exercise these rights, contact residences@keanubali.com. We may need to verify your identity before completing a request.",
        ],
    },
    {
        title: "12. Third-party links",
        body: [
            "The website may link to third-party websites or services. Their privacy practices are governed by their own notices, and we are not responsible for their content or data handling.",
        ],
    },
    {
        title: "13. Updates to this policy",
        body: [
            "We may update this Privacy Policy from time to time. The updated version will be posted on this page with a new effective date. Material changes may also be notified through the website or by email where appropriate.",
        ],
    },
];

const termSections = [
    {
        title: "1. About these Terms",
        body: [
            "These Terms of Use govern your access to and use of the Keanu private real estate reservation platform, including any related web pages, applications, reservation tools, payment flows, content, and services provided through the platform.",
            "By accessing or using the Keanu platform, you confirm that you have read, understood, and agreed to comply with these Terms. If you do not agree with these Terms, you must not access or use the platform."
        ]
    },
    {
        title: "2. About Keanu",
        body: [
            "Keanu is a private-access real estate reservation platform designed for pre-qualified buyers to view selected residences, shortlist preferred units, and reserve a residence during a controlled launch window.",
            "The platform provides digital access to residence information, availability status, shortlist features, launch countdowns, reservation flows, deposit payment processing, and related buyer interactions.",
            "Keanu is not a public property listing portal. Access may be limited to invited or verified users only."
        ]
    },
    {
        title: "3. Other Terms That May Apply",
        body: [
            "These Terms should be read together with any applicable:",
            "• Privacy Policy",
            "• Cookie Policy",
            "• Reservation Terms",
            "• Payment Terms",
            "• Project-specific terms and conditions",
            "• Third-party payment processor terms, including Stripe",
            "If there is any conflict between these Terms and any project-specific reservation or payment terms, the project-specific terms shall apply to the relevant transaction."
        ]
    },
    {
        title: "4. Account Registration and Security",
        body: [
            "Some parts of the platform require users to register, verify their email address, and complete OTP verification before access is granted.",
            "You are responsible for keeping your login details, password, OTP, and account access confidential. You must not share your account with any other person or allow another person to access the platform using your credentials.",
            "You are responsible for all activity carried out under your account.",
            "We may suspend, restrict, or disable your account if we reasonably believe that: your account has been misused; your credentials have been compromised; you have breached these Terms; your access is no longer authorized; your activity creates operational, legal, or security risks."
        ]
    },
    {
        title: "5. Platform Access and Availability",
        body: [
            "We aim to provide a stable and reliable platform experience, especially during launch periods. However, we do not guarantee that the platform will always be available, uninterrupted, error-free, or free from technical issues.",
            "We may suspend, withdraw, restrict, or modify access to all or part of the platform for maintenance, operational, security, or business reasons.",
            "During high-traffic launch events, platform performance may be affected by user volume, network conditions, third-party services, or payment gateway availability."
        ]
    },
    {
        title: "6. Residence Information and Availability",
        body: [
            "Residence information displayed on the platform may include images, pricing, floor plans, land size, interior area, bedrooms, bathrooms, status, launch price, availability, and other project details.",
            "While reasonable efforts are made to keep information accurate and up to date, all information is provided for general information and marketing purposes only.",
            "Residence availability may change in real time due to: reservations; temporary holds; successful payments; expired payment windows; admin updates; system synchronization.",
            "You should not rely solely on platform content as legal, financial, investment, architectural, tax, or property advice. You should obtain independent professional advice before making any purchase or reservation decision."
        ]
    },
    {
        title: "7. Reservation and Temporary Hold",
        body: [
            "When reservation is enabled, users may be able to place a temporary hold on a selected residence.",
            "A temporary hold does not guarantee ownership or final purchase rights. A residence is only treated as reserved when the required deposit payment has been successfully completed and confirmed by the system.",
            "The platform may automatically release a residence if: payment is not completed within the reservation window; payment fails; the session expires; the reservation is cancelled; the system identifies an error, conflict, or duplicate reservation attempt.",
            "Keanu may use locking logic to prevent double booking, but users acknowledge that reservation status is subject to final system confirmation."
        ]
    },
    {
        title: "8. Deposit Payment",
        body: [
            "Deposit payments are processed through a secure third-party payment provider, such as Stripe.",
            "Keanu does not store full card details. Payment processing, authentication, 3D Secure checks, authorization, refunds, and payment failures may be subject to the payment provider’s own terms and policies.",
            "A reservation is not confirmed until payment success is confirmed by the payment provider and recorded by the platform.",
            "If payment is unsuccessful, delayed, declined, or not completed within the required time window, the selected residence may be released back to available status."
        ]
    },
    {
        title: "9. User Conduct and Acceptable Use",
        body: [
            "You must use the platform lawfully, responsibly, and only for its intended purpose.",
            "You must not: use the platform for fraudulent, unlawful, or misleading purposes; attempt to bypass OTP, login, reservation, payment, or access controls; attempt to reserve residences using automated scripts, bots, or unfair methods; interfere with the platform’s normal operation; attempt to gain unauthorized access to systems, accounts, databases, APIs, or admin tools; upload, transmit, or introduce malware, viruses, or harmful code; copy, scrape, mine, extract, or reproduce platform data without permission; misuse residence content, images, pricing, floor plans, or project data; impersonate another person or misrepresent your identity; use another person’s account or credentials."
        ]
    },
    {
        title: "10. No Scraping, Bots, or Automated Access",
        body: [
            "You must not use bots, crawlers, scrapers, automated tools, scripts, or data extraction methods to access, copy, monitor, reserve, manipulate, or collect any part of the platform, residence data, pricing, availability, or user flow.",
            "Any unauthorized automated activity may result in account suspension, cancellation of reservation attempts, and further legal or technical action."
        ]
    },
    {
        title: "11. Intellectual Property",
        body: [
            "All intellectual property rights in the platform, including design, content, copy, images, layouts, graphics, software, source code, databases, workflows, logos, branding, and user interface elements, belong to Keanu or its licensors.",
            "You may use the platform only for personal review and reservation purposes. You must not copy, reproduce, distribute, modify, commercially exploit, or create derivative works from platform content without prior written permission."
        ]
    },
    {
        title: "12. Third-Party Services",
        body: [
            "The platform may integrate with third-party services, including payment gateways, CRM systems, analytics tools, email providers, hosting providers, or other operational tools.",
            "We are not responsible for failures, downtime, errors, delays, or issues caused by third-party systems outside our reasonable control.",
            "Your use of third-party services may be subject to their own terms, privacy policies, and operational requirements."
        ]
    },
    {
        title: "13. CRM and Communication",
        body: [
            "By registering or interacting with the platform, you acknowledge that your activity may be recorded and synchronized with Keanu’s CRM system for operational, reservation, follow-up, and customer support purposes.",
            "This may include events such as: sign-up; OTP verification; shortlisted residences; reservation attempts; payment status; consultation requests; brochure interactions; selected residence information."
        ]
    },
    {
        title: "14. Privacy and Personal Data",
        body: [
            "We process personal information in accordance with our Privacy Policy.",
            "Personal data may be used for account creation, OTP verification, platform access, reservation processing, CRM synchronization, payment-related operations, support, analytics, security monitoring, and compliance purposes.",
            "You must ensure that all information you provide is accurate, current, and complete."
        ]
    },
    {
        title: "15. Security",
        body: [
            "You must not misuse the platform by knowingly introducing malicious code, attempting unauthorized access, attacking the platform, disrupting service availability, or compromising security controls.",
            "We may monitor platform activity, login events, reservation activity, payment events, admin actions, and system logs for security, audit, troubleshooting, and compliance purposes."
        ]
    },
    {
        title: "16. Limitation of Liability",
        body: [
            "To the fullest extent permitted by law, Keanu shall not be liable for: platform downtime or interruption; failed, delayed, or unsuccessful reservation attempts; payment gateway issues; inaccurate, incomplete, or outdated information; loss of opportunity to reserve a residence; indirect, incidental, consequential, or business losses; third-party service failures; user-side device, browser, or network issues.",
            "Nothing in these Terms limits liability where it would be unlawful to do so."
        ]
    },
    {
        title: "17. Changes to the Platform or Terms",
        body: [
            "We may update the platform, content, features, availability rules, reservation logic, launch timing, or these Terms from time to time.",
            "Continued use of the platform after changes are made means you accept the updated Terms."
        ]
    },
    {
        title: "18. Suspension or Termination",
        body: [
            "We may suspend or terminate your access if: you breach these Terms; your account is suspected of misuse; you attempt unauthorized access; you interfere with the launch or reservation process; you provide false or misleading information; continued access creates legal, operational, or security risk."
        ]
    },
    {
        title: "19. Governing Law",
        body: [
            "These Terms shall be governed by the laws specified by the Keanu project owner or operating entity. Any dispute shall be handled by the courts or dispute resolution forum stated in the applicable project-specific terms."
        ]
    },
    {
        title: "20. Contact",
        body: [
            "For questions about these Terms, platform access, reservations, account issues, or data matters, please contact the Keanu support team through the official support channel provided on the platform."
        ]
    }
];

export default function Privacy() {
    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'terms' | 'privacy'>('terms');

    const sections = activeTab === 'terms' ? termSections : privacySections;

    const handleDownloadPDF = () => {
        const doc = new jsPDF();
        const title = activeTab === 'terms' ? 'Terms of Use' : 'Privacy Policy';
        
        doc.setFontSize(20);
        doc.text(`Keanu Residences - ${title}`, 20, 20);
        
        doc.setFontSize(10);
        doc.text(`Last updated: 06 May 2026`, 20, 30);

        let yPos = 45;
        
        sections.forEach(section => {
            doc.setFontSize(12);
            doc.setFont("helvetica", "bold");
            
            if (yPos > 270) {
                doc.addPage();
                yPos = 20;
            }
            
            doc.text(section.title, 20, yPos);
            yPos += 7;
            
            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            
            section.body.forEach(para => {
                const splitText = doc.splitTextToSize(para, 170);
                
                if (yPos + (splitText.length * 5) > 280) {
                    doc.addPage();
                    yPos = 20;
                }
                
                doc.text(splitText, 20, yPos);
                yPos += splitText.length * 5 + 3;
            });
            
            yPos += 5;
        });
        
        doc.save(`Keanu_Residences_${title.replace(/\s+/g, '_')}.pdf`);
    };

    return (
        <div className="relative min-h-screen bg-[#F5F2EBE5] text-[#1A1A1A]">
            <section className="border-b border-[#E1DED6] px-6 pb-14 pt-20 text-center md:px-12 md:pb-20 md:pt-32 lg:px-16">
                <div className="absolute left-6 top-6 md:left-12 md:top-8 lg:left-16">
                    <button
                        onClick={() => navigate(isAuthenticated ? "/" : "/login")}
                        className="inline-flex items-center gap-2 border border-[#C4BAB0] px-3 py-2 font-display text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C7E6A] transition-colors hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
                    >
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        {isAuthenticated ? "Back to Home" : "Back to Login"}
                    </button>
                </div>
                <span className="mb-5 block font-display text-[10px] font-bold uppercase tracking-[0.3em] text-[#8C7E6A]">
                    Keanu Residences
                </span>
                <h1 className="font-serif text-5xl uppercase leading-tight tracking-tight md:text-7xl">
                    {activeTab === 'terms' ? 'Terms of Use' : 'Privacy Policy'}
                </h1>
                <p className="mx-auto mt-6 max-w-2xl font-lato text-sm leading-7 text-[#4C4A45] md:text-base">
                    {activeTab === 'terms'
                        ? "These Terms of Use govern your access to and use of the Keanu private real estate reservation platform and related services."
                        : "This policy explains how we collect, use, share, and protect personal information when you use the Keanu Residences website and services."
                    }
                </p>
               
            </section>

            <main className="mx-auto max-w-5xl px-6 py-14 md:px-12 md:py-20 lg:px-16">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#D8D1C6] mb-12 gap-6 sm:gap-0">
                    <div className="flex gap-8">
                        <button
                            onClick={() => setActiveTab('terms')}
                            className={`pb-4 text-[10px] font-bold uppercase tracking-[0.2em] transition-all ${activeTab === 'terms' ? 'border-b border-[#1A1A1A] text-[#1A1A1A]' : 'text-[#8C7E6A] hover:text-[#1A1A1A]'}`}
                        >
                            Terms of Use
                        </button>
                        <button
                            onClick={() => setActiveTab('privacy')}
                            className={`pb-4 text-[10px] font-bold uppercase tracking-[0.2em] transition-all ${activeTab === 'privacy' ? 'border-b border-[#1A1A1A] text-[#1A1A1A]' : 'text-[#8C7E6A] hover:text-[#1A1A1A]'}`}
                        >
                            Privacy Policy
                        </button>
                    </div>
                    <button 
                        onClick={handleDownloadPDF}
                        className="pb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C7E6A] hover:text-[#1A1A1A] transition-colors"
                        title="Download as PDF"
                    >
                        <Download size={14} />
                        Download PDF
                    </button>
                </div>

                <div className="space-y-12">
                    {sections.map((section) => (
                        <section key={section.title} className="pb-10">
                            <h2 className="mb-5 font-serif text-2xl leading-tight text-[#1A1A1A] md:text-3xl">
                                {section.title}
                            </h2>
                            <div className="space-y-4">
                                {section.body.map((paragraph, pIdx) => (
                                    <p key={pIdx} className="font-lato text-sm leading-7 text-[#3F3B35] md:text-base">
                                        {paragraph}
                                    </p>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>

                <div className="mt-14 flex flex-col gap-4 border-t border-[#D8D1C6] pt-10 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="font-display text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C7E6A]">
                            Contact
                        </h2>
                        <p className="mt-2 font-lato text-sm text-[#3F3B35]">
                            <a href="mailto:residences@keanubali.com" className="hover:text-[#A89B8C] transition-colors">residences@keanubali.com</a>
                            {' | '}
                            <a href="https://wa.me/6281125503262" target="_blank" rel="noopener noreferrer" className="hover:text-[#A89B8C] transition-colors">+62 811-2550-3262</a>
                        </p>
                    </div>
                    <Link
                        to="/contact"
                        className="inline-flex items-center justify-center bg-[#1A1A1A] px-6 py-4 font-display text-[10px] font-bold uppercase tracking-[0.2em] text-white transition-colors hover:bg-black"
                    >
                        Contact Keanu
                    </Link>
                </div>
            </main>
        </div>
    );
}
