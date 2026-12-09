import { useEffect, useState } from "react";
import { api } from "../services/api";
import DraftsDialog from "./DraftsDialog";
import "./SaveToFolderDialog.css";
export default function SaveToFolderDialog({
    kind,
    itemId,
    onSaved,
    onClose
}) {
    const [folders, setFolders] = useState([]);
    const [selected, setSelected] = useState("all");
    const [name, setName] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);
    useEffect(() => {
        let live = true;
        api("/saved-folders")
            .then((rows) => {
                if (live) setFolders(rows);
            })
            .catch(() => {
                if (live)
                    setError(
                        "Folders could not be loaded. You can still save to Your saved."
                    );
            })
            .finally(() => {
                if (live) setLoading(false);
            });
        return () => {
            live = false;
        };
    }, []);
    async function save(event) {
        event.preventDefault();
        if (busy || (selected === "new" && !name.trim()))
            return;
        setBusy(true);
        setError("");
        let wasSaved = saved;
        try {
            let folderId = selected;
            if (selected === "new") {
                const folder = await api("/saved-folders", {
                    method: "POST",
                    body: JSON.stringify({ name: name.trim() })
                });
                setFolders((current) => [...current, folder]);
                setSelected(String(folder.id));
                setName("");
                folderId = String(folder.id);
            }
            if (!wasSaved) {
                await api(`/saved-${kind}/${itemId}`, {
                    method: "PUT"
                });
                wasSaved = true;
                setSaved(true);
                onSaved();
                window.dispatchEvent(
                    new window.CustomEvent(
                        "campus-makers-saved-change",
                        {
                            detail: {
                                kind,
                                id: itemId,
                                saved: true
                            }
                        }
                    )
                );
            }
            if (folderId !== "all")
                await api(`/saved-folders/${folderId}/items`, {
                    method: "PUT",
                    body: JSON.stringify({ kind, itemId })
                });

            onClose();
        } catch (failure) {
            setError(
                wasSaved
                    ? `Saved to Your saved, but the folder could not be updated. ${failure.message}`
                    : failure.message
            );
        } finally {
            setBusy(false);
        }
    }
    return (
        <DraftsDialog
            title="Save to"
            label="Save to collection"
            onClose={() => {
                if (!busy) onClose();
            }}>
            <form
                className="save-destination-form"
                onSubmit={save}>
                <p>
                    Everything you save appears in Your saved.
                    You can also add it to a folder.
                </p>
                <fieldset disabled={busy}>
                    <legend>Choose where to save</legend>
                    <label>
                        <input
                            type="radio"
                            name="save-destination"
                            value="all"
                            checked={selected === "all"}
                            onChange={() => setSelected("all")}
                        />
                        <span>Your saved</span>
                    </label>
                    {folders.map((folder) => (
                        <label key={folder.id}>
                            <input
                                type="radio"
                                name="save-destination"
                                value={folder.id}
                                checked={
                                    selected ===
                                    String(folder.id)
                                }
                                onChange={() =>
                                    setSelected(
                                        String(folder.id)
                                    )
                                }
                            />
                            <span>{folder.name}</span>
                        </label>
                    ))}
                    <label>
                        <input
                            type="radio"
                            name="save-destination"
                            value="new"
                            checked={selected === "new"}
                            onChange={() => setSelected("new")}
                        />
                        <span>+ Create a folder</span>
                    </label>
                    {selected === "new" && (
                        <label className="save-folder-name">
                            Folder name
                            <input
                                required
                                value={name}
                                maxLength={60}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                placeholder="e.g. Gift ideas"
                            />
                        </label>
                    )}
                </fieldset>
                {loading && (
                    <p role="status">Loading folders…</p>
                )}
                {error && <p role="alert">{error}</p>}
                <button
                    type="submit"
                    disabled={
                        busy ||
                        (selected === "new" && !name.trim())
                    }>
                    {busy ? "Saving…" : "Save"}
                </button>
            </form>
        </DraftsDialog>
    );
}
