import { useRef, useState } from "react";
import "./MediaCarousel.css";
import { usePostMediaUrl } from "../services/usePostMediaUrl";
import ImageLightbox from "./ImageLightbox";

export default function MediaCarousel({
    items,
    caption = "Post media",
    onRemove,
    onDimensions,
    showNavigation = true,
    allowExpand = false
}) {
    const [index, setIndex] = useState(0);
    const [expanded, setExpanded] = useState(false);
    const [firstSize, setFirstSize] = useState(null);
    const touch = useRef(null);
    const currentIndex = showNavigation
        ? Math.min(index, Math.max(0, items.length - 1))
        : 0;
    const item = items[currentIndex];
    const mediaUrl = usePostMediaUrl(item?.url);
    if (!item) return null;
    const first = items[0];
    const measured =
        firstSize?.url === first.url ? firstSize : null;
    const ratio =
        first.width && first.height
            ? first.width / first.height
            : measured
              ? measured.width / measured.height
              : 1;
    function move(delta) {
        setIndex(
            (currentIndex + delta + items.length) % items.length
        );
    }
    function loaded(event) {
        const element = event.currentTarget;
        const width =
            element.naturalWidth || element.videoWidth;
        const height =
            element.naturalHeight || element.videoHeight;
        if (!width || !height) return;
        if (currentIndex === 0)
            setFirstSize({ url: first.url, width, height });
        onDimensions?.(item.url, width, height);
    }
    return (
        <section
            className={`media-carousel${allowExpand ? " media-carousel-full-view" : ""}`}
            aria-label="Post media carousel">
            <div
                className="media-carousel-frame"
                style={{ aspectRatio: ratio }}
                onTouchStart={(event) => {
                    if (!showNavigation) return;
                    touch.current = event.touches[0].clientX;
                }}
                onTouchEnd={(event) => {
                    if (
                        showNavigation &&
                        touch.current !== null &&
                        items.length > 1
                    ) {
                        const distance =
                            event.changedTouches[0].clientX -
                            touch.current;
                        if (Math.abs(distance) > 45)
                            move(distance < 0 ? 1 : -1);
                    }
                    touch.current = null;
                }}>
                {item.type === "video" ? (
                    <video
                        key={item.url}
                        src={mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        onLoadedMetadata={loaded}
                        aria-label={`${caption}, video ${currentIndex + 1}`}
                    />
                ) : allowExpand ? (
                    <button type="button" className="media-carousel-expand" aria-label={`View full photo ${currentIndex + 1}`} onClick={() => setExpanded(true)}>
                        <img key={item.url} src={mediaUrl} alt={`${caption}, photo ${currentIndex + 1}`} onLoad={loaded} />
                    </button>
                ) : (
                    <img
                        key={item.url}
                        src={mediaUrl}
                        alt={`${caption}, photo ${currentIndex + 1}`}
                        onLoad={loaded}
                    />
                )}
                {showNavigation && items.length > 1 && (
                    <>
                        <button
                            type="button"
                            className="media-carousel-arrow previous"
                            aria-label="Previous media"
                            onClick={() => move(-1)}>
                            &lsaquo;
                        </button>
                        <button
                            type="button"
                            className="media-carousel-arrow next"
                            aria-label="Next media"
                            onClick={() => move(1)}>
                            &rsaquo;
                        </button>
                    </>
                )}
                {onRemove && (
                    <button
                        type="button"
                        className="media-carousel-remove"
                        aria-label={`Remove media ${currentIndex + 1}`}
                        onClick={() => onRemove(currentIndex)}>
                        &times;
                    </button>
                )}
            </div>
            {showNavigation && items.length > 1 && (
                <div
                    className="media-carousel-dots"
                    aria-label="Choose media">
                    {items.map((media, position) => (
                        <button
                            type="button"
                            key={`${media.url}-${position}`}
                            aria-label={`Media ${position + 1} of ${items.length}`}
                            aria-pressed={
                                position === currentIndex
                            }
                            onClick={() => setIndex(position)}>
                            <span />
                        </button>
                    ))}
                </div>
            )}
            {expanded && <ImageLightbox src={mediaUrl} alt={`${caption}, photo ${currentIndex + 1}`} onClose={() => setExpanded(false)} />}
        </section>
    );
}
