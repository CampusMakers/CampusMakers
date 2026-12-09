import ActionIcon from "../components/ActionIcon";
import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";
import "./Settings.css";
import { getTheme, setTheme } from "../services/theme";
import { signOut } from "../services/authApi";
import { api } from "../services/api";
import { mediaUrl } from "../services/mediaUrl";
import { getSellerReviews } from "../services/sellerApi";
import {
    getMyComments,
    deleteMyComment,
    getSellerComments,
    replyToSellerComment,
    deleteSellerComment,
    getMyRatings,
    updateMyRating,
    getMyLikedPosts,
    getFollowedTags,
    followTag,
    unfollowTag as unfollowTagApi,
    searchAvailableTags,
    submitProblemReport,
    submitContactMessage
} from "../services/settingsApi";

const sections = [
    {
        id: "account",
        title: "Account Information",
        description:
            "View your profile and school information.",
        icon: "user"
    },
    {
        id: "activities",
        title: "Manage Activities",
        description:
            "Manage comments, replies, ratings, and liked posts.",
        icon: "list"
    },
    {
        id: "tags",
        title: "Following Tags",
        description: "Manage the topics you follow.",
        icon: "tag"
    },
    {
        id: "report",
        title: "Report a Problem",
        description:
            "Report a product, user, or technical issue.",
        icon: "flag"
    },
    {
        id: "about",
        title: "About Us",
        description: "Learn more about Campus Makers.",
        icon: "info"
    },
    {
        id: "contact",
        title: "Contact Us",
        description: "Get help or send feedback.",
        icon: "message"
    },
    {
        id: "logout",
        title: "Log Out",
        description: "Sign out of your account.",
        icon: "logout"
    },
    {
        id: "delete",
        title: "Delete Account",
        description: "Manage account deletion.",
        icon: "close"
    }
];

function Settings({ onBack, profile, email, user }) {
    const viewerId = user?.id;

    // Start on the Settings menu instead of opening a section.
    const [activeSection, setActiveSection] = useState(null);
    const [theme, setSelectedTheme] = useState(getTheme);
    const [activityTab, setActivityTab] = useState("comments");

    // Comments saved in PostgreSQL for the signed-in account.
    const [realComments, setRealComments] = useState([]);
    const [realCommentsTotal, setRealCommentsTotal] =
        useState(0);
    const [realCommentsLoading, setRealCommentsLoading] =
        useState(false);
    const [realCommentsError, setRealCommentsError] =
        useState("");
    const [realCommentsReload, setRealCommentsReload] =
        useState(0);
    const [deletingCommentId, setDeletingCommentId] =
        useState(null);
    const realCommentsPageRequest = useRef(null);

    // Real comments on posts owned by the signed-in seller.
    const [realSellerComments, setRealSellerComments] =
        useState([]);
    const [
        realSellerCommentsTotal,
        setRealSellerCommentsTotal
    ] = useState(0);
    const [
        realSellerCommentsLoading,
        setRealSellerCommentsLoading
    ] = useState(false);
    const [
        realSellerCommentsError,
        setRealSellerCommentsError
    ] = useState("");
    const [
        realSellerCommentsReload,
        setRealSellerCommentsReload
    ] = useState(0);
    // Track pagination requests so they can be cancelled safely.
    const sellerCommentsPageRequest = useRef(null);
    // Ratings saved in PostgreSQL by the signed-in user.
    const [realRatings, setRealRatings] = useState([]);
    const [realRatingsTotal, setRealRatingsTotal] = useState(0);
    const [realRatingsLoading, setRealRatingsLoading] =
        useState(false);
    const [realRatingsError, setRealRatingsError] =
        useState("");
    const [realRatingsReload, setRealRatingsReload] =
        useState(0);
    // Track rating pagination requests for safe cancellation.
    const ratingsPageRequest = useRef(null);
    // Track rating updates to prevent duplicate requests.
    const [ratingBusyId, setRatingBusyId] = useState(null);
    // Approved posts and listings liked by the signed-in account.
    const [likedPosts, setLikedPosts] = useState([]);
    const [likedPostsTotal, setLikedPostsTotal] = useState(0);
    const [likedPostsLoading, setLikedPostsLoading] =
        useState(false);
    const [likedPostsError, setLikedPostsError] = useState("");
    const [likedPostsReload, setLikedPostsReload] = useState(0);
    const likedPostsPageRequest = useRef(null);
    const [followedTags, setFollowedTags] = useState([]);

    // Real customer reviews for the signed-in seller's store.
    const sellerStoreId = user?.store?.id;

    const [sellerReviews, setSellerReviews] = useState([]);
    const [sellerReviewsTotal, setSellerReviewsTotal] =
        useState(0);
    const [sellerReviewsLoading, setSellerReviewsLoading] =
        useState(false);
    const [sellerReviewsError, setSellerReviewsError] =
        useState("");
    const [sellerReviewsReload, setSellerReviewsReload] =
        useState(0);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [actionError, setActionError] = useState("");
    const [feedback, setFeedback] = useState("");

    const [replyDrafts, setReplyDrafts] = useState({});
    const [newTag, setNewTag] = useState("");
    // Suggestions returned from the real tags table.
    const [tagSuggestions, setTagSuggestions] = useState([]);
    const [tagSearchLoading, setTagSearchLoading] =
        useState(false);
    const [tagSearchError, setTagSearchError] = useState("");

    const [reportType, setReportType] = useState("product");
    const [reportSubject, setReportSubject] = useState("");
    const [reportDescription, setReportDescription] =
        useState("");
    // Track report submission and feedback.
    const [reportSubmitting, setReportSubmitting] =
        useState(false);
    const [reportSuccess, setReportSuccess] = useState("");
    const [reportError, setReportError] = useState("");
    // Submit a problem report to the backend.
    const handleReportSubmit = async (event) => {
        event.preventDefault();
        if (reportSubmitting) return;

        setReportError("");
        setReportSuccess("");
        setReportSubmitting(true);

        try {
            await submitProblemReport({
                type: reportType,
                subject: reportSubject.trim(),
                description: reportDescription.trim()
            });

            setReportSubject("");
            setReportDescription("");
            setReportSuccess(
                "Your report was submitted successfully."
            );
        } catch (error) {
            setReportError(
                error.message || "Unable to submit your report."
            );
        } finally {
            setReportSubmitting(false);
        }
    };
    // Contact Us messages are stored in the admin support inbox.
    const [contactTopic, setContactTopic] =
        useState("question");
    const [contactSubject, setContactSubject] = useState("");
    const [contactMessage, setContactMessage] = useState("");
    const [contactSending, setContactSending] = useState(false);
    const [contactSuccess, setContactSuccess] = useState("");
    const [contactError, setContactError] = useState("");

    const handleContactSubmit = async (event) => {
        event.preventDefault();
        if (contactSending) return;

        setContactError("");
        setContactSuccess("");
        setContactSending(true);

        try {
            await submitContactMessage({
                topic: contactTopic,
                subject: contactSubject.trim(),
                message: contactMessage.trim()
            });
            setContactSubject("");
            setContactMessage("");
            setContactSuccess(
                "Your message was submitted to Campus Makers support."
            );
        } catch (error) {
            setContactError(
                error.message || "Unable to send your message."
            );
        } finally {
            setContactSending(false);
        }
    };

    const [logoutError, setLogoutError] = useState("");
    const [logoutBusy, setLogoutBusy] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState("");
    const [deleteBusy, setDeleteBusy] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    // Load real reviews only when the seller opens Seller Comments.
    useEffect(() => {
        if (
            activeSection !== "activities" ||
            activityTab !== "seller"
        ) {
            return;
        }

        const controller = new AbortController();
        let active = true;

        setSellerReviews([]);
        setSellerReviewsTotal(0);
        setSellerReviewsError("");
        setSellerReviewsLoading(Boolean(sellerStoreId));

        if (!sellerStoreId) return;

        getSellerReviews(sellerStoreId, {
            limit: 20,
            offset: 0,
            signal: controller.signal
        })
            .then((result) => {
                if (!active) return;

                setSellerReviews(result.reviews);
                setSellerReviewsTotal(result.total ?? 0);
            })
            .catch((error) => {
                if (!active || error.name === "AbortError")
                    return;

                setSellerReviewsError(error.message);
            })
            .finally(() => {
                if (active) setSellerReviewsLoading(false);
            });

        return () => {
            active = false;
            controller.abort();
        };
    }, [
        activeSection,
        activityTab,
        sellerStoreId,
        sellerReviewsReload
    ]);

    // Load the next page of reviews without replacing existing ones.
    const loadMoreSellerReviews = async () => {
        if (
            !sellerStoreId ||
            sellerReviewsLoading ||
            sellerReviews.length >= sellerReviewsTotal
        ) {
            return;
        }

        setSellerReviewsLoading(true);
        setSellerReviewsError("");

        try {
            const result = await getSellerReviews(
                sellerStoreId,
                {
                    limit: 20,
                    offset: sellerReviews.length
                }
            );

            setSellerReviews((current) => [
                ...current,
                ...result.reviews
            ]);

            setSellerReviewsTotal(result.total ?? 0);
        } catch (error) {
            setSellerReviewsError(
                error.message || "Unable to load more reviews."
            );
        } finally {
            setSellerReviewsLoading(false);
        }
    };

    // Load the signed-in user's real comments when opening the tab.
    useEffect(() => {
        if (
            activeSection !== "activities" ||
            activityTab !== "comments"
        ) {
            return;
        }

        // Cancel any in-flight Load More request before refreshing.
        realCommentsPageRequest.current?.abort();
        realCommentsPageRequest.current = null;

        const controller = new AbortController();
        let active = true;

        setRealComments([]);
        setRealCommentsTotal(0);
        setRealCommentsError("");

        if (!viewerId) {
            setRealCommentsLoading(false);
            setRealCommentsError(
                "Sign in to view your comments."
            );
            return;
        }

        setRealCommentsLoading(true);

        getMyComments({
            limit: 20,
            offset: 0,
            signal: controller.signal
        })
            .then((result) => {
                if (!active) return;

                setRealComments(result.comments);
                setRealCommentsTotal(result.total);
            })
            .catch((error) => {
                if (!active || error.name === "AbortError")
                    return;
                setRealCommentsError(error.message);
            })
            .finally(() => {
                if (active) setRealCommentsLoading(false);
            });

        return () => {
            active = false;
            controller.abort();
            realCommentsPageRequest.current?.abort();
            realCommentsPageRequest.current = null;
        };
    }, [
        activeSection,
        activityTab,
        viewerId,
        realCommentsReload
    ]);

    // Fetch older account comments in batches of 20.
    async function loadMoreRealComments() {
        if (
            !viewerId ||
            realCommentsLoading ||
            realCommentsPageRequest.current ||
            realComments.length === 0 ||
            realComments.length >= realCommentsTotal
        ) {
            return;
        }

        const controller = new AbortController();
        realCommentsPageRequest.current = controller;
        setRealCommentsLoading(true);
        setRealCommentsError("");

        try {
            const result = await getMyComments({
                limit: 20,
                offset: realComments.length,
                signal: controller.signal
            });

            if (controller.signal.aborted) return;

            setRealComments((current) => [
                ...current,
                ...result.comments
            ]);
            setRealCommentsTotal(result.total);
        } catch (error) {
            if (
                controller.signal.aborted ||
                error.name === "AbortError"
            ) {
                return;
            }
            setRealCommentsError(
                error.message || "Unable to load more comments."
            );
        } finally {
            if (
                realCommentsPageRequest.current === controller
            ) {
                realCommentsPageRequest.current = null;
                if (!controller.signal.aborted) {
                    setRealCommentsLoading(false);
                }
            }
        }
    }

    // Load real comments when the Seller Comments tab opens.
    useEffect(() => {
        if (
            activeSection !== "activities" ||
            activityTab !== "seller"
        ) {
            return;
        }

        const controller = new AbortController();
        let active = true;

        setRealSellerComments([]);
        setRealSellerCommentsTotal(0);
        setRealSellerCommentsError("");
        setRealSellerCommentsLoading(true);

        getSellerComments({
            limit: 20,
            offset: 0,
            signal: controller.signal
        })
            .then((result) => {
                if (!active) return;

                setRealSellerComments(result.comments);
                setRealSellerCommentsTotal(result.total);
            })
            .catch((error) => {
                if (!active || error.name === "AbortError")
                    return;
                setRealSellerCommentsError(error.message);
            })
            .finally(() => {
                if (active) setRealSellerCommentsLoading(false);
            });

        return () => {
            active = false;
            controller.abort();

            // Cancel any unfinished Load More request.
            sellerCommentsPageRequest.current?.abort();
            sellerCommentsPageRequest.current = null;
        };
    }, [
        activeSection,
        activityTab,
        viewerId,
        realSellerCommentsReload
    ]);

    // Fetch the next 20 seller comments.
    async function loadMoreRealSellerComments() {
        if (
            !viewerId ||
            realSellerCommentsLoading ||
            sellerCommentsPageRequest.current ||
            realSellerComments.length >= realSellerCommentsTotal
        ) {
            return;
        }

        const controller = new AbortController();
        sellerCommentsPageRequest.current = controller;

        setRealSellerCommentsLoading(true);
        setRealSellerCommentsError("");

        try {
            const result = await getSellerComments({
                limit: 20,
                offset: realSellerComments.length,
                signal: controller.signal
            });

            if (controller.signal.aborted) return;

            setRealSellerComments((current) => [
                ...current,
                ...result.comments
            ]);

            setRealSellerCommentsTotal(result.total);
        } catch (error) {
            if (controller.signal.aborted) return;

            setRealSellerCommentsError(
                error.message || "Unable to load more comments."
            );
        } finally {
            if (
                sellerCommentsPageRequest.current === controller
            ) {
                sellerCommentsPageRequest.current = null;

                if (!controller.signal.aborted) {
                    setRealSellerCommentsLoading(false);
                }
            }
        }
    }
    // Load real product ratings when My Ratings opens.
    useEffect(() => {
        if (
            activeSection !== "activities" ||
            activityTab !== "ratings"
        ) {
            return;
        }

        const controller = new AbortController();
        let active = true;

        setRealRatings([]);
        setRealRatingsTotal(0);
        setRealRatingsError("");

        if (!viewerId) {
            setRealRatingsLoading(false);
            setRealRatingsError(
                "Sign in to view your ratings."
            );
            return;
        }

        setRealRatingsLoading(true);

        getMyRatings({
            limit: 20,
            offset: 0,
            signal: controller.signal
        })
            .then((result) => {
                if (!active) return;

                setRealRatings(result.ratings);
                setRealRatingsTotal(result.total);
            })
            .catch((error) => {
                if (!active || error.name === "AbortError")
                    return;

                setRealRatingsError(error.message);
            })
            .finally(() => {
                if (active) setRealRatingsLoading(false);
            });

        return () => {
            active = false;
            controller.abort();

            // Cancel pagination when leaving My Ratings.
            ratingsPageRequest.current?.abort();
            ratingsPageRequest.current = null;
        };
    }, [
        activeSection,
        activityTab,
        viewerId,
        realRatingsReload
    ]);

    // Save a changed star rating to PostgreSQL.
    async function saveRealRating(listingId, stars) {
        if (ratingBusyId !== null) return;

        setRatingBusyId(listingId);
        setRealRatingsError("");

        try {
            await updateMyRating(listingId, stars);

            setRealRatings((current) =>
                current.map((item) =>
                    item.listingId === listingId
                        ? { ...item, rating: stars }
                        : item
                )
            );
        } catch (error) {
            setRealRatingsError(
                error.message || "Unable to update your rating."
            );
        } finally {
            setRatingBusyId(null);
        }
    }

    // Fetch the next 20 ratings from PostgreSQL.
    async function loadMoreRealRatings() {
        if (
            !viewerId ||
            realRatingsLoading ||
            ratingsPageRequest.current ||
            realRatings.length === 0 ||
            realRatings.length >= realRatingsTotal
        ) {
            return;
        }

        const controller = new AbortController();
        ratingsPageRequest.current = controller;

        setRealRatingsLoading(true);
        setRealRatingsError("");

        try {
            const result = await getMyRatings({
                limit: 20,
                offset: realRatings.length,
                signal: controller.signal
            });

            if (controller.signal.aborted) return;

            setRealRatings((current) => [
                ...current,
                ...result.ratings
            ]);

            setRealRatingsTotal(result.total);
        } catch (error) {
            if (
                controller.signal.aborted ||
                error.name === "AbortError"
            ) {
                return;
            }

            setRealRatingsError(
                error.message || "Unable to load more ratings."
            );
        } finally {
            if (ratingsPageRequest.current === controller) {
                ratingsPageRequest.current = null;

                if (!controller.signal.aborted) {
                    setRealRatingsLoading(false);
                }
            }
        }
    }

    // Fetch liked community posts and listings when Liked Posts is open.
    useEffect(() => {
        if (
            activeSection !== "activities" ||
            activityTab !== "liked"
        ) {
            return;
        }

        likedPostsPageRequest.current?.abort();
        likedPostsPageRequest.current = null;

        const controller = new AbortController();
        let active = true;
        setLikedPosts([]);
        setLikedPostsTotal(0);
        setLikedPostsError("");

        if (!viewerId) {
            setLikedPostsLoading(false);
            setLikedPostsError(
                "Sign in to view your liked posts."
            );
            return;
        }

        setLikedPostsLoading(true);
        getMyLikedPosts({
            limit: 20,
            offset: 0,
            signal: controller.signal
        })
            .then((result) => {
                if (!active) return;
                setLikedPosts(result.posts);
                setLikedPostsTotal(result.total);
            })
            .catch((error) => {
                if (!active || controller.signal.aborted)
                    return;
                setLikedPostsError(
                    error.message ||
                        "Unable to load liked posts."
                );
            })
            .finally(() => {
                if (active) setLikedPostsLoading(false);
            });

        return () => {
            active = false;
            controller.abort();
            likedPostsPageRequest.current?.abort();
            likedPostsPageRequest.current = null;
        };
    }, [
        activeSection,
        activityTab,
        viewerId,
        likedPostsReload
    ]);

    // Fetch the next page without replacing existing liked posts.
    async function loadMoreLikedPosts() {
        if (
            !viewerId ||
            likedPostsLoading ||
            likedPostsPageRequest.current ||
            likedPosts.length === 0 ||
            likedPosts.length >= likedPostsTotal
        ) {
            return;
        }

        const controller = new AbortController();
        likedPostsPageRequest.current = controller;
        setLikedPostsLoading(true);
        setLikedPostsError("");

        try {
            const result = await getMyLikedPosts({
                limit: 20,
                offset: likedPosts.length,
                signal: controller.signal
            });
            if (controller.signal.aborted) return;
            setLikedPosts((current) => [
                ...current,
                ...result.posts
            ]);
            setLikedPostsTotal(result.total);
        } catch (error) {
            if (controller.signal.aborted) return;
            setLikedPostsError(
                error.message ||
                    "Unable to load more liked posts."
            );
        } finally {
            if (likedPostsPageRequest.current === controller) {
                likedPostsPageRequest.current = null;
                if (!controller.signal.aborted) {
                    setLikedPostsLoading(false);
                }
            }
        }
    }

    // Search for available tags when Following Tags is open.
    useEffect(() => {
        if (activeSection !== "tags") return;

        const controller = new AbortController();
        const query = newTag.trim().replace(/^#/, "").trim();

        setTagSearchLoading(true);
        setTagSearchError("");

        // Avoid requesting the API on every individual keystroke.
        const timeout = setTimeout(() => {
            searchAvailableTags(query, {
                signal: controller.signal
            })
                .then((tags) => {
                    if (!controller.signal.aborted) {
                        setTagSuggestions(tags);
                    }
                })
                .catch((error) => {
                    if (controller.signal.aborted) return;
                    setTagSearchError(error.message);
                    setTagSuggestions([]);
                })
                .finally(() => {
                    if (!controller.signal.aborted) {
                        setTagSearchLoading(false);
                    }
                });
        }, 250);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [activeSection, newTag]);

    // Load followed tags from the signed-in user's account.
    const refresh = useCallback(async () => {
        if (!viewerId) {
            setLoading(false);
            setFollowedTags([]);
            setLoadError(
                "Sign in to manage your followed tags."
            );
            return;
        }

        setLoading(true);
        setLoadError("");

        try {
            const tags = await getFollowedTags();

            // Each tag includes its real PostgreSQL ID and name.
            setFollowedTags(tags);
        } catch (error) {
            console.error(
                "Unable to load followed tags:",
                error
            );
            setFollowedTags([]);
            setLoadError(
                error.message || "Unable to load followed tags."
            );
        } finally {
            setLoading(false);
        }
    }, [viewerId]);

    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active) refresh();
        });
        return () => {
            active = false;
        };
    }, [refresh]);

    async function runMutation(action, successMessage) {
        if (busy) return false;

        setBusy(true);
        setActionError("");
        setFeedback("");

        try {
            const result = await action();

            if (result?.error) throw result.error;
            await refresh();
            setFeedback(successMessage);
            return true;
        } catch (error) {
            console.error("Settings action failed:", error);
            setActionError(
                error.message ||
                    "Something went wrong. Please try again."
            );
            return false;
        } finally {
            setBusy(false);
        }
    }

    // Delete an owned comment through the real backend.
    async function deleteRealComment(comment) {
        if (
            !window.confirm(
                "Delete this comment? Any replies to it may also be removed."
            )
        ) {
            return;
        }

        if (deletingCommentId !== null) return;

        setDeletingCommentId(`${comment.type}-${comment.id}`);
        setRealCommentsError("");

        try {
            await deleteMyComment(comment);
            // Reload from the database after a successful deletion.
            setRealCommentsReload((current) => current + 1);
        } catch (error) {
            setRealCommentsError(
                error.message ||
                    "Unable to delete your comment."
            );
        } finally {
            setDeletingCommentId(null);
        }
    }

    // Post a public reply using the real comments API.
    async function replyToRealSellerComment(comment) {
        const text = (replyDrafts[comment.id] || "").trim();

        if (!text || text.length > 1000 || busy) return;

        setBusy(true);
        setActionError("");
        setFeedback("");

        try {
            await replyToSellerComment(
                comment.postId,
                comment.id,
                text
            );

            setReplyDrafts((current) => ({
                ...current,
                [comment.id]: ""
            }));

            setRealSellerCommentsReload(
                (current) => current + 1
            );
            setFeedback("Your public reply was posted.");
        } catch (error) {
            setActionError(
                error.message || "Unable to post your reply."
            );
        } finally {
            setBusy(false);
        }
    }

    // Delete a comment using PostgreSQL.
    async function deleteRealSellerComment(comment) {
        if (busy) return;

        if (
            !window.confirm(
                "Delete this comment? Any replies may also be removed."
            )
        ) {
            return;
        }

        setBusy(true);
        setActionError("");
        setFeedback("");

        try {
            await deleteSellerComment(
                comment.postId,
                comment.id
            );

            setRealSellerCommentsReload(
                (current) => current + 1
            );
            setFeedback("Comment deleted.");
        } catch (error) {
            setActionError(
                error.message || "Unable to delete the comment."
            );
        } finally {
            setBusy(false);
        }
    }

    // Follow an existing tag using PostgreSQL.
    async function addTag(event) {
        event.preventDefault();

        const name = newTag.trim().replace(/^#/, "").trim();

        if (!name) return;

        const alreadyFollowing = followedTags.some(
            (tag) =>
                tag.name.toLowerCase() === name.toLowerCase()
        );

        if (alreadyFollowing) {
            setActionError(
                "You're already following this tag."
            );
            return;
        }

        const saved = await runMutation(
            () => followTag(name),
            `You are now following #${name}.`
        );

        if (saved) setNewTag("");
    }

    // Remove a tag follow from PostgreSQL.
    async function unfollowTag(tag) {
        await runMutation(
            () => unfollowTagApi(tag.id),
            `You unfollowed #${tag.name}.`
        );
    }

    async function logout() {
        setLogoutError("");
        setLogoutBusy(true);
        try {
            await signOut();
        } catch {
            // The local token is cleared either way, so this browser is signed out.
        } finally {
            setLogoutBusy(false);
        }
        window.location.hash = "login";
    }

    const accountUsername =
        profile?.username || user?.username || "";
    const deleteMatches =
        Boolean(accountUsername) &&
        deleteConfirm.trim().replace(/^@/, "").toLowerCase() ===
            accountUsername.toLowerCase();

    async function deleteAccount(event) {
        event.preventDefault();
        if (!deleteMatches || deleteBusy) return;
        setDeleteError("");
        setDeleteBusy(true);
        try {
            await api("/users/me", { method: "DELETE" });
        } catch (error) {
            setDeleteError(
                error.message ||
                    "Could not delete your account."
            );
            setDeleteBusy(false);
            return;
        }
        // Sessions are gone server-side; clear the local token too.
        try {
            await signOut();
        } catch {
            // Token is cleared in signOut's finally block.
        }
        window.location.hash = "login";
        window.location.reload();
    }

    const activityTabs = [
        { id: "comments", title: "My Comments" },
        { id: "seller", title: "Seller Comments" },
        { id: "ratings", title: "My Ratings" },
        { id: "liked", title: "Liked Posts" }
    ];

    return (
        <div className="settings-page">
            <button
                type="button"
                className="settings-back"
                onClick={() => {
                    if (activeSection === null) {
                        onBack();
                    } else {
                        setActiveSection(null);
                        setActionError("");
                        setFeedback("");
                    }
                }}>
                {activeSection === null
                    ? "← Back to Profile"
                    : "← Back to Settings"}
            </button>

            {activeSection === null && (
                <div className="settings-header">
                    <div className="settings-header-icon">
                        <ActionIcon name="settings" size={36} />
                    </div>
                    <h2>Settings</h2>
                    <p>
                        Manage your Campus Makers account and
                        preferences.
                    </p>
                </div>
            )}
            {activeSection === null && (
                <div className="settings-appearance">
                    <h3>Appearance</h3>
                    <div className="settings-theme-switch" role="group" aria-label="Appearance mode">
                        {["light", "dark"].map((mode) => (
                            <button type="button" key={mode} aria-pressed={theme === mode}
                                onClick={() => { setTheme(mode); setSelectedTheme(mode); }}>
                                {mode === "light" ? "Light Mode" : "Dark Mode"}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="settings-container">
                {activeSection === null && (
                    <nav
                        className="settings-menu"
                        aria-label="Settings sections">
                        {sections.map((section) => (
                            <button
                                key={section.id}
                                type="button"
                                className={`settings-menu-item ${
                                    activeSection === section.id
                                        ? "settings-menu-active"
                                        : ""
                                } ${
                                    section.id === "delete"
                                        ? "settings-menu-danger"
                                        : ""
                                }`}
                                aria-current={
                                    activeSection === section.id
                                        ? "page"
                                        : undefined
                                }
                                onClick={() => {
                                    setActiveSection(
                                        section.id
                                    );
                                    setActionError("");
                                    setFeedback("");
                                }}>
                                <span className="settings-menu-icon">
                                    <ActionIcon name={section.icon} />
                                </span>

                                <span className="settings-menu-text">
                                    <strong>
                                        {section.title}
                                    </strong>
                                    <small>
                                        {section.description}
                                    </small>
                                </span>

                                <span
                                    className="settings-menu-arrow"
                                    aria-hidden="true">
                                    ›
                                </span>
                            </button>
                        ))}
                    </nav>
                )}

                {activeSection !== null && (
                    <section className="settings-content">
                        {activeSection === "account" && (
                            <>
                                <h3>Account Information</h3>

                                <p className="settings-description">
                                    Your Campus Makers profile
                                    information.
                                </p>

                                <div className="settings-info-row">
                                    <span>Display Name</span>
                                    <strong>
                                        {profile?.name ||
                                            "Your Name"}
                                    </strong>
                                </div>

                                <div className="settings-info-row">
                                    <span>Username</span>
                                    <strong>
                                        @
                                        {profile?.username ||
                                            "username"}
                                    </strong>
                                </div>

                                <div className="settings-info-row">
                                    <span>Email</span>
                                    <strong>{email}</strong>
                                </div>

                                <div className="settings-info-row">
                                    <span>University</span>
                                    <strong>
                                        {user?.campus?.name ||
                                            "No university linked"}
                                    </strong>
                                </div>

                                <p className="settings-note">
                                    You can update your display
                                    name, username, and bio from
                                    Edit Profile.
                                </p>
                            </>
                        )}

                        {activeSection === "activities" && (
                            <>
                                <h3>Manage Activities</h3>

                                <p className="settings-description">
                                    View and manage your
                                    comments, public replies,
                                    product ratings, and liked
                                    posts.
                                </p>

                                <div className="settings-tabs">
                                    {activityTabs.map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            className={
                                                activityTab ===
                                                tab.id
                                                    ? "settings-tab-active"
                                                    : ""
                                            }
                                            aria-pressed={
                                                activityTab ===
                                                tab.id
                                            }
                                            onClick={() => {
                                                setActivityTab(
                                                    tab.id
                                                );
                                                setActionError(
                                                    ""
                                                );
                                                setFeedback("");
                                            }}>
                                            {tab.title}
                                        </button>
                                    ))}
                                </div>

                                {activityTab === "comments" && (
                                    <div className="settings-list">
                                        <h4>
                                            My Comments &
                                            Replies
                                        </h4>

                                        {realCommentsLoading &&
                                            realComments.length ===
                                                0 && (
                                                <p
                                                    className="settings-description"
                                                    role="status">
                                                    Loading your
                                                    comments...
                                                </p>
                                            )}

                                        {realCommentsError && (
                                            <p
                                                className="settings-form-error"
                                                role="alert">
                                                {
                                                    realCommentsError
                                                }
                                            </p>
                                        )}

                                        {!realCommentsLoading &&
                                            !realCommentsError &&
                                            realComments.length ===
                                                0 && (
                                                <p className="settings-empty">
                                                    You haven't
                                                    commented on
                                                    any posts or
                                                    listings
                                                    yet.
                                                </p>
                                            )}

                                        {realComments.map(
                                            (comment) => (
                                                <article
                                                    key={`${comment.type}-${comment.id}`}
                                                    className="settings-activity-card">
                                                    <span className="settings-card-meta">
                                                        {comment.parentId
                                                            ? "Your reply"
                                                            : "Your comment"}
                                                        {" · "}
                                                        {comment.type ===
                                                        "listing"
                                                            ? "Listing #"
                                                            : "Post #"}
                                                        {comment.type ===
                                                        "listing"
                                                            ? comment.listingId
                                                            : comment.postId}
                                                    </span>

                                                    <p>
                                                        {
                                                            comment.content
                                                        }
                                                    </p>

                                                    <div className="settings-inline-actions">
                                                        <button
                                                            type="button"
                                                            className="settings-action-danger"
                                                            disabled={
                                                                deletingCommentId !==
                                                                null
                                                            }
                                                            onClick={() =>
                                                                deleteRealComment(
                                                                    comment
                                                                )
                                                            }>
                                                            {deletingCommentId ===
                                                            `${comment.type}-${comment.id}`
                                                                ? "Deleting..."
                                                                : "Delete"}
                                                        </button>
                                                    </div>
                                                </article>
                                            )
                                        )}

                                        {realCommentsError &&
                                            realComments.length ===
                                                0 &&
                                            viewerId && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={() =>
                                                        setRealCommentsReload(
                                                            (
                                                                current
                                                            ) =>
                                                                current +
                                                                1
                                                        )
                                                    }>
                                                    Retry
                                                    Loading
                                                    Comments
                                                </button>
                                            )}

                                        {realComments.length >
                                            0 &&
                                            realComments.length <
                                                realCommentsTotal && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={
                                                        loadMoreRealComments
                                                    }
                                                    disabled={
                                                        realCommentsLoading ||
                                                        deletingCommentId !==
                                                            null
                                                    }>
                                                    {realCommentsLoading
                                                        ? "Loading..."
                                                        : realCommentsError
                                                          ? "Retry Loading More"
                                                          : "Load More Comments"}
                                                </button>
                                            )}
                                    </div>
                                )}

                                {activityTab === "seller" && (
                                    <div className="settings-list">
                                        <h4>
                                            Comments on Your
                                            Posts
                                        </h4>

                                        <p className="settings-description">
                                            Reply to people
                                            commenting on your
                                            published seller
                                            posts.
                                        </p>

                                        {/* Loading state for real seller comments. */}
                                        {realSellerCommentsLoading &&
                                            realSellerComments.length ===
                                                0 && (
                                                <p
                                                    className="settings-description"
                                                    role="status">
                                                    Loading
                                                    comments on
                                                    your
                                                    posts...
                                                </p>
                                            )}

                                        {/* Display errors from PostgreSQL. */}
                                        {realSellerCommentsError && (
                                            <p
                                                className="settings-form-error"
                                                role="alert">
                                                {
                                                    realSellerCommentsError
                                                }
                                            </p>
                                        )}

                                        {/* Empty state when no comments exist. */}
                                        {!realSellerCommentsLoading &&
                                            !realSellerCommentsError &&
                                            realSellerComments.length ===
                                                0 && (
                                                <p className="settings-empty">
                                                    Your posts
                                                    haven't
                                                    received any
                                                    comments
                                                    yet.
                                                </p>
                                            )}

                                        {/* Display real comments and replies. */}
                                        {realSellerComments.map(
                                            (comment) => {
                                                const isOwn =
                                                    comment.authorId ===
                                                    viewerId;
                                                const draft =
                                                    replyDrafts[
                                                        comment
                                                            .id
                                                    ] || "";

                                                return (
                                                    <article
                                                        key={
                                                            comment.id
                                                        }
                                                        className="settings-activity-card">
                                                        <span className="settings-card-meta">
                                                            {comment.parentId
                                                                ? "Reply"
                                                                : "Comment"}
                                                            {
                                                                " · Post #"
                                                            }
                                                            {
                                                                comment.postId
                                                            }
                                                        </span>

                                                        <p>
                                                            <strong>
                                                                @
                                                                {comment
                                                                    .author
                                                                    ?.username ||
                                                                    "user"}
                                                            </strong>{" "}
                                                            {
                                                                comment.content
                                                            }
                                                        </p>

                                                        <div className="settings-inline-actions">
                                                            <button
                                                                type="button"
                                                                className="settings-action-danger"
                                                                disabled={
                                                                    busy
                                                                }
                                                                onClick={() =>
                                                                    deleteRealSellerComment(
                                                                        comment
                                                                    )
                                                                }>
                                                                {isOwn
                                                                    ? "Delete My Comment"
                                                                    : "Delete Comment"}
                                                            </button>
                                                        </div>

                                                        {!comment.parentId &&
                                                            !isOwn && (
                                                                <>
                                                                    <label
                                                                        className="settings-field"
                                                                        htmlFor={`seller-reply-${comment.id}`}>
                                                                        Public
                                                                        reply
                                                                    </label>

                                                                    <textarea
                                                                        id={`seller-reply-${comment.id}`}
                                                                        className="settings-textarea"
                                                                        rows={
                                                                            2
                                                                        }
                                                                        maxLength={
                                                                            1000
                                                                        }
                                                                        value={
                                                                            draft
                                                                        }
                                                                        onChange={(
                                                                            event
                                                                        ) =>
                                                                            setReplyDrafts(
                                                                                (
                                                                                    current
                                                                                ) => ({
                                                                                    ...current,
                                                                                    [comment.id]:
                                                                                        event
                                                                                            .target
                                                                                            .value
                                                                                })
                                                                            )
                                                                        }
                                                                        placeholder="Write a reply..."
                                                                    />

                                                                    <button
                                                                        type="button"
                                                                        className="settings-action"
                                                                        disabled={
                                                                            busy ||
                                                                            !draft.trim()
                                                                        }
                                                                        onClick={() =>
                                                                            replyToRealSellerComment(
                                                                                comment
                                                                            )
                                                                        }>
                                                                        Post
                                                                        Reply
                                                                    </button>
                                                                </>
                                                            )}
                                                    </article>
                                                );
                                            }
                                        )}

                                        {/* Retry when the initial request fails. */}
                                        {realSellerCommentsError &&
                                            realSellerComments.length ===
                                                0 && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={() =>
                                                        setRealSellerCommentsReload(
                                                            (
                                                                current
                                                            ) =>
                                                                current +
                                                                1
                                                        )
                                                    }>
                                                    Retry
                                                    Loading
                                                    Comments
                                                </button>
                                            )}

                                        {/* Load additional seller comments from PostgreSQL. */}
                                        {realSellerComments.length >
                                            0 &&
                                            realSellerComments.length <
                                                realSellerCommentsTotal && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={
                                                        loadMoreRealSellerComments
                                                    }
                                                    disabled={
                                                        realSellerCommentsLoading ||
                                                        busy
                                                    }>
                                                    {realSellerCommentsLoading
                                                        ? "Loading..."
                                                        : realSellerCommentsError
                                                          ? "Retry Loading More"
                                                          : "Load More Comments"}
                                                </button>
                                            )}

                                        <h4>
                                            Customer Product
                                            Ratings
                                        </h4>

                                        <p className="settings-description">
                                            Reviews from
                                            customers who
                                            purchased your
                                            products.
                                        </p>

                                        {!sellerStoreId && (
                                            <p className="settings-empty">
                                                No seller store
                                                is connected to
                                                this account.
                                            </p>
                                        )}

                                        {sellerStoreId &&
                                            sellerReviewsLoading &&
                                            sellerReviews.length ===
                                                0 && (
                                                <p
                                                    className="settings-description"
                                                    role="status">
                                                    Loading
                                                    customer
                                                    reviews...
                                                </p>
                                            )}

                                        {sellerStoreId &&
                                            !sellerReviewsLoading &&
                                            !sellerReviewsError &&
                                            sellerReviews.length ===
                                                0 && (
                                                <p className="settings-empty">
                                                    Your
                                                    listings
                                                    haven't
                                                    received any
                                                    customer
                                                    reviews yet.
                                                </p>
                                            )}

                                        {sellerReviews.map(
                                            (review) => {
                                                const stars =
                                                    Math.max(
                                                        0,
                                                        Math.min(
                                                            5,
                                                            Number(
                                                                review.rating
                                                            ) ||
                                                                0
                                                        )
                                                    );

                                                return (
                                                    <article
                                                        key={
                                                            review.orderItemId
                                                        }
                                                        className="settings-activity-card">
                                                        <strong>
                                                            {review.listingTitle ||
                                                                "Product"}
                                                        </strong>

                                                        <p className="settings-rating-display">
                                                            {"★".repeat(
                                                                stars
                                                            )}
                                                            {"☆".repeat(
                                                                5 -
                                                                    stars
                                                            )}
                                                        </p>

                                                        {review.author && (
                                                            <p className="settings-card-meta">
                                                                Reviewed
                                                                by{" "}
                                                                {review
                                                                    .author
                                                                    .name ||
                                                                    review
                                                                        .author
                                                                        .username ||
                                                                    "Customer"}
                                                            </p>
                                                        )}

                                                        {review.content && (
                                                            <p>
                                                                {
                                                                    review.content
                                                                }
                                                            </p>
                                                        )}
                                                    </article>
                                                );
                                            }
                                        )}

                                        {sellerReviewsError && (
                                            <p
                                                className="settings-form-error"
                                                role="alert">
                                                {
                                                    sellerReviewsError
                                                }
                                            </p>
                                        )}

                                        {sellerStoreId &&
                                            sellerReviewsError &&
                                            sellerReviews.length ===
                                                0 && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={() =>
                                                        setSellerReviewsReload(
                                                            (
                                                                current
                                                            ) =>
                                                                current +
                                                                1
                                                        )
                                                    }>
                                                    Retry
                                                    Loading
                                                    Reviews
                                                </button>
                                            )}

                                        {sellerStoreId &&
                                            sellerReviews.length >
                                                0 &&
                                            sellerReviews.length <
                                                sellerReviewsTotal && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={
                                                        loadMoreSellerReviews
                                                    }
                                                    disabled={
                                                        sellerReviewsLoading
                                                    }>
                                                    {sellerReviewsLoading
                                                        ? "Loading..."
                                                        : sellerReviewsError
                                                          ? "Retry Loading More"
                                                          : "Load More Reviews"}
                                                </button>
                                            )}
                                    </div>
                                )}
                                {/* Ratings submitted by the signed-in user. */}
                                {activityTab === "ratings" && (
                                    <div className="settings-list">
                                        <h4>
                                            My Product Ratings
                                        </h4>

                                        <p className="settings-description">
                                            View and update
                                            ratings you've given
                                            to products.
                                        </p>

                                        {realRatingsLoading &&
                                            realRatings.length ===
                                                0 && (
                                                <p
                                                    className="settings-description"
                                                    role="status">
                                                    Loading your
                                                    ratings...
                                                </p>
                                            )}

                                        {realRatingsError && (
                                            <p
                                                className="settings-form-error"
                                                role="alert">
                                                {
                                                    realRatingsError
                                                }
                                            </p>
                                        )}

                                        {!realRatingsLoading &&
                                            !realRatingsError &&
                                            realRatings.length ===
                                                0 && (
                                                <p className="settings-empty">
                                                    You haven't
                                                    rated any
                                                    products
                                                    yet.
                                                </p>
                                            )}

                                        {realRatings.map(
                                            (item) => (
                                                <article
                                                    key={
                                                        item.listingId
                                                    }
                                                    className="settings-activity-card">
                                                    <strong>
                                                        {
                                                            item.listingTitle
                                                        }
                                                    </strong>

                                                    <p className="settings-card-meta">
                                                        Your
                                                        rating:{" "}
                                                        {
                                                            item.rating
                                                        }{" "}
                                                        out of 5
                                                    </p>

                                                    <div className="settings-inline-actions">
                                                        {[
                                                            1,
                                                            2,
                                                            3,
                                                            4, 5
                                                        ].map(
                                                            (
                                                                star
                                                            ) => (
                                                                <button
                                                                    key={
                                                                        star
                                                                    }
                                                                    type="button"
                                                                    className="settings-action"
                                                                    aria-label={`Rate ${item.listingTitle} ${star} out of 5 stars`}
                                                                    aria-pressed={
                                                                        item.rating ===
                                                                        star
                                                                    }
                                                                    disabled={
                                                                        ratingBusyId !==
                                                                        null
                                                                    }
                                                                    onClick={() =>
                                                                        saveRealRating(
                                                                            item.listingId,
                                                                            star
                                                                        )
                                                                    }>
                                                                    <ActionIcon name="star" filled={star <= item.rating} />
                                                                </button>
                                                            )
                                                        )}
                                                    </div>
                                                </article>
                                            )
                                        )}

                                        {realRatingsError &&
                                            realRatings.length ===
                                                0 &&
                                            viewerId && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={() =>
                                                        setRealRatingsReload(
                                                            (
                                                                current
                                                            ) =>
                                                                current +
                                                                1
                                                        )
                                                    }>
                                                    Retry
                                                    Loading
                                                    Ratings
                                                </button>
                                            )}

                                        {/* Load additional product ratings. */}
                                        {realRatings.length >
                                            0 &&
                                            realRatings.length <
                                                realRatingsTotal && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={
                                                        loadMoreRealRatings
                                                    }
                                                    disabled={
                                                        realRatingsLoading ||
                                                        ratingBusyId !==
                                                            null
                                                    }>
                                                    {realRatingsLoading
                                                        ? "Loading..."
                                                        : realRatingsError
                                                          ? "Retry Loading More"
                                                          : "Load More Ratings"}
                                                </button>
                                            )}
                                    </div>
                                )}

                                {activityTab === "liked" && (
                                    <div className="settings-list">
                                        <h4>Liked Posts</h4>
                                        <p className="settings-description">
                                            Community posts and
                                            product listings
                                            you've liked.
                                        </p>

                                        {likedPostsLoading &&
                                            likedPosts.length ===
                                                0 && (
                                                <p
                                                    className="settings-description"
                                                    role="status">
                                                    Loading
                                                    liked
                                                    posts...
                                                </p>
                                            )}

                                        {likedPostsError && (
                                            <p
                                                className="settings-form-error"
                                                role="alert">
                                                {
                                                    likedPostsError
                                                }
                                            </p>
                                        )}

                                        {!likedPostsLoading &&
                                            !likedPostsError &&
                                            likedPosts.length ===
                                                0 && (
                                                <p className="settings-empty">
                                                    You haven't
                                                    liked any
                                                    published
                                                    posts or
                                                    listings
                                                    yet.
                                                </p>
                                            )}

                                        {likedPosts.map(
                                            (post) => (
                                                <article
                                                    key={`${post.kind}-${post.postId || post.listingId}`}
                                                    className="settings-activity-card">
                                                    <span className="settings-card-meta">
                                                        {post.kind ===
                                                        "listing"
                                                            ? "Listing"
                                                            : "Post"}{" "}
                                                        by @
                                                        {post.authorUsername ||
                                                            "maker"}
                                                    </span>
                                                    {post.caption && (
                                                        <p>
                                                            {
                                                                post.caption
                                                            }
                                                        </p>
                                                    )}
                                                    {post.type ===
                                                        "image" &&
                                                        post.mediaUrl && (
                                                            <img
                                                                src={
                                                                    mediaUrl(post.mediaUrl)
                                                                }
                                                                alt={
                                                                    post.caption ||
                                                                    "Liked content image"
                                                                }
                                                                loading="lazy"
                                                                style={{
                                                                    width: "100%",
                                                                    maxHeight: 260,
                                                                    objectFit:
                                                                        "contain",
                                                                    borderRadius: 10
                                                                }}
                                                            />
                                                        )}
                                                    {post.type ===
                                                        "video" &&
                                                        post.mediaUrl && (
                                                            <video
                                                                src={
                                                                    mediaUrl(post.mediaUrl)
                                                                }
                                                                controls
                                                                preload="metadata"
                                                                style={{
                                                                    width: "100%",
                                                                    maxHeight: 260,
                                                                    borderRadius: 10
                                                                }}
                                                            />
                                                        )}
                                                    {!!post.tags
                                                        ?.length && (
                                                        <p className="settings-card-meta">
                                                            {post.tags
                                                                .map(
                                                                    (
                                                                        tag
                                                                    ) =>
                                                                        `#${tag}`
                                                                )
                                                                .join(
                                                                    " "
                                                                )}
                                                        </p>
                                                    )}
                                                </article>
                                            )
                                        )}

                                        {likedPostsError &&
                                            likedPosts.length ===
                                                0 &&
                                            viewerId && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={() =>
                                                        setLikedPostsReload(
                                                            (
                                                                current
                                                            ) =>
                                                                current +
                                                                1
                                                        )
                                                    }>
                                                    Retry
                                                    Loading
                                                    Posts
                                                </button>
                                            )}

                                        {likedPosts.length >
                                            0 &&
                                            likedPosts.length <
                                                likedPostsTotal && (
                                                <button
                                                    type="button"
                                                    className="settings-action"
                                                    onClick={
                                                        loadMoreLikedPosts
                                                    }
                                                    disabled={
                                                        likedPostsLoading
                                                    }>
                                                    {likedPostsLoading
                                                        ? "Loading..."
                                                        : likedPostsError
                                                          ? "Retry Loading More"
                                                          : "Load More Posts"}
                                                </button>
                                            )}
                                    </div>
                                )}
                            </>
                        )}

                        {activeSection === "tags" && (
                            <>
                                <h3>Following Tags</h3>

                                <p className="settings-description">
                                    Manage the topics you follow
                                    on Campus Makers.
                                </p>

                                {loading && (
                                    <p className="settings-description">
                                        Loading followed tags...
                                    </p>
                                )}

                                {loadError && (
                                    <p
                                        className="settings-form-error"
                                        role="alert">
                                        {loadError}
                                    </p>
                                )}

                                {!loading && !loadError && (
                                    <div className="settings-list">
                                        {followedTags.length ===
                                            0 && (
                                            <p className="settings-empty">
                                                You're not
                                                following any
                                                tags yet.
                                            </p>
                                        )}

                                        {followedTags.map(
                                            (tag) => (
                                                <div
                                                    className="settings-tag-row"
                                                    key={
                                                        tag.id
                                                    }>
                                                    <a
                                                        className="settings-tag-link"
                                                        href={`#/tag/${encodeURIComponent(tag.name)}`}
                                                        aria-label={`View posts tagged ${tag.name}`}>
                                                        #{tag.name}
                                                    </a>

                                                    <button
                                                        type="button"
                                                        className="settings-action-danger"
                                                        disabled={
                                                            busy
                                                        }
                                                        onClick={() =>
                                                            unfollowTag(
                                                                tag
                                                            )
                                                        }>
                                                        Unfollow
                                                    </button>
                                                </div>
                                            )
                                        )}
                                    </div>
                                )}

                                <form
                                    className="settings-form"
                                    onSubmit={addTag}>
                                    <label
                                        className="settings-field"
                                        htmlFor="settings-new-tag">
                                        Follow another tag
                                    </label>

                                    <input
                                        id="settings-new-tag"
                                        className="settings-input"
                                        value={newTag}
                                        maxLength={40}
                                        onChange={(event) =>
                                            setNewTag(
                                                event.target
                                                    .value
                                            )
                                        }
                                        placeholder="e.g. jewelry"
                                        required
                                    />

                                    {tagSearchLoading && (
                                        <p
                                            className="settings-description"
                                            role="status">
                                            Searching tags...
                                        </p>
                                    )}

                                    {tagSearchError && (
                                        <p
                                            className="settings-form-error"
                                            role="alert">
                                            {tagSearchError}
                                        </p>
                                    )}

                                    {!tagSearchLoading &&
                                        !tagSearchError &&
                                        tagSuggestions.length ===
                                            0 && (
                                            <p className="settings-description">
                                                No tags
                                                available yet.
                                                Tags are created
                                                when community
                                                posts are
                                                published with
                                                tags.
                                            </p>
                                        )}

                                    {tagSuggestions.length >
                                        0 && (
                                        <div className="settings-list">
                                            <p className="settings-description">
                                                Available tags —
                                                select one to
                                                follow:
                                            </p>

                                            <div className="settings-inline-actions">
                                                {tagSuggestions
                                                    .filter(
                                                        (tag) =>
                                                            !followedTags.some(
                                                                (
                                                                    followed
                                                                ) =>
                                                                    followed.id ===
                                                                    tag.id
                                                            )
                                                    )
                                                    .slice(0, 8)
                                                    .map(
                                                        (
                                                            tag
                                                        ) => (
                                                            <button
                                                                key={
                                                                    tag.id
                                                                }
                                                                type="button"
                                                                className="settings-action"
                                                                onClick={() =>
                                                                    setNewTag(
                                                                        tag.name
                                                                    )
                                                                }>
                                                                #
                                                                {
                                                                    tag.name
                                                                }
                                                            </button>
                                                        )
                                                    )}
                                            </div>
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        className="settings-action"
                                        disabled={
                                            busy ||
                                            !newTag.trim()
                                        }>
                                        Follow Tag
                                    </button>
                                </form>
                            </>
                        )}

                        {["activities", "tags"].includes(
                            activeSection
                        ) && (
                            <>
                                {actionError && (
                                    <p
                                        className="settings-form-error"
                                        role="alert">
                                        {actionError}
                                    </p>
                                )}

                                {feedback && (
                                    <p
                                        className="settings-note"
                                        role="status">
                                        {feedback}
                                    </p>
                                )}
                            </>
                        )}

                        {activeSection === "report" && (
                            <>
                                <h3>Report a Problem</h3>

                                <p className="settings-description">
                                    Report issues with products,
                                    users, or the Campus Makers
                                    app.
                                </p>

                                <form
                                    className="settings-form"
                                    onSubmit={
                                        handleReportSubmit
                                    }>
                                    <label
                                        className="settings-field"
                                        htmlFor="report-type">
                                        What are you reporting?
                                    </label>

                                    <select
                                        id="report-type"
                                        className="settings-input"
                                        value={reportType}
                                        onChange={(event) => {
                                            setReportType(
                                                event.target
                                                    .value
                                            );
                                        }}>
                                        <option value="product">
                                            Product or Listing
                                        </option>
                                        <option value="user">
                                            User or Seller
                                        </option>
                                        <option value="app">
                                            Technical Issue
                                        </option>
                                        <option value="other">
                                            Other
                                        </option>
                                    </select>

                                    <label
                                        className="settings-field"
                                        htmlFor="report-subject">
                                        Subject
                                    </label>

                                    <input
                                        id="report-subject"
                                        className="settings-input"
                                        value={reportSubject}
                                        maxLength={120}
                                        required
                                        placeholder="Briefly describe the issue"
                                        onChange={(event) => {
                                            setReportSubject(
                                                event.target
                                                    .value
                                            );
                                        }}
                                    />

                                    <label
                                        className="settings-field"
                                        htmlFor="report-description">
                                        Description
                                    </label>

                                    <textarea
                                        id="report-description"
                                        className="settings-textarea"
                                        rows={5}
                                        maxLength={2000}
                                        required
                                        placeholder="Tell us what happened..."
                                        value={
                                            reportDescription
                                        }
                                        onChange={(event) => {
                                            setReportDescription(
                                                event.target
                                                    .value
                                            );
                                        }}
                                    />

                                    <button
                                        type="submit"
                                        className="settings-action"
                                        disabled={
                                            reportSubmitting
                                        }>
                                        {reportSubmitting
                                            ? "Submitting..."
                                            : "Submit Report"}
                                    </button>

                                    {reportSuccess && (
                                        <p
                                            className="settings-note"
                                            role="status">
                                            {reportSuccess}
                                        </p>
                                    )}

                                    {reportError && (
                                        <p
                                            className="settings-form-error"
                                            role="alert">
                                            {reportError}
                                        </p>
                                    )}
                                </form>
                            </>
                        )}

                        {activeSection === "about" && (
                            <>
                                <h3>About Campus Makers</h3>

                                <p className="settings-description">
                                    Campus Makers is a
                                    student-focused marketplace
                                    connecting campus creators
                                    with students who want to
                                    discover and support their
                                    work.
                                </p>

                                <p className="settings-description">
                                    Our goal is to make it
                                    easier to discover handmade
                                    products, connect with
                                    creators, and participate in
                                    campus events.
                                </p>
                            </>
                        )}

                        {activeSection === "contact" && (
                            <>
                                <h3>Contact Us</h3>

                                <p className="settings-description">
                                    Have a question, suggestion,
                                    or feedback? Send our team a
                                    message.
                                </p>

                                <form
                                    className="settings-form"
                                    onSubmit={
                                        handleContactSubmit
                                    }>
                                    <label
                                        className="settings-field"
                                        htmlFor="contact-topic">
                                        What is your message
                                        about?
                                    </label>
                                    <select
                                        id="contact-topic"
                                        className="settings-input"
                                        value={contactTopic}
                                        disabled={
                                            contactSending
                                        }
                                        onChange={(event) => {
                                            setContactTopic(
                                                event.target
                                                    .value
                                            );
                                            setContactSuccess(
                                                ""
                                            );
                                            setContactError("");
                                        }}>
                                        <option value="question">
                                            General Question
                                        </option>
                                        <option value="feedback">
                                            Feedback
                                        </option>
                                        <option value="suggestion">
                                            Suggestion
                                        </option>
                                        <option value="other">
                                            Other
                                        </option>
                                    </select>

                                    <label
                                        className="settings-field"
                                        htmlFor="contact-subject">
                                        Subject
                                    </label>
                                    <input
                                        id="contact-subject"
                                        className="settings-input"
                                        value={contactSubject}
                                        maxLength={90}
                                        required
                                        disabled={
                                            contactSending
                                        }
                                        placeholder="What can we help with?"
                                        onChange={(event) => {
                                            setContactSubject(
                                                event.target
                                                    .value
                                            );
                                            setContactSuccess(
                                                ""
                                            );
                                            setContactError("");
                                        }}
                                    />

                                    <label
                                        className="settings-field"
                                        htmlFor="contact-message">
                                        Message
                                    </label>
                                    <textarea
                                        id="contact-message"
                                        className="settings-textarea"
                                        rows={5}
                                        maxLength={2000}
                                        required
                                        disabled={
                                            contactSending
                                        }
                                        value={contactMessage}
                                        placeholder="Write your message..."
                                        onChange={(event) => {
                                            setContactMessage(
                                                event.target
                                                    .value
                                            );
                                            setContactSuccess(
                                                ""
                                            );
                                            setContactError("");
                                        }}
                                    />

                                    <button
                                        type="submit"
                                        className="settings-action"
                                        disabled={
                                            contactSending
                                        }>
                                        {contactSending
                                            ? "Sending..."
                                            : "Send Message"}
                                    </button>

                                    {contactSuccess && (
                                        <p
                                            className="settings-note"
                                            role="status">
                                            {contactSuccess}
                                        </p>
                                    )}
                                    {contactError && (
                                        <p
                                            className="settings-form-error"
                                            role="alert">
                                            {contactError}
                                        </p>
                                    )}
                                </form>

                                <p className="settings-description">
                                    Need to report a listing,
                                    user, or technical issue?
                                </p>
                                <button
                                    type="button"
                                    className="settings-action"
                                    onClick={() =>
                                        setActiveSection(
                                            "report"
                                        )
                                    }>
                                    Open Report Form
                                </button>
                            </>
                        )}

                        {activeSection === "logout" && (
                            <>
                                <h3>Log Out</h3>

                                <p className="settings-description">
                                    Sign out of your Campus
                                    Makers account.
                                </p>

                                <button
                                    type="button"
                                    className="settings-action"
                                    onClick={logout}
                                    disabled={logoutBusy}>
                                    {logoutBusy
                                        ? "Signing out…"
                                        : "Log Out"}
                                </button>

                                {logoutError && (
                                    <p
                                        role="alert"
                                        className="settings-form-error">
                                        {logoutError}
                                    </p>
                                )}
                            </>
                        )}

                        {activeSection === "delete" && (
                            <>
                                <h3>Delete Account</h3>

                                <p className="settings-description">
                                    Account deletion will allow
                                    users to request removal of
                                    their Campus Makers account.
                                </p>

                                <p className="settings-warning">
                                    This permanently deletes
                                    your account, store,
                                    listings, posts, comments,
                                    messages, and follows. Open
                                    orders will be cancelled.
                                    This cannot be undone.
                                </p>

                                <form
                                    className="settings-form"
                                    onSubmit={deleteAccount}>
                                    <label
                                        className="settings-field"
                                        htmlFor="settings-delete-confirm">
                                        Type{" "}
                                        <code
                                            style={{
                                                userSelect:
                                                    "all",
                                                fontWeight: 700
                                            }}>
                                            {accountUsername}
                                        </code>{" "}
                                        to confirm
                                    </label>

                                    <input
                                        id="settings-delete-confirm"
                                        className="settings-input"
                                        value={deleteConfirm}
                                        autoComplete="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        onChange={(event) =>
                                            setDeleteConfirm(
                                                event.target
                                                    .value
                                            )
                                        }
                                        placeholder={
                                            accountUsername
                                        }
                                    />

                                    <button
                                        type="submit"
                                        className="settings-action settings-action-danger"
                                        disabled={
                                            !deleteMatches ||
                                            deleteBusy
                                        }>
                                        {deleteBusy
                                            ? "Deleting…"
                                            : "Permanently Delete Account"}
                                    </button>
                                </form>

                                {deleteError && (
                                    <p
                                        role="alert"
                                        className="settings-form-error">
                                        {deleteError}
                                    </p>
                                )}
                            </>
                        )}
                    </section>
                )}
            </div>
        </div>
    );
}

export default Settings;
