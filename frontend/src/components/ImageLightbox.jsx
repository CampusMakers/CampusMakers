import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./ImageLightbox.css";

export default function ImageLightbox({ src, alt, onClose }) {
    const closeButton = useRef(null);
    useEffect(() => {
        const previousFocus = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeButton.current?.focus();
        const onKeyDown = (event) => { if (event.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
            previousFocus?.focus?.();
        };
    }, [onClose]);

    return createPortal(
        <div className="image-lightbox" role="dialog" aria-modal="true" aria-label="Full size photo" onClick={onClose}>
            <button ref={closeButton} type="button" className="image-lightbox-close" aria-label="Close full size photo" onClick={onClose}>×</button>
            <img src={src} alt={alt || "Full size photo"} onClick={(event) => event.stopPropagation()} />
        </div>,
        document.body
    );
}
