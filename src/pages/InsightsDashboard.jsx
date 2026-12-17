import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const CATEGORIES = [
  { key: "sleep", label: "Sleep & Energy", color: "#38bdf8" },
  { key: "stress", label: "Stress", color: "#f97316" },
  { key: "overthinking", label: "Overthinking", color: "#8b5cf6" },
  { key: "focus", label: "Focus", color: "#22c55e" },
  { key: "burnout", label: "Burnout", color: "#ef4444" },
  { key: "connection", label: "Connection", color: "#14b8a6" }
];

const QUESTIONS = [
  {
    id: "sleep_tired",
    type: "choice",
    category: "sleep",
    question: "How often do you feel tired or low on energy, even after resting?",
    options: ["Almost always", "Often", "Sometimes", "Rarely", "Almost never"],
    scores: [100, 75, 50, 25, 5],
    icons: ["🔋", "🔻", "🔌", "🟢", "⚡"]
  },
  {
    id: "overthink_events",
    type: "choice",
    category: "overthinking",
    question: "Do you often overthink and replay past events?",
    options: ["Almost always", "Often", "Sometimes", "Rarely", "Almost never"],
    scores: [100, 75, 50, 25, 5],
    icons: ["😣", "🙁", "🤔", "🙂", "😄"]
  },
  {
    id: "distracted",
    type: "slider",
    category: "focus",
    question: "How easily do you get distracted?",
    reverse: false
  },
  {
    id: "pressure",
    type: "choice",
    category: "stress",
    question: "How much pressure have you felt recently?",
    options: ["Very high", "High", "Medium", "Low", "Very low"],
    scores: [100, 80, 55, 25, 5],
    icons: ["🔥", "🌧", "☁", "🌤", "🌱"]
  },
  {
    id: "burnout",
    type: "choice",
    category: "burnout",
    question: "Do daily tasks feel emotionally heavy or draining?",
    options: ["Almost always", "Often", "Sometimes", "Rarely", "Almost never"],
    scores: [100, 75, 50, 25, 5],
    icons: ["🪫", "🥀", "🌗", "🌿", "✨"]
  },
  {
    id: "connection",
    type: "choice",
    category: "connection",
    question: "How connected and supported do you feel by people around you?",
    options: ["Very disconnected", "Disconnected", "Neutral", "Supported", "Very supported"],
    scores: [100, 75, 50, 25, 5],
    icons: ["🧊", "🌫", "🤝", "💬", "💜"]
  }
];

const answerLabels = ["Almost never", "Rarely", "Sometimes", "Often", "Almost always"];

function getCurrentUser() {
  return localStorage.getItem("currentUser") || "guest";
}

function storageKey() {
  return `mindmateCheckins:${getCurrentUser()}`;
}

function readCheckins() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveCheckins(checkins) {
  localStorage.setItem(storageKey(), JSON.stringify(checkins));
}

function getMoodEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(`mindmateMoodEntries:${getCurrentUser()}`));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function scoreAnswers(answers) {
  const totals = CATEGORIES.reduce((acc, item) => {
    acc[item.key] = [];
    return acc;
  }, {});

  QUESTIONS.forEach((question) => {
    const answer = answers[question.id];
    if (answer === undefined) return;

    let score = 0;

    if (question.type === "slider") {
      score = Number(answer) * 10;
    } else {
      score = question.scores[answer] || 0;
    }

    totals[question.category].push(score);
  });

  return CATEGORIES.reduce((acc, item) => {
    const values = totals[item.key];
    acc[item.key] = values.length
      ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
      : 0;
    return acc;
  }, {});
}

function buildInsights(scores, moodEntries) {
  const moodAverage = moodEntries.length
    ? moodEntries.reduce((sum, entry) => sum + Number(entry.score || 0), 0) / moodEntries.length
    : 0;

  const highest = [...CATEGORIES].sort((a, b) => scores[b.key] - scores[a.key])[0];
  const risk = scores[highest.key] || 0;

  let status = "Balanced";
  if (risk >= 75) status = "Needs attention";
  else if (risk >= 55) status = "Watch zone";
  else if (moodAverage >= 4) status = "Positive progress";

  const suggestions = [];
  if (scores.sleep >= 55) suggestions.push("Try Bed Stretches and a fixed sleep time tonight.");
  if (scores.stress >= 55) suggestions.push("Use a 5-minute breathing exercise before starting work.");
  if (scores.overthinking >= 55) suggestions.push("Write worries on paper and choose one small next action.");
  if (scores.focus >= 55) suggestions.push("Use a 25-minute focus block and keep your phone away.");
  if (scores.burnout >= 55) suggestions.push("Reduce one non-urgent task today and take a short walk.");
  if (scores.connection >= 55) suggestions.push("Message one trusted person and share how your day is going.");
  if (!suggestions.length) suggestions.push("Keep tracking daily mood and maintain your current routine.");

  return {
    status,
    strongestArea: highest.label,
    risk,
    moodAverage: moodAverage ? moodAverage.toFixed(1) : "N/A",
    suggestions
  };
}

export default function InsightsDashboard() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [checkins, setCheckins] = useState(readCheckins);
  const [showResults, setShowResults] = useState(checkins.length > 0);
  const moodEntries = getMoodEntries();

  const latestScores = useMemo(() => {
    if (showResults && checkins[0]) return checkins[0].scores;
    return scoreAnswers(answers);
  }, [answers, checkins, showResults]);

  const insights = useMemo(
    () => buildInsights(latestScores, moodEntries),
    [latestScores, moodEntries]
  );

  const currentQuestion = QUESTIONS[step];
  const isLast = step === QUESTIONS.length - 1;
  const answered = answers[currentQuestion?.id] !== undefined;

  const selectAnswer = (value) => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: value }));
  };

  const continueCheckin = () => {
    if (!answered) return;

    if (!isLast) {
      setStep((prev) => prev + 1);
      return;
    }

    const scores = scoreAnswers(answers);
    const nextCheckin = {
      id: Date.now(),
      date: new Date().toISOString(),
      scores
    };
    const nextCheckins = [nextCheckin, ...checkins].slice(0, 20);
    setCheckins(nextCheckins);
    saveCheckins(nextCheckins);
    setShowResults(true);
  };

  const startNewCheckin = () => {
    setAnswers({});
    setStep(0);
    setShowResults(false);
  };

  const logout = () => {
    localStorage.removeItem("currentUser");
    navigate("/login");
  };

  if (!showResults) {
    return (
      <div style={pageStyle}>
        <header style={topBarStyle}>
          <button onClick={() => (step > 0 ? setStep(step - 1) : navigate("/dashboard"))} style={backButtonStyle}>
            {"<"}
          </button>
          <div>
            <h2 style={{ margin: 0 }}>Check-in</h2>
            <div style={progressWrapStyle}>
              {QUESTIONS.map((question, index) => (
                <span
                  key={question.id}
                  style={{
                    ...progressDotStyle,
                    background: index <= step ? "#1473e6" : "#e8eef8"
                  }}
                />
              ))}
            </div>
          </div>
          <button onClick={logout} style={smallTextButtonStyle}>Logout</button>
        </header>

        <main style={questionMainStyle}>
          <h1 style={questionTitleStyle}>{currentQuestion.question}</h1>

          {currentQuestion.type === "slider" ? (
            <SliderQuestion value={answers[currentQuestion.id] ?? 5} onChange={selectAnswer} />
          ) : (
            <div style={{ display: "grid", gap: "10px", marginTop: "22px" }}>
              {currentQuestion.options.map((option, index) => {
                const selected = answers[currentQuestion.id] === index;
                return (
                  <button
                    key={option}
                    onClick={() => selectAnswer(index)}
                    style={{
                      ...choiceStyle,
                      background: selected ? "#8bd3f7" : "#f2f5fb",
                      border: selected ? "3px solid #1473e6" : "3px solid transparent"
                    }}
                  >
                    <span style={{ fontSize: "34px" }}>{currentQuestion.icons[index]}</span>
                    <span>{option}</span>
                    {selected && <span style={checkStyle}>✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </main>

        <footer style={{ padding: "24px 20px 36px" }}>
          <button onClick={continueCheckin} disabled={!answered} style={continueButtonStyle}>
            {isLast ? "Show Results" : "Continue"}
          </button>
        </footer>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f6f3ff", color: "#0f1f38" }}>
      <header style={resultsHeaderStyle}>
        <button onClick={() => navigate("/dashboard")} style={backButtonStyle}>{"<"}</button>
        <div>
          <h2 style={{ margin: 0 }}>MindMate Insights</h2>
          <p style={{ margin: "4px 0 0", color: "#64748b" }}>{getCurrentUser()} wellness dashboard</p>
        </div>
        <button onClick={startNewCheckin} style={newCheckinButtonStyle}>New check-in</button>
      </header>

      <main style={{ maxWidth: "1100px", margin: "0 auto", padding: "22px 18px 56px" }}>
        <section style={heroStyle}>
          <div>
            <p style={{ color: "#7c3aed", fontWeight: "800", margin: "0 0 8px" }}>Your Results</p>
            <h1 style={{ margin: "0 0 12px", fontSize: "38px" }}>{insights.status}</h1>
            <p style={{ margin: 0, color: "#64748b", fontSize: "18px" }}>
              Strongest area today: <b>{insights.strongestArea}</b>. Mood average: <b>{insights.moodAverage}/5</b>.
            </p>
          </div>
          <RadarChart scores={latestScores} />
        </section>

        <section style={gridStyle}>
          <Panel title="Area Scores">
            {CATEGORIES.map((category) => (
              <ScoreRow
                key={category.key}
                label={category.label}
                value={latestScores[category.key] || 0}
                color={category.color}
              />
            ))}
          </Panel>

          <Panel title="Trend">
            <TrendBars checkins={checkins} />
          </Panel>

          <Panel title="Recommendations">
            <ul style={{ margin: 0, paddingLeft: "20px", lineHeight: "1.7" }}>
              {insights.suggestions.map((suggestion) => (
                <li key={suggestion}>{suggestion}</li>
              ))}
            </ul>
          </Panel>

          <Panel title="Today’s Plan">
            <div style={planGridStyle}>
              <MiniPlan icon="☾" title="Evening wind-down" text="10 minutes without screen before sleep." />
              <MiniPlan icon="◌" title="Breathing reset" text="Use slow breathing when stress rises." />
              <MiniPlan icon="↗" title="Tiny action" text="Finish one small task before multitasking." />
              <MiniPlan icon="♡" title="Connection" text="Check in with one trusted person." />
            </div>
          </Panel>
        </section>
      </main>
    </div>
  );
}

function SliderQuestion({ value, onChange }) {
  return (
    <div style={{ marginTop: "34px", textAlign: "center" }}>
      <div style={{ fontSize: "64px", marginBottom: "18px" }}>🧠</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "800", marginBottom: "20px" }}>
        <span>0</span>
        <span>{value}</span>
        <span>10</span>
      </div>
      <input
        type="range"
        min="0"
        max="10"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ width: "100%", accentColor: "#22a7e8" }}
      />
      <p style={{ color: "#64748b", marginTop: "18px" }}>{answerLabels[Math.min(4, Math.round(value / 2))]}</p>
    </div>
  );
}

function RadarChart({ scores }) {
  const size = 320;
  const center = size / 2;
  const radius = 108;
  const points = CATEGORIES.map((category, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / CATEGORIES.length;
    const valueRadius = radius * ((scores[category.key] || 0) / 100);
    return {
      x: center + Math.cos(angle) * valueRadius,
      y: center + Math.sin(angle) * valueRadius,
      labelX: center + Math.cos(angle) * (radius + 44),
      labelY: center + Math.sin(angle) * (radius + 44),
      gridX: center + Math.cos(angle) * radius,
      gridY: center + Math.sin(angle) * radius,
      label: category.label
    };
  });

  const polygon = points.map((point) => `${point.x},${point.y}`).join(" ");
  const gridPolygon = points.map((point) => `${point.gridX},${point.gridY}`).join(" ");

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ maxWidth: "100%" }}>
      <polygon points={gridPolygon} fill="#f8fafc" stroke="#d7dce7" strokeWidth="2" />
      {points.map((point) => (
        <line key={point.label} x1={center} y1={center} x2={point.gridX} y2={point.gridY} stroke="#d7dce7" />
      ))}
      <polygon points={polygon} fill="rgba(139,92,246,0.34)" stroke="#8b5cf6" strokeWidth="3" />
      {points.map((point) => (
        <circle key={`${point.label}-dot`} cx={point.x} cy={point.y} r="5" fill="#8b5cf6" />
      ))}
      {points.map((point) => (
        <text
          key={`${point.label}-text`}
          x={point.labelX}
          y={point.labelY}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fontSize: "13px", fontWeight: "700", fill: "#0f1f38" }}
        >
          {point.label}
        </text>
      ))}
    </svg>
  );
}

function Panel({ title, children }) {
  return (
    <section style={panelStyle}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

function ScoreRow({ label, value, color }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "160px 1fr 48px", gap: "12px", alignItems: "center", margin: "15px 0" }}>
      <span style={{ fontWeight: "700" }}>{label}</span>
      <div style={{ height: "10px", borderRadius: "999px", background: "#eef2ff" }}>
        <div style={{ width: `${value}%`, height: "100%", borderRadius: "999px", background: color }} />
      </div>
      <b>{value}%</b>
    </div>
  );
}

function TrendBars({ checkins }) {
  const recent = [...checkins].slice(0, 7).reverse();

  if (!recent.length) {
    return <p style={{ color: "#64748b" }}>Complete check-ins to build your trend.</p>;
  }

  return (
    <div style={{ display: "flex", alignItems: "end", gap: "12px", minHeight: "180px" }}>
      {recent.map((checkin) => {
        const average = Math.round(
          CATEGORIES.reduce((sum, category) => sum + (checkin.scores[category.key] || 0), 0) / CATEGORIES.length
        );
        return (
          <div key={checkin.id} style={{ flex: 1, textAlign: "center" }}>
            <div
              title={`${average}%`}
              style={{
                height: `${Math.max(18, average * 1.4)}px`,
                borderRadius: "8px 8px 2px 2px",
                background: "linear-gradient(180deg,#8b5cf6,#38bdf8)"
              }}
            />
            <small style={{ color: "#64748b" }}>{average}%</small>
          </div>
        );
      })}
    </div>
  );
}

function MiniPlan({ icon, title, text }) {
  return (
    <div style={{ background: "#f8fafc", borderRadius: "8px", padding: "14px" }}>
      <div style={{ fontSize: "24px" }}>{icon}</div>
      <h3 style={{ margin: "8px 0 5px" }}>{title}</h3>
      <p style={{ margin: 0, color: "#64748b" }}>{text}</p>
    </div>
  );
}

const pageStyle = {
  minHeight: "100vh",
  background: "white",
  color: "#0f1f38",
  display: "grid",
  gridTemplateRows: "70px 1fr auto"
};

const topBarStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "10px 26px"
};

const backButtonStyle = {
  width: "44px",
  height: "44px",
  border: "0",
  borderRadius: "8px",
  background: "#f2f5fb",
  fontSize: "22px",
  color: "#0f315f",
  cursor: "pointer"
};

const progressWrapStyle = {
  display: "flex",
  gap: "8px",
  marginTop: "9px",
  justifyContent: "center"
};

const progressDotStyle = {
  display: "block",
  width: "72px",
  height: "6px",
  borderRadius: "999px"
};

const smallTextButtonStyle = {
  border: "0",
  borderRadius: "8px",
  background: "#fee2e2",
  color: "#991b1b",
  padding: "12px 14px",
  fontWeight: "800",
  cursor: "pointer"
};

const questionMainStyle = {
  width: "min(760px, calc(100% - 40px))",
  margin: "0 auto",
  paddingTop: "18px",
  paddingBottom: "12px"
};

const questionTitleStyle = {
  textAlign: "center",
  fontSize: "28px",
  lineHeight: "1.35",
  margin: "0"
};

const choiceStyle = {
  minHeight: "66px",
  display: "grid",
  gridTemplateColumns: "52px 1fr auto",
  alignItems: "center",
  gap: "12px",
  textAlign: "left",
  borderRadius: "8px",
  padding: "0 18px",
  fontSize: "20px",
  fontWeight: "800",
  color: "#0f1f38",
  cursor: "pointer"
};

const checkStyle = {
  width: "32px",
  height: "32px",
  borderRadius: "50%",
  background: "#1473e6",
  color: "white",
  display: "grid",
  placeItems: "center"
};

const continueButtonStyle = {
  width: "min(760px, calc(100% - 40px))",
  display: "block",
  margin: "0 auto",
  border: "0",
  borderRadius: "8px",
  background: "#1473e6",
  color: "white",
  padding: "15px",
  fontSize: "16px",
  fontWeight: "800",
  cursor: "pointer"
};

const resultsHeaderStyle = {
  maxWidth: "1100px",
  margin: "0 auto",
  padding: "24px 18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "16px"
};

const newCheckinButtonStyle = {
  border: "0",
  borderRadius: "8px",
  background: "#7c3aed",
  color: "white",
  padding: "13px 18px",
  fontWeight: "800",
  cursor: "pointer"
};

const heroStyle = {
  background: "white",
  borderRadius: "8px",
  padding: "28px",
  display: "grid",
  gridTemplateColumns: "1fr 360px",
  gap: "20px",
  alignItems: "center",
  boxShadow: "0 18px 35px rgba(51,31,92,0.08)"
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "18px",
  marginTop: "18px"
};

const panelStyle = {
  background: "white",
  borderRadius: "8px",
  padding: "22px",
  boxShadow: "0 14px 28px rgba(51,31,92,0.07)"
};

const planGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px"
};
