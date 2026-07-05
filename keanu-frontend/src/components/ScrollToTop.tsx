import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export default function ScrollToTop() {
    const { pathname, hash } = useLocation();
    const navType = useNavigationType();
    const prevPathname = useRef(pathname);

    useEffect(() => {
        const isPathnameChanged = prevPathname.current !== pathname;
        prevPathname.current = pathname;

        if (navType === 'POP') return;

        if (hash) {
            setTimeout(() => {
                const el = document.querySelector(hash);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                }
            }, 100);
            return;
        }

        // Do not scroll to top if pathname hasn't changed (e.g., search params changed)
        if (!isPathnameChanged) return;

        window.scrollTo(0, 0);
    }, [pathname, hash, navType]);

    return null;
}
