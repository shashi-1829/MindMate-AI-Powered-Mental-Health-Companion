from flask import Flask, request, jsonify
from flask_cors import CORS
import google.generativeai as genai
import os

app = Flask(__name__)
CORS(app)


def load_env_file():
    env_path = os.path.join(os.path.dirname(__file__), ".env")

    if not os.path.exists(env_path):
        return

    with open(env_path, "r", encoding="utf-8") as env_file:
        for line in env_file:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue

            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


load_env_file()

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()

if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)
    model = genai.GenerativeModel("gemini-3-flash-preview")
else:
    model = None


@app.route("/api/chat", methods=["POST"])
def chat():
    try:
        if not model:
            return jsonify({"reply": "Gemini API key is not configured in backend."})

        data = request.json or {}
        message = data.get("message", "")

        prompt = f"""
        You are MindMate, a supportive mental health assistant.
        Respond kindly and helpfully.

        User: {message}
        """

        response = model.generate_content(prompt)
        reply = response.text if response.text else "I'm here for you."

        return jsonify({"reply": reply})

    except Exception as e:
        print("ERROR:", e)
        return jsonify({"reply": "Backend error. Check terminal."})


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "running",
        "geminiConfigured": bool(GEMINI_API_KEY)
    })


if __name__ == "__main__":
    print("MindMate backend starting on http://127.0.0.1:5001")
    print("Gemini API key configured:", bool(GEMINI_API_KEY))
    app.run(host="127.0.0.1", port=5001, debug=True, use_reloader=False)
