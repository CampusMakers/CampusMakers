import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
let dom,
    server,
    SaveButton,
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
    ({ default: SaveButton } = await server.ssrLoadModule(
        "/src/components/SaveButton.jsx"
    ));
});
afterEach(() => cleanup?.());
after(async () => {
    await server?.close();
    dom?.window.close();
    globalThis.fetch = originalFetch;
});

function apiState({
    alreadySaved = false,
    failFolder = false
} = {}) {
    let saved = alreadySaved;
    const calls = [];
    globalThis.fetch = async (url, options = {}) => {
        const path = new URL(String(url), "http://localhost")
            .pathname;
        const body = options.body
            ? JSON.parse(options.body)
            : null;
        if (options.method)
            calls.push({ path, method: options.method, body });
        if (
            path === "/api/saved-folders" &&
            options.method === "POST"
        )
            return Response.json(
                { data: { id: 2, name: body.name, items: [] } },
                { status: 201 }
            );
        if (path === "/api/saved-folders")
            return Response.json({
                data: [{ id: 1, name: "Gift ideas", items: [] }]
            });
        if (/saved-(posts|listings)\//.test(path)) {
            saved = options.method === "PUT";
            return new Response(null, { status: 204 });
        }
        if (/saved-folders\/\d+\/items/.test(path))
            return failFolder
                ? Response.json(
                      {
                          error: {
                              message: "Folder unavailable"
                          }
                      },
                      { status: 500 }
                  )
                : new Response(null, { status: 204 });
        return Response.json({ data: { isSaved: saved } });
    };
    return calls;
}
test("a listing can be saved directly to an existing folder", async () => {
    const calls = apiState();
    render(
        createElement(SaveButton, {
            item: { id: "listing-7", type: "listing" },
            viewerId: "buyer"
        })
    );
    const user = userEvent.setup();
    await user.click(
        screen.getByRole("button", {
            name: "Save to collection"
        })
    );
    await user.click(
        await screen.findByRole("radio", { name: "Gift ideas" })
    );
    await user.click(
        screen.getByRole("button", {
            name: "Save",
            exact: true
        })
    );
    assert.ok(
        await screen.findByRole("button", {
            name: "Remove from saved"
        })
    );
    assert.deepEqual(
        calls.filter((call) => call.method === "PUT"),
        [
            {
                path: "/api/saved-listings/7",
                method: "PUT",
                body: null
            },
            {
                path: "/api/saved-folders/1/items",
                method: "PUT",
                body: { kind: "listings", itemId: "7" }
            }
        ]
    );
    assert.equal(screen.queryByRole("dialog"), null);
});
test("a new folder can be created while saving a post", async () => {
    const calls = apiState();
    render(
        createElement(SaveButton, {
            item: { id: "post-8", type: "text" },
            viewerId: "buyer"
        })
    );
    const user = userEvent.setup();
    await user.click(
        screen.getByRole("button", {
            name: "Save to collection"
        })
    );
    await user.click(
        screen.getByRole("radio", { name: /Create a folder/ })
    );
    await user.type(
        screen.getByLabelText("Folder name"),
        "Inspiration"
    );
    await user.click(
        screen.getByRole("button", {
            name: "Save",
            exact: true
        })
    );
    await screen.findByRole("button", {
        name: "Remove from saved"
    });
    assert.ok(
        calls.some(
            (call) =>
                call.path === "/api/saved-folders" &&
                call.body?.name === "Inspiration"
        )
    );
    assert.ok(
        calls.some(
            (call) =>
                call.path === "/api/saved-posts/8" &&
                call.method === "PUT"
        )
    );
    assert.ok(
        calls.some(
            (call) =>
                call.path === "/api/saved-folders/2/items" &&
                call.body?.kind === "posts"
        )
    );
});
test("unsaving still removes a bookmark directly", async () => {
    const calls = apiState({ alreadySaved: true });
    render(
        createElement(SaveButton, {
            item: { id: "post-8", type: "text" },
            viewerId: "buyer"
        })
    );
    const user = userEvent.setup();
    await user.click(
        await screen.findByRole("button", {
            name: "Remove from saved"
        })
    );
    await screen.findByRole("button", {
        name: "Save to collection"
    });
    assert.ok(
        calls.some(
            (call) =>
                call.path === "/api/saved-posts/8" &&
                call.method === "DELETE"
        )
    );
    assert.equal(screen.queryByRole("dialog"), null);
});
test("a failed folder assignment preserves the saved item and allows finishing without a folder", async () => {
    const calls = apiState({ failFolder: true });
    render(
        createElement(SaveButton, {
            item: { id: "post-8", type: "text" },
            viewerId: "buyer"
        })
    );
    const user = userEvent.setup();
    await user.click(
        screen.getByRole("button", {
            name: "Save to collection"
        })
    );
    await user.click(
        await screen.findByRole("radio", { name: "Gift ideas" })
    );
    await user.click(
        screen.getByRole("button", {
            name: "Save",
            exact: true
        })
    );
    assert.match(
        (await screen.findByRole("alert")).textContent,
        /Saved to Your saved/
    );
    await user.click(
        screen.getByRole("radio", { name: "Your saved" })
    );
    await user.click(
        screen.getByRole("button", {
            name: "Save",
            exact: true
        })
    );
    assert.equal(screen.queryByRole("dialog"), null);
    assert.equal(
        calls.filter(
            (call) => call.path === "/api/saved-posts/8"
        ).length,
        1
    );
});
