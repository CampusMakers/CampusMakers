export function submitMessageOnEnter(event) {
    if (
        event.key !== "Enter" ||
        event.shiftKey ||
        event.nativeEvent?.isComposing ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.nativeEvent?.keyCode === 229
    )
        return;
    event.preventDefault();
    if (event.repeat) return;
    event.currentTarget.form?.requestSubmit();
}
