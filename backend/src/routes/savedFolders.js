import { Router } from "express";
import { z } from "zod";
import { many, one } from "../db/pool.js";
import { requireAuth } from "../middleware/session.js";
import validate from "../middleware/validate.js";
import { id, idParam } from "../lib/schemas.js";
import { notFound } from "../lib/httpError.js";
const router = Router();
router.use(requireAuth);
router.get("/", async (req, res) => {
    const rows = await many(
        `select f.id, f.name,
        coalesce((select json_agg(json_build_object('id',p.post_id,'kind','posts')) from saved_folder_posts p where p.folder_id=f.id and p.user_id=$1), '[]'::json) as posts,
        coalesce((select json_agg(json_build_object('id',l.listing_id,'kind','listings')) from saved_folder_listings l where l.folder_id=f.id and l.user_id=$1), '[]'::json) as listings
        from saved_folders f where f.user_id=$1 order by f.created_at, f.id`,
        [req.user.id]
    );
    res.json({
        data: rows.map(({ posts, listings, ...folder }) => ({
            ...folder,
            items: [...posts, ...listings]
        }))
    });
});
router.post(
    "/",
    validate({
        body: z.object({
            name: z.string().trim().min(1).max(60)
        })
    }),
    async (req, res) => {
        const row = await one(
            "insert into saved_folders(user_id,name) values ($1,$2) returning id,name",
            [req.user.id, req.data.body.name]
        );
        res.status(201).json({ data: { ...row, items: [] } });
    }
);
router.delete(
    "/:id",
    validate({ params: idParam }),
    async (req, res) => {
        const row = await one(
            "delete from saved_folders where id=$1 and user_id=$2 returning id",
            [req.data.params.id, req.user.id]
        );
        if (!row) throw notFound("Folder not found");
        res.status(204).end();
    }
);
const itemSchema = {
    params: idParam,
    body: z.object({
        kind: z.enum(["posts", "listings"]),
        itemId: id
    })
};
router.put(
    "/:id/items",
    validate(itemSchema),
    async (req, res) => {
        const { kind, itemId } = req.data.body;
        const column =
            kind === "posts" ? "post_id" : "listing_id";
        // Both the folder and saved item must belong to the authenticated account.
        const row = await one(
            `insert into saved_folder_${kind}(folder_id,user_id,${column})
        select f.id,f.user_id,s.${column} from saved_folders f join saved_${kind} s on s.user_id=f.user_id and s.${column}=$3
        where f.id=$1 and f.user_id=$2
        on conflict (folder_id,${column}) do update set ${column}=excluded.${column} returning folder_id`,
            [req.data.params.id, req.user.id, itemId]
        );
        if (!row)
            throw notFound("Folder or saved item not found");
        res.status(204).end();
    }
);
router.delete(
    "/:id/items",
    validate(itemSchema),
    async (req, res) => {
        const { kind, itemId } = req.data.body;
        const column =
            kind === "posts" ? "post_id" : "listing_id";
        await one(
            `delete from saved_folder_${kind} where folder_id=$1 and user_id=$2 and ${column}=$3 returning folder_id`,
            [req.data.params.id, req.user.id, itemId]
        );
        res.status(204).end();
    }
);
export default router;
