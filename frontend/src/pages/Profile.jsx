<<<<<<< HEAD
=======
import AdminPostPin from "../components/AdminPostPin";
import SaveButton from "../components/SaveButton";
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
import { goBack } from "../services/navigation";
import { useNavigationView } from "../services/useNavigationView";
import SalePrice from "../components/SalePrice";
import SavedCollection from "./SavedCollection";
import ReviewStatus from "../components/ReviewStatus";
import AdminPanel from "./AdminPanel";
import { requestLogin } from "../services/loginFlow";
import { useEffect, useMemo, useRef, useState } from "react";

import { PostComposer } from "./SellerTools";
import SellerAppointmentManager from "./SellerAppointmentManager";
import ListingGallery from "./ListingGallery";

import OrderHistory from "./OrderHistory";
import BecomeSeller from "./BecomeSeller";
import Settings from "./Settings";
import EditProfile from "./EditProfile";
import ProfilePhotoCropper from "../components/ProfilePhotoCropper";
import Messages from "./Messages";
import Conversation from "./Conversation";
import SellerListingForm from "./SellerListingForm";
import { PostCard } from "./Explore Page/Explore";

import "./Profile.css";
import "./SellerWorkspace.css";
import "./ProfileSections.css";
import { previewStore } from "../services/previewStore";
import {
    updateMyProfile,
    uploadProfilePhoto
} from "../services/profileApi";
import { updateSellerStore } from "../services/sellerApi";
import { AUTH_CHANGE_EVENT } from "../services/authApi";
import { api } from "../services/api";
import { useFollows } from "../services/useFollows";
import {
    createListing,
    updateListing,
    deleteListing as deleteListingRequest
} from "../services/listingApi";
const newestFirst = (items) =>
    [...items].sort((a, b) => {
        const timeDifference =
            new Date(b.created_at || 0) -
            new Date(a.created_at || 0);
        return (
            timeDifference ||
            String(b.id).localeCompare(
                String(a.id),
                undefined,
                { numeric: true }
            )
        );
    });

const toExploreCardPost = (post) => ({
    ...post,
    id:
        post.seller_id && !String(post.id).startsWith("post-")
            ? `post-${post.id}`
            : post.id,
    type:
        post.type ||
        post.post_type ||
        (post.image ? "image" : "text"),
    tags: post.tags || ["Campus makers"],
    layout: post.layout || "standard",
    tone: post.tone || "peach"
});

function Profile({
    user,
    posts = [],
    postsError = "",
    onPublished,
    onPostUpdated,
    onPostDeleted,
    myListings = [],
    setMyListings,
    sellerVerified = false,
    initialConversation = null,
    joinedEvents = [],
    hostedEvents = [],
    onLeaveEvent,
    onOpenEvent,
    cartCount = 0,
    onOpenCart
}) {
    const isGuest = !user;
    const goToLogin = () => {
        requestLogin("access your account");
    };
    const initialProfile = useMemo(
        () =>
            isGuest
                ? {
                      name: "Your Name",
                      username: "username",
                      bio: "Your bio goes here.",
                      image: ""
                  }
                : {
                      name: user.name || user.email,
                      username:
                          user.username ||
                          user.email.split("@")[0],
                      bio: user.bio || "",
                      image: user.image || ""
                  },
        [user, isGuest]
    );
    const [previewMode, setPreviewMode] = useNavigationView(
        "previewMode",
        () => {
            const requestedMode = window.sessionStorage.getItem(
                "campus-makers-login-mode"
            );

            window.sessionStorage.removeItem(
                "campus-makers-login-mode"
            );

            return sellerVerified && requestedMode === "seller"
                ? "seller"
                : "buyer";
        }
    );
    const mode =
        previewMode === "admin" && user?.role === "admin"
            ? "admin"
            : sellerVerified && !isGuest
              ? previewMode
              : "buyer";
    const [selectedTab, setActiveTab] = useNavigationView(
        "selectedTab",
        null,
        true
    );
    const [notice, setNotice] = useState("");
    const [connectionPanel, setConnectionPanel] =
        useState(null);
    const follow = useFollows(user?.id, user?.id);
    const following = follow.following;
    const followers = follow.followers;

    const [showComposer, setShowComposer] = useNavigationView(
        "showComposer",
        false
    );

    const [editingPost, setEditingPost] = useNavigationView(
        "editingPost",
        null,
        true
    );

    const openEditPost = (post) => {
        if (
            !user ||
            !sellerVerified ||
            post.seller_id !== user.id
        ) {
            setNotice(
                "Only verified sellers can edit their own posts."
            );
            return;
        }

        setEditingPost(post);
        setNotice("");
        setShowComposer(true);
    };
    const openCreatePost = () => {
        if (!user || !sellerVerified) {
            setNotice(
                "A verified seller account is required to publish posts."
            );
            return;
        }

        setEditingPost(null);
        setNotice("");
        setShowComposer(true);
    };

    const [deletingPostId, setDeletingPostId] = useState(null);

    const deletePost = async (post) => {
        if (!user || !sellerVerified) {
            setNotice("A verified seller account is required.");
            return;
        }

        if (
            !window.confirm(
                "Delete this post? This cannot be undone."
            )
        ) {
            return;
        }

        const postId = String(post.id).replace(/^post-/, "");

        setDeletingPostId(post.id);
        setNotice("");

        try {
            if (!previewStore) {
                throw new Error(
                    "Preview storage is unavailable."
                );
            }

            const { data, error } = await previewStore
                .from("maker_posts")
                .delete()
                .eq("id", postId)
                .eq("seller_id", user.id)
                .select("id");

            if (error) throw error;

            if (!data?.length) {
                throw new Error(
                    "The post could not be deleted. Check seller permissions."
                );
            }

            onPostDeleted?.(postId);
            setNotice("Your post was deleted.");
        } catch (error) {
            setNotice(
                `Unable to delete post: ${error.message}`
            );
        } finally {
            setDeletingPostId(null);
        }
    };

    const myPosts = newestFirst(
        user
            ? posts.filter((post) => post.seller_id === user.id)
            : []
    );
    const myPostColumns = [[], []];
    myPosts.forEach((post, index) =>
        myPostColumns[index % 2].push(post)
    );

    // R03: Dedicated create/edit screen for the seller's listings.
    const [showListingForm, setShowListingForm] =
        useNavigationView("showListingForm", false);
    const [editingListing, setEditingListing] =
        useNavigationView("editingListing", null, true);

    const openCreateListing = () => {
        setEditingListing(null);
        setNotice("");
        setShowListingForm(true);
    };

    const openEditListing = (listing) => {
        setEditingListing(listing);
        setNotice("");
        setShowListingForm(true);
    };

    const closeListingForm = () => {
        goBack("profile");
        setEditingListing(null);
    };

    // Create or update a listing; drafts stay private until published.
    const saveListing = async (listingData) => {
        const isDraft = listingData.status === "Draft";
        if (!isDraft && !listingData.categoryId) {
            throw new Error("Select a valid listing category.");
        }

        // Unimplemented marketplace fields are saved in drafts only.
        if (!isDraft) {
            const unsupported = [];
            if (listingData.condition !== "New")
                unsupported.push("condition");
            if (listingData.pickupLocation)
                unsupported.push("pickup location");
            if (listingData.maxPerOrder !== 1) {
                unsupported.push("maximum per order");
            }
            if (unsupported.length) {
                throw new Error(
                    `Cannot publish these details yet: ${unsupported.join(", ")}.`
                );
            }
        }

        const listingPayload = {
            title: listingData.name,
            description: listingData.description,
            categoryId: listingData.categoryId,
            type: "product",
            quantity: listingData.quantity,
            price: listingData.price,
            salePrice: listingData.salePrice,
            color: listingData.color || null,
            tags: listingData.tags,
            imageUrls: listingData.images,
            isDraft,
            draftDetails: isDraft
                ? {
                      condition: listingData.condition,
                      color: listingData.color,
                      pickupLocation:
                          listingData.pickupLocation,
                      maxPerOrder: listingData.maxPerOrder
                  }
                : {}
        };

        if (editingListing) {
            const updated = await updateListing(
                editingListing.id,
                {
                    ...listingPayload,
                    active: !isDraft
                }
            );
            setMyListings((current) =>
                current.map((item) =>
                    item.id === editingListing.id
                        ? updated
                        : item
                )
            );
            setNotice(
                isDraft
                    ? "Listing saved as a private draft."
                    : updated.moderationStatus === "rejected"
                      ? "Listing updated. Add an explanation below to request reevaluation."
                      : "Listing updated and submitted for admin approval."
            );
        } else {
            const saved = await createListing(listingPayload);
            setMyListings((current) => [saved, ...current]);
            setNotice(
                isDraft
                    ? "Listing saved as a private draft."
                    : "Listing submitted for admin approval."
            );
        }

        closeListingForm();
    };

    const deleteListing = async (listing) => {
        if (!window.confirm(`Delete "${listing.name}"?`)) {
            return;
        }

        try {
            await deleteListingRequest(listing.id);

            setMyListings((current) =>
                current.filter((item) => item.id !== listing.id)
            );

            setNotice("Listing deleted successfully.");
        } catch (error) {
            setNotice(
                error.message || "Unable to delete listing."
            );
        }
    };

    const [showEditProfile, setShowEditProfile] =
        useNavigationView("showEditProfile", false);

    const [profile, setProfile] = useState(initialProfile);

    // Show a newly saved shop name immediately.
    const [shopNameOverride, setShopNameOverride] =
        useState(null);

    // Clear the previous account's shop name when accounts change.
    useEffect(() => {
        setShopNameOverride(null);
    }, [user?.id]);

    // Reflect account changes reloaded from the server after a refresh or save.
    useEffect(() => {
        setProfile(initialProfile);
    }, [initialProfile]);

    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [photoError, setPhotoError] = useState("");
    const [cropFile, setCropFile] = useState(null);
    const photoInputRef = useRef(null);

    const saveProfile = async (updatedProfile) => {
        if (!user?.id) {
            throw new Error("Sign in to edit your account.");
        }

        // Update the store only when its name has changed.
        const shopName = updatedProfile.shopName?.trim();
        const currentShopName =
            shopNameOverride ?? user?.store?.name ?? "";

        if (
            typeof shopName === "string" &&
            shopName !== currentShopName.trim()
        ) {
            if (!user?.store?.id) {
                throw new Error(
                    "Your seller store could not be found."
                );
            }

            const updatedStore = await updateSellerStore(
                user.store.id,
                shopName
            );

            // Reflect the saved name without waiting for a refresh.
            setShopNameOverride(updatedStore.name);
        }

        let image = updatedProfile.image || null;

        if (
            image instanceof Blob ||
            (typeof image === "string" &&
                image.startsWith("data:"))
        ) {
            // Upload the photo before saving its URL.
            image = await uploadProfilePhoto(image);
        }

        const saved = await updateMyProfile({
            name: updatedProfile.name,
            username: updatedProfile.username,
            bio: updatedProfile.bio,
            image
        });

        setProfile({
            name: saved.name,
            username: saved.username,
            bio: saved.bio || "",
            image: saved.image || ""
        });

        setShowEditProfile(false);
        setNotice("Profile saved to your account.");
        window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));

        return true;
    };

    // Open the cropper instead of uploading the original picture.
    const changePhoto = (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            setPhotoError(
                "Please select a JPG, PNG, or WebP image."
            );
            return;
        }

        setPhotoError("");
        setShowAvatarPreview(false);
        setCropFile(file);
    };

    // Save the adjusted photo using the existing profile API.
    const applyCroppedPhoto = async (croppedImage) => {
        if (uploadingPhoto) return;

        setUploadingPhoto(true);
        setPhotoError("");

        try {
            await saveProfile({
                ...profile,
                image: croppedImage
            });

            setCropFile(null);
        } catch (error) {
            setPhotoError(
                error.message ||
                    "Unable to update profile picture."
            );

            setCropFile(null);
            setShowAvatarPreview(true);
        } finally {
            setUploadingPhoto(false);
        }
    };

    // Cancel editing without changing the saved picture.
    const cancelPhotoCrop = () => {
        if (uploadingPhoto) return;

        setCropFile(null);
        setShowAvatarPreview(true);
    };

    // Settings page
    const [showSettings, setShowSettings] = useNavigationView(
        "showSettings",
        false
    );

    // Show the signed-in user's unread messages beside the inbox icon.
    const [unreadMessages, setUnreadMessages] = useState(0);

    useEffect(() => {
        if (!user?.id) {
            setUnreadMessages(0);
            return;
        }

        let active = true;
        let latestRequest = 0;

        const refreshUnread = async () => {
            const requestId = ++latestRequest;
            try {
<<<<<<< HEAD
                const data = await api(
                    "/conversations/unread-count"
                );
                if (active && requestId === latestRequest) {
                    setUnreadMessages(
                        Math.max(
                            0,
                            Number(data?.unreadCount) || 0
                        )
=======
                const data = await api("/conversations/unread-count");
                if (active && requestId === latestRequest) {
                    setUnreadMessages(
                        Math.max(0, Number(data?.unreadCount) || 0)
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
                    );
                }
            } catch {
                // Retain the last known count if the network is unavailable.
            }
        };

        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") {
                void refreshUnread();
            }
        };

        void refreshUnread();
        const timer = window.setInterval(refreshUnread, 10000);
        window.addEventListener("focus", refreshUnread);
<<<<<<< HEAD
        window.addEventListener(
            "campus-makers-messages-read",
            refreshUnread
        );
        document.addEventListener(
            "visibilitychange",
            refreshWhenVisible
        );
=======
        window.addEventListener("campus-makers-messages-read", refreshUnread);
        document.addEventListener("visibilitychange", refreshWhenVisible);
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85

        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener("focus", refreshUnread);
<<<<<<< HEAD
            window.removeEventListener(
                "campus-makers-messages-read",
                refreshUnread
            );
            document.removeEventListener(
                "visibilitychange",
                refreshWhenVisible
            );
=======
            window.removeEventListener("campus-makers-messages-read", refreshUnread);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
        };
    }, [user?.id]);

    // Messaging navigation
    const [showMessages, setShowMessages] = useNavigationView(
        "showMessages",
        Boolean(initialConversation)
    );

    const [selectedConversation, setSelectedConversation] =
        useNavigationView(
            "selectedConversation",
            initialConversation
        );
    // Seller registration page
    const [showSellerSignup, setShowSellerSignup] =
        useNavigationView("showSellerSignup", false);

    // Enlarged profile picture preview
    const [showAvatarPreview, setShowAvatarPreview] =
        useState(false);

    const avatarCloseButtonRef = useRef(null);

    // Close profile picture using Escape.
    // Keep keyboard focus inside the preview while it's open.
    useEffect(() => {
        if (!showAvatarPreview) return;

        const previouslyFocused = document.activeElement;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setShowAvatarPreview(false);
            }

            if (event.key === "Tab") {
                const controls = [
                    ...avatarCloseButtonRef.current
                        .closest('[role="dialog"]')
                        .querySelectorAll(
                            "button:not(:disabled)"
                        )
                ];
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (
                    event.shiftKey &&
                    document.activeElement === first
                ) {
                    event.preventDefault();
                    last.focus();
                } else if (
                    !event.shiftKey &&
                    document.activeElement === last
                ) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };

        avatarCloseButtonRef.current?.focus();

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener(
                "keydown",
                handleKeyDown
            );
            previouslyFocused?.focus();
        };
    }, [showAvatarPreview]);

    const hasSellerAccess = sellerVerified;
    const canPreviewSeller = sellerVerified && !isGuest;
    const tabs =
        mode === "seller"
            ? [
                  "Posts",
                  "Listings",
                  "Orders",
                  "Appointments",
                  "Events"
              ]
            : ["Pickups", "Purchases", "Events", "Saved"];

    const activeTab = tabs.includes(selectedTab)
        ? selectedTab
        : tabs[0];

    // Guests can preview the account layouts.
    const changeMode = (newMode) => {
        if (isGuest)
            return requestLogin("sell on Campus Makers");
        if (newMode === "admin" && user?.role !== "admin")
            return;
        if (newMode === "seller" && !canPreviewSeller) {
            setShowSellerSignup(true);
            return;
        }

        setPreviewMode(newMode);
        setActiveTab(
            newMode === "seller" ? "Posts" : "Pickups"
        );
        setNotice("");
    };

    const completeSellerSignup = () => {
        // Only a backend-verified store can enter the real Seller Mode.
        if (!sellerVerified) return;
        setShowSellerSignup(false);
        setPreviewMode("seller");
        setActiveTab("Posts");
    };

    const handleStoreCreated = () => {
        setShowSellerSignup(false);
        setNotice(
            "Your store has been registered. Seller Mode will remain locked until your university email is verified."
        );
        window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
    };

    // Display an individual conversation.

    if (selectedConversation) {
        return (
            <Conversation
                username={selectedConversation}
                onBack={() => goBack("profile")}
            />
        );
    }

    // Display the Messages Inbox.
    if (showMessages) {
        return (
            <Messages
                onBack={() => goBack("profile")}
                onOpenConversation={(username) =>
                    setSelectedConversation(username)
                }
            />
        );
    }

    // Display the Edit Profile page.
    if (showEditProfile) {
        return (
            <div className="profile-page profile-saved-theme">
                <EditProfile
                    profile={profile}
                    sellerStore={
                        mode === "seller" && user?.store
                            ? {
                                  ...user.store,
                                  name:
                                      shopNameOverride ??
                                      user.store.name
                              }
                            : null
                    }
                    onBack={() => goBack("profile")}
                    onSave={saveProfile}
                />
            </div>
        );
    }

    // Display Settings without leaving the Profile page.
    if (showSettings) {
        return (
            <div className="profile-page profile-saved-theme">
                <Settings
                    user={user}
                    email={user.email}
                    profile={profile}
                    onBack={() => goBack("profile")}
                />
            </div>
        );
    }

    // Display seller registration.
    if (showSellerSignup) {
        return (
            <div className="profile-page profile-saved-theme">
                <BecomeSeller
                    user={user}
                    sellerVerified={sellerVerified}
                    onBack={() => goBack("profile")}
                    onRegistered={completeSellerSignup}
                    onStoreCreated={handleStoreCreated}
                />
            </div>
        );
    }

    if (showComposer && hasSellerAccess) {
        return (
            <div className="profile-page profile-saved-theme">
                <PostComposer
                    key={editingPost?.id ?? "create-post"}
                    user={user}
                    initialPost={editingPost}
                    listings={myListings}
                    promotablePosts={myPosts.filter(
                        (post) => !post.is_event
                    )}
                    onCancel={() => {
                        goBack("profile");
                        setEditingPost(null);
                    }}
                    onPublished={(post) => {
                        onPublished(post);
                        setShowComposer(false);
                        setEditingPost(null);
                        setActiveTab("Posts");
                        setNotice(
                            "Your post was submitted for admin approval."
                        );
                    }}
                    onUpdated={(post) => {
                        onPostUpdated?.(post);
                        setShowComposer(false);
                        setEditingPost(null);
                        setActiveTab("Posts");
                        setNotice(
                            "Your post was updated successfully."
                        );
                    }}
                />
            </div>
        );
    }

    // R03: Create and edit listings on a separate screen.
    if (showListingForm) {
        return (
            <div className="profile-page profile-saved-theme">
                <SellerListingForm
                    key={editingListing?.id ?? "create-listing"}
                    initialListing={editingListing}
                    onSave={saveListing}
                    onCancel={closeListingForm}
                />
            </div>
        );
    }

    return (
        <div className="profile-page profile-saved-theme">
            {/* BUYER / SELLER MODE SWITCH */}
            {
                <div className="profile-mode-switch">
                    <button
                        type="button"
                        aria-pressed={mode === "buyer"}
                        onClick={() => changeMode("buyer")}>
                        Buyer Mode
                    </button>

                    <button
                        type="button"
                        aria-pressed={mode === "seller"}
                        onClick={() => changeMode("seller")}>
                        Seller Mode
                    </button>
                    {user?.role === "admin" && (
                        <button
                            type="button"
                            aria-pressed={mode === "admin"}
                            onClick={() => changeMode("admin")}>
                            Admin Mode
                        </button>
                    )}
                </div>
            }

            {/* PROFILE HEADER ACTIONS */}
            <div className="profile-toolbar">
                <div>
                    <span className="profile-eyebrow">
                        CAMPUS MAKERS
                    </span>
                    <h2>My Profile</h2>
                </div>

                <div className="profile-toolbar-actions">
                    <button
                        type="button"
                        className="profile-icon-button profile-message-button"
<<<<<<< HEAD
                        aria-label={
                            unreadMessages > 0
                                ? `Messages, ${unreadMessages} unread`
                                : "Messages"
                        }
=======
                        aria-label={unreadMessages > 0
                            ? `Messages, ${unreadMessages} unread`
                            : "Messages"}
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
                        title="Messages"
                        onClick={() => {
                            setNotice("");
                            setSelectedConversation(null);
                            if (isGuest) {
                                goToLogin();
                                return;
                            }
                            setShowMessages(true);
                        }}>
                        ✉
                        {unreadMessages > 0 && (
                            <span
                                className="profile-unread-badge"
                                aria-hidden="true">
<<<<<<< HEAD
                                {unreadMessages > 99
                                    ? "99+"
                                    : unreadMessages}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        className="profile-icon-button profile-cart-button"
                        aria-label={`Shopping cart, ${cartCount} items`}
                        title="Cart"
                        onClick={onOpenCart}>
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round">
                            <circle cx="9" cy="21" r="1" />
                            <circle cx="20" cy="21" r="1" />
                            <path d="M1 1h4l2.7 13.3a2 2 0 0 0 2 1.7h9.7a2 2 0 0 0 2-1.7L23 6H6" />
                        </svg>
                        {cartCount > 0 && (
                            <span
                                className="profile-cart-count"
                                aria-hidden="true">
                                {cartCount > 99
                                    ? "99+"
                                    : cartCount}
=======
                                {unreadMessages > 99 ? "99+" : unreadMessages}
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        className="profile-icon-button"
                        aria-label="Settings"
                        title="Settings"
                        onClick={() => {
                            setNotice("");
                            if (isGuest) {
                                goToLogin();
                                return;
                            }
                            setShowSettings(true);
                        }}>
                        ⚙
                    </button>
                </div>
            </div>

            {/* INSTAGRAM-STYLE PROFILE HEADER */}
            <div className="profile-header">
                {/* CLICKABLE PROFILE PICTURE */}
                <button
                    type="button"
                    className="profile-avatar"
                    aria-label="View profile picture"
                    aria-haspopup="dialog"
                    onClick={() => setShowAvatarPreview(true)}>
                    {profile.image ? (
                        <img
                            src={profile.image}
                            alt=""
                            className="profile-avatar-image"
                        />
                    ) : (
                        profile.name?.charAt(0).toUpperCase() ||
                        "C"
                    )}
                </button>

                <div
                    className="profile-social-stats"
                    aria-label="Profile statistics">
                    <div>
                        <strong>
                            {postsError ? "—" : myPosts.length}
                        </strong>
                        <span>Posts</span>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            setConnectionPanel("following")
                        }>
                        <strong>
                            {isGuest
                                ? 0
                                : follow.ready && !follow.error
                                  ? follow.followingCount
                                  : "—"}
                        </strong>
                        <span>Following</span>
                    </button>
                    <button
                        type="button"
                        onClick={() =>
                            setConnectionPanel("followers")
                        }>
                        <strong>
                            {isGuest
                                ? 0
                                : follow.ready && !follow.error
                                  ? follow.followerCount
                                  : "—"}
                        </strong>
                        <span>Followers</span>
                    </button>
                </div>
            </div>

            {/* NAME, USERNAME AND BIO */}
            <div className="profile-bio">
                <h3>
                    {mode === "seller"
                        ? (shopNameOverride ??
                          user?.store?.name ??
                          profile.name)
                        : profile.name}
                </h3>

                <p className="profile-username">
                    @{profile.username}
                </p>

                <p className="profile-description">
                    {profile.bio || (
                        <button
                            type="button"
                            className="login-text-button"
                            onClick={() =>
                                setShowEditProfile(true)
                            }>
                            Add bio
                        </button>
                    )}
                </p>
            </div>

            {/* EDIT PROFILE - ONLY MAIN PROFILE ACTION */}
            <button
                type="button"
                className="profile-edit-button"
                onClick={() => {
                    setNotice("");
                    if (isGuest) {
                        goToLogin();
                        return;
                    }
                    setShowEditProfile(true);
                }}>
                Edit Profile
            </button>

            {mode === "admin" && <AdminPanel />}

            {connectionPanel && (
                <section
                    className="profile-panel profile-connections"
                    aria-label={connectionPanel}>
                    <div className="profile-panel-heading">
                        <h3>
                            {connectionPanel === "following"
                                ? "Following"
                                : "Followers"}
                        </h3>
                        <button
                            type="button"
                            className="profile-connection-close"
                            onClick={() =>
                                setConnectionPanel(null)
                            }>
                            Close
                        </button>
                    </div>
                    {follow.error ? (
                        <p role="alert">{follow.error}</p>
                    ) : (connectionPanel === "following"
                          ? following
                          : followers
                      ).length ? (
                        <div className="profile-connection-list">
                            {(connectionPanel === "following"
                                ? following
                                : followers
                            ).map((person) => (
                                <button
                                    type="button"
                                    key={person.id}
                                    onClick={() => {
                                        window.location.hash = `seller/${encodeURIComponent(person.username)}`;
                                    }}>
                                    {person.name && (
                                        <strong>
                                            {person.name}{" "}
                                        </strong>
                                    )}
                                    @{person.username}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <p className="seller-empty-state">
                            {connectionPanel === "following"
                                ? "You are not following anyone yet."
                                : "No followers yet."}
                        </p>
                    )}
                </section>
            )}

            {/* BECOME A SELLER */}
            {!isGuest && !hasSellerAccess && (
                <section className="profile-seller-invite">
                    <div>
                        <h3>
                            Have something to create or sell?
                        </h3>
                        <p>
                            Become a Campus Maker and share your
                            work with students on campus.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="profile-become-seller-button"
                        onClick={() => {
                            setNotice("");
                            setShowSellerSignup(true);
                        }}>
                        {user?.store
                            ? "View Seller Registration →"
                            : "Become a Seller →"}
                    </button>
                </section>
            )}

            {/* DEMO NOTICES */}
            {notice && (
                <div className="profile-notice" role="status">
                    <span>{notice}</span>

                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setNotice("")}>
                        ×
                    </button>
                </div>
            )}

            {/* PROFILE TABS */}
            <div className="profile-tabs">
                {(mode === "admin" ? [] : tabs).map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        aria-pressed={activeTab === tab}
                        onClick={() => {
                            setActiveTab(tab);
                            setNotice("");
                        }}>
                        {tab === "Appointments" ? "Appt" : tab}
                    </button>
                ))}
            </div>

            {isGuest ? (
                <section
                    className="profile-empty-tab"
                    aria-label={`${activeTab} empty`}>
                    <h3>Nothing here yet</h3>
                    <p>
                        <a href="#login">Log in</a> to start
                        exploring your Campus Makers.
                    </p>
                </section>
            ) : (
                <>
                    {mode === "seller" &&
                        activeTab === "Posts" && (
                            <section className="profile-panel seller-panel">
                                <div className="profile-panel-heading">
                                    <h3>Your posts</h3>
                                    <span className="profile-count">
                                        {postsError
                                            ? "—"
                                            : myPosts.length}{" "}
                                        posts
                                    </span>
                                </div>
                                {!postsError &&
                                    myPosts.length === 0 && (
                                        <p className="seller-section-description">
                                            Share your latest
                                            work with your
                                            campus.
                                        </p>
                                    )}
                                <button
                                    type="button"
                                    className="profile-action-button profile-action-primary seller-section-action"
                                    onClick={openCreatePost}>
                                    + Create post
                                </button>
                                {postsError ? (
                                    <p role="alert">
                                        {postsError}
                                    </p>
                                ) : myPosts.length ? (
                                    <div className="profile-post-feed">
<<<<<<< HEAD
                                        {myPostColumns.map(
                                            (
                                                column,
                                                columnIndex
                                            ) => (
                                                <div
                                                    className="profile-post-column"
                                                    key={
                                                        columnIndex
                                                    }>
                                                    {column.map(
                                                        (
                                                            post
                                                        ) => (
                                                            <div
                                                                className="profile-own-post"
                                                                key={
                                                                    post.id
                                                                }>
                                                                <div className="profile-post-actions">
                                                                    <details className="profile-post-menu">
                                                                        <summary aria-label="Post options">
                                                                            ⋯
                                                                        </summary>

                                                                        <div className="profile-post-menu-options">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    openEditPost(
                                                                                        post
                                                                                    )
                                                                                }>
                                                                                ✎
                                                                                Edit
                                                                                Post
                                                                            </button>

                                                                            <button
                                                                                type="button"
                                                                                className="profile-post-menu-delete"
                                                                                disabled={
                                                                                    deletingPostId ===
                                                                                    post.id
                                                                                }
                                                                                onClick={() =>
                                                                                    deletePost(
                                                                                        post
                                                                                    )
                                                                                }>
                                                                                {deletingPostId ===
                                                                                post.id
                                                                                    ? "Deleting..."
                                                                                    : "Delete Post"}
                                                                            </button>
                                                                        </div>
                                                                    </details>
                                                                </div>
                                                                <PostCard
                                                                    post={toExploreCardPost(
                                                                        post
                                                                    )}
                                                                    onOpenPost={(
                                                                        id
                                                                    ) => {
                                                                        window.location.hash = `explore/${id}`;
                                                                    }}
                                                                    onOpenSeller={() => {
                                                                        window.location.hash =
                                                                            "profile";
                                                                    }}
                                                                />

                                                                <ReviewStatus
                                                                    item={
                                                                        post
                                                                    }
                                                                    kind="posts"
                                                                    onResubmitted={() =>
                                                                        onPostUpdated?.(
                                                                            {
                                                                                ...post,
                                                                                id: String(
                                                                                    post.id
                                                                                ).replace(
                                                                                    /^post-/,
                                                                                    ""
                                                                                ),
                                                                                moderationStatus:
                                                                                    "pending"
                                                                            }
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            )
                                        )}
=======
                                        {myPosts.map((post) => (
                                            <div
                                                className="profile-own-post"
                                                key={post.id}>
                                                <div className="profile-post-actions">
                                                    <SaveButton
                                                        item={
                                                            post
                                                        }
                                                        viewerId={
                                                            user?.id
                                                        }
                                                    />
                                                    <AdminPostPin
                                                        post={
                                                            post
                                                        }
                                                    />
                                                    <details className="profile-post-menu">
                                                        <summary aria-label="Post options">
                                                            ⋯
                                                        </summary>

                                                        <div className="profile-post-menu-options">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openEditPost(
                                                                        post
                                                                    )
                                                                }>
                                                                ✎
                                                                Edit
                                                                Post
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="profile-post-menu-delete"
                                                                disabled={
                                                                    deletingPostId ===
                                                                    post.id
                                                                }
                                                                onClick={() =>
                                                                    deletePost(
                                                                        post
                                                                    )
                                                                }>
                                                                {deletingPostId ===
                                                                post.id
                                                                    ? "Deleting..."
                                                                    : "Delete Post"}
                                                            </button>
                                                        </div>
                                                    </details>
                                                </div>
                                                <PostCard
                                                    allowSave={
                                                        false
                                                    }
                                                    allowPin={
                                                        false
                                                    }
                                                    post={toExploreCardPost(
                                                        post
                                                    )}
                                                    onOpenPost={(
                                                        id
                                                    ) => {
                                                        window.location.hash = `explore/${id}`;
                                                    }}
                                                    onOpenSeller={(
                                                        creator
                                                    ) => {
                                                        window.location.hash = `seller/${encodeURIComponent(creator.slice(1))}`;
                                                    }}
                                                />

                                                <ReviewStatus
                                                    item={post}
                                                    kind="posts"
                                                    onResubmitted={() =>
                                                        onPostUpdated?.(
                                                            {
                                                                ...post,
                                                                id: String(
                                                                    post.id
                                                                ).replace(
                                                                    /^post-/,
                                                                    ""
                                                                ),
                                                                moderationStatus:
                                                                    "pending"
                                                            }
                                                        )
                                                    }
                                                />
                                            </div>
                                        ))}
>>>>>>> b03276084ec186078a76bb34e705a5a08f33af85
                                    </div>
                                ) : (
                                    <p className="seller-empty-state">
                                        No posts yet. Create
                                        your first post to share
                                        your work.
                                    </p>
                                )}
                            </section>
                        )}
                    {/* SELLER: LISTINGS */}
                    {mode === "seller" &&
                        hasSellerAccess &&
                        activeTab === "Listings" && (
                            <section className="profile-listings seller-panel">
                                <div className="profile-panel-heading">
                                    <h3>Your Listings</h3>

                                    <span className="profile-count">
                                        {myListings.length}{" "}
                                        items
                                    </span>
                                </div>

                                <p className="seller-section-description">
                                    Manage the items you offer
                                    to your campus.
                                </p>
                                <button
                                    type="button"
                                    className="profile-action-button profile-action-primary seller-section-action"
                                    onClick={openCreateListing}>
                                    + Add Listing
                                </button>

                                <div className="profile-listings-grid">
                                    {myListings.map(
                                        (listing) => (
                                            <article
                                                className="profile-listing-card"
                                                key={
                                                    listing.id
                                                }>
                                                <ListingGallery
                                                    images={
                                                        listing.images
                                                    }
                                                    productName={
                                                        listing.name
                                                    }
                                                />

                                                <h4>
                                                    {
                                                        listing.name
                                                    }
                                                </h4>

                                                <p>
                                                    $
                                                    {listing.price.toFixed(
                                                        2
                                                    )}
                                                </p>

                                                <span>
                                                    {
                                                        listing.status
                                                    }
                                                </span>

                                                <SalePrice
                                                    item={
                                                        listing
                                                    }
                                                />
                                                {!listing.isDraft && (
                                                    <ReviewStatus
                                                        item={
                                                            listing
                                                        }
                                                        kind="listings"
                                                        onResubmitted={() =>
                                                            setMyListings(
                                                                (
                                                                    current
                                                                ) =>
                                                                    current.map(
                                                                        (
                                                                            p
                                                                        ) =>
                                                                            p.id ===
                                                                            listing.id
                                                                                ? {
                                                                                      ...p,
                                                                                      moderationStatus:
                                                                                          "pending",
                                                                                      status: "Pending approval"
                                                                                  }
                                                                                : p
                                                                    )
                                                            )
                                                        }
                                                    />
                                                )}
                                                {/* Seller management actions: no Save icon on owned listings. */}
                                                <div className="profile-listing-management">
                                                    <button
                                                        type="button"
                                                        className="profile-listing-edit"
                                                        onClick={() =>
                                                            openEditListing(
                                                                listing
                                                            )
                                                        }>
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="profile-listing-delete"
                                                        onClick={() =>
                                                            deleteListing(
                                                                listing
                                                            )
                                                        }>
                                                        Delete
                                                    </button>
                                                </div>
                                            </article>
                                        )
                                    )}
                                </div>

                                {myListings.length === 0 && (
                                    <p className="seller-empty-state">
                                        No listings yet. Click +
                                        Add Listing to get
                                        started.
                                    </p>
                                )}
                            </section>
                        )}

                    {mode === "seller" &&
                        activeTab === "Orders" && (
                            <OrderHistory role="seller" />
                        )}
                    {/* SELLER: APPOINTMENTS */}
                    {mode === "seller" &&
                        hasSellerAccess &&
                        activeTab === "Appointments" && (
                            <SellerAppointmentManager
                                user={user}
                            />
                        )}

                    {/* SELLER: HOSTED EVENTS */}
                    {mode === "seller" &&
                        hasSellerAccess &&
                        activeTab === "Events" && (
                            <section className="profile-events-section">
                                <h3>My Hosted Events</h3>

                                {hostedEvents.length === 0 ? (
                                    <p className="seller-empty-state">
                                        No hosted events yet.
                                    </p>
                                ) : (
                                    <div className="profile-events-list">
                                        {hostedEvents.map(
                                            (event) => (
                                                <article
                                                    className="profile-event-card"
                                                    key={
                                                        event.id
                                                    }>
                                                    <h4>
                                                        {event.event_title ||
                                                            "Campus Event"}
                                                    </h4>

                                                    <p>
                                                        {new Date(
                                                            event.event_starts_at
                                                        ).toLocaleString(
                                                            "en-US",
                                                            {
                                                                dateStyle:
                                                                    "medium",
                                                                timeStyle:
                                                                    "short"
                                                            }
                                                        )}
                                                    </p>

                                                    <p>
                                                        {event.event_location ||
                                                            "Location TBD"}
                                                    </p>

                                                    <button
                                                        type="button"
                                                        className="profile-event-button"
                                                        onClick={() =>
                                                            onOpenEvent?.(
                                                                event.id
                                                            )
                                                        }>
                                                        View
                                                        Event
                                                    </button>
                                                </article>
                                            )
                                        )}
                                    </div>
                                )}
                            </section>
                        )}

                    {/* BUYER: PICKUPS */}
                    {mode === "buyer" &&
                        activeTab === "Pickups" && (
                            <OrderHistory active />
                        )}

                    {/* BUYER: PURCHASES */}
                    {mode === "buyer" &&
                        activeTab === "Purchases" && (
                            <OrderHistory />
                        )}

                    {/* BUYER: JOINED EVENTS */}
                    {mode === "buyer" &&
                        activeTab === "Events" && (
                            <section className="profile-events-section">
                                <h3>My Joined Events</h3>

                                {joinedEvents.length === 0 ? (
                                    <p className="profile-events-empty">
                                        You haven't joined any
                                        events yet.
                                    </p>
                                ) : (
                                    <div className="profile-events-list">
                                        {joinedEvents.map(
                                            (event) => (
                                                <article
                                                    className="profile-event-card"
                                                    key={
                                                        event.id
                                                    }>
                                                    <h4>
                                                        {event.event_title ||
                                                            "Campus Event"}
                                                    </h4>

                                                    <p>
                                                        {new Date(
                                                            event.event_starts_at
                                                        ).toLocaleString(
                                                            "en-US",
                                                            {
                                                                dateStyle:
                                                                    "medium",
                                                                timeStyle:
                                                                    "short"
                                                            }
                                                        )}
                                                    </p>

                                                    <p>
                                                        {event.event_location ||
                                                            "Location TBD"}
                                                    </p>

                                                    <div className="profile-event-actions">
                                                        <button
                                                            type="button"
                                                            className="profile-event-button"
                                                            onClick={() =>
                                                                onOpenEvent?.(
                                                                    event.id
                                                                )
                                                            }>
                                                            View
                                                            Event
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="profile-event-leave"
                                                            onClick={() =>
                                                                onLeaveEvent?.(
                                                                    event.id
                                                                )
                                                            }>
                                                            Leave
                                                            Event
                                                        </button>
                                                    </div>
                                                </article>
                                            )
                                        )}
                                    </div>
                                )}
                            </section>
                        )}

                    {/* BUYER: SAVED */}
                    {mode === "buyer" &&
                        activeTab === "Saved" && (
                            <SavedCollection />
                        )}
                </>
            )}

            {/* ENLARGED PROFILE PICTURE PREVIEW */}
            {showAvatarPreview && (
                <div
                    className="profile-avatar-overlay"
                    role="presentation"
                    onClick={(event) => {
                        if (
                            event.target === event.currentTarget
                        ) {
                            setShowAvatarPreview(false);
                        }
                    }}>
                    <div
                        className="profile-avatar-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Profile picture preview">
                        <button
                            ref={avatarCloseButtonRef}
                            type="button"
                            className="profile-avatar-close"
                            aria-label="Close profile picture"
                            onClick={() =>
                                setShowAvatarPreview(false)
                            }>
                            ×
                        </button>

                        <div className="profile-avatar-large">
                            {profile.image ? (
                                <img
                                    src={profile.image}
                                    alt="Your profile"
                                />
                            ) : (
                                profile.name
                                    ?.charAt(0)
                                    .toUpperCase() || "C"
                            )}
                        </div>

                        <p>Profile Picture</p>
                        <input
                            ref={photoInputRef}
                            type="file"
                            hidden
                            accept="image/jpeg,image/png,image/webp"
                            onChange={changePhoto}
                        />
                        <button
                            type="button"
                            className="profile-edit-button"
                            disabled={uploadingPhoto}
                            onClick={() =>
                                isGuest
                                    ? goToLogin()
                                    : photoInputRef.current?.click()
                            }>
                            {uploadingPhoto
                                ? "Uploading…"
                                : "Change profile picture"}
                        </button>
                        {photoError && (
                            <p role="alert">{photoError}</p>
                        )}
                    </div>
                </div>
            )}
            {cropFile && (
                <ProfilePhotoCropper
                    file={cropFile}
                    onApply={applyCroppedPhoto}
                    onCancel={cancelPhotoCrop}
                    saving={uploadingPhoto}
                />
            )}
        </div>
    );
}

export default Profile;
