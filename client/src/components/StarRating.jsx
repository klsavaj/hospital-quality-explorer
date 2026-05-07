import "./StarRating.css";

// renders filled/empty stars based on rating (out of 5)
function StarRating({ rating, size = 18 }) {
  const stars = [];
  const numRating = parseInt(rating) || 0;

  for (let i = 1; i <= 5; i++) {
    stars.push(
      <svg
        key={i}
        className={`star ${i <= numRating ? "star-filled" : "star-empty"}`}
        width={size}
        height={size}
        viewBox="0 0 24 24"
      >
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    );
  }

  return <div className="star-rating">{stars}</div>;
}

export default StarRating;
