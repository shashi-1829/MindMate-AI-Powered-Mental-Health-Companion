import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const STORAGE_BASE_KEY = "mindmateMoodEntries";

const moods = [
  { score: 1, label: "Very Low", face: ":(", color: "#ef4444" },
  { score: 2, label: "Low", face: ":/", color: "#f97316" },
  { score: 3, label: "Okay", face: ":|", color: "#eab308" },
  { score: 4, label: "Good", face: ":)", color: "#84a98c" },
  { score: 5, label: "Overjoyed", face: ":D", color: "#6b8f3f" }
];

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function readMoodEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(getMoodStorageKey()));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveMoodEntries(entries) {
  localStorage.setItem(getMoodStorageKey(), JSON.stringify(entries));
}

function getCurrentUser() {
  return localStorage.getItem("currentUser") || "guest";
}

function getMoodStorageKey() {
  return `${STORAGE_BASE_KEY}:${getCurrentUser()}`;
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMood(score) {
  return moods.find((mood) => mood.score === Number(score)) || moods[2];
}

function formatDateLabel(dateKey) {
  const date = new Date(`${dateKey}T00:00:00`);
  return {
    month: monthNames[date.getMonth()].toUpperCase(),
    day: date.getDate(),
    weekday: dayNames[date.getDay()]
  };
}

function getWeekDays() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay() + 1);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

export default function Mood() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState(readMoodEntries);
  const [selectedScore, setSelectedScore] = useState(4);
  const [note, setNote] = useState("");
  const [range, setRange] = useState("week");

  const todayKey = toDateKey(new Date());
  const todayEntry = entries.find((entry) => entry.date === todayKey);
  const latestEntry = [...entries].sort((a, b) => b.date.localeCompare(a.date))[0];
  const currentMood = getMood(todayEntry?.score || latestEntry?.score || selectedScore);

  const averageScore = useMemo(() => {
    if (!entries.length) return 0;
    const total = entries.reduce((sum, entry) => sum + Number(entry.score), 0);
    return (total / entries.length).toFixed(1);
  }, [entries]);

  const visibleEntries = useMemo(() => {
    const now = new Date();
    const days = range === "week" ? 7 : range === "month" ? 30 : 365;
    const start = new Date(now);
    start.setDate(now.getDate() - days + 1);

    return entries
      .filter((entry) => new Date(`${entry.date}T00:00:00`) >= start)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, range]);

  const weekDays = useMemo(() => getWeekDays(), []);

  const saveMood = () => {
    const mood = getMood(selectedScore);
    const nextEntry = {
      date: todayKey,
      score: mood.score,
      label: mood.label,
      note: note.trim(),
      createdAt: new Date().toISOString()
    };

    const withoutToday = entries.filter((entry) => entry.date !== todayKey);
    const nextEntries = [nextEntry, ...withoutToday].sort((a, b) => b.date.localeCompare(a.date));

    setEntries(nextEntries);
    saveMoodEntries(nextEntries);
    setNote("");
  };

  const deleteEntry = (date) => {
    const nextEntries = entries.filter((entry) => entry.date !== date);
    setEntries(nextEntries);
    saveMoodEntries(nextEntries);
  };

  const logout = () => {
    localStorage.removeItem("currentUser");
    navigate("/login");
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f6f3ef", color: "#3c2f2a", position: "relative" }}>
      <div style={{ maxWidth: "820px", margin: "0 auto", padding: "34px 18px 60px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "16px"
          }}
        >
          <button
            onClick={() => navigate("/dashboard")}
            title="Back to chat"
            style={{
              border: "1px solid #3c2f2a",
              borderRadius: "8px",
              background: "transparent",
              padding: "11px 14px",
              fontWeight: "700",
              cursor: "pointer"
            }}
          >
            {"<"} Chat
          </button>

          <button
            onClick={logout}
            title="Logout"
            style={{
              border: "0",
              borderRadius: "8px",
              background: "#fee2e2",
              color: "#991b1b",
              padding: "12px 16px",
              fontWeight: "800",
              cursor: "pointer"
            }}
          >
            Logout
          </button>
        </div>

        <section style={{ textAlign: "center", padding: "34px 0 26px" }}>
          <div
            style={{
              width: "136px",
              height: "136px",
              borderRadius: "50%",
              background: currentMood.color,
              color: "#24351f",
              margin: "0 auto 22px",
              display: "grid",
              placeItems: "center",
              fontSize: "42px",
              fontWeight: "800"
            }}
          >
            {currentMood.face}
          </div>
          <h1 style={{ margin: "0", fontSize: "42px" }}>{currentMood.label}</h1>
          <p style={{ margin: "8px 0 0", color: "#6b625c" }}>
            Mood score: {todayEntry ? todayEntry.score : currentMood.score}/5
            {entries.length ? ` | Average: ${averageScore}/5` : ""}
          </p>
        </section>

        <section
          style={{
            background: "white",
            borderRadius: "8px",
            padding: "18px",
            boxShadow: "0 12px 28px rgba(60,47,42,0.08)",
            marginBottom: "24px"
          }}
        >
          <h2 style={{ marginTop: "0" }}>{todayEntry ? "Edit Today's Mood" : "Track Today's Mood"}</h2>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "10px", marginBottom: "16px" }}>
            {moods.map((mood) => (
              <button
                key={mood.score}
                onClick={() => setSelectedScore(mood.score)}
                title={`${mood.label} mood`}
                style={{
                  minHeight: "82px",
                  borderRadius: "8px",
                  border: selectedScore === mood.score ? `3px solid ${mood.color}` : "1px solid #e7e2dd",
                  background: selectedScore === mood.score ? "#f4f8ee" : "#fbfaf8",
                  cursor: "pointer",
                  color: "#3c2f2a"
                }}
              >
                <div style={{ fontSize: "24px", fontWeight: "800" }}>{mood.face}</div>
                <div style={{ fontSize: "12px", marginTop: "8px" }}>{mood.label}</div>
              </button>
            ))}
          </div>

          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add a short note about your day..."
            rows="3"
            style={{
              width: "100%",
              boxSizing: "border-box",
              resize: "vertical",
              borderRadius: "8px",
              border: "1px solid #ddd6cf",
              padding: "12px",
              fontFamily: "inherit",
              marginBottom: "12px"
            }}
          />

          <button
            onClick={saveMood}
            style={{
              width: "100%",
              padding: "13px",
              border: "0",
              borderRadius: "8px",
              background: "#4b3425",
              color: "white",
              fontSize: "16px",
              fontWeight: "700",
              cursor: "pointer"
            }}
          >
            {todayEntry ? "Update Mood" : "Save Mood"}
          </button>
        </section>

        <section style={{ marginBottom: "24px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              background: "white",
              borderRadius: "8px",
              padding: "6px",
              marginBottom: "26px"
            }}
          >
            {["week", "month", "year"].map((item) => (
              <button
                key={item}
                onClick={() => setRange(item)}
                style={{
                  border: "0",
                  borderRadius: "8px",
                  padding: "13px",
                  background: range === item ? "#9eb36a" : "transparent",
                  color: range === item ? "white" : "#3c2f2a",
                  fontWeight: "700",
                  cursor: "pointer",
                  textTransform: "capitalize"
                }}
              >
                {item}
              </button>
            ))}
          </div>

          {range === "week" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "8px", alignItems: "end" }}>
              {weekDays.map((date) => {
                const dateKey = toDateKey(date);
                const entry = entries.find((item) => item.date === dateKey);
                const mood = getMood(entry?.score);

                return (
                  <div key={dateKey} style={{ textAlign: "center", minHeight: "150px", display: "grid", alignItems: "end" }}>
                    {entry && (
                      <div
                        style={{
                          height: `${entry.score * 24}px`,
                          width: "8px",
                          background: mood.color,
                          borderRadius: "999px",
                          margin: "0 auto 8px",
                          position: "relative"
                        }}
                      >
                        <span style={{ position: "absolute", top: "-28px", left: "-12px", fontWeight: "800" }}>
                          {mood.face}
                        </span>
                      </div>
                    )}
                    <div style={{ color: "#7b746e" }}>{dayNames[date.getDay()]}</div>
                    <div style={{ fontSize: "22px", marginTop: "4px" }}>{date.getDate()}</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px" }}>
            <h2>Mood Overview</h2>
            <span style={{ color: "#7b8d4a", fontWeight: "700" }}>{visibleEntries.length} records</span>
          </div>

          {visibleEntries.length === 0 ? (
            <div style={{ background: "white", borderRadius: "8px", padding: "22px", color: "#6b625c" }}>
              No mood records yet. Save today's mood to start your tracking history.
            </div>
          ) : (
            visibleEntries.map((entry) => {
              const date = formatDateLabel(entry.date);
              const mood = getMood(entry.score);

              return (
                <article
                  key={entry.date}
                  style={{
                    background: "white",
                    borderRadius: "8px",
                    padding: "16px",
                    display: "grid",
                    gridTemplateColumns: "86px 1fr auto",
                    gap: "16px",
                    alignItems: "center",
                    marginBottom: "12px",
                    boxShadow: "0 10px 22px rgba(60,47,42,0.06)"
                  }}
                >
                  <div style={{ background: "#f7f4f1", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                    <div style={{ color: "#a69d96", fontWeight: "700" }}>{date.month}</div>
                    <div style={{ fontSize: "28px", fontWeight: "800" }}>{date.day}</div>
                  </div>

                  <div>
                    <h3 style={{ margin: "0 0 4px" }}>You were {entry.label}</h3>
                    <p style={{ margin: "0", color: "#7b746e" }}>
                      Score {entry.score}/5{entry.note ? ` | ${entry.note}` : ""}
                    </p>
                  </div>

                  <button
                    onClick={() => deleteEntry(entry.date)}
                    title="Delete mood entry"
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius: "50%",
                      border: "0",
                      background: mood.color,
                      color: "#24351f",
                      fontWeight: "800",
                      cursor: "pointer"
                    }}
                  >
                    {mood.face}
                  </button>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
