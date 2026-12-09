import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
let dom, server, render, screen, cleanup, waitFor, AdminPanel, OrderHistory;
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
        const data = path === "/api/admin/queue" ? {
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
