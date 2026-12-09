import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
let dom,
    server,
    Profile,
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
    ({ default: Profile } = await server.ssrLoadModule(
        "/src/pages/Profile.jsx"
    ));
});
afterEach(() => cleanup?.());
after(async () => {
    await server?.close();
    dom?.window.close();
    globalThis.fetch = originalFetch;
});

test("listing drafts stay in their popup and can be reopened for editing", async () => {
    window.history.replaceState(
        {
            profileView: {
                previewMode: "seller",
                selectedTab: "Listings"
            }
        },
        "",
        "#profile"
    );
    const listings = [
        {
            id: "1",
            name: "Published mug",
            price: 12,
            images: [],
            status: "Active",
            isDraft: false,
            moderationStatus: "approved"
        },
        {
            id: "2",
            name: "Draft bowl",
            price: 8,
            images: [],
            status: "Draft",
            isDraft: true
        }
    ];
    render(
        createElement(Profile, {
            user: {
                id: "seller",
                username: "maker",
                email: "maker@campus.edu",
                store: { id: "1", name: "Maker" }
            },
            sellerVerified: true,
            myListings: listings,
            setMyListings() {}
        })
    );
    const user = userEvent.setup();
    assert.ok(screen.getByText("Published mug"));
    assert.equal(screen.queryByText("Draft bowl"), null);
    await user.click(
        screen.getByRole("button", { name: "Drafts" })
    );
    let dialog = screen.getByRole("dialog", {
        name: "Listing drafts"
    });
    assert.ok(within(dialog).getByText("Draft bowl"));
    assert.equal(
        within(dialog).queryByText("Published mug"),
        null
    );
    await user.keyboard("{Escape}");
    assert.equal(screen.queryByRole("dialog"), null);
    await user.click(
        screen.getByRole("button", { name: "Drafts" })
    );
    dialog = screen.getByRole("dialog", {
        name: "Listing drafts"
    });
    await user.click(
        within(dialog).getByRole("button", {
            name: "Edit Listing"
        })
    );
    assert.equal(screen.queryByRole("dialog"), null);
    assert.ok(screen.getByDisplayValue("Draft bowl"));
});
