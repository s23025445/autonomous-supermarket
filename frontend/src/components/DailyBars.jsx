// Each bar links back to the stored daily evidence.
export default function DailyBars({ days, field, format, go }) {
  const max = Math.max(...days.map((d) => d[field]), 1);
  return (
    <>
      <div className="chart">
        {days.map((d) => (
          <button
            key={d.day}
            onClick={() => go(d.day)}
            className={d.day_type === "Weekend" ? "weekend" : ""}
            style={{
              height: `${d[field] ? Math.max(3, (100 * d[field]) / max) : 0}%`,
            }}
            title={`Day ${d.day} (${d.day_type}): ${format(d[field])}`}
            aria-label={`Day ${d.day} (${d.day_type}): ${format(d[field])}`}
          />
        ))}
      </div>
      <div className="axis">
        <span>DAY 1</span>
        <span>DAY 30</span>
        <span>DAY 60</span>
      </div>
      <div className="chart-legend">
        <span>
          <i /> Weekday
        </span>
        <span>
          <i className="weekend" /> Weekend
        </span>
      </div>
    </>
  );
}
