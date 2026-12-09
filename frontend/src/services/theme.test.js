import { test } from "node:test";
import assert from "node:assert/strict";
import { getTheme, initializeTheme, setTheme } from "./theme.js";

test("light is the default and a saved dark choice persists", () => {
    const originalStorage = globalThis.localStorage;
    const originalDocument = globalThis.document;
    const originalWindow = globalThis.window;
    const saved = new Map();
    const meta = { setAttribute(name, value) { this[name] = value; } };
    globalThis.localStorage = {
        getItem(key) { return saved.get(key) ?? null; },
        setItem(key, value) { saved.set(key, value); }
    };
    globalThis.document = {
        documentElement: { dataset: {}, style: {} },
        querySelector() { return meta; }
    };
    globalThis.window = { dispatchEvent() {} };
    try {
        assert.equal(getTheme(), "light");
        initializeTheme();
        assert.equal(document.documentElement.dataset.theme, "light");
        assert.equal(meta.content, "#fff8e3");
        setTheme("dark");
        assert.equal(getTheme(), "dark");
        assert.equal(document.documentElement.dataset.theme, "dark");
        assert.equal(meta.content, "#240a03");
        setTheme("light");
        assert.equal(getTheme(), "light");
    } finally {
        globalThis.localStorage = originalStorage;
        globalThis.document = originalDocument;
        globalThis.window = originalWindow;
    }
});
