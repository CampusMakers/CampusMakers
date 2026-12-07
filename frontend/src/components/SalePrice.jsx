export default function SalePrice({ item }) {
    const price = Number(item.price),
        original = Number(item.originalPrice);
    if (!(original > price)) return null;
    return (
        <span className="sale-discount">
            <del>${original.toFixed(2)}</del>{" "}
            <strong>
                {Math.round(
                    ((original - price) / original) * 100
                )}
                % off
            </strong>
        </span>
    );
}
