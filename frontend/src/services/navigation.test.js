import test from "node:test";
import assert from "node:assert/strict";
import { createNavigation } from "./navigation.js";

function fakeBrowser(hash = "#home") {
    const listeners = {};
    const entries = [{ hash, state: null }];
    let index = 0;
    const browser = {
        location: {
            get hash() {
                return entries[index].hash;
            },
            replace(hash) {
                entries[index] = { hash, state: null };
                browser.emit("hashchange");
            }
        },
        history: {
            get state() {
                return entries[index].state;
            },
            replaceState(state, title, hash) {
                entries[index].state = state;
                if (hash) entries[index].hash = hash;
            },
            pushState(state) {
                entries.splice(index + 1);
                entries.push({
                    hash: entries[index].hash,
                    state
                });
                index++;
            },
            back() {
                if (index) {
                    index--;
                    browser.emit("popstate");
                    browser.emit("hashchange");
                }
            },
            forward() {
                if (index + 1 < entries.length) {
                    index++;
                    browser.emit("popstate");
                    browser.emit("hashchange");
                }
            }
        },
        addEventListener(name, fn) {
            (listeners[name] ??= []).push(fn);
        },
        dispatchEvent(event) {
            browser.emit(event.type);
        },
        emit(name) {
            for (const fn of listeners[name] || []) fn();
        },
        visit(hash) {
            entries.splice(index + 1);
            entries.push({ hash, state: null });
            index++;
            browser.emit("popstate");
            browser.emit("hashchange");
        }
    };
    return browser;
}
test("nested pages return to their actual source, including after Forward", () => {
    const browser = fakeBrowser();
    const nav = createNavigation(browser);
    browser.visit("#explore/listing-1");
    browser.visit("#seller/maker?tab=listings");
    browser.visit("#profile/messages/maker");
    nav.back();
    assert.equal(
        browser.location.hash,
        "#seller/maker?tab=listings"
    );
    nav.back();
    assert.equal(browser.location.hash, "#explore/listing-1");
    browser.history.forward();
    nav.back();
    assert.equal(browser.location.hash, "#explore/listing-1");
});
test("direct links use an in-app fallback", () => {
    const browser = fakeBrowser("#explore/listing-1");
    createNavigation(browser).back("explore");
    assert.equal(browser.location.hash, "#explore");
});
test("profile subpages restore the previous view and selected tab", () => {
    const browser = fakeBrowser("#profile");
    const nav = createNavigation(browser);
    nav.setView("selectedTab", "Saved", true);
    nav.setView("showSettings", true);
    assert.equal(
        browser.history.state.profileView.showSettings,
        true
    );
    nav.back();
    assert.equal(
        browser.history.state.profileView.showSettings,
        undefined
    );
    assert.equal(
        browser.history.state.profileView.selectedTab,
        "Saved"
    );
});

test("returning from Explore restores the calendar date and filter without adding date-selection history", () => {
    const browser = fakeBrowser("#home");
    const nav = createNavigation(browser);
    browser.visit("#calendar");
    nav.replaceRoute("calendar?date=2027-03-14&filter=events");
    browser.visit("#explore/post-42?from=calendar");
    nav.back();
    assert.equal(browser.location.hash, "#calendar?date=2027-03-14&filter=events");
    browser.history.forward();
    nav.back();
    assert.equal(browser.location.hash, "#calendar?date=2027-03-14&filter=events");
    nav.back();
    assert.equal(browser.location.hash, "#home");
});
