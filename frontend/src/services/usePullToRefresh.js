import { useEffect, useState } from "react";

const THRESHOLD = 88;
const MAX_PULL = 120;

function canPullFrom(target) {
    if (!(target instanceof Element)) return false;
    if (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], .map-canvas')) return false;
    const profileScroll = document.querySelector(".app-profile-scroll > main");
    if (profileScroll?.scrollTop > 1) return false;
    for (let element = target; element && element !== document.body; element = element.parentElement) {
        if (element.scrollHeight > element.clientHeight + 2 &&
            /auto|scroll/.test(getComputedStyle(element).overflowY) &&
            element.scrollTop > 1) return false;
    }
    return window.scrollY <= 1;
}

export function usePullToRefresh() {
    const [distance, setDistance] = useState(0);
    useEffect(() => {
        let start = null;
        let pull = 0;
        const begin = (event) => {
            if (event.touches.length !== 1 || !canPullFrom(event.target)) return;
            start = { x: event.touches[0].clientX, y: event.touches[0].clientY, target: event.target };
        };
        const move = (event) => {
            if (!start || event.touches.length !== 1) return;
            const dx = event.touches[0].clientX - start.x;
            const dy = event.touches[0].clientY - start.y;
            if (dy <= 0 || Math.abs(dx) > dy || !canPullFrom(start.target)) {
                pull = 0;
                setDistance(0);
                return;
            }
            event.preventDefault();
            pull = Math.min(dy * 0.55, MAX_PULL);
            setDistance(pull);
        };
        const end = () => {
            if (start && pull >= THRESHOLD) window.location.reload();
            start = null;
            pull = 0;
            setDistance(0);
        };
        document.addEventListener("touchstart", begin, { passive: true });
        document.addEventListener("touchmove", move, { passive: false });
        document.addEventListener("touchend", end);
        document.addEventListener("touchcancel", end);
        return () => {
            document.removeEventListener("touchstart", begin);
            document.removeEventListener("touchmove", move);
            document.removeEventListener("touchend", end);
            document.removeEventListener("touchcancel", end);
        };
    }, []);
    return distance;
}
