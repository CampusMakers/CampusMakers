import AdminMembers from "./AdminMembers";
import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";
import "./AdminPanel.css";
const reasons = [
    "Privacy",
    "Safety concerns",
    "Prohibited content",
    "Misleading information",
    "Other"
];
export default function AdminPanel({ initialTab = "reports", targetKind, targetId }) {
    const [activeTab, setActiveTab] = useState(initialTab);
    const [queue, setQueue] = useState({
        posts: [],
        listings: [],
        events: [],
        pendingCount: 0
    });
    const focusedApproval = useRef(null);
    useEffect(() => {
        if (focusedApproval.current === `${targetKind}-${targetId}`) return;
        if (activeTab !== "approvals" || !targetKind || !targetId) return;
        const item = document.getElementById(`approval-${targetKind}-${targetId}`);
        item?.scrollIntoView({ block: "center" });
        item?.focus({ preventScroll: true });
        if (item) focusedApproval.current = `${targetKind}-${targetId}`;
    }, [queue, activeTab, targetKind, targetId]);
    // Reports submitted through Settings.
    const [reports, setReports] = useState([]);
    const [reportsLoading, setReportsLoading] = useState(true);
    const [reportsError, setReportsError] = useState("");
    // Track which report is being updated.
    const [updatingReportId, setUpdatingReportId] =
        useState(null);
    const [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    const [rejection, setRejection] = useState(null),
        [reason, setReason] = useState([]),
        [description, setDescription] = useState("");
    useEffect(() => {
        let live = true;
        const refresh = () =>
            api(targetId ? `/admin/queue?targetId=${encodeURIComponent(targetId)}` : "/admin/queue")
                .then((data) => {
                    if (live) setQueue(data);
                })
                .catch((e) => {
                    if (live) setError(e.message);
                });
        refresh();
        const timer = setInterval(refresh, 30000);
        return () => {
            live = false;
            clearInterval(timer);
        };
    }, [targetId]);

    // Load user-submitted problem reports.
    useEffect(() => {
        let cancelled = false;

        api("/admin/reports")
            .then((data) => {
                if (cancelled) return;

                if (!Array.isArray(data)) {
                    throw new Error(
                        "Invalid reports response."
                    );
                }

                // Keep completed reports out of the active list.
                setReports(
                    data.filter(
                        (report) =>
                            !["resolved", "dismissed"].includes(
                                report.status
                            )
                    )
                );
            })
            .catch((error) => {
                if (!cancelled) {
                    setReportsError(
                        error.message ||
                            "Unable to load reports."
                    );
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setReportsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    async function act(path, method, body) {
        setBusy(true);
        setError("");
        try {
            await api(path, {
                method,
                body: JSON.stringify(body)
            });
            setQueue(await api(targetId ? `/admin/queue?targetId=${encodeURIComponent(targetId)}` : "/admin/queue"));
            window.dispatchEvent(
                new Event("campus-makers-preview")
            );
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        } finally {
            setBusy(false);
        }
    }
    // Update a report's status in PostgreSQL.
    async function updateReportStatus(reportId, status) {
        if (updatingReportId !== null) return;

        setUpdatingReportId(reportId);
        setReportsError("");

        try {
            const updated = await api(
                `/admin/reports/${reportId}`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ status })
                }
            );

            // Remove resolved or dismissed tickets only after a successful update.
            setReports((current) => {
                if (
                    ["resolved", "dismissed"].includes(
                        updated.status
                    )
                ) {
                    return current.filter(
                        (report) =>
                            String(report.id) !==
                            String(reportId)
                    );
                }

                return current.map((report) =>
                    String(report.id) === String(reportId)
                        ? { ...report, ...updated }
                        : report
                );
            });
        } catch (error) {
            setReportsError(
                error.message || "Unable to update report."
            );
        } finally {
            setUpdatingReportId(null);
        }
    }
    return (
        <section className="admin-panel">
            <h2>Community administration</h2>
            <div className="admin-tabs" role="tablist" aria-label="Administration sections">
                {[
                    ["reports", "Reports"],
                    ["approvals", "Approvals"],
                    ["admins", "Admins"]
                ].map(([id, label]) => (
                    <button
                        key={id}
                        id={`admin-tab-${id}`}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === id}
                        aria-controls={`admin-panel-${id}`}
                        onClick={() => setActiveTab(id)}>
                        {label}
                        {((id === "reports" && reports.length > 0) ||
                            (id === "approvals" && queue.pendingCount > 0)) && (
                            <span
                                className="admin-tab-dot"
                                role="status"
                                aria-label={id === "reports"
                                    ? `${reports.length} unresolved reports`
                                    : `${queue.pendingCount} items awaiting approval`}
                            />
                        )}
                    </button>
                ))}
            </div>
            {activeTab === "approvals" && <div><p>
                New content needs one admin approval.
                Reevaluation needs two distinct admin approvals
                (a majority of three). Rejections require an
                explanation. Creators may request reevaluation
                once; a second rejection is final.
            </p>
            {error && <p role="alert">{error}</p>}
            </div>}
            {/* Reports submitted through Settings. */}
            {activeTab === "reports" && <section className="admin-reports" id="admin-panel-reports" role="tabpanel" aria-labelledby="admin-tab-reports">
                <h3>User Reports</h3>
                <p>
                    Resolved reports are removed from this list
                    but remain saved for recordkeeping.
                </p>

                {reportsLoading && (
                    <p role="status">Loading reports...</p>
                )}

                {reportsError && (
                    <p role="alert">{reportsError}</p>
                )}

                {!reportsLoading &&
                    !reportsError &&
                    reports.length === 0 && (
                        <p>No reports awaiting resolution.</p>
                    )}

                {!reportsLoading &&
                    reports.map((report) => (
                        <article key={report.id}>
                            <h4>{report.subject}</h4>

                            <p>
                                Reported by @
                                {report.reporterUsername ||
                                    "Unknown user"}
                            </p>

                            <p>
                                Type: {report.type} · Submitted:{" "}
                                {new Date(
                                    report.createdAt
                                ).toLocaleString("en-US", { hour12: true })}
                            </p>

                            <p>{report.description}</p>

                            <label
                                htmlFor={`report-status-${report.id}`}>
                                Report status
                            </label>

                            <select
                                id={`report-status-${report.id}`}
                                value={report.status}
                                className="admin-report-status"

                                disabled={
                                    updatingReportId !== null
                                }
                                onChange={(event) =>
                                    updateReportStatus(
                                        report.id,
                                        event.target.value
                                    )
                                }>
                                <option value="open">
                                    Open
                                </option>
                                <option value="in_review">
                                    In Review
                                </option>
                                <option value="resolved">
                                    Resolved
                                </option>
                                <option value="dismissed">
                                    Dismissed
                                </option>
                            </select>

                            {updatingReportId === report.id && (
                                <p role="status">
                                    Updating report...
                                </p>
                            )}
                        </article>
                    ))}
            </section>}
            {activeTab === "approvals" && <div id="admin-panel-approvals" role="tabpanel" aria-labelledby="admin-tab-approvals">{["posts", "listings", "events"].map((kind) => (
                <section key={kind} className="admin-approval-group">
                    <h3>
                        {kind === "posts"
                            ? "Posts awaiting approval"
                            : kind === "events"
                              ? "Events awaiting approval"
                              : "Listings awaiting approval"}
                    </h3>
                    {!queue[kind]?.length && (
                        <p>No content waiting for review.</p>
                    )}
                    {queue[kind]?.map((item) => (
                        <article key={item.id} id={`approval-${kind}-${item.id}`} tabIndex={-1}>
                            <h4>
                                {item.title ||
                                    `${item.metadata?.is_event ? "Event post" : "Post"} by @${item.username}`}
                            </h4>
                            <p>
                                @{item.username} · {item.status}
                                {item.pinned ? " · Pinned" : ""}
                                {item.status === "pending"
                                    ? ` · ${item.approvalCount || 0}/${item.rejectionCount > 0 ? 2 : 1} approvals`
                                    : ""}
                            </p>
                            <p>
                                {item.caption ||
                                    item.description}
                            </p>
                            {item.metadata?.is_event && <p>Approving this event post also approves its linked event.</p>}
                            {item.appealExplanation && (
                                <aside className="admin-appeal">
                                    <strong>
                                        Reevaluation request
                                    </strong>
                                    <p>
                                        Previous rejection:{" "}
                                        {item.rejectionReason} —{" "}
                                        {
                                            item.rejectionDescription
                                        }
                                    </p>
                                    <p>
                                        {item.appealExplanation}
                                    </p>
                                </aside>
                            )}
                            {(item.image ||
                                (item.type === "image" &&
                                    item.mediaUrl)) && (
                                <img
                                    src={
                                        item.image ||
                                        item.mediaUrl
                                    }
                                    alt="Submitted for review"
                                />
                            )}
                            {item.type === "video" && (
                                <a
                                    href={item.mediaUrl}
                                    target="_blank"
                                    rel="noreferrer">
                                    Review video
                                </a>
                            )}
                            <div className="admin-actions">
                                {item.status === "pending" && (
                                    <>
                                        <button
                                            disabled={busy}
                                            onClick={() =>
                                                act(
                                                    `/admin/${kind}/${item.id}`,
                                                    "PATCH",
                                                    {
                                                        status: "approved"
                                                    }
                                                )
                                            }>
                                            Approve
                                        </button>
                                        <button
                                            disabled={busy}
                                            onClick={() => {
                                                setRejection({
                                                    kind,
                                                    id: item.id
                                                });
                                                setReason([]);
                                                setDescription(
                                                    ""
                                                );
                                            }}>
                                            Reject
                                        </button>
                                    </>
                                )}
                            </div>
                            {rejection?.kind === kind &&
                                rejection.id === item.id && (
                                    <form
                                        onSubmit={async (e) => {
                                            e.preventDefault();
                                            if (
                                                await act(
                                                    `/admin/${kind}/${item.id}`,
                                                    "PATCH",
                                                    {
                                                        status: "rejected",
                                                        reason,
                                                        description
                                                    }
                                                )
                                            )
                                                setRejection(
                                                    null
                                                );
                                        }}>
                                        <fieldset>
                                            <legend>
                                                Why is this
                                                being rejected?
                                            </legend>
                                            <p>
                                                Select all
                                                reasons that
                                                apply. Click a
                                                selected reason
                                                to remove it.
                                            </p>
                                            <div className="admin-actions">
                                                {reasons.map(
                                                    (value) => (
                                                        <button
                                                            type="button"
                                                            key={
                                                                value
                                                            }
                                                            className="admin-rejection-reason"
                                                            aria-pressed={reason.includes(
                                                                value
                                                            )}
                                                            onClick={() =>
                                                                setReason(
                                                                    (
                                                                        selected
                                                                    ) =>
                                                                        selected.includes(
                                                                            value
                                                                        )
                                                                            ? selected.filter(
                                                                                  (
                                                                                      entry
                                                                                  ) =>
                                                                                      entry !==
                                                                                      value
                                                                              )
                                                                            : [
                                                                                  ...selected,
                                                                                  value
                                                                              ]
                                                                )
                                                            }>
                                                            <span
                                                                className="admin-reason-indicator"
                                                                aria-hidden="true">
                                                                {reason.includes(
                                                                    value
                                                                )
                                                                    ? "✓"
                                                                    : ""}
                                                            </span>
                                                            {
                                                                value
                                                            }
                                                        </button>
                                                    )
                                                )}
                                            </div>
                                            <label>
                                                Explanation for
                                                the creator
                                                <textarea
                                                    value={
                                                        description
                                                    }
                                                    onChange={(
                                                        e
                                                    ) =>
                                                        setDescription(
                                                            e
                                                                .target
                                                                .value
                                                        )
                                                    }
                                                    required
                                                    maxLength={
                                                        2000
                                                    }
                                                    rows={3}
                                                />
                                            </label>
                                            <button
                                                disabled={
                                                    busy ||
                                                    !reason.length ||
                                                    !description.trim()
                                                }>
                                                Confirm
                                                rejection
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setRejection(
                                                        null
                                                    )
                                                }>
                                                Cancel
                                            </button>
                                        </fieldset>
                                    </form>
                                )}
                        </article>
                    ))}
                </section>
            ))}</div>}
            {activeTab === "admins" && <section id="admin-panel-admins" role="tabpanel" aria-labelledby="admin-tab-admins"><AdminMembers /></section>}
        </section>
    );
}
