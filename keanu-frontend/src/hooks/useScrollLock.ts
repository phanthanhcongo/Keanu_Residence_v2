import { useEffect } from "react";

export function useScrollLock(isOpen: boolean) {
    useEffect(() => {
        if (!isOpen) return;

        // Keep track of modified elements and their original styles to restore them later
        const originalStyles = new Map<HTMLElement, { overflow: string; overflowY: string }>();

        // Elements we definitely want to lock
        const elementsToLock: HTMLElement[] = [document.documentElement, document.body];

        // Also lock any container with scrollable overflow classes in the layout
        const scrollableContainers = document.querySelectorAll(
            ".overflow-y-auto, .overflow-y-scroll, .overflow-auto, .overflow-scroll"
        );
        
        scrollableContainers.forEach((el) => {
            if (el instanceof HTMLElement) {
                // Exclude elements that are inside a modal/fixed overlay (which are descendants of '.fixed')
                // so that we can still scroll scrollable lists/forms inside the modal itself.
                if (!el.closest(".fixed")) {
                    elementsToLock.push(el);
                }
            }
        });

        // Apply scroll lock and save original styles
        elementsToLock.forEach((el) => {
            originalStyles.set(el, {
                overflow: el.style.overflow,
                overflowY: el.style.overflowY,
            });
            el.style.setProperty("overflow", "hidden", "important");
            el.style.setProperty("overflow-y", "hidden", "important");
        });

        // Mobile/iOS Safari specific handling: prevent touch scroll propagation on non-modal content
        const preventTouchMove = (e: TouchEvent) => {
            let target = e.target as HTMLElement | null;
            let shouldAllowScroll = false;

            // Traverse up to find if touch occurred on a scrollable container inside the modal
            while (target && target !== document.body) {
                if (target.classList.contains("overflow-y-auto") || target.classList.contains("overflow-auto")) {
                    const hasScrollableContent = target.scrollHeight > target.clientHeight;
                    // Only allow scroll if it is inside the active modal overlay
                    if (hasScrollableContent && target.closest(".fixed")) {
                        shouldAllowScroll = true;
                        break;
                    }
                }
                target = target.parentElement;
            }

            // Block scroll if it originated from outside scrollable modal content
            if (!shouldAllowScroll) {
                if (e.cancelable) {
                    e.preventDefault();
                }
            }
        };

        document.addEventListener("touchmove", preventTouchMove, { passive: false });

        return () => {
            // Restore original styles
            originalStyles.forEach((styles, el) => {
                if (styles.overflow) {
                    el.style.overflow = styles.overflow;
                } else {
                    el.style.removeProperty("overflow");
                }

                if (styles.overflowY) {
                    el.style.overflowY = styles.overflowY;
                } else {
                    el.style.removeProperty("overflow-y");
                }
            });

            document.removeEventListener("touchmove", preventTouchMove);
        };
    }, [isOpen]);
}
