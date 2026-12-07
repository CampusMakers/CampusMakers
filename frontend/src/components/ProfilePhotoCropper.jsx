import { useEffect, useRef, useState } from "react";
import "./ProfilePhotoCropper.css";

const STAGE_SIZE = 320;
const CROP_SIZE = 260;
const OUTPUT_SIZE = 480;
const MAX_ZOOM = 4;

const clamp = (value, min, max) =>
    Math.min(max, Math.max(min, value));

export default function ProfilePhotoCropper({
    file,
    onApply,
    onCancel,
    saving = false
}) {
    const [image, setImage] = useState(null);
    const [zoom, setZoom] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [error, setError] = useState("");

    const stageRef = useRef(null);
    const pointersRef = useRef(new Map());
    const gestureRef = useRef(null);
    const zoomRef = useRef(1);
    const positionRef = useRef({ x: 0, y: 0 });
    const previousStageSizeRef = useRef(STAGE_SIZE);

    const [stageSize, setStageSize] = useState(STAGE_SIZE);

    // Track the actual editor size on phones, tablets, and desktops.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;

        const observer = new ResizeObserver(([entry]) => {
            const width = entry.contentRect.width;

            if (width > 0) {
                setStageSize(width);
            }
        });

        observer.observe(stage);

        return () => observer.disconnect();
    }, []);

    // Load the selected photo without uploading it.
    useEffect(() => {
        const url = URL.createObjectURL(file);
        const photo = new Image();

        photo.onload = () => {
            setImage(photo);
            setError("");
        };

        photo.onerror = () => {
            setError("Could not load this picture.");
        };

        photo.src = url;

        return () => {
            photo.onload = null;
            photo.onerror = null;
            URL.revokeObjectURL(url);
        };
    }, [file]);

    // Scale the image to cover the entire responsive editing square.
    const baseScale = image
        ? stageSize /
          Math.min(image.naturalWidth, image.naturalHeight)
        : 1;

    // Keep the crop circle proportional to the editing square.
    const cropSize = stageSize * (CROP_SIZE / STAGE_SIZE);
    const imageWidth = image
        ? image.naturalWidth * baseScale * zoom
        : 0;

    const imageHeight = image
        ? image.naturalHeight * baseScale * zoom
        : 0;

    // Keep the photo covering the entire circle while dragging.
    const moveImage = (next, currentZoom = zoomRef.current) => {
        if (!image) return;

        const width =
            image.naturalWidth * baseScale * currentZoom;
        const height =
            image.naturalHeight * baseScale * currentZoom;

        // Prevent dragging the photo far enough to reveal empty edges.
        const maxX = Math.max(0, (width - stageSize) / 2);
        const maxY = Math.max(0, (height - stageSize) / 2);

        const bounded = {
            x: clamp(next.x, -maxX, maxX),
            y: clamp(next.y, -maxY, maxY)
        };

        positionRef.current = bounded;
        setPosition(bounded);
    };

    // Preserve photo positioning when the editor changes size.
    useEffect(() => {
        const previousSize = previousStageSizeRef.current;
        previousStageSizeRef.current = stageSize;

        if (!image) return;

        const ratio = stageSize / previousSize;

        moveImage({
            x: positionRef.current.x * ratio,
            y: positionRef.current.y * ratio
        });
    }, [image, stageSize]);

    const changeZoom = (value) => {
        const next = clamp(value, 1, MAX_ZOOM);

        zoomRef.current = next;
        setZoom(next);
        moveImage(positionRef.current, next);
    };

    const getDistance = (points) =>
        Math.hypot(
            points[0].x - points[1].x,
            points[0].y - points[1].y
        );

    const getCenter = (points) => ({
        x: (points[0].x + points[1].x) / 2,
        y: (points[0].y + points[1].y) / 2
    });

    // Drag with a mouse or finger; pinch with two fingers.
    const handlePointerDown = (event) => {
        event.currentTarget.setPointerCapture(event.pointerId);

        pointersRef.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY
        });

        const points = [...pointersRef.current.values()];

        if (points.length === 1) {
            gestureRef.current = {
                type: "drag",
                start: points[0],
                position: { ...positionRef.current }
            };
        } else if (points.length === 2) {
            gestureRef.current = {
                type: "pinch",
                distance: getDistance(points),
                center: getCenter(points),
                zoom: zoomRef.current,
                position: { ...positionRef.current }
            };
        }
    };

    const handlePointerMove = (event) => {
        if (!pointersRef.current.has(event.pointerId)) return;

        pointersRef.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY
        });

        const points = [...pointersRef.current.values()];
        const gesture = gestureRef.current;

        if (!gesture) return;

        if (points.length === 1 && gesture.type === "drag") {
            moveImage({
                x:
                    gesture.position.x +
                    points[0].x -
                    gesture.start.x,
                y:
                    gesture.position.y +
                    points[0].y -
                    gesture.start.y
            });
        }

        if (points.length === 2 && gesture.type === "pinch") {
            const nextZoom = clamp(
                gesture.zoom *
                    (getDistance(points) /
                        Math.max(1, gesture.distance)),
                1,
                MAX_ZOOM
            );

            const center = getCenter(points);

            zoomRef.current = nextZoom;
            setZoom(nextZoom);

            moveImage(
                {
                    x:
                        gesture.position.x +
                        center.x -
                        gesture.center.x,
                    y:
                        gesture.position.y +
                        center.y -
                        gesture.center.y
                },
                nextZoom
            );
        }
    };

    const handlePointerEnd = (event) => {
        pointersRef.current.delete(event.pointerId);

        const points = [...pointersRef.current.values()];

        gestureRef.current =
            points.length === 1
                ? {
                      type: "drag",
                      start: points[0],
                      position: { ...positionRef.current }
                  }
                : null;
    };

    // Mouse wheel and trackpad scrolling control zoom.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage || !image) return;

        const handleWheel = (event) => {
            event.preventDefault();

            changeZoom(
                zoomRef.current +
                    (event.deltaY < 0 ? 0.1 : -0.1)
            );
        };

        stage.addEventListener("wheel", handleWheel, {
            passive: false
        });

        return () =>
            stage.removeEventListener("wheel", handleWheel);
    }, [image, stageSize]);

    // Allow Escape to close the photo editor.
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === "Escape") onCancel();
        };

        document.addEventListener("keydown", handleKeyDown);
        return () =>
            document.removeEventListener(
                "keydown",
                handleKeyDown
            );
    }, [onCancel, saving]);

    // Export exactly the square shown inside the fixed circle.
    const handleApply = () => {
        if (!image || error) return;

        try {
            const canvas = document.createElement("canvas");
            canvas.width = OUTPUT_SIZE;
            canvas.height = OUTPUT_SIZE;

            const context = canvas.getContext("2d");
            if (!context) throw new Error("Canvas unavailable");

            const scale = OUTPUT_SIZE / cropSize;
            context.drawImage(
                image,
                ((cropSize - imageWidth) / 2 + position.x) *
                    scale,
                ((cropSize - imageHeight) / 2 + position.y) *
                    scale,
                imageWidth * scale,
                imageHeight * scale
            );

            onApply(canvas.toDataURL("image/jpeg", 0.85));
        } catch {
            setError("Could not save your adjusted picture.");
        }
    };

    return (
        <div className="profile-crop-overlay">
            <div
                className="profile-crop-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="profile-crop-title">
                <h2 id="profile-crop-title">
                    Adjust Profile Picture
                </h2>

                <p>Drag your photo to reposition it.</p>

                <div
                    ref={stageRef}
                    className="profile-crop-stage"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerEnd}
                    onPointerCancel={handlePointerEnd}>
                    {image && (
                        <img
                            className="profile-crop-image"
                            src={image.src}
                            alt=""
                            draggable={false}
                            style={{
                                width: imageWidth,
                                height: imageHeight,
                                left: `calc(50% + ${position.x}px)`,
                                top: `calc(50% + ${position.y}px)`
                            }}
                        />
                    )}

                    <div className="profile-crop-circle" />

                    {!image && !error && (
                        <span className="profile-crop-loading">
                            Loading picture...
                        </span>
                    )}
                </div>

                <div className="profile-crop-zoom">
                    <span aria-hidden="true">−</span>
                    <input
                        type="range"
                        min="1"
                        max={MAX_ZOOM}
                        step="0.05"
                        value={zoom}
                        aria-label="Photo zoom"
                        onChange={(event) =>
                            changeZoom(
                                Number(event.target.value)
                            )
                        }
                    />
                    <span aria-hidden="true">+</span>
                </div>

                <p className="profile-crop-hint">
                    Scroll to zoom, or pinch on a touchscreen.
                </p>

                {error && <p role="alert">{error}</p>}

                <div className="profile-crop-actions">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={saving}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="profile-crop-apply"
                        onClick={handleApply}
                        disabled={
                            !image || Boolean(error) || saving
                        }>
                        {saving ? "Saving..." : "Apply"}
                    </button>
                </div>
            </div>
        </div>
    );
}
