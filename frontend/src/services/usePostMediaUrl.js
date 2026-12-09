import { useEffect, useState } from "react";
import { authFetch } from "./authApi";

export function usePostMediaUrl(url) {
    const [resolved, setResolved] = useState(url);

    useEffect(() => {
        setResolved(url);
        if (!url || !url.includes("/api/uploads/post-media/")) return;
        let active = true;
        let objectUrl;
        authFetch(url)
            .then((response) => {
                if (!response.ok) throw new Error("Post media unavailable");
                return response.blob();
            })
            .then((blob) => {
                objectUrl = URL.createObjectURL(blob);
                if (active) setResolved(objectUrl);
                else URL.revokeObjectURL(objectUrl);
            })
            .catch(() => {});
        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [url]);

    return resolved;
}
