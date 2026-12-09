import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaUrl } from "./mediaUrl.js";

test("old local upload links use the deployed API on mobile", () => {
    const origin = "https://api.example.com";
    assert.equal(
        mediaUrl("http://localhost:8787/api/uploads/post-media/u/abc.jpg", origin),
        `${origin}/api/uploads/post-media/u/abc.jpg`
    );
    assert.equal(
        mediaUrl("http://127.0.0.1:8787/api/uploads/listing-photos/u/abc.mov", origin),
        `${origin}/api/uploads/listing-photos/u/abc.mov`
    );
    assert.equal(mediaUrl("https://media.example.com/photo.jpg", origin), "https://media.example.com/photo.jpg");
});
