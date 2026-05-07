import { useState, useEffect, useSyncExternalStore } from "react";
import { useAuth } from "../context/AuthContext";
import { ComposableMap, Geographies, Geography, ZoomableGroup } from "react-simple-maps";
import { scaleLinear } from "d3-scale";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";
import "./DashboardPage.css";

function subscribeResize(callback) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

function getSnapshotWidth() {
  return typeof window !== "undefined" ? window.innerWidth : 1200;
}

function useWindowWidth() {
  return useSyncExternalStore(subscribeResize, getSnapshotWidth, () => 1200);
}

function MapTooltipChart({ stateRatingMap, colorScale, FIPS_TO_POSTAL, mapHeight = 420 }) {
  const [tooltip, setTooltip] = useState({ visible: false, x: 0, y: 0, text: "" });

  return (
    <div className="dashboard-map-wrap" style={{ position: "relative" }}>
      <ComposableMap projection="geoAlbersUsa" style={{ width: "100%", height: `${mapHeight}px` }}>
        <ZoomableGroup>
          <Geographies geography="https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json">
            {({ geographies }) =>
              geographies.map((geo) => {
                const stateCode = FIPS_TO_POSTAL[geo.id];
                const rating = stateRatingMap[stateCode];
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={rating ? colorScale(rating) : "#E9EDF7"}
                    stroke="#fff"
                    strokeWidth={0.5}
                    style={{ default: { outline: "none" }, hover: { outline: "none", opacity: 0.8 }, pressed: { outline: "none" } }}
                    onMouseEnter={(e) => {
                      if (stateCode && rating) {
                        setTooltip({ visible: true, x: e.clientX, y: e.clientY, text: `${stateCode}: ${rating} ★` });
                      }
                    }}
                    onMouseMove={(e) => {
                      setTooltip((t) => ({ ...t, x: e.clientX, y: e.clientY }));
                    }}
                    onMouseLeave={() => setTooltip((t) => ({ ...t, visible: false }))}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>
      {tooltip.visible && (
        <div
          className="map-tooltip"
          style={{ top: tooltip.y - 40, left: tooltip.x + 12 }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}

function DashboardPage() {
  const winW = useWindowWidth();
  const isNarrow = winW < 640;
  const isTablet = winW < 1024;
  const chartH = { bar: isNarrow ? 260 : isTablet ? 300 : 350, radar: isNarrow ? 300 : 380, ed: isNarrow ? 260 : 310 };
  const typeYAxisWidth = isNarrow ? 100 : isTablet ? 160 : 200;

  const { token } = useAuth();
  const [kpis, setKpis] = useState(null);
  const [distribution, setDistribution] = useState([]);
  const [typeRatings, setTypeRatings] = useState([]);
  const [edWaitTimes, setEdWaitTimes] = useState(null);
  const [qualityProfile, setQualityProfile] = useState(null);
  const [costVsQuality, setCostVsQuality] = useState([]);
  const [stateQuality, setStateQuality] = useState([]);
  const [states, setStates] = useState([]);
  const [selectedState, setSelectedState] = useState("");
  const [loading, setLoading] = useState(true);

  const headers = { Authorization: `Bearer ${token}` };

  // fetch states for the dropdown
  useEffect(() => {
    fetch("/api/states", { headers })
      .then((res) => res.json())
      .then((data) => setStates(data))
      .catch(() => { });
  }, [token]);

  useEffect(() => {
    fetch("/api/dashboard/state-quality", { headers })
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setStateQuality(Array.isArray(data) ? data : []))
      .catch(() => { });
  }, [token]);

  // fetch KPIs and distribution whenever state filter changes
  useEffect(() => {
    setLoading(true);
    const params = selectedState ? `?state=${selectedState}` : "";

    Promise.all([
      fetch(`/api/dashboard/kpis${params}`, { headers }).then((r) => r.ok ? r.json() : null),
      fetch(`/api/dashboard/rating-distribution${params}`, { headers }).then((r) => r.ok ? r.json() : []),
      fetch(`/api/dashboard/hospital-type-ratings${params}`, { headers }).then((r) => r.ok ? r.json() : []),
      fetch(`/api/dashboard/ed-wait-times${params}`, { headers }).then((r) => r.ok ? r.json() : null),
      fetch(`/api/dashboard/quality-profile${params}`, { headers }).then((r) => r.ok ? r.json() : null),
      fetch(`/api/dashboard/cost-vs-quality${params}`, { headers }).then((r) => r.ok ? r.json() : []),
    ])
      .then(([kpiData, distData, typeData, edData, profileData, costData]) => {
        setKpis(kpiData);
        setDistribution(distData);
        setTypeRatings(typeData);
        setEdWaitTimes(edData);
        setQualityProfile(profileData);
        setCostVsQuality(Array.isArray(costData) ? costData : []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Dashboard fetch error:", err);
        setLoading(false);
      });
  }, [token, selectedState]);

  // derive 5-star count from distribution
  const fiveStarCount =
    distribution.find((d) => d.rating === 5)?.count || 0;

  // format the distribution data for recharts
  const chartData = distribution.map((d) => ({
    name: `${d.rating} Star`,
    count: d.count,
  }));

  // transform type ratings into 100% stacked horizontal bar format
  // each row is a hospital type with percentage values for each star rating
  const typeChartData = (() => {
    const grouped = {};
    typeRatings.forEach((r) => {
      if (!grouped[r.hospital_type]) grouped[r.hospital_type] = { name: r.hospital_type, _counts: {} };
      grouped[r.hospital_type]._counts[r.rating] = r.count;
    });
    return Object.values(grouped).map((entry) => {
      const total = Object.values(entry._counts).reduce((s, c) => s + c, 0);
      const row = { name: entry.name, _total: total };
      for (let star = 1; star <= 5; star++) {
        const count = entry._counts[star] || 0;
        row[`${star} Star`] = Math.round((count / total) * 100);
        row[`_count_${star}`] = count;
      }
      return row;
    });
  })();

  // FIPS → postal code mapping for us-atlas topojson
  const FIPS_TO_POSTAL = {
    "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT",
    "10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL",
    "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD",
    "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE",
    "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND",
    "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD",
    "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV",
    "55": "WI", "56": "WY",
  };

  const stateRatingMap = Object.fromEntries(
    stateQuality.map((s) => [s.state, s.avg_rating])
  );
  const colorScale = scaleLinear()
    .domain([1, 3, 5])
    .range(["#EF4444", "#FBBF24", "#05CD99"]);

  const costQualityData = (() => {
    const buckets = {};
    costVsQuality.forEach((d) => {
      if (!d.rating || !d.payment) return;
      if (!buckets[d.rating]) buckets[d.rating] = { total: 0, count: 0 };
      buckets[d.rating].total += d.payment;
      buckets[d.rating].count += 1;
    });
    return [1, 2, 3, 4, 5]
      .filter((r) => buckets[r])
      .map((r) => ({
        name: `${r} Star`,
        avgPayment: Math.round(buckets[r].total / buckets[r].count),
        count: buckets[r].count,
      }));
  })();

  const radarData = qualityProfile
    ? [
      { axis: "Mortality", value: qualityProfile.mortality ?? 0 },
      { axis: "Safety", value: qualityProfile.safety ?? 0 },
      { axis: "Readmissions", value: qualityProfile.readmissions ?? 0 },
      { axis: "Patient Experience", value: qualityProfile.patient_experience ?? 0 },
      { axis: "Timely Care", value: qualityProfile.timely_care ?? 0 },
    ]
    : [];

  const edChartData = (edWaitTimes?.bins || []).map((b) => ({
    name: `${b.bin_start}–${b.bin_end}`,
    count: b.count,
  }));

  const STAR_COLORS = {
    "1 Star": "#EF4444",
    "2 Star": "#F59E0B",
    "3 Star": "#FBBF24",
    "4 Star": "#3B82F6",
    "5 Star": "#05CD99",
  };

  const kpiCards = kpis
    ? [
      {
        label: "Total Hospitals",
        value: kpis.total_rated?.toLocaleString(),
        badge: null,
        badgeColor: "#3B82F6",
        bg: "#EBF5FF",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" width="24" height="24">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        ),
      },
      {
        label: "Avg Rating",
        value: kpis.avg_star_rating,
        badge: "Stable",
        badgeColor: "#F59E0B",
        bg: "#FFF9E6",
        icon: (
          <svg viewBox="0 0 24 24" fill="#F59E0B" width="24" height="24">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        ),
      },
      {
        label: "5-Star Facilities",
        value: fiveStarCount.toLocaleString(),
        badge: "High Perform",
        badgeColor: "#05CD99",
        bg: "#E6FBF5",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="#05CD99" strokeWidth="2" width="24" height="24">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        ),
      },
      {
        label: "States Covered",
        value: kpis.states_covered,
        badge: null,
        badgeColor: "#8B5CF6",
        bg: "#F3EEFF",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" strokeWidth="2" width="24" height="24">
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
          </svg>
        ),
      },
    ]
    : [];

  return (
    <div className="dashboard-page">
      {/* header + state filter */}
      <div className="dashboard-header">
        <div className="dashboard-header-text">
          <p className="dashboard-label">National Healthcare Overview</p>
          <h1 className="dashboard-title">Clinical Quality Dashboard</h1>
        </div>
        <select
          className="dashboard-state-filter"
          value={selectedState}
          onChange={(e) => setSelectedState(e.target.value)}
        >
          <option value="">All States</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="dashboard-loading">Loading dashboard...</div>
      ) : (
        <>
          {/* KPI cards */}
          <div className="kpi-cards">
            {kpiCards.map((card) => (
              <div
                key={card.label}
                className="kpi-card"
                style={{ background: card.bg }}
              >
                <div className="kpi-card-top">
                  <div className="kpi-icon">{card.icon}</div>
                  {card.badge && (
                    <span
                      className="kpi-badge"
                      style={{ color: card.badgeColor }}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>
                <div className="kpi-value">{card.value}</div>
                <div className="kpi-label">{card.label}</div>
              </div>
            ))}
          </div>

          <div className="dashboard-note">
            <strong>Note:</strong> Dashboard metrics are based on hospitals that have a complete star rating in the CMS dataset. Hospitals without sufficient quality data are excluded from these calculations.
          </div>

          {/* Row 1: Star Rating Distribution + Hospital Quality Profile Radar */}
          <div className="charts-row">
            <div className="chart-card">
              <h2 className="chart-card-title">Star Rating Distribution</h2>
              <ResponsiveContainer width="100%" height={chartH.bar}>
                <BarChart data={chartData} barSize={isNarrow ? 40 : 60}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 13, fill: "#A3AED0" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 13, fill: "#A3AED0" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #E9EDF7", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }} formatter={(value) => [value, "Hospitals"]} />
                  <Bar dataKey="count" fill="#4318FF" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {radarData.length > 0 && (
              <div className="chart-card">
                <h2 className="chart-card-title">Hospital Quality Profile</h2>
                <p className="chart-card-subtitle">Multi-dimensional quality scores (0–100) — higher is always better</p>
                <ResponsiveContainer width="100%" height={chartH.radar}>
                  <RadarChart
                    data={radarData}
                    margin={{ top: 16, right: isNarrow ? 16 : 40, bottom: 16, left: isNarrow ? 16 : 40 }}
                  >
                    <PolarGrid stroke="#E9EDF7" />
                    <PolarAngleAxis dataKey="axis" tick={{ fontSize: isNarrow ? 11 : 13, fill: "#2B3674", fontWeight: 600 }} />
                    <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 11, fill: "#A3AED0" }} tickCount={6} />
                    <Radar dataKey="value" stroke="#4318FF" fill="#4318FF" fillOpacity={0.25} dot={{ r: 4, fill: "#4318FF" }} />
                    <Tooltip formatter={(value) => [`${value}`, "Score"]} contentStyle={{ borderRadius: "12px", border: "1px solid #E9EDF7", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Row 2: ED Wait Times + Cost vs Quality */}
          <div className="charts-row">
            {edChartData.length > 0 && (
              <div className="chart-card">
                <h2 className="chart-card-title">ED Wait Times Distribution</h2>
                <p className="chart-card-subtitle">
                  Minutes patients wait before discharge
                  {edWaitTimes?.total ? ` — ${edWaitTimes.total.toLocaleString()} hospitals` : ""}
                </p>
                <div className="ed-stats">
                  {edWaitTimes?.mean && <span className="ed-stat"><span className="ed-stat-dot" style={{ background: "#4318FF" }} />Mean: <strong>{edWaitTimes.mean} min</strong></span>}
                  {edWaitTimes?.median && <span className="ed-stat"><span className="ed-stat-dot" style={{ background: "#05CD99" }} />Median: <strong>{edWaitTimes.median} min</strong></span>}
                </div>
                <ResponsiveContainer width="100%" height={chartH.ed}>
                  <BarChart data={edChartData} barSize={isNarrow ? 16 : 22}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#A3AED0" }} axisLine={false} tickLine={false} label={{ value: "Wait time (minutes)", position: "insideBottom", offset: -5, fontSize: 12, fill: "#A3AED0" }} height={50} />
                    <YAxis tick={{ fontSize: 13, fill: "#A3AED0" }} axisLine={false} tickLine={false} label={{ value: "Hospitals", angle: -90, position: "insideLeft", fontSize: 13, fill: "#A3AED0" }} />
                    <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #E9EDF7", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }} formatter={(value) => [value, "Hospitals"]} />
                    <Bar dataKey="count" fill="#4318FF" radius={[4, 4, 0, 0]} opacity={0.85} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {costQualityData.length > 0 && (
              <div className="chart-card">
                <h2 className="chart-card-title">Cost vs. Quality</h2>
                <p className="chart-card-subtitle">Average payment amount per star rating — do higher-rated hospitals cost more?</p>
                <ResponsiveContainer width="100%" height={chartH.bar}>
                  <BarChart data={costQualityData} barSize={isNarrow ? 40 : 60}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 13, fill: "#A3AED0" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 13, fill: "#A3AED0" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} label={{ value: "Avg Payment", angle: -90, position: "insideLeft", offset: 10, fontSize: 13, fill: "#A3AED0" }} />
                    <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #E9EDF7", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }} formatter={(value, _name, props) => [`$${value.toLocaleString()}`, `Avg Payment (${props.payload.count} hospitals)`]} />
                    <Bar dataKey="avgPayment" fill="#4318FF" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Row 3: Quality by Hospital Type + State Quality Heatmap */}
          <div className="charts-row">
            {typeChartData.length > 0 && (
              <div className="chart-card">
                <h2 className="chart-card-title">Quality by Hospital Type</h2>
                <p className="chart-card-subtitle">Percentage of hospitals at each star rating — hover for counts</p>
                <ResponsiveContainer width="100%" height={Math.max(isNarrow ? 220 : 300, typeChartData.length * (isNarrow ? 44 : 60) + 80)}>
                  <BarChart data={typeChartData} layout="vertical" barSize={isNarrow ? 22 : 28}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: isNarrow ? 10 : 13, fill: "#A3AED0" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={typeYAxisWidth}
                      tick={{ fontSize: isNarrow ? 9 : 13, fill: "#2B3674" }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0]?.payload;
                        return (
                          <div className="type-tooltip">
                            <div className="type-tooltip-title">{label}</div>
                            <div className="type-tooltip-total">{row?._total} hospitals</div>
                            {payload.map((p) => (
                              <div key={p.name} className="type-tooltip-row">
                                <span className="type-tooltip-dot" style={{ background: p.fill }} />
                                <span>{p.name}</span>
                                <span className="type-tooltip-val">{row?.[`_count_${p.name[0]}`]} ({p.value}%)</span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Legend />
                    {Object.entries(STAR_COLORS).map(([key, color]) => (
                      <Bar key={key} dataKey={key} stackId="a" fill={color} radius={0} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {stateQuality.length > 0 && (
              <div className="chart-card">
                <h2 className="chart-card-title">State Quality Heatmap</h2>
                <p className="chart-card-subtitle">Average hospital star rating by state, red = low, green = high (Not affected by the state filter)</p>
                <MapTooltipChart
                  stateRatingMap={stateRatingMap}
                  colorScale={colorScale}
                  FIPS_TO_POSTAL={FIPS_TO_POSTAL}
                  mapHeight={isNarrow ? 240 : 420}
                />
                <div className="map-legend">
                  <span style={{ color: "#EF4444" }}>★ Low (1)</span>
                  <div className="map-legend-bar" />
                  <span style={{ color: "#05CD99" }}>★ High (5)</span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default DashboardPage;
