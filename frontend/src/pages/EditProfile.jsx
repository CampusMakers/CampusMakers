import { useRef, useState } from "react";
import "./EditProfile.css";
import ProfilePhotoCropper from "../components/ProfilePhotoCropper";
import { toJpegIfHeic } from "../services/heicToJpeg";

export default function EditProfile({
    profile,
    sellerStore = null,
    onBack,
    onSave
}) {
    const [form, setForm] = useState({
        ...profile,
        shopName: sellerStore?.name || ""
    });
    const [error, setError] = useState("");
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [cropFile, setCropFile] = useState(null);
    const [photoAdjusted, setPhotoAdjusted] = useState(false);

    const photoInputRef = useRef(null);
    const updateField = (field, value) => {
        setForm((current) => ({
            ...current,
            [field]: value
        }));
        setError("");
    };

    const handlePhotoChange = async (event) => {
        let file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;
        try {
            file = await toJpegIfHeic(file);
        } catch {
            setError("Could not convert that HEIC photo. Try a JPG or PNG.");
            return;
        }

        if (!file.type.startsWith("image/")) {
            setError("Please select an image.");
            return;
        }

        setError("");
        setUploading(true);
        setCropFile(file);
    };

    // Apply the adjusted photo to the profile preview.
    const handleCropApply = (croppedImage) => {
        updateField("image", croppedImage);
        setCropFile(null);
        setUploading(false);
        setPhotoAdjusted(true);
    };

    // Close the editor without changing the photo.
    const handleCropCancel = () => {
        setCropFile(null);
        setUploading(false);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        const name = form.name.trim();
        const username = form.username
            .trim()
            .replace(/^@/, "")
            .toLowerCase();
        const bio = form.bio.trim();

        // Only include a shop name when editing a seller profile.
        const shopName = sellerStore
            ? form.shopName.trim()
            : null;

        if (!name || name.length > 80) {
            setError(
                "Display name must be between 1 and 80 characters."
            );
            return;
        }

        if (!/^[a-z0-9._]{3,30}$/.test(username)) {
            setError(
                "Username must be 3–30 characters: letters, numbers, periods, or underscores."
            );
            return;
        }

        if (bio.length > 500) {
            setError("Bio must be 500 characters or fewer.");
            return;
        }

        if (
            sellerStore &&
            (shopName.length < 2 || shopName.length > 80)
        ) {
            setError(
                "Shop name must be between 2 and 80 characters."
            );
            return;
        }

        setSaving(true);
        try {
            await onSave({
                name,
                username,
                bio,
                image: form.image,
                ...(sellerStore ? { shopName } : {})
            });
            setPhotoAdjusted(false);
        } catch (failure) {
            setError(
                failure.message ||
                    "Unable to save profile. Please try again."
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="edit-profile-page">
            <button
                type="button"
                className="edit-profile-back"
                onClick={onBack}>
                ← Back to Profile
            </button>

            <div className="edit-profile-heading">
                <h2>Edit Profile</h2>
                <p>Make your Campus Makers profile your own.</p>
            </div>

            <form
                className="edit-profile-form"
                onSubmit={handleSubmit}>
                {/* PROFILE PICTURE EDITOR */}
                <div className="edit-profile-photo-section">
                    <div className="edit-profile-avatar-wrap">
                        <div className="edit-profile-avatar">
                            {form.image ? (
                                <img
                                    src={form.image}
                                    alt="Your profile preview"
                                />
                            ) : (
                                <span>
                                    {form.name
                                        ?.trim()
                                        .charAt(0)
                                        .toUpperCase() || "C"}
                                </span>
                            )}
                        </div>

                        <button
                            type="button"
                            className="edit-profile-camera-button"
                            aria-label="Change profile picture"
                            onClick={() =>
                                photoInputRef.current?.click()
                            }
                            disabled={uploading}>
                            +
                        </button>
                    </div>

                    <input
                        ref={photoInputRef}
                        className="edit-profile-file-input"
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        disabled={uploading}
                    />

                    <button
                        type="button"
                        className="edit-profile-change-link"
                        onClick={() =>
                            photoInputRef.current?.click()
                        }
                        disabled={uploading}>
                        {uploading
                            ? "Processing photo..."
                            : "Change photo"}
                    </button>

                    {form.image && (
                        <button
                            type="button"
                            className="edit-profile-remove"
                            onClick={() =>
                                updateField("image", "")
                            }>
                            Remove photo
                        </button>
                    )}
                </div>
                {photoAdjusted && (
                    <p
                        className="edit-profile-photo-save-hint"
                        role="status">
                        Photo adjusted! Click Save Changes below
                        to save it to your profile.
                    </p>
                )}
                {/* DISPLAY NAME */}
                <div className="edit-profile-field">
                    <label htmlFor="edit-display-name">
                        Display Name
                    </label>
                    <input
                        id="edit-display-name"
                        type="text"
                        value={form.name}
                        maxLength={80}
                        onChange={(event) =>
                            updateField(
                                "name",
                                event.target.value
                            )
                        }
                        placeholder="Your name"
                        required
                    />
                </div>

                {/* SHOP NAME - SELLER MODE ONLY */}
                {sellerStore && (
                    <div className="edit-profile-field">
                        <label htmlFor="edit-shop-name">
                            Shop Name
                        </label>

                        <input
                            id="edit-shop-name"
                            type="text"
                            value={form.shopName}
                            minLength={2}
                            maxLength={80}
                            onChange={(event) =>
                                updateField(
                                    "shopName",
                                    event.target.value
                                )
                            }
                            placeholder="Enter your shop name"
                            required
                        />

                        <small>
                            Your shop name appears on your
                            seller profile and must be unique.
                        </small>
                    </div>
                )}

                <div className="edit-profile-field">
                    <label htmlFor="edit-username">
                        Username
                    </label>

                    <div className="edit-profile-username-input">
                        <span>@</span>
                        <input
                            id="edit-username"
                            type="text"
                            value={form.username}
                            maxLength={30}
                            autoCapitalize="none"
                            spellCheck={false}
                            onChange={(event) =>
                                updateField(
                                    "username",
                                    event.target.value
                                )
                            }
                            placeholder="username"
                            required
                        />
                    </div>

                    <small>
                        This is how other Campus Makers users
                        will find you.
                    </small>
                </div>

                <div className="edit-profile-field">
                    <label htmlFor="edit-bio">Bio</label>
                    <textarea
                        id="edit-bio"
                        value={form.bio}
                        maxLength={500}
                        rows={4}
                        onChange={(event) =>
                            updateField(
                                "bio",
                                event.target.value
                            )
                        }
                        placeholder="Tell everyone a little about yourself..."
                    />
                    <small>
                        {form.bio.length}/500 characters
                    </small>
                </div>

                {error && (
                    <p
                        className="edit-profile-error"
                        role="alert">
                        {error}
                    </p>
                )}

                <div className="edit-profile-actions">
                    <button
                        type="button"
                        className="edit-profile-cancel"
                        onClick={onBack}>
                        Cancel
                    </button>

                    <button
                        type="submit"
                        className="edit-profile-save"
                        disabled={uploading || saving}>
                        {saving
                            ? "Saving..."
                            : uploading
                              ? "Processing..."
                              : "Save Changes"}
                    </button>
                </div>

                <p className="edit-profile-demo-note">
                    Your profile changes are saved to your
                    account. Photos require the team's
                    Cloudflare R2 storage.
                </p>
            </form>
            {cropFile && (
                <ProfilePhotoCropper
                    file={cropFile}
                    onApply={handleCropApply}
                    onCancel={handleCropCancel}
                />
            )}
        </section>
    );
}
