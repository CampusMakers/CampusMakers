import { useEffect, useState } from "react";
import { setNavigationView } from "./navigation";

export function useNavigationView(
    key,
    initialValue,
    replace = false
) {
    const [initial] = useState(initialValue);
    const [value, setValue] = useState(() => {
        return (
            window.history.state?.profileView?.[key] ?? initial
        );
    });
    useEffect(() => {
        const restore = () =>
            setValue(
                window.history.state?.profileView?.[key] ??
                    initial
            );
        window.addEventListener("popstate", restore);
        window.addEventListener("app-view-change", restore);
        return () => {
            window.removeEventListener("popstate", restore);
            window.removeEventListener(
                "app-view-change",
                restore
            );
        };
    }, [key, initial]);
    const update = (next) => {
        const resolved =
            typeof next === "function" ? next(value) : next;
        if (resolved === value) return;
        setNavigationView(
            key,
            resolved,
            replace || resolved === false || resolved === null
        );
        setValue(resolved);
    };
    return [value, update];
}
