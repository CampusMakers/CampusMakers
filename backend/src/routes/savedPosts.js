import { Router } from "express";
import { many, one } from "../db/pool.js";
import { requireAuth } from "../middleware/session.js";
import validate from "../middleware/validate.js";
import { idParam } from "../lib/schemas.js";
import { notFound } from "../lib/httpError.js";
import { postSelect } from "../lib/selects.js";
import { Params } from "../lib/sql.js";
const router = Router();
router.use(requireAuth);
router.get("/", async (req, res) => {
    const params = new Params();
    const select = postSelect(params, req.user.id);
    res.json({
        data: await many(
            `${select} join saved_posts saved on saved.post_id=po.id and saved.user_id=${params.add(req.user.id)} where po.moderation_status='approved' order by saved.created_at desc`,
            params.values
        )
    });
});
router.put(
    "/:id",
    validate({ params: idParam }),
    async (req, res) => {
        if (
            !(await one(
                "select id from posts where id=$1 and moderation_status='approved'",
                [req.data.params.id]
            ))
        )
            throw notFound("Post not found");
        await one(
            "insert into saved_posts(user_id,post_id) values ($1,$2) on conflict do nothing",
            [req.user.id, req.data.params.id]
        );
        res.status(204).end();
    }
);
router.delete(
    "/:id",
    validate({ params: idParam }),
    async (req, res) => {
        await one(
            "delete from saved_posts where user_id=$1 and post_id=$2",
            [req.user.id, req.data.params.id]
        );
        res.status(204).end();
    }
);
export default router;
