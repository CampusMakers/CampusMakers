import { test } from "node:test";
import assert from "node:assert/strict";
import { submitMessageOnEnter } from "./messageComposer.js";
function press(overrides = {}) {
    let submitted = 0,
        prevented = false;
    submitMessageOnEnter({
        key: "Enter",
        shiftKey: false,
        preventDefault: () => {
            prevented = true;
        },
        currentTarget: {
            form: { requestSubmit: () => submitted++ }
        },
        ...overrides
    });
    return { submitted, prevented };
}
test("Enter submits once and suppresses a new line; Shift+Enter keeps the new line", () => {
    assert.deepEqual(press(), {
        submitted: 1,
        prevented: true
    });
    assert.deepEqual(press({ shiftKey: true }), {
        submitted: 0,
        prevented: false
    });
    assert.equal(press({ repeat: true }).submitted, 0);
});
test("IME composition and ordinary typing never send messages", () => {
    for (const overrides of [
        { nativeEvent: { isComposing: true } },
        { keyCode: 229 },
        { key: "a" }
    ])
        assert.deepEqual(press(overrides), {
            submitted: 0,
            prevented: false
        });
});
