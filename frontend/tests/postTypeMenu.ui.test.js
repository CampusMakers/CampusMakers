import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
let dom,
    server,
    PostComposer,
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
    globalThis.fetch = async () => Response.json(null);
    ({ render, screen, fireEvent, cleanup } =
        await import("@testing-library/react"));
    ({ default: userEvent } =
        await import("@testing-library/user-event"));
    server = await createServer({
        root: fileURLToPath(new URL("..", import.meta.url)),
        server: { middlewareMode: true, ws: false },
        appType: "custom",
        optimizeDeps: { noDiscovery: true, include: [] }
    });
    ({ PostComposer } = await server.ssrLoadModule(
        "/src/pages/SellerTools.jsx"
    ));
});
afterEach(() => cleanup?.());
after(async () => {
    await server?.close();
    dom?.window.close();
    globalThis.fetch = originalFetch;
});
const composer = () =>
    render(
        createElement(PostComposer, {
            user: {
                id: "seller",
                role: "admin",
                username: "maker"
            },
            onCancel() {}
        })
    );
test("touch selection keeps focus in the menu until Event is selected", async () => {
    composer();
    const user = userEvent.setup();
    await user.click(
        screen.getByRole("button", { name: "Post type: post" })
    );
    const event = screen.getByRole("menuitemradio", {
        name: "Event"
    });
    // Safari may blur the focused option before click unless pointerdown's default is prevented.
    assert.equal(
        fireEvent.pointerDown(event, {
            pointerType: "touch",
            pointerId: 1
        }),
        false
    );
    fireEvent.click(event);
    assert.ok(
        screen.getByRole("button", { name: "Post type: event" })
    );
    assert.ok(screen.getByLabelText("Event name"));
    assert.equal(screen.queryByRole("menu"), null);
});
test("keyboard selection switches to Event and back to Post", async () => {
    composer();
    const user = userEvent.setup();
    await user.click(
        screen.getByRole("button", { name: "Post type: post" })
    );
    await user.keyboard("{ArrowDown}{Enter}");
    assert.ok(screen.getByLabelText("Event name"));
    await user.click(
        screen.getByRole("button", { name: "Post type: event" })
    );
    await user.keyboard("{Home}{Enter}");
    assert.ok(
        screen.getByRole("button", { name: "Post type: post" })
    );
    assert.equal(screen.queryByLabelText("Event name"), null);
});
