import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import StarRating from "../components/StarRating";
import "./HospitalDetail.css";

// derive a 1-5 quality score from CMS comparison counts
// better = above national avg, noDiff = at avg, worse = below avg
function computeScore(better, noDiff, worse) {
  const b = parseInt(better) || 0;
  const n = parseInt(noDiff) || 0;
  const w = parseInt(worse) || 0;
  const total = b + n + w;
  if (total === 0) return null;
  return Math.round((b * 5 + n * 3 + w * 1) / total);
}

function HospitalDetail() {
  const { id } = useParams();
  const { token } = useAuth();
  const [hospital, setHospital] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(`/api/hospitals/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setHospital(data);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch hospital:", err);
        setError("Failed to load hospital details");
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div className="detail-loading">Loading...</div>;
  if (error) return <div className="detail-error">{error}</div>;
  if (!hospital) return null;

  const rating = parseInt(hospital.hospital_overall_rating) || 0;

  const metrics = [
    {
      name: "Mortality",
      score: computeScore(
        hospital.count_of_mort_measures_better,
        hospital.count_of_mort_measures_no_different,
        hospital.count_of_mort_measures_worse
      ),
    },
    {
      name: "Safety",
      score: computeScore(
        hospital.count_of_safety_measures_better,
        hospital.count_of_safety_measures_no_different,
        hospital.count_of_safety_measures_worse
      ),
    },
    {
      name: "Readmission",
      score: computeScore(
        hospital.count_of_readm_measures_better,
        hospital.count_of_readm_measures_no_different,
        hospital.count_of_readm_measures_worse
      ),
    },
  ].filter((m) => m.score !== null);

  const ptExpTotal = parseInt(hospital.pt_exp_group_measure_count) || 0;
  const ptExpReported = parseInt(hospital.count_of_facility_pt_exp_measures) || 0;
  const teTotal = parseInt(hospital.te_group_measure_count) || 0;
  const teReported = parseInt(hospital.count_of_facility_te_measures) || 0;

  const mapQuery = hospital.lat && hospital.lon
    ? `${hospital.lat},${hospital.lon}`
    : `${hospital.address || ""}, ${hospital.citytown}, ${hospital.state} ${hospital.zip_code || ""}`;

  return (
    <div className="detail-page">
      <Link to="/search" className="back-link">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        Back to Search
      </Link>

      {/* hospital header */}
      <div className="detail-header">
        <div className="detail-header-left">
          <div className="detail-info">
            <h1 className="detail-name">{hospital.facility_name}</h1>
            <div className="detail-meta">
              <span className="meta-item">
                <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                </svg>
                {hospital.citytown}, {hospital.state}
              </span>
            </div>
            {hospital.hospital_type && (
              <span className="type-badge">{hospital.hospital_type}</span>
            )}
          </div>
        </div>
        <div className="detail-rating">
          <span className="rating-label">OVERALL RATING</span>
          <StarRating rating={rating} size={28} />
          <span className="rating-number">{rating}/5</span>
        </div>
      </div>

      <div className="detail-grid">
        {/* left column: metrics + map */}
        <div className="detail-left-col">
          {metrics.length > 0 && (
            <div className="detail-card metrics-card">
              <h2 className="card-title">Quality Metrics</h2>
              <div className="metrics-grid">
                {metrics.map((m) => (
                  <div key={m.name} className="metric-item">
                    <div className="metric-header">
                      <span className="metric-icon">{m.icon}</span>
                      <span className="metric-name">{m.name}</span>
                      <span className="metric-score">{m.score}/5</span>
                    </div>
                    <div className="metric-bar">
                      <div
                        className="metric-bar-fill"
                        style={{ width: `${(m.score / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Patient Experience & Timeliness */}
          {(ptExpTotal > 0 || teTotal > 0) && (
            <div className="detail-card coverage-card">
              <h2 className="card-title">Additional Metrics</h2>
              <div className="coverage-grid">
                {ptExpTotal > 0 && (
                  <div className="coverage-item">
                    <div className="donut-wrap">
                      <svg viewBox="0 0 36 36" className="donut-svg">
                        <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e9e3fb" strokeWidth="3.5" />
                        <circle
                          cx="18" cy="18" r="15.9" fill="none"
                          stroke="#8B5CF6" strokeWidth="3.5"
                          strokeDasharray={`${(ptExpReported / ptExpTotal) * 100} ${100 - (ptExpReported / ptExpTotal) * 100}`}
                          strokeDashoffset="25" strokeLinecap="round"
                        />
                      </svg>
                      <span className="donut-center">{ptExpReported}/{ptExpTotal}</span>
                    </div>
                    <div className="coverage-info">
                      <span className="coverage-name">Patient Experience</span>
                      <span className="coverage-text">{ptExpReported} of {ptExpTotal} measures reported</span>
                    </div>
                  </div>
                )}
                {teTotal > 0 && (
                  <div className="coverage-item">
                    <div className="donut-wrap">
                      <svg viewBox="0 0 36 36" className="donut-svg">
                        <circle cx="18" cy="18" r="15.9" fill="none" stroke="#dbeafe" strokeWidth="3.5" />
                        <circle
                          cx="18" cy="18" r="15.9" fill="none"
                          stroke="#0284c7" strokeWidth="3.5"
                          strokeDasharray={`${(teReported / teTotal) * 100} ${100 - (teReported / teTotal) * 100}`}
                          strokeDashoffset="25" strokeLinecap="round"
                        />
                      </svg>
                      <span className="donut-center">{teReported}/{teTotal}</span>
                    </div>
                    <div className="coverage-info">
                      <span className="coverage-name">Timeliness &amp; Effectiveness</span>
                      <span className="coverage-text">{teReported} of {teTotal} measures reported</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="detail-card map-card">
            <h2 className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              Location
            </h2>
            <div className="map-container">
              <iframe
                title="Hospital Location"
                width="100%"
                height="350"
                style={{ border: 0, borderRadius: "12px" }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
              />
            </div>
          </div>
        </div>

        {/* right column: quick stats */}
        <div className="detail-card stats-card">
          <h2 className="card-title">Quick Stats</h2>
          <div className="stats-list">
            {hospital.hospital_type && (
              <div className="stat-item">
                <span className="stat-label">HOSPITAL TYPE</span>
                <span className="stat-value">{hospital.hospital_type}</span>
              </div>
            )}
            {hospital.hospital_ownership && (
              <div className="stat-item">
                <span className="stat-label">OWNERSHIP</span>
                <span className="stat-value">{hospital.hospital_ownership}</span>
              </div>
            )}
            <div className="stat-item">
              <span className="stat-label">EMERGENCY SERVICES</span>
              <span className="stat-value">
                {hospital.emergency_services === "Yes" ? "Available" : "Not Available"}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-label">BIRTHING FRIENDLY</span>
              <span className="stat-value">
                {hospital.meets_criteria_for_birthing_friendly_designation === "Y" ? (
                  <span className="stat-badge stat-badge-green">Yes</span>
                ) : (
                  <span className="stat-badge stat-badge-gray">No</span>
                )}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-label">LOCATION</span>
              <span className="stat-value">
                {hospital.address}, {hospital.citytown}, {hospital.state} {hospital.zip_code}
              </span>
            </div>
            {hospital.countyparish && (
              <div className="stat-item">
                <span className="stat-label">COUNTY</span>
                <span className="stat-value">{hospital.countyparish}</span>
              </div>
            )}
            {hospital.telephone_number && (
              <div className="stat-item">
                <span className="stat-label">PHONE</span>
                <span className="stat-value">{hospital.telephone_number}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default HospitalDetail;
