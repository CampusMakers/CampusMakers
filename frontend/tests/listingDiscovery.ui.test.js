import { before, after, afterEach, test } from "node:test";
import { strict as assert } from "node:assert";
import { createElement, useState } from "react";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const listingName = "Campus Test Mug";
const listingDescription =
    "Hand-thrown stoneware mug with a blue glaze.";
const listing = {
    id: 987654,
    title: listingName,
    description: listingDescription,
    category: { id: 1, name: "Ceramics" },
    price: 21,
    originalPrice: 28,
    salePrice: 21,
    quantity: 5,
    status: "active",
    moderationStatus: "approved",
    images: [],
    store: { id: 1, owner: { username: "campus_test_maker" } }
};
const originalFetch = globalThis.fetch;
let dom;
let server;
let App;
let render;
let screen;
let within;
let cleanup;
let userEvent;

function seedPublishedListing() {
    globalThis.fetch = async (url) => {
        const path = new URL(url, "http://localhost").pathname;
        const data =
            path === "/api/listings"
                ? [listing]
                : path === "/api/auth/get-session"
                  ? null
                  : [];
        return new Response(JSON.stringify({ data }), {
            headers: { "Content-Type": "application/json" }
        });
    };
}

before(async () => {
    dom = new JSDOM(
        "<!doctype html><html><body></body></html>",
        {
            url: "http://localhost/#home"
        }
    );
    for (const key of [
        "window",
        "document",
        "navigator",
        "HTMLElement",
        "HTMLInputElement",
        "HTMLTextAreaElement",
        "Element",
        "Node",
        "MutationObserver",
        "getComputedStyle",
        "localStorage"
    ]) {
        Object.defineProperty(globalThis, key, {
            configurable: true,
            value:
                key === "getComputedStyle"
                    ? dom.window.getComputedStyle.bind(
                          dom.window
                      )
                    : dom.window[key]
        });
    }
    dom.window.scrollTo = () => {};
    dom.window.HTMLElement.prototype.scrollTo = () => {};
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    ({ render, screen, within, cleanup } =
        await import("@testing-library/react"));
    ({ default: userEvent } =
        await import("@testing-library/user-event"));
    server = await createServer({
        root: fileURLToPath(new URL("..", import.meta.url)),
        server: { middlewareMode: true, ws: false },
        appType: "custom",
        optimizeDeps: { noDiscovery: true, include: [] }
    });
    ({ default: App } =
        await server.ssrLoadModule("/src/App.jsx"));
});

afterEach(() => {
    cleanup?.();
    globalThis.fetch = originalFetch;
    dom?.window.localStorage.clear();
});

after(async () => {
    await server?.close();
    dom?.window.close();
});

test("buyer opens a published listing from Home and sees its product details", async () => {
    dom.window.location.hash = "#home";
    seedPublishedListing();
    render(createElement(App));
    const user = userEvent.setup();
    const home = await screen.findByRole("main", {
        name: "Home page"
    });
    const card = await within(home).findByRole("link", {
        name: /Campus Test Mug/
    });
    assert.ok(card);

    await user.click(card);

    const detail = await screen.findByRole("main", {
        name: "Explore page"
    });
    assert.ok(
        within(detail).getByRole("heading", {
            name: listingName,
            level: 2
        })
    );
    assert.ok(within(detail).getByText(listingDescription));
    assert.ok(within(detail).getByText("Ceramics"));
    assert.ok(within(detail).getByText("25% off"));
    assert.ok(
        within(detail).getByText("$28.00", { selector: "del" })
    );
    assert.ok(
        within(
            detail.querySelector(".product-detail-page")
        ).getByText("$21.00")
    );
    assert.ok(
        within(detail).getByRole("button", {
            name: /^← Back$/
        })
    );
});

test("buyer opens the same published listing from Explore and sees its product details", async () => {
    dom.window.location.hash = "#explore";
    seedPublishedListing();
    render(createElement(App));
    const user = userEvent.setup();
    const explore = await screen.findByRole("main", {
        name: "Explore page"
    });
    await user.click(
        within(explore).getByLabelText("Filter Explore: All posts")
    );
    await user.click(
        within(explore).getByRole("button", {
            name: "Products"
        })
    );
    const card = await within(explore).findByRole("link", {
        name: /Campus Test Mug/
    });
    assert.ok(card);

    await user.click(card);

    const detail = await screen.findByRole("main", {
        name: "Explore page"
    });
    assert.ok(
        within(detail).getByRole("heading", {
            name: listingName,
            level: 2
        })
    );
    assert.ok(within(detail).getByText(listingDescription));
    assert.ok(within(detail).getByText("Ceramics"));
    assert.ok(within(detail).getByText("25% off"));
    assert.ok(
        within(detail).getByText("$28.00", { selector: "del" })
    );
    assert.ok(
        within(
            detail.querySelector(".product-detail-page")
        ).getByText("$21.00")
    );
    assert.ok(
        within(detail).getByRole("button", {
            name: /^← Back$/
        })
    );
});

test("reevaluation requires an explanation and sends it to admins", async () => {
    const { default: ReviewStatus } =
        await server.ssrLoadModule(
            "/src/components/ReviewStatus.jsx"
        );
    let request;
    globalThis.fetch = async (url, options) => {
        request = { url, body: JSON.parse(options.body) };
        return new Response(
            JSON.stringify({ data: { id: 42 } }),
            { headers: { "Content-Type": "application/json" } }
        );
    };
    render(
        createElement(ReviewStatus, {
            kind: "posts",
            item: {
                id: "post-42",
                moderationStatus: "rejected",
                rejectionCount: 1,
                rejectionReason: "Privacy",
                rejectionDescription: "Remove the address."
            }
        })
    );
    const user = userEvent.setup();
    await user.click(
        screen.getByRole("button", {
            name: "Request reevaluation"
        })
    );
    assert.match(
        screen.getByRole("alert").textContent,
        /Explain why/
    );
    assert.equal(request, undefined);
    await user.type(
        screen.getByLabelText(
            "Why should this content be approved?"
        ),
        "I removed the private address."
    );
    await user.click(
        screen.getByRole("button", {
            name: "Request reevaluation"
        })
    );
    assert.ok(
        String(request.url).endsWith("/posts/42/resubmit")
    );
    assert.equal(
        request.body.explanation,
        "I removed the private address."
    );
    assert.match(
        screen.getByRole("status").textContent,
        /Submitted for reevaluation/
    );
});

test("twice rejected content has no reevaluation form", async () => {
    const { default: ReviewStatus } =
        await server.ssrLoadModule(
            "/src/components/ReviewStatus.jsx"
        );
    render(
        createElement(ReviewStatus, {
            kind: "posts",
            item: {
                id: 42,
                moderationStatus: "rejected",
                rejectionCount: 2
            }
        })
    );
    assert.equal(
        screen.queryByRole("button", {
            name: "Request reevaluation"
        }),
        null
    );
    assert.ok(screen.getByText(/cannot be submitted again/));
});

test("save and pin controls appear only after opening a post, and pinning remains admin-only", async () => {
    const { act, waitFor } =
        await import("@testing-library/react");
    const { PostCard, PostDetail } = await server.ssrLoadModule(
        "/src/pages/Explore Page/Explore.jsx"
    );
    const { usePreviewUser } = await server.ssrLoadModule(
        "/src/services/usePreviewUser.js"
    );
    let role = "admin";
    let saved = false;
    let opened = 0;
    const requests = [];
    globalThis.fetch = async (url, options = {}) => {
        const path = new URL(url, "http://localhost").pathname;
        let payload;
        if (path === "/api/auth/get-session")
            payload = { user: { id: "viewer", role } };
        else if (path === "/api/users/me")
            payload = { data: { id: "viewer", role } };
        else if (path === "/api/admin/posts/42/pin") {
            const body = JSON.parse(options.body);
            requests.push(body);
            payload = { data: { id: 42, pinned: body.pinned } };
        } else if (path === "/api/posts/42") {
            payload = { data: { isSaved: saved } };
        } else if (path === "/api/saved-posts/42") {
            saved = options.method === "PUT";
            requests.push({ save: options.method });
            payload = { data: {} };
        } else payload = { data: [] };
        return new Response(JSON.stringify(payload), {
            headers: { "Content-Type": "application/json" }
        });
    };
    const post = {
        id: "post-42",
        type: "text",
        caption: "Campus event",
        creator: "@maker",
        is_event: true,
        moderationStatus: "approved",
        pinned: false,
        seller_id: "maker"
    };
    function View() {
        const { user } = usePreviewUser();
        const [detail, setDetail] = useState(false);
        return createElement(
            "div",
            null,
            createElement(
                "span",
                { "data-testid": "viewer-role" },
                user?.role || "guest"
            ),
            detail ? createElement(PostDetail, { post, user, onOpenSeller() {}, onBack: () => setDetail(false) }) : createElement(PostCard, {
                post,
                onOpenPost: () => { opened++; setDetail(true); },
                onOpenSeller: () => {}
            })
        );
    }
    render(createElement(View));
    await act(async () => {
        window.dispatchEvent(
            new dom.window.Event("campus-makers-auth-change")
        );
    });
    const user = userEvent.setup();
    assert.equal(screen.queryByRole("button", { name: "Pin post for everyone" }), null);
    assert.equal(screen.queryByRole("button", { name: "Save to collection" }), null);
    await user.click(screen.getByRole("link", { name: /Campus event/ }));
    await user.click(
        await screen.findByRole("button", {
            name: "Pin post for everyone"
        })
    );
    assert.equal(opened, 1);
    assert.equal(screen.queryByRole("alert"), null);
    assert.deepEqual(requests[0], { pinned: true });
    const unpin = await screen.findByRole("button", {
        name: "Unpin post for everyone"
    });
    assert.equal(unpin.getAttribute("aria-pressed"), "true");
    await user.click(unpin);
    assert.deepEqual(requests[1], { pinned: false });
    assert.equal(opened, 1);
    role = "buyer";
    await act(async () => {
        window.dispatchEvent(
            new dom.window.Event("campus-makers-auth-change")
        );
    });
    await waitFor(() =>
        assert.equal(
            screen.getByTestId("viewer-role").textContent,
            "buyer"
        )
    );
    assert.equal(
        screen.queryByRole("button", {
            name: "Pin post for everyone"
        }),
        null
    );
    await user.click(
        screen.getByRole("button", {
            name: "Save to collection"
        })
    );
    await user.click(screen.getByRole("button", { name: "Save", exact: true }));
    assert.deepEqual(requests.at(-1), { save: "PUT" });
    assert.ok(
        await screen.findByRole("button", {
            name: "Remove from saved"
        })
    );
    assert.equal(opened, 1);
});

test("seller appointments load backend data, persist removal, and remain removed after remount", async () => {
    const { default: Manager } = await server.ssrLoadModule(
        "/src/pages/SellerAppointmentManager.jsx"
    );
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    let slots = [
        {
            id: "501",
            title: "Server appointment",
            starts_at: now.toISOString(),
            ends_at: new Date(
                now.getTime() + 3600000
            ).toISOString(),
            status: "Available",
            price: 15,
            time_zone: "UTC",
            payment_method: "in_person",
            form_id: "form-1"
        }
    ];
    const calls = [];
    globalThis.fetch = async (url, options = {}) => {
        const path = new URL(url, "http://localhost").pathname;
        calls.push({ path, method: options.method || "GET" });
        let data;
        if (path === "/api/appointments/preferences")
            data = {
                days: [],
                start: "09:00",
                end: "17:00",
                location: "",
                activeFormId: "form-1",
                forms: [
                    {
                        id: "form-1",
                        name: "Server form",
                        description: "",
                        questions: []
                    }
                ]
            };
        else if (options.method === "PATCH") {
            slots = slots.map((slot) => ({
                ...slot,
                ...JSON.parse(options.body)
            }));
            data = slots[0];
        } else data = slots;
        return new Response(JSON.stringify({ data }), {
            headers: { "Content-Type": "application/json" }
        });
    };
    const user = userEvent.setup();
    const mounted = render(
        createElement(Manager, { user: { id: "seller" } })
    );
    assert.ok(await screen.findByText("Server form"));
    await user.click(
        await screen.findByLabelText(
            "Options for Server appointment"
        )
    );
    const menu = screen
        .getByLabelText("Options for Server appointment")
        .closest("details");
    await user.click(
        within(menu).getByRole("button", { name: "Delete" })
    );
    await screen.findByText("Time slot removed.");
    assert.equal(slots[0].status, "Unavailable");
    assert.ok(
        calls.some(
            (c) =>
                c.path === "/api/appointments/501" &&
                c.method === "PATCH"
        )
    );
    mounted.unmount();
    render(createElement(Manager, { user: { id: "seller" } }));
    await screen.findByText("Server form");
    assert.equal(
        screen.queryByLabelText(
            "Options for Server appointment"
        ),
        null
    );
});

test("appointment API failure is displayed instead of reading browser-only data", async () => {
    const { default: Manager } = await server.ssrLoadModule(
        "/src/pages/SellerAppointmentManager.jsx"
    );
    globalThis.fetch = async () =>
        new Response(
            JSON.stringify({
                error: { message: "Database unavailable" }
            }),
            {
                status: 503,
                headers: { "Content-Type": "application/json" }
            }
        );
    render(createElement(Manager, { user: { id: "seller" } }));
    assert.match(
        (await screen.findByRole("alert")).textContent,
        /Database unavailable/
    );
});

test("public appointment tab loads the seller schedule and available slots", async () => {
    const { default: PublicAppointments } = await server.ssrLoadModule("/src/pages/PublicAppointments.jsx");
    let requested;
    globalThis.fetch = async (url) => {
        requested = String(url);
        return new Response(JSON.stringify({ data: { schedule: { days: [1], start: "09:00", end: "17:00", location: "Campus studio" }, slots: [{ id: "1", title: "Pottery consultation", status: "Available", starts_at: "2099-01-05T09:00:00Z", ends_at: "2099-01-05T10:00:00Z", location: "Campus studio", description: "Discuss a custom piece", payment_method: "in_person", price: 15 }] } }), { headers: { "Content-Type": "application/json" } });
    };
    render(createElement(PublicAppointments, { username: "maker" }));
    assert.ok(await screen.findByText("Pottery consultation"));
    assert.ok(requested.endsWith("/appointments/seller/maker/overview"));
    assert.ok(screen.getByRole("heading", { name: "Regular schedule" }));
    const details = screen.getByRole("button", { name: /Appointment details/ });
    assert.equal(details.getAttribute("aria-expanded"), "false");
    await userEvent.setup().click(details);
    assert.equal(details.getAttribute("aria-expanded"), "true");
    assert.ok(screen.getByText("Description: Discuss a custom piece"));
    assert.ok(screen.getByText("Payment: In-person payment"));
    assert.ok(screen.getByText("Price: $15.00"));
    await userEvent.setup().click(details);
    assert.equal(details.getAttribute("aria-expanded"), "false");
});
