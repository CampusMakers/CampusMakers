import { useId, useState } from "react";
import { api } from "../services/api";
import "./ReviewStatus.css";
export default function ReviewStatus({
    item,
    kind,
    onResubmitted
}) {
    const fieldId = useId();
    const [busy, setBusy] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [explanation, setExplanation] = useState("");
    const [error, setError] = useState("");
    if (item.moderationStatus !== "rejected") return null;
    return (
        <div className="review-status">
            <strong>
                Rejected
                {item.rejectionReason
                    ? `: ${item.rejectionReason}`
                    : ""}
            </strong>
            <p>{item.rejectionDescription}</p>
            {item.rejectionCount >= 2 ? (
                <p>
                    This content was rejected twice and cannot
                    be submitted again.
                </p>
            ) : submitted ? (
                <p role="status">
                    Submitted for reevaluation. Two distinct
                    admins must approve it before it is
                    published.
                </p>
            ) : (
                <form
                    noValidate
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (!explanation.trim()) {
                            setError(
                                "Explain why this content should be approved."
                            );
                            return;
                        }
                        setBusy(true);
                        setError("");
                        try {
                            await api(
                                `/${kind}/${String(item.id).replace(/^(post|listing)-/, "")}/resubmit`,
                                {
                                    method: "POST",
                                    body: JSON.stringify({
                                        explanation:
                                            explanation.trim()
                                    })
                                }
                            );
                            setSubmitted(true);
                            onResubmitted?.();
                        } catch (e) {
                            setError(e.message);
                        } finally {
                            setBusy(false);
                        }
                    }}>
                    <label htmlFor={fieldId}>
                        Why should this content be approved?
                    </label>
                    <textarea
                        id={fieldId}
                        value={explanation}
                        required
                        maxLength={2000}
                        rows={3}
                        disabled={busy}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                            error
                                ? `${fieldId}-error`
                                : undefined
                        }
                        onChange={(event) => {
                            setExplanation(event.target.value);
                            setError("");
                        }}
                    />
                    {error && (
                        <p id={`${fieldId}-error`} role="alert">
                            {error}
                        </p>
                    )}
                    <p>
                        You can request reevaluation once. A
                        second rejection is final.
                    </p>
                    <button disabled={busy}>
                        {busy
                            ? "Submitting…"
                            : "Request reevaluation"}
                    </button>
                </form>
            )}
        </div>
    );
}
