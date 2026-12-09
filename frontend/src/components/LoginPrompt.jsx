import { useEffect, useState } from "react";
import { cancelLoginRequest, confirmLoginRequest } from "../services/loginFlow";
import "./LoginPrompt.css";

export default function LoginPrompt() {
    const [action, setAction] = useState(null);
    useEffect(() => {
        const open = (event) => setAction(event.detail.action);
        window.addEventListener("campus-makers-login-request", open);
        return () => window.removeEventListener("campus-makers-login-request", open);
    }, []);
    if (!action) return null;
    const close = () => { cancelLoginRequest(); setAction(null); };
    return <div className="login-prompt-backdrop" onClick={close}>
        <section className="login-prompt" role="dialog" aria-modal="true" aria-labelledby="login-prompt-title" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
            <h2 id="login-prompt-title">Log in to continue</h2>
            <p>Please log in to {action}.</p>
            <div className="login-prompt-actions">
                <button type="button" onClick={close}>Not now</button>
                <button type="button" onClick={() => { confirmLoginRequest(); setAction(null); }}>Log in</button>
            </div>
        </section>
    </div>;
}
