import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import StarRating from "../components/StarRating";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./SearchPage.css";

const redIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const FACILITY_TYPES_FILTER = [
  "Acute Care - Department of Defense",
  "Acute Care - Veterans Administration",
  "Acute Care Hospitals",
  "Childrens",
  "Critical Access Hospitals",
  "Long-term",
  "Psychiatric",
  "Rural Emergency Hospital",
];

const PER_PAGE = 12;

/** Map draws at most this many markers; list/card/export still use full `filtered`. */
const MAX_MAP_MARKERS = 500;

function computeScore(better, noDiff, worse) {
  const b = parseInt(better) || 0;
  const n = parseInt(noDiff) || 0;
  const w = parseInt(worse) || 0;
  const total = b + n + w;
  if (total === 0) return null;
  return Math.round((b * 5 + n * 3 + w * 1) / total);
}

function getScoreLabel(score) {
  if (score === null) return { text: "N/A", cls: "score-na" };
  if (score >= 4) return { text: `${score}/5`, cls: "score-good" };
  if (score >= 3) return { text: `${score}/5`, cls: "score-avg" };
  return { text: `${score}/5`, cls: "score-poor" };
}

function SearchPage() {
  const { token } = useAuth();
  const headers = { Authorization: `Bearer ${token}` };

  const [hospitals, setHospitals] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [states, setStates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  const [searchName, setSearchName] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [stateInput, setStateInput] = useState("");
  const [stateMenuOpen, setStateMenuOpen] = useState(false);
  const stateComboboxRef = useRef(null);

  const [viewMode, setViewMode] = useState("card");
  const [sortBy, setSortBy] = useState("highest");
  const [page, setPage] = useState(1);

  const [minRating, setMinRating] = useState(0);
  const [facilityChecks, setFacilityChecks] = useState(
    Object.fromEntries(FACILITY_TYPES_FILTER.map((t) => [t, false]))
  );

  const [quickFilters, setQuickFilters] = useState({
    rating4: false,
    emergency: false,
    nonprofit: false,
  });

  useEffect(() => {
    fetch("/api/states", { headers })
      .then((r) => r.json())
      .then(setStates)
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (stateComboboxRef.current && !stateComboboxRef.current.contains(e.target)) {
        setStateMenuOpen(false);
        setStateInput((prev) => prev === "" ? selectedState : prev);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [selectedState]);

  const filteredStatesForCombo = useMemo(() => {
    const q = stateInput.trim().toLowerCase();
    if (!q) return states;
    return states.filter((s) => s.toLowerCase().includes(q));
  }, [states, stateInput]);

  function handleStateInputChange(e) {
    const v = e.target.value;
    setStateInput(v);
    setStateMenuOpen(true);
    const exact = states.find((s) => s.toLowerCase() === v.trim().toLowerCase());
    setSelectedState(exact || "");
  }

  function selectStateOption(s) {
    setStateInput(s);
    setSelectedState(s);
    setStateMenuOpen(false);
  }

  function clearStateSelection() {
    setStateInput("");
    setSelectedState("");
    setStateMenuOpen(false);
  }

  const fetchHospitals = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (searchName) params.append("name", searchName);
    if (selectedState) params.append("state", selectedState);
    params.append("limit", "6000");

    fetch(`/api/hospitals?${params}`, { headers })
      .then((r) => r.json())
      .then((data) => {
        setHospitals(data);
        setTotalCount(data.length);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [searchName, selectedState, token]);

  useEffect(() => {
    const timer = setTimeout(fetchHospitals, 300);
    return () => clearTimeout(timer);
  }, [fetchHospitals]);

  useEffect(() => {
    let result = [...hospitals];

    if (quickFilters.rating4) {
      result = result.filter((h) => parseInt(h.hospital_overall_rating) >= 4);
    }
    if (quickFilters.emergency) {
      result = result.filter((h) => h.emergency_services === "Yes");
    }
    if (quickFilters.nonprofit) {
      result = result.filter((h) =>
        h.hospital_ownership && h.hospital_ownership.toLowerCase().includes("non-profit")
      );
    }

    if (minRating > 0) {
      result = result.filter((h) => parseInt(h.hospital_overall_rating) >= minRating);
    }

    const activeTypes = Object.entries(facilityChecks)
      .filter(([, checked]) => checked)
      .map(([type]) => type);
    if (activeTypes.length > 0) {
      result = result.filter((h) => activeTypes.includes(h.hospital_type));
    }

    if (sortBy === "highest") {
      result.sort((a, b) => (parseInt(b.hospital_overall_rating) || 0) - (parseInt(a.hospital_overall_rating) || 0));
    } else {
      result.sort((a, b) => (parseInt(a.hospital_overall_rating) || 0) - (parseInt(b.hospital_overall_rating) || 0));
    }

    setFiltered(result);
    setPage(1);
  }, [hospitals, minRating, sortBy, quickFilters, facilityChecks]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const { mapMarkers, mapWithCoordsTotal } = useMemo(() => {
    const withCoords = filtered.filter((h) => h.lat && h.lon);
    return {
      mapMarkers: withCoords.slice(0, MAX_MAP_MARKERS),
      mapWithCoordsTotal: withCoords.length,
    };
  }, [filtered]);

  function toggleQuickFilter(key) {
    setQuickFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleSearch(e) {
    e.preventDefault();
    fetchHospitals();
  }

  function resetFilters() {
    setMinRating(0);
    setFacilityChecks(Object.fromEntries(FACILITY_TYPES_FILTER.map((t) => [t, false])));
    setQuickFilters({ rating4: false, emergency: false, nonprofit: false });
  }

  function applyFilters() {
    setPage(1);
  }

  function exportCSV() {
    if (filtered.length === 0) return;
    const headers = ["Facility ID", "Hospital Name", "City", "State", "Hospital Type", "Ownership", "Rating", "Emergency Services", "Mortality", "Safety", "Readmission"];
    const rows = filtered.map((h) => [
      h.facility_id,
      `"${(h.facility_name || "").replace(/"/g, '""')}"`,
      `"${(h.citytown || "").replace(/"/g, '""')}"`,
      h.state,
      `"${(h.hospital_type || "").replace(/"/g, '""')}"`,
      `"${(h.hospital_ownership || "").replace(/"/g, '""')}"`,
      h.hospital_overall_rating || "N/A",
      h.emergency_services || "N/A",
      computeScore(h.count_of_mort_measures_better, h.count_of_mort_measures_no_different, h.count_of_mort_measures_worse) ?? "N/A",
      computeScore(h.count_of_safety_measures_better, h.count_of_safety_measures_no_different, h.count_of_safety_measures_worse) ?? "N/A",
      computeScore(h.count_of_readm_measures_better, h.count_of_readm_measures_no_different, h.count_of_readm_measures_worse) ?? "N/A",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hospitals_export.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function getRatingDisplay(raw) {
    const n = parseInt(raw);
    if (isNaN(n) || n < 1) return null;
    return n;
  }

  return (
    <div className="search-page">
      {/* Header Row */}
      <div className="header-row">
        <h1 className="page-title">Find Your Hospital</h1>
        <div className="view-controls">
          <span className="facility-count">
            <span className="green-dot" />
            {totalCount.toLocaleString()} Facilities
          </span>
          <div className="view-toggle">
            {["Card", "List", "Map"].map((v) => (
              <button
                key={v}
                className={`view-btn ${viewMode === v.toLowerCase() ? "active" : ""}`}
                onClick={() => setViewMode(v.toLowerCase())}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <form className="search-bar-row" onSubmit={handleSearch}>
        <div className="search-fields">
          <div className="search-field">
            <label className="field-label" htmlFor="search-name-input">
              HOSPITAL NAME OR CITY
            </label>
            <div className="input-wrap">
              <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" width="16" height="16" aria-hidden>
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                id="search-name-input"
                type="text"
                className="search-input"
                placeholder="Search..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                aria-label="Hospital name or city"
              />
            </div>
          </div>

          <div className="search-field">
            <label className="field-label" htmlFor="state-combobox-input">
              STATE
            </label>
            <div className="state-combobox" ref={stateComboboxRef}>
              <div className="state-combobox-inner">
                <input
                  id="state-combobox-input"
                  type="text"
                  className="state-combobox-input"
                  placeholder="Type or choose a state…"
                  value={stateInput}
                  onChange={handleStateInputChange}
                  onFocus={() => { setStateInput(""); setStateMenuOpen(true); }}
                  autoComplete="off"
                  aria-label="State"
                  aria-expanded={stateMenuOpen}
                  aria-controls="state-combobox-list"
                  aria-autocomplete="list"
                />
                <button
                  type="button"
                  className={`state-combobox-toggle ${stateMenuOpen ? "open" : ""}`}
                  aria-label="Show state list"
                  onClick={() => { setStateInput(""); setStateMenuOpen((o) => !o); }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" aria-hidden>
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>
              {stateMenuOpen && (
                <ul id="state-combobox-list" className="state-combobox-list" role="listbox">
                  <li role="option" className="state-combobox-option state-combobox-all" onMouseDown={(e) => e.preventDefault()} onClick={clearStateSelection}>
                    All states
                  </li>
                  {filteredStatesForCombo.length === 0 ? (
                    <li className="state-combobox-empty">No matching states</li>
                  ) : (
                    filteredStatesForCombo.map((s) => (
                      <li
                        key={s}
                        role="option"
                        className={`state-combobox-option ${selectedState === s ? "selected" : ""}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectStateOption(s)}
                      >
                        {s}
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          </div>

          <div className="search-field search-btn-field">
            <label className="field-label">&nbsp;</label>
            <button type="submit" className="search-btn" aria-label="Search hospitals">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" aria-hidden>
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <span className="search-btn-text-full">Search Hospitals</span>
              <span className="search-btn-text-short">Search</span>
            </button>
          </div>
        </div>
      </form>

      {/* Quick Filters */}
      <div className="quick-filters" role="toolbar" aria-label="Quick filters and export">
        <span className="qf-label">
          <span className="qf-label-full">Quick Filters:</span>
          <span className="qf-label-short">Filters:</span>
        </span>
        <button type="button" className={`qf-pill ${quickFilters.rating4 ? "qf-active" : ""}`} onClick={() => toggleQuickFilter("rating4")}>
          <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14" aria-hidden><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
          4+ Rating
        </button>
        <button type="button" className={`qf-pill ${quickFilters.emergency ? "qf-active" : ""}`} onClick={() => toggleQuickFilter("emergency")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" aria-hidden><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
          <span className="qf-pill-text-full">Emergency Services</span>
          <span className="qf-pill-text-short">Emergency</span>
        </button>
        <button type="button" className={`qf-pill ${quickFilters.nonprofit ? "qf-active" : ""}`} onClick={() => toggleQuickFilter("nonprofit")}>
          <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14" aria-hidden><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
          Non-Profit
        </button>
        <button type="button" className="export-csv-btn" onClick={exportCSV} disabled={filtered.length === 0} aria-label="Export results as CSV">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" aria-hidden>
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span className="export-csv-text-full">Export CSV</span>
          <span className="export-csv-text-short">Export</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="main-content-area">
        {/* Left — Filters Panel */}
        <aside className="filters-panel">
          <div className="filters-header">
            <span className="filters-title">Filters</span>
            <button className="reset-btn" onClick={resetFilters}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 102.13-9.36L1 10" /></svg>
              Reset
            </button>
          </div>

          <div className="filter-section">
            <label className="filter-label">MINIMUM RATING</label>
            <div className="slider-row">
              <span className="slider-min">0</span>
              <input
                type="range"
                className="range-slider"
                min="0"
                max="5"
                step="1"
                value={minRating}
                onChange={(e) => setMinRating(parseFloat(e.target.value))}
              />
              <span className="slider-max">5</span>
            </div>
            <span className="slider-value">{minRating}+ Stars</span>
          </div>

          <div className="filter-section">
            <label className="filter-label">FACILITY TYPE</label>
            <div className="checkbox-group">
              {FACILITY_TYPES_FILTER.map((ft) => (
                <label key={ft} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={facilityChecks[ft] || false}
                    onChange={() => setFacilityChecks((prev) => ({ ...prev, [ft]: !prev[ft] }))}
                  />
                  <span className="checkmark" />
                  {ft}
                </label>
              ))}
            </div>
          </div>

          <button className="update-btn" onClick={applyFilters}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            Update Results
          </button>
        </aside>

        {/* Right — Results */}
        <section className="results-section">
          <div className="results-top-bar">
            <span className="results-showing">
              {viewMode === "map" ? (
                <>
                  Map: {mapMarkers.length.toLocaleString()} pin{mapMarkers.length === 1 ? "" : "s"}
                  {mapWithCoordsTotal > MAX_MAP_MARKERS
                    ? ` (first ${MAX_MAP_MARKERS.toLocaleString()} with coordinates, sorted)`
                    : mapWithCoordsTotal < filtered.length
                      ? ` (${mapWithCoordsTotal.toLocaleString()} with coordinates)`
                      : ""}
                  {" · "}
                  {filtered.length.toLocaleString()} result{filtered.length === 1 ? "" : "s"} total
                </>
              ) : (
                <>
                  Showing {Math.min(paginated.length, PER_PAGE)} of {filtered.length.toLocaleString()} results
                </>
              )}
            </span>
            <div className="sort-dropdown">
              Sort By:
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="highest">Highest Rating</option>
                <option value="lowest">Lowest Rating</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="loading-state">Loading hospitals...</div>
          ) : filtered.length === 0 ? (
            <div className="loading-state">No hospitals found. Try adjusting your filters.</div>
          ) : viewMode === "map" ? (
            <div className="map-view-container">
              <MapContainer
                center={[39.8283, -98.5795]}
                zoom={4}
                style={{ height: "100%", width: "100%", borderRadius: "12px" }}
                scrollWheelZoom={true}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {mapMarkers.map((h) => {
                    const rating = getRatingDisplay(h.hospital_overall_rating);
                    return (
                      <Marker key={h.facility_id} position={[h.lat, h.lon]} icon={redIcon}>
                        <Popup>
                          <div className="map-popup">
                            <strong>{h.facility_name}</strong>
                            <br />
                            {h.citytown}, {h.state}
                            {rating && (
                              <>
                                <br />
                                Rating: {rating}/5
                              </>
                            )}
                            <br />
                            <Link to={`/hospital/${h.facility_id}`}>View Details</Link>
                          </div>
                        </Popup>
                      </Marker>
                    );
                  })}
              </MapContainer>
            </div>
          ) : viewMode === "card" ? (
            <div className="card-grid">
              {paginated.map((h) => {
                const rating = getRatingDisplay(h.hospital_overall_rating);
                const mortality = computeScore(h.count_of_mort_measures_better, h.count_of_mort_measures_no_different, h.count_of_mort_measures_worse);
                const safety = computeScore(h.count_of_safety_measures_better, h.count_of_safety_measures_no_different, h.count_of_safety_measures_worse);
                const readmission = computeScore(h.count_of_readm_measures_better, h.count_of_readm_measures_no_different, h.count_of_readm_measures_worse);
                const mortLabel = getScoreLabel(mortality);
                const safeLabel = getScoreLabel(safety);
                const readLabel = getScoreLabel(readmission);

                return (
                  <div key={h.facility_id} className="result-card">
                    <div className="rc-name-row">
                      <h3 className="rc-name" title={h.facility_name}>{h.facility_name}</h3>
                      {rating ? (
                        <div className="rc-rating-inline">
                          <svg viewBox="0 0 24 24" fill="#f59e0b" width="16" height="16">
                            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                          </svg>
                          <span className="rc-rating-num">{rating}</span>
                        </div>
                      ) : (
                        <span className="rc-not-rated">Not Rated</span>
                      )}
                    </div>

                    {h.hospital_type && (
                      <span className="rc-type-badge" title={h.hospital_type}>{h.hospital_type}</span>
                    )}

                    <p className="rc-location">
                      <svg viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" width="13" height="13"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                      {h.citytown}, {h.state}
                    </p>

                    <div className="rc-divider" />

                    <div className="rc-metrics">
                      <div className="rc-metric">
                        <span className="metric-label">MORTALITY</span>
                        <span className={`metric-score-pill ${mortLabel.cls}`}>{mortLabel.text}</span>
                      </div>
                      <div className="rc-metric">
                        <span className="metric-label">SAFETY</span>
                        <span className={`metric-score-pill ${safeLabel.cls}`}>{safeLabel.text}</span>
                      </div>
                      <div className="rc-metric">
                        <span className="metric-label">READMISSION</span>
                        <span className={`metric-score-pill ${readLabel.cls}`}>{readLabel.text}</span>
                      </div>
                    </div>

                    <Link to={`/hospital/${h.facility_id}`} className="view-details-btn">
                      View Details
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="list-container">
              <div className="table-header">
                <span className="th-details">HOSPITAL DETAILS</span>
                <span className="th-col">RATING</span>
                <span className="th-col">MORTALITY</span>
                <span className="th-col">SAFETY</span>
                <span className="th-col th-hide-sm">READMISSION</span>
                <span className="th-col">ACTIONS</span>
              </div>
              <div className="list-rows">
                {paginated.map((h) => {
                  const rating = getRatingDisplay(h.hospital_overall_rating);
                  const mortality = computeScore(h.count_of_mort_measures_better, h.count_of_mort_measures_no_different, h.count_of_mort_measures_worse);
                  const safety = computeScore(h.count_of_safety_measures_better, h.count_of_safety_measures_no_different, h.count_of_safety_measures_worse);
                  const readmission = computeScore(h.count_of_readm_measures_better, h.count_of_readm_measures_no_different, h.count_of_readm_measures_worse);
                  const mortLabel = getScoreLabel(mortality);
                  const safeLabel = getScoreLabel(safety);
                  const readLabel = getScoreLabel(readmission);

                  return (
                    <div key={h.facility_id} className="list-row">
                      <div className="lr-details">
                        <div className="lr-text">
                          <h4 className="lr-name" title={h.facility_name}>{h.facility_name}</h4>
                          <p className="lr-loc">{h.citytown}, {h.state} &middot; {h.hospital_type || "—"}</p>
                        </div>
                      </div>
                      <div className="lr-col">
                        {rating ? (
                          <>
                            <StarRating rating={rating} size={12} />
                            <span className="rc-rating-num">{rating}</span>
                          </>
                        ) : (
                          <span className="rc-not-rated">N/R</span>
                        )}
                      </div>
                      <div className="lr-col">
                        <span className={`metric-score-pill sm ${mortLabel.cls}`}>{mortLabel.text}</span>
                      </div>
                      <div className="lr-col">
                        <span className={`metric-score-pill sm ${safeLabel.cls}`}>{safeLabel.text}</span>
                      </div>
                      <div className="lr-col lr-hide-sm">
                        <span className={`metric-score-pill sm ${readLabel.cls}`}>{readLabel.text}</span>
                      </div>
                      <div className="lr-col lr-actions">
                        <Link to={`/hospital/${h.facility_id}`} className="view-details-btn sm">View Details</Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pagination */}
          {viewMode !== "map" && totalPages > 1 && (
            <div className="pagination">
              <button
                className="page-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className="page-info">Page {page} of {totalPages}</span>
              <button
                className="page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default SearchPage;
