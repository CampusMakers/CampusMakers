import { strict as assert } from "node:assert";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import { isAdminPostPinned } from "../src/pages/Explore Page/exploreData.js";

let server;
let PostCard;
before(async () => {
    server = await createServer({
        root: fileURLToPath(new URL("..", import.meta.url)),
        server: { middlewareMode: true, ws: false },
        appType: "custom",
        optimizeDeps: { noDiscovery: true, include: [] }
    });
    ({ PostCard } = await server.ssrLoadModule(
        "/src/pages/Explore Page/Explore.jsx"
    ));
});
after(async () => server?.close());

const adminPost = {
    id: "post-1",
    type: "text",
    layout: "standard",
    creator: "@admin",
    caption: "Campus update",
    is_admin_post: true,
    admin_pinned: true,
    pinned: true
};

test("an unpinned admin post returns to the regular feed and card layout", () => {
    const post = { ...adminPost, pinned: false };
    assert.equal(isAdminPostPinned(post), false);
    const html = renderToStaticMarkup(
        createElement(PostCard, {
            post,
            onOpenPost() {},
            onOpenSeller() {}
        })
    );
    assert.doesNotMatch(html, /explore-admin-card|admin-card-bar|Pinned post/);
    assert.match(html, /Campus update/);
});

test("a pinned admin post keeps its admin header", () => {
    assert.equal(isAdminPostPinned(adminPost), true);
    const html = renderToStaticMarkup(
        createElement(PostCard, {
            post: adminPost,
            onOpenPost() {},
            onOpenSeller() {}
        })
    );
    assert.match(html, /explore-admin-card|admin-card-bar/);
});

