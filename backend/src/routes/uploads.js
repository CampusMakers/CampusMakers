import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import config from "../config.js";
import { one } from "../db/pool.js";
import {
    badRequest,
    forbidden,
    notFound
} from "../lib/httpError.js";
import {
    isCurrentProfilePhoto,
    isProfilePhotoPath,
    profilePhotoKey,
    profilePhotoUrl
} from "../lib/profilePhotos.js";
import {
    deleteObject,
    getObject,
    hasPublicUrl,
    putObject
} from "../lib/storage.js";
import {
    requireAuth,
    requireSeller
} from "../middleware/session.js";
import {
    isListingPhotoPath,
    listingPhotoKey,
    listingPhotoUrl
} from "../lib/listingPhotos.js";

const router = Router();

// Capacitor loads the UI from capacitor://localhost or https://localhost.
// Its media elements need to embed approved files from the HTTPS API origin.
// The individual GET routes below still enforce media visibility.
router.use((req, res, next) => {
    if (req.method === "GET") {
        res.set("Cross-Origin-Resource-Policy", "cross-origin");
    }
    next();
});

const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "heic",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm"
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.uploads.maxBytes, files: 1 },
    fileFilter: (req, file, done) => {
        if (extensions[file.mimetype]) return done(null, true);
        return done(
            badRequest(`Unsupported file type ${file.mimetype}`)
        );
    }
});

// Public avatar display, but only for the picture currently saved on that profile.
// Other objects in the private R2 bucket are never exposed by this endpoint.
router.get(
    "/profile-photos/:ownerId/:fileName",
    async (req, res) => {
        const { ownerId, fileName } = req.params;
        if (!isProfilePhotoPath(ownerId, fileName))
            throw notFound("Profile photo not found");

        const profile = await one(
            "select image from users where id = $1",
            [ownerId]
        );
        if (
            !isCurrentProfilePhoto(
                profile?.image,
                config.auth.url,
                ownerId,
                fileName
            )
        ) {
            throw notFound("Profile photo not found");
        }

        const bytes = await getObject(
            profilePhotoKey(ownerId, fileName)
        );
        const type = fileName.toLowerCase().endsWith(".png")
            ? "image/png"
            : fileName.toLowerCase().endsWith(".webp")
              ? "image/webp"
              : "image/jpeg";
        res.set("Content-Type", type);
        res.set("Cache-Control", "public, max-age=60");
        res.set("X-Content-Type-Options", "nosniff");
        res.send(Buffer.from(bytes));
    }
);

/**
 * Serve private R2 listing photos.
 * Owners can preview their uploads; buyers can view photos
 * attached to active listings from active stores.
 */
router.get(
    "/listing-photos/:ownerId/:fileName",
    async (req, res) => {
        const { ownerId, fileName } = req.params;

        if (!isListingPhotoPath(ownerId, fileName)) {
            throw notFound("Listing photo not found");
        }

        const url = listingPhotoUrl(
            config.auth.url,
            ownerId,
            fileName
        );

        const isOwner =
            req.user?.id === ownerId ||
            req.user?.role === "admin";

        if (!isOwner) {
            // Never expose an unlisted photo to other users.
            const visible = await one(
                `select 1
                 from listing_images i
                 join listings l on l.id = i.listing_id
                 join stores s on s.id = l.store_id
                 where (i.url = $1 or right(i.url, length($3)) = $3)
                   and s.owner_id = $2
                   and l.moderation_status = 'approved'
                   and l.inactive_since is null
                   and s.inactive_since is null
                 limit 1`,
                [url, ownerId, `/api/uploads/listing-photos/${ownerId}/${fileName}`]
            );

            if (!visible) {
                throw notFound("Listing photo not found");
            }
        }

        const bytes = await getObject(
            listingPhotoKey(ownerId, fileName)
        );

        const type = fileName.toLowerCase().endsWith(".mp4")
            ? "video/mp4"
            : fileName.toLowerCase().endsWith(".mov")
              ? "video/quicktime"
              : fileName.toLowerCase().endsWith(".webm")
                ? "video/webm"
                : fileName.toLowerCase().endsWith(".heic")
                  ? "image/heic"
                  : fileName.toLowerCase().endsWith(".png")
            ? "image/png"
            : fileName.toLowerCase().endsWith(".webp")
              ? "image/webp"
              : "image/jpeg";

        res.set("Content-Type", type);
        res.set("X-Content-Type-Options", "nosniff");
        res.set(
            "Cache-Control",
            isOwner ? "private, no-store" : "public, max-age=60"
        );

        res.send(Buffer.from(bytes));
    }
);

// Private post media is visible only after approval, or to its owner/admin.
router.get(
    "/post-media/:ownerId/:fileName",
    async (req, res) => {
        const { ownerId, fileName } = req.params;
        if (
            !/^[a-zA-Z0-9_-]+$/.test(ownerId) ||
            !/^[a-f0-9-]+\.(jpg|png|webp|gif|heic|mp4|mov|webm)$/.test(
                fileName
            )
        )
            throw notFound("Media not found");
        const url = `${config.auth.url.replace(/\/$/, "")}/api/uploads/post-media/${ownerId}/${fileName}`;
        const visible =
            req.user?.id === ownerId ||
            req.user?.role === "admin" ||
            (req.user?.id &&
                (await one(
                    `select 1 from posts
                     where author_id=$1
                       and metadata->'collaborator_profiles' @> $2::jsonb
                       and ((media_url=$3 or right(media_url, length($4)) = $4) or exists (
                           select 1 from jsonb_array_elements(
                               case when jsonb_typeof(metadata->'media')='array'
                                   then metadata->'media' else '[]'::jsonb end
                           ) item where item->>'url'=$3 or right(item->>'url', length($4)) = $4
                       ))`,
                    [ownerId, JSON.stringify([{ id: req.user.id }]), url, `/api/uploads/post-media/${ownerId}/${fileName}`]
                ))) ||
            (await one(
                `select 1 from posts
                 where author_id=$1 and moderation_status='approved'
                 and ((media_url=$2 or right(media_url, length($3)) = $3) or exists (
                    select 1 from jsonb_array_elements(
                        case when jsonb_typeof(metadata->'media')='array'
                            then metadata->'media' else '[]'::jsonb end
                    ) item where item->>'url'=$2 or right(item->>'url', length($3)) = $3
                 ))`,
                [ownerId, url, `/api/uploads/post-media/${ownerId}/${fileName}`]
            ));
        if (!visible) throw notFound("Media not found");
        const bytes = await getObject(`${ownerId}/${fileName}`);
        const type = Object.entries(extensions).find(
            ([, ext]) => fileName.endsWith(`.${ext}`)
        )?.[0];
        res.set(
            "Content-Type",
            type || "application/octet-stream"
        );
        res.set("Cache-Control", "private, no-store");
        res.set("X-Content-Type-Options", "nosniff");
        res.send(Buffer.from(bytes));
    }
);

router.use(requireAuth);

/**
 * Upload listing photos to R2.
 * Only verified sellers can use this endpoint.
 */
router.post(
    "/listing-photos",
    requireSeller,
    upload.single("file"),
    async (req, res) => {
        if (!req.file) {
            throw badRequest("Select a listing photo.");
        }

        const allowedTypes = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp",
            "image/heic": "heic",
            "video/mp4": "mp4",
            "video/quicktime": "mov",
            "video/webm": "webm"
        };

        const extension = allowedTypes[req.file.mimetype];

        if (!extension) {
            throw badRequest(
                "Listing media must be JPG, PNG, WebP, HEIC, MP4, MOV, or WebM."
            );
        }

        if (req.file.size > 10 * 1024 * 1024) {
            throw badRequest(
                "Listing photos and videos must be 10 MB or smaller."
            );
        }

        const fileName = `${randomUUID()}.${extension}`;
        const key = listingPhotoKey(req.user.id, fileName);

        // With R2_PUBLIC_URL set, photos are served straight from the R2
        // bucket's public domain. Otherwise fall back to the backend proxy.
        const url =
            (await putObject(
                key,
                req.file.buffer,
                req.file.mimetype,
                { publicUrl: hasPublicUrl() }
            )) ??
            listingPhotoUrl(config.auth.url, req.user.id, fileName);

        res.status(201).json({
            data: {
                key,
                url,
                contentType: req.file.mimetype,
                size: req.file.size
            }
        });
    }
);

router.post("/", upload.single("file"), async (req, res) => {
    if (!req.file)
        throw badRequest(
            'Attach a file in the "file" form field'
        );
    const kind = req.query.kind;
    if (kind !== undefined && kind !== "profile")
        throw badRequest("Unsupported upload kind");

    const profileUpload = kind === "profile";
    if (
        profileUpload &&
        !["image/jpeg", "image/png", "image/webp"].includes(
            req.file.mimetype
        )
    ) {
        throw badRequest(
            "Profile pictures must be JPEG, PNG or WebP images"
        );
    }

    const fileName = `${randomUUID()}.${extensions[req.file.mimetype]}`;
    const key = profileUpload
        ? profilePhotoKey(req.user.id, fileName)
        : `${req.user.id}/${fileName}`;
    // Profile pictures use the public R2 URL when one is configured. Post
    // media stays behind the backend so pending posts remain private until
    // a moderator approves them.
    const publicUrl = await putObject(
        key,
        req.file.buffer,
        req.file.mimetype,
        { publicUrl: profileUpload && hasPublicUrl() }
    );
    const url =
        publicUrl ??
        (profileUpload
            ? profilePhotoUrl(config.auth.url, req.user.id, fileName)
            : `${config.auth.url.replace(/\/$/, "")}/api/uploads/post-media/${req.user.id}/${fileName}`);

    res.status(201).json({
        data: {
            key,
            url,
            contentType: req.file.mimetype,
            size: req.file.size
        }
    });
});

router.delete("/{*key}", async (req, res) => {
    const key = [req.params.key ?? []].flat().join("/");
    if (!key) throw badRequest("Provide the file key");
    if (
        !key.startsWith(`${req.user.id}/`) ||
        key.includes("..")
    ) {
        throw forbidden("You can only delete your own files");
    }
    await deleteObject(key);
    res.status(204).end();
});

export default router;
