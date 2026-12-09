const KEY = "campusMakersNavigation";

// Mark only entries created inside this app; a direct link must not send
// someone back to an unrelated site when they press an in-app Back button.
export function createNavigation(browser) {
    let depth = browser.history.state?.[KEY]?.depth ?? 0;
    let replacing = false;
    const sync = () => {
        const entry = browser.history.state?.[KEY];
        if (entry?.route === browser.location.hash) {
            depth = entry.depth;
            return;
        }
        if (!replacing) depth += 1;
        replacing = false;
        browser.history.replaceState(
            {
                ...browser.history.state,
                [KEY]: { depth, route: browser.location.hash }
            },
            ""
        );
    };
    if (!browser.history.state?.[KEY]) {
        browser.history.replaceState(
            {
                ...browser.history.state,
                [KEY]: { depth, route: browser.location.hash }
            },
            ""
        );
    }
    browser.addEventListener("popstate", sync);
    browser.addEventListener("hashchange", sync);
    return {
        replaceRoute(route) {
            const hash = `#${route.replace(/^#/, "")}`;
            browser.history.replaceState({ ...browser.history.state, [KEY]: { depth, route: hash } }, "", hash);
        },
        back(fallback = "home") {
            if (
                (browser.history.state?.[KEY]?.depth ?? 0) > 0
            ) {
                browser.history.back();
            } else {
                replacing = true;
                browser.location.replace(
                    `#${fallback.replace(/^#/, "")}`
                );
            }
        },
        setView(key, value, replace = false) {
            const state = browser.history.state || {};
            if (!replace) depth += 1;
            browser.history[
                replace ? "replaceState" : "pushState"
            ](
                {
                    ...state,
                    profileView: {
                        ...state.profileView,
                        [key]: value
                    },
                    [KEY]: {
                        depth,
                        route: browser.location.hash
                    }
                },
                ""
            );
            browser.dispatchEvent(new Event("app-view-change"));
        }
    };
}
let navigation;
export function initializeNavigation() {
    navigation ??= createNavigation(window);
    return navigation;
}
export const goBack = (fallback = "home") =>
    initializeNavigation().back(fallback);
export const setNavigationView = (key, value, replace) =>
    initializeNavigation().setView(key, value, replace);

export const replaceNavigationRoute = route => initializeNavigation().replaceRoute(route);
