import test from "node:test";
import assert from "node:assert/strict";
import { requestLogin, confirmLoginRequest, cancelLoginRequest, finishLogin } from "./loginFlow.js";
const saved = new Map();
globalThis.sessionStorage = {
    getItem: (key) => saved.get(key) || null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key)
};
globalThis.window = {
    location: { hash: "#home" },
    dispatchEvent: () => true
};
test("declining login stays on the originating page", () => {
    window.location.hash = "#explore/post-4";
    requestLogin("comment", true);
    cancelLoginRequest();
    assert.equal(window.location.hash, "#explore/post-4");
});
test("canceling login returns to the exact originating route", () => {
    window.location.hash = "#explore/listing-2?from=home";
    requestLogin("rate", true);
    confirmLoginRequest();
    assert.equal(window.location.hash, "login");
    finishLogin(true);
    assert.equal(
        window.location.hash,
        "#explore/listing-2?from=home"
    );
});
test("contextual login returns to the item but ordinary login opens profile", () => {
    window.location.hash = "#explore/post-3";
    requestLogin("comment", true);
    confirmLoginRequest();
    finishLogin();
    assert.equal(window.location.hash, "#explore/post-3");
    requestLogin("like");
    confirmLoginRequest();
    finishLogin();
    assert.equal(window.location.hash, "#profile");
});
