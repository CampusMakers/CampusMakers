import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
let dom,
    server,
    SavedCollection,
    within,
    render,
    screen,
    fireEvent,
    cleanup,
    userEvent;
const originalFetch = globalThis.fetch;
before(async () => {
    dom = new JSDOM(
        "<!doctype html><html><body></body></html>",
        { url: "http://localhost/#profile" }
    );
    for (const key of [
        "window",
        "document",
        "navigator",
        "HTMLElement",
        "Element",
        "Node",
        "MutationObserver",
        "localStorage",
        "Event",
        "CustomEvent"
    ])
        Object.defineProperty(globalThis, key, {
            configurable: true,
            value: dom.window[key]
        });
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    globalThis.fetch = async (url) =>
        Response.json(
            String(url).includes("get-session")
                ? null
                : { data: [] }
        );
    ({ render, screen, fireEvent, cleanup, within } =
        await import("@testing-library/react"));
    ({ default: userEvent } =
        await import("@testing-library/user-event"));
    server = await createServer({
        root: fileURLToPath(new URL("..", import.meta.url)),
        server: { middlewareMode: true, ws: false },
        appType: "custom",
        optimizeDeps: { noDiscovery: true, include: [] }
    });
    ({ default: SavedCollection } = await server.ssrLoadModule(
        "/src/pages/SavedCollection.jsx"
    ));
});
afterEach(() => cleanup?.());
after(async () => {
    await server?.close();
    dom?.window.close();
    globalThis.fetch = originalFetch;
});

test("Saved shows named folders without an All saved folder or per-card folder controls", async () => {
    const posts = [
        {
            id: 42,
            type: "text",
            caption: "Handmade market update",
            author: { id: "maker", username: "campusmaker" },
            metadata: {},
            tags: []
        }
    ];
    const listings = [
        { id: 43, title: "Campus mug", price: 12, images: [] }
    ];
    const folders = [
        {
            id: 1,
            name: "Gift ideas",
            items: [{ id: 42, kind: "posts" }]
        }
    ];
    globalThis.fetch = async (url) => {
        const path = new URL(String(url), "http://localhost")
            .pathname;
        return Response.json({
            data:
                path === "/api/saved-folders"
                    ? folders
                    : path === "/api/saved-posts"
                      ? posts
                      : listings
        });
    };
    const user = userEvent.setup();
    render(createElement(SavedCollection));
    await screen.findByText("Handmade market update");
    assert.equal(
        screen.queryByRole("tab", { name: /All saved/ }),
        null
    );
    assert.equal(
        document.querySelector(".saved-folder-picker"),
        null
    );
    assert.ok(screen.getByText("Campus mug"));
    await user.click(
        screen.getByRole("tab", { name: /Gift ideas/ })
    );
    const panel = screen.getByRole("tabpanel", {
        name: "Gift ideas"
    });
    assert.ok(
        within(panel).getByText("Handmade market update")
    );
    assert.equal(within(panel).queryByText("Campus mug"), null);
    await user.click(
        screen.getByRole("button", { name: /Your saved/ })
    );
    assert.ok(screen.getByText("Campus mug"));
});
