const chat = document.querySelector("#chat");
const form = document.querySelector("#composer");
const promptInput = document.querySelector("#prompt");
const micButton = document.querySelector("#mic");
const sendButton = form.querySelector(".send");
const connection = document.querySelector("#connection");
const hint = document.querySelector("#hint");

const SYSTEM_GREETING = "Assalamualaikum! Main Saad AI hoon. Kaise madad karun?";
const API_ENDPOINT = "/api/chat"; // Connect a secure server endpoint; never put API keys in this file.

function addMessage(role, text) {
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
  return article;
}

function offlineReply(input) {
  const text = input.toLowerCase();
  if (/salam|assalam|السلام/.test(text)) return "Wa alaikum assalam! Sab khairiyat? Bataiye, main kis kaam mein madad karun?";
  if (/time|samay|waqt/.test(text)) return "Main abhi device ka local time check nahi kar sakta. Aap apne phone ki clock dekh sakte hain.";
  if (/hello|hi|kaise ho|kaisa hai/.test(text)) return "Main theek se kaam karne ke liye taiyar hoon. Aap bataiye, kya karna hai?";
  return "Abhi internet ya AI server available nahi hai. Main basic offline mode mein hoon. Online jawab ke liye baad mein dobara koshish karein.";
}

async function getReply(message) {
  if (!navigator.onLine) return offlineReply(message);
  try {
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, language: "auto" })
    });
    if (!response.ok) throw new Error("AI server request failed");
    const data = await response.json();
    if (typeof data.reply !== "string" || !data.reply.trim()) throw new Error("Invalid AI response");
    return data.reply.trim();
  } catch {
    return offlineReply(message);
  }
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "hi-IN";
  utterance.rate = 0.96;
  window.speechSynthesis.speak(utterance);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = promptInput.value.trim();
  if (!message) return;
  addMessage("user", message);
  promptInput.value = "";
  sendButton.disabled = true;
  const pending = addMessage("assistant", "Ek pal...");
  const reply = await getReply(message);
  pending.querySelector("p").textContent = reply;
  sendButton.disabled = false;
  promptInput.focus();
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "hi-IN";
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
  connection.textContent = navigator.onLine ? "Online · API needed" : "Offline mode";
}
window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);
updateConnection();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
