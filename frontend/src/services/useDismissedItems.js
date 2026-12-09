import { useState } from "react";
import {
    canDismissItem,
    dismissalStorageKey,
    isItemDismissed,
    readDismissedItems
} from "./dismissedItems";
export function useDismissedItems(userId, scope) {
    const key = dismissalStorageKey(userId, scope);
    const [saved, setSaved] = useState({});
    const [lastRemoved, setLastRemoved] = useState(null);
    const ids = saved[key] || readDismissedItems(key);
    const save = (next) => {
        setSaved((current) => ({ ...current, [key]: next }));
        try {
            localStorage.setItem(key, JSON.stringify(next));
        } catch {
            /* Keep the list usable without browser storage. */
        }
    };
    return {
        isHidden: (item) => isItemDismissed(item, ids),
        dismiss: (item) => {
            if (!userId || !canDismissItem(item)) return;
            save([...new Set([...ids, String(item.id)])]);
            setLastRemoved({ key, id: String(item.id) });
        },
        removed: lastRemoved?.key === key,
        undo: () => {
            save(ids.filter((id) => id !== lastRemoved?.id));
            setLastRemoved(null);
        }
    };
}
