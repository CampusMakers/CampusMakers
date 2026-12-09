import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
export default function DraftsDialog({
    label,
    title = "Drafts",
    onClose,
    children
}) {
    const dialog = useRef(null);
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    }, [onClose]);
    useEffect(() => {
        const previous = document.activeElement;
        const controls = () => [
            ...dialog.current.querySelectorAll(
                'button:not(:disabled), [href], input, select, textarea, [tabindex="0"]'
            )
        ];
        controls()[0]?.focus();
        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                close.current();
            }
            if (event.key !== "Tab") return;
            const items = controls(),
                first = items[0],
                last = items.at(-1);
            if (
                event.shiftKey &&
                document.activeElement === first
            ) {
                event.preventDefault();
                last?.focus();
            } else if (
                !event.shiftKey &&
                document.activeElement === last
            ) {
                event.preventDefault();
                first?.focus();
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            previous?.focus();
        };
    }, []);
    return createPortal(
        <div
            className="profile-drafts-backdrop profile-saved-theme"
            onClick={onClose}>
            <section
                ref={dialog}
                className="profile-drafts-dialog seller-panel"
                role="dialog"
                aria-modal="true"
                aria-label={label}
                onClick={(event) => event.stopPropagation()}>
                <div className="profile-panel-heading">
                    <h3>{title}</h3>
                    <button
                        type="button"
                        aria-label={
                            title === "Drafts"
                                ? "Close drafts"
                                : `Close ${title.toLowerCase()}`
                        }
                        onClick={onClose}>
                        ×
                    </button>
                </div>
                {children}
            </section>
        </div>,
        document.body
    );
}
