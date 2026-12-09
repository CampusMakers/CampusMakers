import { canDismissItem } from "../services/dismissedItems";
import "./DismissItem.css";
export default function DismissItem({
    item,
    onDismiss,
    label,
    disabled = false
}) {
    if (!canDismissItem(item)) return null;
    return (
        <div className="dismiss-item-row">
            <button
                type="button"
                disabled={disabled}
                className="dismiss-item"
                aria-label={`Remove ${label || item.title || "item"} from my list`}
                title="Remove from my list"
                onClick={(event) => {
                    event.stopPropagation();
                    onDismiss(item);
                }}>
                <svg
                    viewBox="0 0 20 20"
                    width="12"
                    height="12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true">
                    <path d="m5 5 10 10M15 5 5 15" />
                </svg>
            </button>
        </div>
    );
}
export function DismissNotice({ state }) {
    if (!state.removed) return null;
    return (
        <div className="dismiss-notice" role="status">
            Removed from your list.
            <button type="button" onClick={state.undo}>
                Undo
            </button>
        </div>
    );
}
