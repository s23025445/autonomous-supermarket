// Product names lead to a day where the product appears in the audit trail.
export default function ProductLink({ product, go, day }) {
  return (
    <button
      className="product-link"
      title={`See ${product.name} on Day ${day || product.trace_day}`}
      onClick={() => go(day || product.trace_day, product.id)}
    >
      {product.name} ↗
    </button>
  );
}
