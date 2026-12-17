import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import BotMessage from "../components/BotMessage";

const MOOD_BASE_KEY = "mindmateMoodEntries";
const CHAT_BASE_KEY = "mindmateChatMessages";
const API_BASE_URL = "http://127.0.0.1:5001";

function getCurrentUser() {
  return localStorage.getItem("currentUser") || "guest";
}

function userKey(baseKey) {
  return `${baseKey}:${getCurrentUser()}`;
}

function readJsonArray(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function readMoodEntriesForCurrentUser() {
  const currentUserEntries = readJsonArray(userKey(MOOD_BASE_KEY));
  if (currentUserEntries.length) return currentUserEntries;

  return readJsonArray(MOOD_BASE_KEY);
}

function textFromMessage(message) {
  if (typeof message.text === "string") return message.text;
  if (!message.text) return "";
  return JSON.stringify(message.text);
}

function inferVoiceEmotion(transcript, durationSeconds) {
  const text = transcript.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean).length;
  const wordsPerMinute = durationSeconds > 0 ? Math.round((words / durationSeconds) * 60) : 0;

  const sadWords = ["sad", "lonely", "tired", "hurt", "breakup", "cry", "empty", "hopeless"];
  const anxiousWords = ["worried", "anxious", "panic", "fear", "overthink", "stress", "pressure"];
  const frustratedWords = ["angry", "irritated", "frustrated", "annoyed", "hate"];
  const hasAny = (items) => items.some((item) => text.includes(item));

  let emotion = "neutral";
  let confidence = 45;

  if (hasAny(sadWords)) {
    emotion = "sad";
    confidence = 72;
  } else if (hasAny(anxiousWords) || wordsPerMinute > 165) {
    emotion = "anxious";
    confidence = 68;
  } else if (hasAny(frustratedWords)) {
    emotion = "frustrated";
    confidence = 66;
  } else if (wordsPerMinute > 0 && wordsPerMinute < 85) {
    emotion = "low energy";
    confidence = 58;
  } else if (wordsPerMinute >= 85 && wordsPerMinute <= 145) {
    emotion = "calm";
    confidence = 55;
  }

  return {
    emotion,
    confidence,
    wordsPerMinute,
    note: `Voice signal: ${emotion}, ${confidence}% confidence, ${wordsPerMinute || "unknown"} WPM`
  };
}

function formatAiReply(text) {
  const normalized = String(text)
    .replace(/\*\*/g, "")
    .replace(/\s+(\d+\.\s)/g, "\n$1")
    .replace(/\s+\*\s/g, "\n- ")
    .replace(/([.!?])\s+(Remember|Please|If|Small|Here are)/g, "$1\n\n$2")
    .trim();

  const lines = normalized.split("\n").map((line) => line.trim()).filter(Boolean);

  return lines.map((line, index) => {
    const numbered = line.match(/^(\d+)\.\s*(.*)$/);
    const bullet = line.match(/^-\s*(.*)$/);

    if (numbered) {
      return (
        <div key={index} style={replyItemStyle}>
          <span style={replyNumberStyle}>{numbered[1]}</span>
          <span>{numbered[2]}</span>
        </div>
      );
    }

    if (bullet) {
      return (
        <div key={index} style={replyItemStyle}>
          <span style={replyBulletStyle}>•</span>
          <span>{bullet[1]}</span>
        </div>
      );
    }

    return (
      <p key={index} style={replyParagraphStyle}>
        {line}
      </p>
    );
  });
}

const activityLibrary = {
  breathing: {
    id: "breathing",
    title: "Breathing Exercise",
    subtitle: "Calm your nervous system",
    button: "Begin Breathing",
    theme: "#7c3aed",
    steps: [
      {
        title: "Settle In",
        instruction: "Sit comfortably. Relax your shoulders and place one hand on your chest.",
        duration: 6
      },
      {
        title: "Inhale",
        instruction: "Breathe in slowly through your nose for four seconds.",
        duration: 4
      },
      {
        title: "Hold",
        instruction: "Hold the breath gently. Do not strain.",
        duration: 4
      },
      {
        title: "Exhale",
        instruction: "Breathe out slowly through your mouth for six seconds.",
        duration: 6
      }
    ]
  },
  stretching: {
    id: "stretching",
    title: "Bed Stretches",
    subtitle: "Release sleep tension",
    button: "Start Stretching",
    theme: "#8b5cf6",
    steps: [
      {
        title: "Reclined Lower Back",
        instruction: "Lie down and gently hug your knees toward your chest. Rock side to side if it feels good.",
        duration: 8
      },
      {
        title: "Neck Release",
        instruction: "Drop your right ear toward your right shoulder. Keep your jaw soft.",
        duration: 8
      },
      {
        title: "Shoulder Melt",
        instruction: "Roll your shoulders back slowly, then let them drop down.",
        duration: 8
      },
      {
        title: "Long Exhale",
        instruction: "Take one slow breath in and one longer breath out.",
        duration: 6
      }
    ]
  },
  meditation: {
    id: "meditation",
    title: "Mini Meditation",
    subtitle: "Reset your thoughts",
    button: "Start Meditation",
    theme: "#0f766e",
    steps: [
      {
        title: "Notice",
        instruction: "Close your eyes if comfortable. Notice the weight of your body.",
        duration: 8
      },
      {
        title: "Name It",
        instruction: "Silently name what is here: sadness, stress, worry, or tiredness.",
        duration: 8
      },
      {
        title: "Soften",
        instruction: "Let your face, shoulders, and hands soften.",
        duration: 8
      },
      {
        title: "Return",
        instruction: "Bring attention back to the room and open your eyes slowly.",
        duration: 6
      }
    ]
  },
  workout: {
    id: "workout",
    title: "Full Body Reset",
    subtitle: "Light movement for low energy",
    button: "Start Workout",
    theme: "#2563eb",
    steps: [
      {
        title: "March In Place",
        instruction: "Stand tall and march slowly. Keep breathing comfortably.",
        duration: 10
      },
      {
        title: "Arm Circles",
        instruction: "Make small arm circles forward, then backward.",
        duration: 10
      },
      {
        title: "Gentle Squat",
        instruction: "Bend your knees slightly and stand back up. Move slowly.",
        duration: 10
      },
      {
        title: "Cool Down",
        instruction: "Place one hand on your heart and take three easy breaths.",
        duration: 8
      }
    ]
  }
};

function getActivitySuggestions(signals, moodEntries) {
  const suggestions = [];
  const averageMood =
    moodEntries.length > 0
      ? moodEntries.reduce((sum, entry) => sum + Number(entry.score || 0), 0) / moodEntries.length
      : 0;

  if (signals.sleep) suggestions.push(activityLibrary.stretching, activityLibrary.breathing);
  if (signals.anxiety || signals.stress) suggestions.push(activityLibrary.breathing, activityLibrary.meditation);
  if (signals.sadness || averageMood > 0 && averageMood <= 3) suggestions.push(activityLibrary.meditation);
  if (signals.stress || averageMood > 0 && averageMood <= 2.5) suggestions.push(activityLibrary.workout);

  if (!suggestions.length) suggestions.push(activityLibrary.breathing, activityLibrary.meditation);

  return [...new Map(suggestions.map((activity) => [activity.id, activity])).values()].slice(0, 3);
}

function getMoodSummary(moodEntries) {
  if (!moodEntries.length) {
    return {
      average: 0,
      latest: null,
      lowMoodCount: 0,
      status: "Not enough mood data",
      trend: "Start tracking mood daily so MindMate can build a clearer picture."
    };
  }

  const sorted = [...moodEntries].sort((a, b) => b.date.localeCompare(a.date));
  const average =
    moodEntries.reduce((sum, entry) => sum + Number(entry.score || 0), 0) / moodEntries.length;
  const lowMoodCount = moodEntries.filter((entry) => Number(entry.score) <= 2).length;
  const recent = sorted.slice(0, 7);
  const recentAverage =
    recent.reduce((sum, entry) => sum + Number(entry.score || 0), 0) / recent.length;

  let status = "Stable";
  if (average <= 2 || lowMoodCount >= 3) status = "Needs support";
  else if (average < 3.5) status = "Improving with care";
  else if (average >= 4) status = "Positive progress";

  return {
    average: average.toFixed(1),
    latest: sorted[0],
    lowMoodCount,
    status,
    trend:
      recentAverage >= average
        ? "Recent mood records are steady or improving."
        : "Recent mood records are slightly lower than the overall average."
  };
}

function analyzeChat(messages, moodEntries) {
  const userMessages = messages.filter((message) => message.role === "user");
  const allText = userMessages.map(textFromMessage).join(" ").toLowerCase();
  const moodSummary = getMoodSummary(moodEntries);

  const stressWords = ["stress", "stressed", "pressure", "exam", "workload", "overthinking", "tension"];
  const sleepWords = [
    "sleep",
    "sleeping",
    "insomnia",
    "tired",
    "exhausted",
    "fatigue",
    "night",
    "can't sleep",
    "cannot sleep",
    "dont get enough sleep",
    "don't get enough sleep",
    "not getting sleep",
    "lack of sleep",
    "poor sleep"
  ];
  const anxietyWords = ["anxiety", "anxious", "panic", "fear", "worried", "worry"];
  const sadnessWords = ["sad", "depressed", "lonely", "hopeless", "cry", "empty"];
  const crisisWords = ["suicide", "self harm", "kill myself", "end my life", "hurt myself"];

  const countMatches = (words) => words.filter((word) => allText.includes(word)).length;

  const signals = {
    stress: countMatches(stressWords),
    sleep: countMatches(sleepWords),
    anxiety: countMatches(anxietyWords),
    sadness: countMatches(sadnessWords),
    crisis: countMatches(crisisWords)
  };

  const voiceEmotions = userMessages
    .map((message) => message.voiceEmotion?.emotion)
    .filter(Boolean);

  if (voiceEmotions.includes("sad") || voiceEmotions.includes("low energy")) signals.sadness += 1;
  if (voiceEmotions.includes("anxious")) signals.anxiety += 1;
  if (voiceEmotions.includes("frustrated")) signals.stress += 1;

  const suggestedActivities = getActivitySuggestions(signals, moodEntries);

  const concernScore =
    signals.crisis * 5 +
    signals.sleep * 2 +
    signals.anxiety * 2 +
    signals.sadness * 2 +
    signals.stress;

  let supportLevel = "Self-care routine recommended";
  if (signals.crisis > 0 || moodSummary.status === "Needs support") {
    supportLevel = "Seek support soon";
  } else if (concernScore >= 3 || moodSummary.average < 3.5) {
    supportLevel = "Extra support may help";
  }

  const focusAreas = [];
  if (signals.stress) focusAreas.push("Stress management");
  if (signals.sleep) focusAreas.push("Sleep routine");
  if (signals.anxiety) focusAreas.push("Anxiety regulation");
  if (signals.sadness) focusAreas.push("Emotional support");
  if (!focusAreas.length) focusAreas.push("Daily wellbeing maintenance");

  const recommendations = [];

  if (signals.sleep) {
    recommendations.push(
      "Make sleep the first priority this week: keep one fixed sleep and wake time every day.",
      "Avoid phone, laptop, caffeine, and heavy food for at least 60 minutes before bedtime.",
      "Try the Bed Stretches or Breathing Exercise from MindMate before sleeping.",
      "If sleep problems continue for more than two weeks or affect daily functioning, consider speaking with a doctor or counselor."
    );
  }

  if (signals.stress) {
    recommendations.push(
      "Break work into smaller tasks and use short planned breaks to reduce pressure.",
      "Use a 5-minute breathing exercise when stress or overthinking feels high."
    );
  }

  if (signals.anxiety) {
    recommendations.push(
      "Use grounding when anxious: name five things you see, four you feel, three you hear, two you smell, and one you taste."
    );
  }

  if (signals.sadness) {
    recommendations.push(
      "Talk to a trusted person about how you are feeling instead of handling it alone."
    );
  }

  recommendations.push(
    "Do at least 20 minutes of light physical activity such as walking or stretching.",
    "Track mood daily so changes in wellbeing become easier to notice."
  );

  if (supportLevel === "Seek support soon") {
    recommendations.unshift(
      "Consider speaking with a mental health professional, counselor, or doctor for personalized support."
    );
  }

  let recoveryStatus = "Maintenance path: continue daily healthy habits and mood tracking.";

  if (signals.crisis > 0) {
    recoveryStatus =
      "Urgent support recommended: the chat contains safety-related concern signals, so immediate trusted or professional support is important.";
  } else if (signals.sleep > 0) {
    recoveryStatus =
      "Sleep concern detected: recovery is not yet positive because poor sleep can affect mood, energy, focus, and emotional balance.";
  } else if (supportLevel === "Seek support soon") {
    recoveryStatus =
      "Support needed: current patterns suggest the user may benefit from guided help and consistent monitoring.";
  } else if (supportLevel === "Extra support may help") {
    recoveryStatus =
      "Moderate concern: routine changes and emotional support may improve wellbeing.";
  } else if (moodSummary.status === "Positive progress") {
    recoveryStatus =
      "Positive progress: mood records look healthy, but the user should continue daily habits and tracking.";
  }

  const displayStatus =
    signals.crisis > 0
      ? "Urgent support recommended"
      : signals.sleep > 0
      ? "Sleep concern"
      : supportLevel === "Extra support may help"
      ? "Moderate concern"
      : moodSummary.status;

  return {
    generatedAt: new Date().toLocaleString(),
    messageCount: userMessages.length,
    supportLevel,
    focusAreas,
    signals,
    moodSummary: {
      ...moodSummary,
      status: displayStatus
    },
    suggestedActivities,
    recommendations,
    recoveryStatus
  };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildReportHtml(report, messages, moodEntries) {
  const user = getCurrentUser();
  const recentMessages = messages.filter((message) => message.role === "user").slice(-10);
  const recentMoods = [...moodEntries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>MindMate Wellness Report</title>
  <style>
    body{font-family:Arial,sans-serif;background:#f6f3ef;color:#2f2926;margin:0;padding:32px}
    .report{max-width:860px;margin:auto;background:white;padding:34px;border-radius:8px}
    h1{margin:0 0 8px;color:#243b53}
    h2{margin-top:28px;border-bottom:1px solid #e5ded8;padding-bottom:8px}
    .muted{color:#6b625c}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px}
    .box{background:#f7f4f1;padding:16px;border-radius:8px}
    .label{font-size:12px;text-transform:uppercase;color:#7b746e;font-weight:bold}
    .value{font-size:22px;font-weight:bold;margin-top:6px}
    li{margin:8px 0}
    .note{background:#fff7ed;border-left:4px solid #f97316;padding:14px;margin-top:22px}
    table{width:100%;border-collapse:collapse;margin-top:10px}
    th,td{text-align:left;border-bottom:1px solid #eee;padding:10px;vertical-align:top}
    @media print{body{background:white;padding:0}.report{box-shadow:none}}
  </style>
</head>
<body>
  <main class="report">
    <h1>MindMate Wellness Report</h1>
    <p class="muted">Generated for ${escapeHtml(user)} on ${escapeHtml(report.generatedAt)}</p>

    <div class="grid">
      <div class="box"><div class="label">Recovery Status</div><div class="value">${escapeHtml(report.moodSummary.status)}</div></div>
      <div class="box"><div class="label">Support Guidance</div><div class="value">${escapeHtml(report.supportLevel)}</div></div>
      <div class="box"><div class="label">Average Mood</div><div class="value">${escapeHtml(report.moodSummary.average || "N/A")}/5</div></div>
    </div>

    <h2>Summary</h2>
    <p>${escapeHtml(report.recoveryStatus)}</p>
    <p>${escapeHtml(report.moodSummary.trend)}</p>

    <h2>Focus Areas</h2>
    <ul>${report.focusAreas.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>

    <h2>Recommendations</h2>
    <ul>${report.recommendations.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>

    <h2>Suggested MindMate Activities</h2>
    <ul>${report.suggestedActivities
      .map((activity) => `<li><b>${escapeHtml(activity.title)}</b>: ${escapeHtml(activity.subtitle)}</li>`)
      .join("")}</ul>

    <h2>Recent Mood Records</h2>
    ${
      recentMoods.length
        ? `<table><tr><th>Date</th><th>Mood</th><th>Score</th><th>Note</th></tr>${recentMoods
            .map(
              (entry) =>
                `<tr><td>${escapeHtml(entry.date)}</td><td>${escapeHtml(entry.label)}</td><td>${escapeHtml(entry.score)}/5</td><td>${escapeHtml(entry.note || "-")}</td></tr>`
            )
            .join("")}</table>`
        : `<p class="muted">No mood records available yet.</p>`
    }

    <h2>Recent Chat Inputs</h2>
    ${
      recentMessages.length
        ? `<ul>${recentMessages
            .map(
              (message) =>
                `<li>${escapeHtml(textFromMessage(message))}${
                  message.voiceEmotion ? `<br><span class="muted">${escapeHtml(message.voiceEmotion.note)}</span>` : ""
                }</li>`
            )
            .join("")}</ul>`
        : `<p class="muted">No chat messages available yet.</p>`
    }

    <div class="note">
      This report is generated by MindMate for wellness tracking and self-reflection. It is not a medical diagnosis.
      If the user feels unsafe, overwhelmed, or at risk of self-harm, they should contact local emergency services,
      a crisis helpline, or a trusted person immediately.
    </div>
  </main>
</body>
</html>`;
}

function downloadReport(report, messages, moodEntries) {
  const html = buildReportHtml(report, messages, moodEntries);
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mindmate-report-${getCurrentUser()}-${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function ChatDashboard() {
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceStartedAtRef = useRef(null);
  const chatKey = userKey(CHAT_BASE_KEY);
  const [messages, setMessages] = useState(() => readJsonArray(chatKey));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceEmotion, setVoiceEmotion] = useState(null);
  const [activeActivity, setActiveActivity] = useState(null);
  const [activityStep, setActivityStep] = useState(0);
  const [activityPlaying, setActivityPlaying] = useState(false);
  const moodEntries = readMoodEntriesForCurrentUser();
  const latestMood = [...moodEntries].sort((a, b) => b.date.localeCompare(a.date))[0];
  const reportPreview = useMemo(() => analyzeChat(messages, moodEntries), [messages, moodEntries]);

  useEffect(() => {
    localStorage.setItem(chatKey, JSON.stringify(messages));
  }, [messages, chatKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
    };
  }, []);

  useEffect(() => {
    if (!activeActivity || !activityPlaying) return;

    const currentStep = activeActivity.steps[activityStep];
    const timer = setTimeout(() => {
      setActivityStep((step) => {
        if (step >= activeActivity.steps.length - 1) {
          setActivityPlaying(false);
          return step;
        }
        return step + 1;
      });
    }, currentStep.duration * 1000);

    return () => clearTimeout(timer);
  }, [activeActivity, activityStep, activityPlaying]);

  useEffect(() => {
    if (!activeActivity || !activityPlaying) return;

    const step = activeActivity.steps[activityStep];
    window.speechSynthesis?.cancel();
    const utterance = new SpeechSynthesisUtterance(`${step.title}. ${step.instruction}`);
    utterance.rate = 0.9;
    utterance.pitch = 1;
    window.speechSynthesis?.speak(utterance);

    return () => window.speechSynthesis?.cancel();
  }, [activeActivity, activityStep, activityPlaying]);

  const logout = () => {
    localStorage.removeItem("currentUser");
    navigate("/login");
  };

  const send = async () => {
    if (!input.trim()) return;

    const userMsg = input.trim();
    const currentVoiceEmotion = voiceEmotion;
    const messageForAi = currentVoiceEmotion
      ? `${userMsg}\n\nVoice emotion analysis: ${currentVoiceEmotion.note}. Use this only as a supportive clue, not a diagnosis.`
      : userMsg;

    setMessages((prev) => [...prev, { role: "user", text: userMsg, voiceEmotion: currentVoiceEmotion }]);
    setInput("");
    setVoiceEmotion(null);
    setLoading(true);

    const draftSignals = analyzeChat(
      [{ role: "user", text: userMsg, voiceEmotion: currentVoiceEmotion }],
      moodEntries
    );
    const shouldShowActivities =
      draftSignals.focusAreas.some((area) => area !== "Daily wellbeing maintenance") ||
      userMsg.toLowerCase().includes("suggest") ||
      userMsg.toLowerCase().includes("what to do");

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: messageForAi })
      });

      const data = await res.json();
      const reply = data.reply || data.error || "Backend returned an empty response.";
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: reply },
        ...(shouldShowActivities
          ? [
              {
                role: "ai",
                text: {
                  type: "activitySuggestions",
                  title: "Try a small reset",
                  description: "Based on what you shared, one of these may help right now.",
                  activities: draftSignals.suggestedActivities.map((activity) => activity.id)
                }
              }
            ]
          : [])
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text:
            "Backend is not connected. Please start it in VS Code terminal with: cd backend then python run.py"
        },
        ...(shouldShowActivities
          ? [
              {
                role: "ai",
                text: {
                  type: "activitySuggestions",
                  title: "Try a small reset",
                  description: "Based on what you shared, one of these may help right now.",
                  activities: draftSignals.suggestedActivities.map((activity) => activity.id)
                }
              }
            ]
          : [])
      ]);
    }

    setLoading(false);
  };

  const generateReport = () => {
    const report = analyzeChat(messages, moodEntries);
    downloadReport(report, messages, moodEntries);
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceEmotion({
        emotion: "not supported",
        confidence: 0,
        wordsPerMinute: 0,
        note: "Voice input is not supported in this browser. Try Chrome or Edge."
      });
      return;
    }

    if (voiceListening) {
      recognitionRef.current?.stop();
      setVoiceListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognitionRef.current = recognition;
    voiceStartedAtRef.current = Date.now();

    let finalTranscript = "";

    recognition.onstart = () => {
      setVoiceListening(true);
      setVoiceEmotion(null);
    };

    recognition.onresult = (event) => {
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += transcript;
        else interimTranscript += transcript;
      }

      setInput(`${finalTranscript} ${interimTranscript}`.trim());
    };

    recognition.onerror = () => {
      setVoiceListening(false);
      setVoiceEmotion({
        emotion: "voice error",
        confidence: 0,
        wordsPerMinute: 0,
        note: "Voice input could not be captured. Please check microphone permission."
      });
    };

    recognition.onend = () => {
      setVoiceListening(false);
      const transcript = finalTranscript.trim();
      if (!transcript) return;

      const durationSeconds = Math.max(1, (Date.now() - voiceStartedAtRef.current) / 1000);
      setVoiceEmotion(inferVoiceEmotion(transcript, durationSeconds));
    };

    recognition.start();
  };

  const startActivity = (activity) => {
    setActiveActivity(activity);
    setActivityStep(0);
    setActivityPlaying(true);
  };

  const closeActivity = () => {
    window.speechSynthesis?.cancel();
    setActiveActivity(null);
    setActivityStep(0);
    setActivityPlaying(false);
  };

  const toggleActivityPlayback = () => {
    if (activityPlaying) {
      window.speechSynthesis?.cancel();
      setActivityPlaying(false);
      return;
    }

    setActivityPlaying(true);
  };

  return (
    <div
      style={{
        height: "100vh",
        background: "#eef2f7",
        display: "grid",
        gridTemplateRows: "64px 1fr 76px",
        color: "#111827"
      }}
    >
      <header
        style={{
          background: "#ffffff",
          borderBottom: "1px solid #dbe3ee",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 18px",
          boxSizing: "border-box"
        }}
      >
        <button
          onClick={() => navigate("/")}
          title="Go to home"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            border: "0",
            background: "transparent",
            padding: "0",
            cursor: "pointer",
            textAlign: "left",
            color: "inherit"
          }}
        >
          <img src="/logo.png" alt="MindMate" style={{ width: "38px", height: "38px", objectFit: "contain" }} />
          <div>
            <h2 style={{ margin: "0", fontSize: "20px" }}>MindMate</h2>
            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
              {getCurrentUser()} | {latestMood ? `Mood ${latestMood.score}/5` : "No mood yet"}
            </p>
          </div>
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button onClick={generateReport} title="Download wellness report" style={iconButtonStyle}>
            <span style={iconSymbolStyle}>▤</span>
            <span style={iconLabelStyle}>report</span>
          </button>
          <button onClick={() => navigate("/mood")} title="Open mood tracker" style={iconButtonStyle}>
            <span style={iconSymbolStyle}>◡</span>
            <span style={iconLabelStyle}>mood</span>
          </button>
          <button onClick={() => navigate("/insights")} title="Open insights dashboard" style={iconButtonStyle}>
            <span style={iconSymbolStyle}>⬡</span>
            <span style={iconLabelStyle}>insights</span>
          </button>
          <button onClick={logout} title="Logout" style={{ ...iconButtonStyle, background: "#fee2e2", color: "#991b1b" }}>
            <span style={iconSymbolStyle}>⇥</span>
            <span style={iconLabelStyle}>logout</span>
          </button>
        </div>
      </header>

      <main
        style={{
          overflowY: "auto",
          padding: "22px 16px",
          boxSizing: "border-box"
        }}
      >
        <div style={{ maxWidth: "860px", margin: "0 auto" }}>
          {messages.length === 0 && (
            <div
              style={{
                background: "white",
                border: "1px solid #dbe3ee",
                borderRadius: "8px",
                padding: "22px",
                margin: "44px auto",
                maxWidth: "560px",
                textAlign: "center"
              }}
            >
              <h1 style={{ margin: "0 0 8px", fontSize: "28px" }}>How are you feeling today?</h1>
              <p style={{ margin: "0", color: "#64748b" }}>
                Start a fresh chat. Your messages, mood tracker, and reports are saved only for this login.
              </p>
            </div>
          )}

          {messages.map((m, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: m.role === "user" ? "flex-end" : "flex-start",
                marginBottom: "12px"
              }}
            >
              {m.role === "user" ? (
                <div style={{ maxWidth: "72%" }}>
                  <p
                    style={{
                      margin: "0",
                      padding: "11px 13px",
                      borderRadius: "8px",
                      background: "#2563eb",
                      color: "white",
                      lineHeight: "1.45"
                    }}
                  >
                    {m.text}
                  </p>
                  {m.voiceEmotion && (
                    <small
                      style={{
                        display: "block",
                        textAlign: "right",
                        marginTop: "5px",
                        color: "#64748b"
                      }}
                    >
                      {m.voiceEmotion.note}
                    </small>
                  )}
                </div>
              ) : typeof m.text === "string" ? (
                <div
                  style={{
                    maxWidth: "72%",
                    margin: "0",
                    padding: "14px 16px",
                    borderRadius: "8px",
                    background: "#ffffff",
                    border: "1px solid #dbe3ee",
                    lineHeight: "1.45"
                  }}
                >
                  {formatAiReply(m.text)}
                </div>
              ) : (
                <div style={{ maxWidth: "72%" }}>
                  {m.text.type === "activitySuggestions" ? (
                    <ActivitySuggestions data={m.text} onStart={startActivity} />
                  ) : (
                    <BotMessage data={m.text} />
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <p
              style={{
                display: "inline-block",
                margin: "0",
                padding: "11px 13px",
                borderRadius: "8px",
                background: "#ffffff",
                border: "1px solid #dbe3ee",
                color: "#64748b"
              }}
            >
              AI is typing...
            </p>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      <footer
        style={{
          background: "#ffffff",
          borderTop: "1px solid #dbe3ee",
          padding: "12px 16px",
          boxSizing: "border-box"
        }}
      >
        <div style={{ maxWidth: "860px", margin: "0 auto", display: "flex", gap: "10px" }}>
          <div style={{ flex: 1, position: "relative" }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
              placeholder={voiceListening ? "Listening..." : "Tell me how you feel..."}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "14px 58px 14px 16px",
                borderRadius: "8px",
                border: voiceListening ? "2px solid #7c3aed" : "1px solid #cbd5e1",
                outline: "none",
                fontSize: "15px"
              }}
            />
            <button
              onClick={toggleVoiceInput}
              title={voiceListening ? "Stop voice input" : "Start voice input"}
              style={{
                position: "absolute",
                right: "8px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "38px",
                height: "38px",
                border: "0",
                borderRadius: "8px",
                background: voiceListening ? "#ede9fe" : "#eef2ff",
                color: voiceListening ? "#7c3aed" : "#1e40af",
                fontSize: "18px",
                cursor: "pointer"
              }}
            >
              {voiceListening ? "■" : "🎙"}
            </button>
            {voiceEmotion && (
              <small style={{ display: "block", color: "#64748b", marginTop: "5px" }}>
                {voiceEmotion.note}
              </small>
            )}
          </div>
          <button
            onClick={send}
            title="Send message"
            style={{
              width: "54px",
              border: "0",
              borderRadius: "8px",
              background: "#2563eb",
              color: "white",
              fontSize: "18px",
              fontWeight: "800",
              cursor: "pointer"
            }}
          >
            {">"}
          </button>
        </div>
      </footer>

      {activeActivity && (
        <ActivityPlayer
          activity={activeActivity}
          stepIndex={activityStep}
          isPlaying={activityPlaying}
          onClose={closeActivity}
          onTogglePlay={toggleActivityPlayback}
          onNext={() => {
            window.speechSynthesis?.cancel();
            setActivityStep((step) => Math.min(step + 1, activeActivity.steps.length - 1));
          }}
          onPrev={() => {
            window.speechSynthesis?.cancel();
            setActivityStep((step) => Math.max(step - 1, 0));
          }}
        />
      )}
    </div>
  );
}

function ActivitySuggestions({ data, onStart }) {
  const activities = data.activities
    .map((id) => activityLibrary[id])
    .filter(Boolean);

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #dbe3ee",
        borderRadius: "8px",
        padding: "13px",
        boxShadow: "0 10px 22px rgba(15,23,42,0.08)"
      }}
    >
      <h3 style={{ margin: "0 0 4px", fontSize: "17px" }}>{data.title}</h3>
      <p style={{ margin: "0 0 12px", color: "#64748b" }}>{data.description}</p>

      <div style={{ display: "grid", gap: "10px" }}>
        {activities.map((activity) => (
          <button
            key={activity.id}
            onClick={() => onStart(activity)}
            style={{
              border: "0",
              borderRadius: "8px",
              overflow: "hidden",
              minHeight: "132px",
              textAlign: "left",
              cursor: "pointer",
              color: "white",
              background: `linear-gradient(135deg, ${activity.theme}, #111827)`,
              padding: "18px",
              position: "relative"
            }}
          >
            <div style={{ fontSize: "13px", opacity: 0.86 }}>{activity.subtitle}</div>
            <div style={{ fontSize: "25px", fontWeight: "800", marginTop: "8px" }}>{activity.title}</div>
            <span
              style={{
                display: "inline-block",
                background: "white",
                color: "#111827",
                borderRadius: "999px",
                padding: "10px 18px",
                marginTop: "20px",
                fontWeight: "800"
              }}
            >
              {activity.button}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ActivityPlayer({ activity, stepIndex, isPlaying, onClose, onTogglePlay, onNext, onPrev }) {
  const step = activity.steps[stepIndex];
  const progress = ((stepIndex + 1) / activity.steps.length) * 100;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 20,
        background: "radial-gradient(circle at bottom, #312e81, #020617 68%)",
        color: "white",
        display: "grid",
        gridTemplateRows: "70px 1fr",
        padding: "0 20px 28px",
        boxSizing: "border-box"
      }}
    >
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button
          onClick={onClose}
          title="Close activity"
          style={{
            border: "0",
            background: "transparent",
            color: "white",
            fontSize: "28px",
            cursor: "pointer"
          }}
        >
          x
        </button>
        <h2 style={{ margin: 0, fontWeight: "500" }}>{activity.title}</h2>
        <div style={{ width: "32px" }} />
      </header>

      <main
        style={{
          maxWidth: "560px",
          width: "100%",
          margin: "0 auto",
          display: "grid",
          alignContent: "center",
          textAlign: "center"
        }}
      >
        <p style={{ color: "#c4b5fd", fontSize: "18px" }}>
          {stepIndex + 1} of {activity.steps.length}
        </p>

        <div
          style={{
            height: "210px",
            borderRadius: "8px",
            background: `linear-gradient(135deg, ${activity.theme}, #1f2937)`,
            display: "grid",
            placeItems: "center",
            margin: "18px 0 30px",
            border: "1px solid rgba(255,255,255,0.18)"
          }}
        >
          <div style={{ fontSize: "62px", fontWeight: "800", opacity: 0.9 }}>
            {activity.id === "breathing" ? "B" : activity.id === "stretching" ? "S" : activity.id === "meditation" ? "M" : "W"}
          </div>
        </div>

        <h1 style={{ color: "#c084fc", fontSize: "36px", margin: "0 0 16px" }}>{step.title}</h1>
        <p style={{ fontSize: "21px", lineHeight: "1.6", margin: "0 auto", maxWidth: "520px" }}>
          {step.instruction}
        </p>

        <div style={{ margin: "36px 0 14px", height: "10px", borderRadius: "999px", background: "#111827" }}>
          <div
            style={{
              width: `${progress}%`,
              height: "100%",
              borderRadius: "999px",
              background: "#a855f7"
            }}
          />
        </div>

        <p style={{ color: "#d8b4fe", fontSize: "18px" }}>
          Hold for {step.duration} s | audio and next step continue automatically
        </p>

        <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "26px", flexWrap: "wrap" }}>
          <button onClick={onPrev} style={playerButtonStyle}>
            Back
          </button>
          <button onClick={onTogglePlay} style={{ ...playerButtonStyle, background: "#ffffff", color: "#111827" }}>
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button onClick={onNext} style={playerButtonStyle}>
            Next
          </button>
        </div>
      </main>
    </div>
  );
}

const iconButtonStyle = {
  minWidth: "58px",
  height: "50px",
  border: "0",
  borderRadius: "8px",
  background: "#edf2ff",
  color: "#1e40af",
  fontWeight: "800",
  cursor: "pointer",
  display: "grid",
  placeItems: "center",
  padding: "5px 8px",
  lineHeight: "1"
};

const iconSymbolStyle = {
  display: "block",
  fontSize: "20px",
  lineHeight: "20px"
};

const iconLabelStyle = {
  display: "block",
  fontSize: "10px",
  fontWeight: "700",
  marginTop: "3px"
};

const playerButtonStyle = {
  border: "1px solid rgba(255,255,255,0.28)",
  borderRadius: "8px",
  padding: "12px 18px",
  background: "rgba(255,255,255,0.12)",
  color: "white",
  fontWeight: "800",
  cursor: "pointer"
};

const replyParagraphStyle = {
  margin: "0 0 10px",
  lineHeight: "1.55"
};

const replyItemStyle = {
  display: "grid",
  gridTemplateColumns: "28px 1fr",
  gap: "8px",
  margin: "9px 0",
  lineHeight: "1.5"
};

const replyNumberStyle = {
  width: "24px",
  height: "24px",
  borderRadius: "50%",
  background: "#e0e7ff",
  color: "#1e40af",
  display: "grid",
  placeItems: "center",
  fontSize: "13px",
  fontWeight: "800"
};

const replyBulletStyle = {
  color: "#2563eb",
  fontWeight: "900",
  textAlign: "center"
};
