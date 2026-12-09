const gearOutline = Array.from({ length: 8 }, (_, tooth) =>
    [-17, -9, 9, 17].map((offset, corner) => {
        const angle = ((tooth * 45 + offset - 90) * Math.PI) / 180;
        const radius = corner === 1 || corner === 2 ? 10 : 8;
        return `${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`;
    })
).flat();

const paths = {
    message: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    settings: <><path d={`M ${gearOutline.join(" L ")} Z`} /><circle cx="12" cy="12" r="3" /></>,
    cart: <><circle cx="9" cy="20" r="1" /><circle cx="19" cy="20" r="1" /><path d="M2 3h2l2.4 12h13.2l2-9H5" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    list: <><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></>,
    tag: <><path d="M3 3h9l9 9-9 9-9-9z" /><circle cx="8" cy="8" r="1" /></>,
    flag: <path d="M5 22V4m0 1c5-4 9 4 15 0v11c-6 4-10-4-15 0" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
    logout: <><path d="M10 4H4v16h6M14 8l4 4-4 4m4-4H8" /></>,
    close: <path d="M5 5l14 14M19 5 5 19" />,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" />,
    star: <path d="m12 2 3.1 6.3 7 .9-5.1 5 .9 7-5.9-3.3-5.9 3.3.9-7-5.1-5 7-.9z" />,
    edit: <><path d="M4 20h4l11-11-4-4L4 16zM13 7l4 4" /></>
};

export default function ActionIcon({ name, filled = false, size = 20, className = "" }) {
    return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}
