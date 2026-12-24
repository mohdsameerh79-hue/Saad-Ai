const chat = document.querySelector("#chat");
const form = document.querySelector("#composer");
const promptInput = document.querySelector("#prompt");
const micButton = document.querySelector("#mic");
const voiceToggle = document.querySelector("#voiceToggle");
const clearButton = document.querySelector("#clearChat");
const speechLanguage = document.querySelector("#speechLanguage");
const sendButton = form.querySelector(".send");
const connection = document.querySelector("#connection");
const hint = document.querySelector("#hint");

const API_ENDPOINT = "/api/chat";
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 50;
const HISTORY_KEY = "saad-ai-chat-history";
let voiceEnabled = false;
let history = loadHistory();
try {
  const savedLanguage = localStorage.getItem("saad-ai-speech-language");
  if (["hi-IN", "ur-PK", "en-IN"].includes(savedLanguage)) speechLanguage.value = savedLanguage;
} catch {}

try { voiceEnabled = localStorage.getItem("saad-ai-voice-enabled") === "true"; } catch {}
updateVoiceButton();
speechLanguage.addEventListener("change", () => {
  try { localStorage.setItem("saad-ai-speech-language", speechLanguage.value); } catch {}
});
renderHistory();

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) =>
      item && ["user", "assistant"].includes(item.role) &&
      typeof item.text === "string" && item.text.length <= MAX_MESSAGE_LENGTH
    ).slice(-MAX_HISTORY_MESSAGES);
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-MAX_HISTORY_MESSAGES)));
  } catch {
    hint.textContent = "Chat history is only in this device; browser storage is unavailable or full.";
  }
}

function renderHistory() {
  chat.replaceChildren();
  if (!history.length) {
    addMessage("assistant", "Kaise madad karun?", false);
    return;
  }
  history.forEach((item) => addMessage(item.role, item.text, false));
}

function updateVoiceButton() {
  voiceToggle.textContent = voiceEnabled ? "🔊" : "🔇";
  voiceToggle.setAttribute("aria-pressed", String(voiceEnabled));
  voiceToggle.title = voiceEnabled ? "Voice replies on" : "Voice replies off";
}

voiceToggle.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  try { localStorage.setItem("saad-ai-voice-enabled", String(voiceEnabled)); } catch {}
  if (!voiceEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
  updateVoiceButton();
});

clearButton.addEventListener("click", () => {
  if (history.length && !window.confirm("Is device par saved chat history clear kar dein?")) return;
  history = [];
  saveHistory();
  renderHistory();
  hint.textContent = "Chat history is device se clear kar di gayi.";
});

function addMessage(role, text, persist = true) {
  const article = document.createElement("article");
  article.className = `message ${role}`;
  const sender = document.createElement("span");
  sender.className = "sender";
  sender.textContent = role === "user" ? "Aap" : "Saad AI";
  const body = document.createElement("p");
  body.textContent = text;
  article.append(sender, body);
  chat.append(article);
  chat.scrollTop = chat.scrollHeight;
  if (persist) {
    history.push({ role, text });
    history = history.slice(-MAX_HISTORY_MESSAGES);
    saveHistory();
  }
  return article;
}

function offlineReply(input) {
  const text = input.toLowerCase();
  if (/salam|assalam|السلام/.test(text)) return "Wa alaikum assalam! Sab khairiyat? Bataiye, main kis kaam mein madad karun?";
  if (/time|samay|waqt/.test(text)) return "Main abhi device ka local time check nahi kar sakta. Aap apne phone ki clock dekh sakte hain.";
  if (/hello|hi|kaise ho|kaisa hai/.test(text)) return "Main taiyar hoon. Aap bataiye, kya karna hai?";
  return "Aap abhi offline hain. Internet aane par main AI server se jawab de sakunga.";
}

async function getReply(message) {
  if (!navigator.onLine) return offlineReply(message);
  try {
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, language: "auto", messages: history.slice(-7).map(({ role, text }) => ({ role, content: text })) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return data.error || "AI server abhi jawab nahi de raha. Thodi der baad dobara koshish karein.";
    }
    if (typeof data.reply !== "string" || !data.reply.trim()) {
      return "AI server se sahi jawab nahi mila. Dobara koshish karein.";
    }
    return data.reply.trim();
  } catch {
    return "AI server se connection nahi ho saka. Internet connection check karke dobara koshish karein.";
  }
}

function speak(text) {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = /[\u0600-\u06FF]/.test(text) ? "ur-PK" : "hi-IN";
  utterance.rate = 0.96;
  window.speechSynthesis.speak(utterance);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = promptInput.value.trim();
  if (!message || sendButton.disabled) return;
  if (message.length > MAX_MESSAGE_LENGTH) {
    hint.textContent = `Message ${MAX_MESSAGE_LENGTH} characters se chhota rakhein.`;
    return;
  }

  addMessage("user", message);
  promptInput.value = "";
  sendButton.disabled = true;
  const pending = addMessage("assistant", "Ek pal...", false);
  try {
    const reply = await getReply(message);
    pending.querySelector("p").textContent = reply;
    history.push({ role: "assistant", text: reply });
    history = history.slice(-MAX_HISTORY_MESSAGES);
    saveHistory();
    speak(reply);
  } catch {
    pending.querySelector("p").textContent = "Kuchh gadbad hui. Dobara koshish karein.";
  } finally {
    sendButton.disabled = false;
    promptInput.focus();
  }
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = speechLanguage.value;
  speechLanguage.addEventListener("change", () => {
    recognition.lang = speechLanguage.value;
  });
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  micButton.addEventListener("click", () => {
    try { recognition.start(); hint.textContent = "Sun raha hoon..."; }
    catch { hint.textContent = "Voice input abhi start nahi ho saka. Dobara koshish karein."; }
  });
  recognition.addEventListener("result", (event) => {
    promptInput.value = event.results[0][0].transcript;
    hint.textContent = "Aapka voice message text mein badal gaya.";
    promptInput.focus();
  });
  recognition.addEventListener("error", () => { hint.textContent = "Microphone permission aur browser support check karein."; });
  recognition.addEventListener("end", () => {
    if (hint.textContent === "Sun raha hoon...") hint.textContent = "Voice input band hua.";
  });
} else {
  micButton.disabled = true;
  micButton.title = "Is browser mein voice recognition supported nahi hai";
  hint.textContent = "Is browser mein voice recognition supported nahi hai. Aap typing kar sakte hain.";
}

function updateConnection() {
  connection.textContent = navigator.onLine ? "Online · AI server required" : "Offline mode";
}
window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);
updateConnection();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
