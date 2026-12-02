import { useState } from "react";
import { api } from "../services/api";
export default function ReviewStatus({
    item,
    kind,
    onResubmitted
}) {
    const [busy, setBusy] = useState(false),
        [message, setMessage] = useState("");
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
            ) : (
                <button
                    disabled={busy}
                    onClick={async () => {
                        setBusy(true);
                        try {
                            await api(
                                `/${kind}/${String(item.id).replace(/^post-/, "")}/resubmit`,
                                { method: "POST" }
                            );
                            setMessage(
                                "Submitted for reevaluation."
                            );
                            onResubmitted?.();
                        } catch (e) {
                            setMessage(e.message);
                        } finally {
                            setBusy(false);
                        }
                    }}>
                    Request reevaluation
                </button>
            )}
            {message && <p role="status">{message}</p>}
        </div>
    );
}
