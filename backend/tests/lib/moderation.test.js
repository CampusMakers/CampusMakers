import { test } from "node:test";
import assert from "node:assert/strict";
import {
    reviewContent,
    rejectionReasonSchema
} from "../../src/lib/moderation.js";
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
test("one admin approves initial content", async () => {
    const db = database();
    assert.equal((await approve(db, "a")).status, "approved");
});
test("reevaluation needs two distinct admins; duplicate votes do not count", async () => {
    const db = database();
    db.item.rejection_count = 1;
    assert.equal((await approve(db, "a")).status, "pending");
    assert.equal((await approve(db, "a")).approvalCount, 1);
    assert.equal((await approve(db, "b")).status, "approved");
});
test("new review round does not reuse old votes", async () => {
    const db = database();
    db.item.rejection_count = 1;
    await approve(db, "a");
    db.item.review_round++;
    assert.equal((await approve(db, "b")).status, "pending");
});
test("rejection records creator feedback and closes the current round", async () => {
    const db = database();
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

test("a second rejection permanently closes review", async () => {
    const db = database();
    db.item.rejection_count = 1;
    await reviewContent(db, {
        kind: "posts",
        id: 1,
        adminId: "a",
        status: "rejected",
        reason: "Privacy",
        description: "The address is still visible."
    });
    assert.equal(db.item.rejection_count, 2);
    await assert.rejects(approve(db, "b"), { status: 409 });
});

test("multiple rejection reasons are validated and preserved in seller feedback", async () => {
    const db = database();
    const reason = rejectionReasonSchema.parse([
        "Privacy",
        "Safety concerns",
        "Privacy"
    ]);
    await reviewContent(db, {
        kind: "posts",
        id: 1,
        adminId: "a",
        status: "rejected",
        reason,
        description:
            "Remove personal information and unsafe instructions."
    });
    assert.equal(db.item.reason, "Privacy; Safety concerns");
    assert.equal(db.item.rejection_count, 1);
});
test("rejection reasons reject empty or unknown selections and accept old single reasons", () => {
    assert.equal(
        rejectionReasonSchema.safeParse([]).success,
        false
    );
    assert.equal(
        rejectionReasonSchema.safeParse(["Unknown"]).success,
        false
    );
    assert.equal(
        rejectionReasonSchema.parse("Privacy"),
        "Privacy"
    );
});

for (const kind of ["posts", "listings", "events"]) {
    test(`${kind} stays pending until an admin reviews it`, async () => {
        const db = database();
        assert.equal(db.item.moderation_status, "pending");
        const result = await reviewContent(db, {
            kind, id: 1, adminId: "admin", status: "approved"
        });
        assert.equal(result.status, "approved");
        assert.equal(db.item.moderation_status, "approved");
    });
}

test("pending events can be reviewed when no submitted post is awaiting review", async () => {
    const db = database();
    const query = db.query.bind(db);
    db.query = async (sql, args) => {
        if (sql.startsWith("select id from posts")) {
            assert.match(sql, /moderation_status='pending'/);
            assert.match(sql, /is_draft/);
            return { rows: [] };
        }
        return query(sql, args);
    };
    assert.equal((await reviewContent(db, {
        kind: "events", id: 1, adminId: "admin", status: "approved"
    })).status, "approved");
});
