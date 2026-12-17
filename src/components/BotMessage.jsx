import { useEffect, useState } from "react";

export default function BotMessage({ data }) {
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [visibleTips, setVisibleTips] = useState(0);

  useEffect(() => {
    if (!data) return;

    data.steps?.forEach((_, i) => {
      setTimeout(() => setVisibleSteps(i + 1), i * 700);
    });

    data.tips?.forEach((_, i) => {
      setTimeout(() => setVisibleTips(i + 1), i * 700 + 2000);
    });
  }, [data]);

  return (
    <div className="bot-message">
      <p className="intro">🧠 {data.intro}</p>

      {data.steps && (
        <div className="section">
          <p>🌿 <strong>Steps:</strong></p>
          <ul>
            {data.steps.slice(0, visibleSteps).map((s, i) => (
              <li key={i}>✔ {s}</li>
            ))}
          </ul>
        </div>
      )}

      {data.tips && (
        <div className="section">
          <p>✨ <strong>Tips:</strong></p>
          <ul>
            {data.tips.slice(0, visibleTips).map((t, i) => (
              <li key={i}>💡 {t}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="support">💬 {data.support}</p>
    </div>
  );
}