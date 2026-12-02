import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewContent } from "../../src/lib/moderation.js";
function database() {
    const item = {
        moderation_status: "pending",
        review_round: 1,
        rejection_count: 0
    };
    const votes = new Set();
    return {
        item,
        votes,
        async query(sql, args) {
            if (sql.startsWith("select *"))
                return { rows: [{ ...item }] };
            if (sql.startsWith("insert into moderation_votes"))
                votes.add(`${args[2]}:${args[3]}`);
            if (sql.startsWith("select count"))
                return {
                    rows: [
                        {
                            count: [...votes].filter((v) =>
                                v.startsWith(`${args[2]}:`)
                            ).length
                        }
                    ]
                };
            if (sql.includes("moderation_status='rejected'")) {
                item.moderation_status = "rejected";
                item.rejection_count++;
                item.reason = args[1];
                item.description = args[2];
            } else if (sql.startsWith("update"))
                item.moderation_status = args[1];
            return { rows: [] };
        }
    };
}
const approve = (db, adminId) =>
    reviewContent(db, {
        kind: "posts",
        id: 1,
        adminId,
        status: "approved"
    });
test("one admin cannot approve their own vote twice; two distinct admins publish", async () => {
    const db = database();
    assert.equal((await approve(db, "a")).status, "pending");
    assert.equal((await approve(db, "a")).approvalCount, 1);
    assert.equal((await approve(db, "b")).status, "approved");
});
test("new review round does not reuse old votes", async () => {
    const db = database();
    await approve(db, "a");
    db.item.review_round++;
    assert.equal((await approve(db, "b")).status, "pending");
});
test("rejection records creator feedback and closes the current round", async () => {
    const db = database();
    await approve(db, "a");
    await reviewContent(db, {
        kind: "posts",
        id: 1,
        adminId: "b",
        status: "rejected",
        reason: "Privacy",
        description: "Remove the personal address."
    });
    assert.equal(db.item.rejection_count, 1);
    assert.equal(db.item.reason, "Privacy");
    assert.equal(
        db.item.description,
        "Remove the personal address."
    );
    await assert.rejects(approve(db, "c"), { status: 409 });
});
