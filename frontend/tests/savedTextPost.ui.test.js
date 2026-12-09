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

function savedFeed(failDelete = false) {
    let posts = [
        {
            id: "42",
            type: "text",
            caption: "Handmade market update",
            author: {
                id: "maker",
                username: "campusmaker",
                name: "Campus Maker"
            },
            metadata: {},
            moderationStatus: "approved",
            tags: []
        }
    ];
    globalThis.fetch = async (url, options = {}) => {
        const path = new URL(String(url), "http://localhost")
            .pathname;
        if (options.method === "DELETE") {
            assert.equal(path, "/api/saved-posts/42");
            if (failDelete)
                return Response.json(
                    {
                        error: {
                            message: "Could not unsave post"
                        }
                    },
                    { status: 500 }
                );
            posts = [];
            return new Response(null, { status: 204 });
        }
        return Response.json({
            data: path === "/api/saved-posts" ? posts : []
        });
    };
}
test("saved text posts use the post preview and their bookmark removes them without navigation", async () => {
    savedFeed();
    window.history.replaceState(null, "", "#profile");
    const view = render(createElement(SavedCollection));
    const user = userEvent.setup();
    await screen.findByText("Handmade market update");
    assert.ok(
        view.container.querySelector(
            ".explore-card.text .explore-caption.preview"
        )
    );
    assert.equal(
        view.container.querySelector(
            ".saved-collection-placeholder"
        ),
        null
    );
    const bookmark = screen.getByRole("button", {
        name: "Remove from saved"
    });
    assert.equal(bookmark.getAttribute("aria-pressed"), "true");
    assert.ok(
        bookmark.closest(".explore-card-body > .save-control")
    );
    await user.click(bookmark);
    await screen.findByText(
        /Save posts and listings from a creator/
    );
    assert.equal(
        screen.queryByText("Handmade market update"),
        null
    );
    assert.equal(window.location.hash, "#profile");
    view.unmount();
    render(createElement(SavedCollection));
    await screen.findByText(
        /Save posts and listings from a creator/
    );
    assert.equal(
        screen.queryByText("Handmade market update"),
        null
    );
});
test("failed unsave requests keep the post visible and show the error", async () => {
    savedFeed(true);
    render(createElement(SavedCollection));
    const user = userEvent.setup();
    const bookmark = await screen.findByRole("button", {
        name: "Remove from saved"
    });
    await user.click(bookmark);
    assert.equal(
        (await screen.findByRole("alert")).textContent,
        "Could not unsave post"
    );
    assert.ok(screen.getByText("Handmade market update"));
    assert.equal(bookmark.disabled, false);
});
