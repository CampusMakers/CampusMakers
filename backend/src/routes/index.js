<<<<<<< HEAD
import appointments from "./appointments.js";
=======
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
import savedPosts from "./savedPosts.js";
import listingActivity from "./listingActivity.js";
import admin from "./admin.js";
import { Router } from "express";
import availability from "./availability.js";
import campuses from "./campuses.js";
import categories from "./categories.js";
import conversations from "./conversations.js";
import eventRsvps from "./eventRsvps.js";
import events from "./events.js";
import eventVendors from "./eventVendors.js";
import feed from "./feed.js";
import follows from "./follows.js";
import health from "./health.js";
import listingImages from "./listingImages.js";
import listings from "./listings.js";
import locations from "./locations.js";
import messages from "./messages.js";
import orderFulfillment from "./orderFulfillment.js";
import orders from "./orders.js";
import postComments from "./postComments.js";
import postLikes from "./postLikes.js";
import posts from "./posts.js";
import reviews from "./reviews.js";
import savedListings from "./savedListings.js";
import stores from "./stores.js";
import tags from "./tags.js";
import uploads from "./uploads.js";
import users from "./users.js";

const router = Router();
router.use("/admin", admin);
router.use("/appointments", appointments);

router.use("/health", health);
router.use("/users", users);
router.use("/follows", follows);
router.use("/campuses", campuses);
router.use("/locations", locations);
router.use("/stores/:storeId/availability", availability);
router.use("/stores", stores);
router.use("/categories", categories);
router.use("/listings/:listingId/images", listingImages);
router.use("/listings/:listingId/activity", listingActivity);
router.use("/listings", listings);
router.use("/saved-listings", savedListings);
router.use("/saved-posts", savedPosts);
router.use("/uploads", uploads);
router.use("/orders", orderFulfillment);
router.use("/orders", orders);
router.use("/reviews", reviews);
router.use("/messages", messages);
router.use("/conversations", conversations);
router.use("/posts/:postId/like", postLikes);
router.use("/posts/:postId/comments", postComments);
router.use("/posts", posts);
router.use("/tags", tags);
router.use("/events/:eventId/rsvps", eventRsvps);
router.use("/events/:eventId/vendors", eventVendors);
router.use("/events", events);
router.use("/feed", feed);

export default router;
