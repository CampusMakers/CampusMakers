import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
let dom, server, render, screen, cleanup, waitFor, AdminPanel, OrderHistory, PublicAppointments, PostComments;
const originalFetch = globalThis.fetch;
let calls = [];
before(async () => {
    dom = new JSDOM("<html><body></body></html>", { url: "http://localhost/" });
    for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "MutationObserver", "localStorage"]) {
        Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] });
    }
    dom.window.HTMLElement.prototype.scrollIntoView = () => {};
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    globalThis.fetch = async (url) => {
        calls.push(String(url));
        const path = new URL(url, "http://localhost").pathname;
        const data = path === "/api/posts/1/comments" ? [
            { id: 5, author_id: "buyer", content: "Buyer question", author: { id: "buyer", username: "customer" } }
        ] : path === "/api/appointments/seller/maker/overview" ? {
            schedule: {}, slots: [
                { id: "1", title: "Earlier slot", starts_at: "2026-12-10T09:00:00", ends_at: "2026-12-10T10:00:00", status: "Available" },
                { id: "9", title: "Selected slot", description: "The selected appointment", starts_at: "2026-12-17T14:00:00", ends_at: "2026-12-17T15:00:00", status: "Available" }
            ]
        } : path === "/api/admin/queue" ? {
            posts: [{ id: 12, username: "maker", status: "pending", caption: "Review this post" }], listings: [], events: [], pendingCount: 1
        } : path === "/api/orders/45" ? {
            id: 45, orderNumber: "#45", status: "pending", total: 10, items: [], store: { name: "Maker" }
        } : path.includes("get-session") ? null : [];
        return new Response(JSON.stringify({ data }), { headers: { "Content-Type": "application/json" } });
    };
    ({ render, screen, cleanup, waitFor } = await import("@testing-library/react"));
    server = await createServer({ root: fileURLToPath(new URL("..", import.meta.url)), server: { middlewareMode: true, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true, include: [] } });
    ({ default: AdminPanel } = await server.ssrLoadModule("/src/pages/AdminPanel.jsx"));
    ({ default: OrderHistory } = await server.ssrLoadModule("/src/pages/OrderHistory.jsx"));
    ({ default: PublicAppointments } = await server.ssrLoadModule("/src/pages/PublicAppointments.jsx"));
    ({ default: PostComments } = await server.ssrLoadModule("/src/pages/PostComments.jsx"));
});
afterEach(() => { cleanup(); calls = []; });
after(async () => { globalThis.fetch = originalFetch; await server?.close(); dom?.window.close(); });
test("admin notification destination opens approvals and focuses the requested item", async () => {
    render(createElement(AdminPanel, { initialTab: "approvals", targetKind: "posts", targetId: "12" }));
    assert.ok(await screen.findByRole("button", { name: "Approve" }));
    await waitFor(() => assert.equal(document.activeElement.id, "approval-posts-12"));
    assert.ok(calls.includes("/api/admin/queue?targetId=12"));
});
test("seller notification destination loads the exact order and exposes confirmation", async () => {
    render(createElement(OrderHistory, { role: "seller", targetOrderId: "45" }));
    assert.ok(await screen.findByRole("button", { name: "Confirm" }));
    await waitFor(() => assert.equal(document.activeElement.id, "order-45"));
    assert.ok(calls.includes("/api/orders/45"));
    assert.ok(!calls.some(path => path.includes("/orders?")));
});

test("calendar availability destination selects and expands the exact appointment", async () => {
    render(createElement(PublicAppointments, { username: "maker", initialAppointmentId: "9", initialDay: "2026-12-16" }));
    assert.ok(await screen.findByText("Selected slot"));
    assert.equal(screen.queryByText("Earlier slot"), null);
    assert.ok(screen.getByText("Description: The selected appointment"));
    assert.ok(screen.getByRole("button", { name: "Book" }));
    await waitFor(() => assert.equal(document.activeElement.id, "public-appointment-9"));
});

test("comment reply controls are shown only to the owning seller", async () => {
    const post = { id: "post-1", seller_id: "seller" };
    for (const user of [null, { id: "buyer" }, { id: "other-seller", sellerVerified: true }, { id: "seller", sellerVerified: false }]) {
        render(createElement(PostComments, { post, user }));
        await screen.findByText("Buyer question");
        assert.equal(screen.queryByRole("button", { name: "Reply publicly" }), null);
        assert.equal(screen.queryByRole("button", { name: "Reply in messages" }), null);
        cleanup();
    }
    render(createElement(PostComments, { post, user: { id: "seller", sellerVerified: true } }));
    assert.ok(await screen.findByRole("button", { name: "Reply publicly" }));
    assert.ok(screen.getByRole("button", { name: "Reply in messages" }));
});
