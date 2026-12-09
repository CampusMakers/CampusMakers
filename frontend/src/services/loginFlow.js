const KEY = "campus-makers-login-return";
let pending = null;
let pendingRequest = null;
const safeRoute = (value) =>
    typeof value === "string" &&
    /^#[a-z]/i.test(value) &&
    !value.startsWith("#login")
        ? value
        : "#home";
export function requestLogin(
    action = "continue",
    resume = false
) {
    pendingRequest = { action, from: safeRoute(window.location.hash), resume };
    window.dispatchEvent(new CustomEvent("campus-makers-login-request", { detail: { action } }));
    return false;
}
export function cancelLoginRequest() {
    pendingRequest = null;
}
export function confirmLoginRequest() {
    if (!pendingRequest) return false;
    pending = { from: pendingRequest.from, resume: pendingRequest.resume };
    pendingRequest = null;
    try {
        sessionStorage.setItem(KEY, JSON.stringify(pending));
    } catch {
        /* In-memory fallback. */
    }
    window.location.hash = "login";
    return true;
}
function read() {
    try {
        return (
            JSON.parse(sessionStorage.getItem(KEY)) || pending
        );
    } catch {
        return pending;
    }
}
export function finishLogin(cancel = false) {
    const context = read();
    const target =
        cancel || context?.resume
            ? safeRoute(context?.from)
            : "#profile";
    pending = null;
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        /* Storage unavailable. */
    }
    window.location.hash = target;
}
