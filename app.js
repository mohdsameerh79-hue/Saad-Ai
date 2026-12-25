const chat=document.querySelector("#chat"),form=document.querySelector("#composer"),promptInput=document.querySelector("#prompt"),micButton=document.querySelector("#mic"),voiceToggle=document.querySelector("#voiceToggle"),clearButton=document.querySelector("#clearChat"),speechLanguage=document.querySelector("#speechLanguage"),sendButton=form.querySelector(".send"),connection=document.querySelector("#connection"),hint=document.querySelector("#hint");
const API_ENDPOINT="/api/chat",MAX_MESSAGE_LENGTH=4000,MAX_HISTORY_MESSAGES=50,HISTORY_KEY="saad-ai-chat-history";
let voiceEnabled=false,history=loadHistory();
try{const lang=localStorage.getItem("saad-ai-speech-language");if(["hi-IN","ur-PK","en-IN"].includes(lang))speechLanguage.value=lang;}catch{}
try{voiceEnabled=localStorage.getItem("saad-ai-voice-enabled")==="true";}catch{}
updateVoiceButton();speechLanguage.addEventListener("change",()=>{try{localStorage.setItem("saad-ai-speech-language",speechLanguage.value);}catch{}});renderHistory();
function loadHistory(){try{const a=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");return Array.isArray(a)?a.filter(x=>x&&["user","assistant"].includes(x.role)&&typeof x.text==="string"&&x.text.length<=MAX_MESSAGE_LENGTH).slice(-MAX_HISTORY_MESSAGES):[];}catch{return[];}}
function saveHistory(){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(-MAX_HISTORY_MESSAGES)));}catch{hint.textContent="Chat history storage is unavailable or full.";}}
function renderHistory(){chat.replaceChildren();if(!history.length){addMessage("assistant","Kaise madad karun?",false);return;}history.forEach(x=>addMessage(x.role,x.text,false));}
function updateVoiceButton(){voiceToggle.textContent=voiceEnabled?"🔊":"🔇";voiceToggle.setAttribute("aria-pressed",String(voiceEnabled));voiceToggle.title=voiceEnabled?"Voice replies on":"Voice replies off";}
voiceToggle.addEventListener("click",()=>{voiceEnabled=!voiceEnabled;try{localStorage.setItem("saad-ai-voice-enabled",String(voiceEnabled));}catch{}if(!voiceEnabled&&"speechSynthesis"in window)window.speechSynthesis.cancel();updateVoiceButton();});
clearButton.addEventListener("click",()=>{if(history.length&&!window.confirm("Is device par saved chat history clear kar dein?"))return;history=[];saveHistory();renderHistory();hint.textContent="Chat history clear kar di gayi.";});
function addMessage(role,text,persist=true){const article=document.createElement("article");article.className=`message ${role}`;const sender=document.createElement("span");sender.className="sender";sender.textContent=role==="user"?"Aap":"Saad AI";const body=document.createElement("p");body.textContent=text;article.append(sender,body);chat.append(article);chat.scrollTop=chat.scrollHeight;if(persist){history.push({role,text});history=history.slice(-MAX_HISTORY_MESSAGES);saveHistory();}return article;}
function offlineReply(input){const s=input.toLowerCase();if(/salam|assalam|السلام/.test(s))return"Wa alaikum assalam! Sab khairiyat? Bataiye, main kis kaam mein madad karun?";if(/hello|hi|kaise ho|kaisa hai/.test(s))return"Main taiyar hoon. Aap bataiye, kya karna hai?";return"Aap abhi offline hain. Internet aane par main AI server se jawab de sakunga.";}
window.__saadNativeChatResult=(id,raw)=>{const resolve=window.__saadPendingChats?.[id];if(!resolve)return;delete window.__saadPendingChats[id];try{const data=JSON.parse(raw);resolve(data.reply||data.error||"AI server se jawab nahi mila.");}catch{resolve("AI server se sahi jawab nahi mila.");}};
async function getReply(message){const messages=history.slice(-7).map(({role,text})=>({role,content:text}));if(!navigator.onLine)return offlineReply(message);if(window.SaadNative?.sendChat)return new Promise(resolve=>{const id=`saad-${Date.now()}-${Math.random().toString(36).slice(2)}`;window.__saadPendingChats||={};window.__saadPendingChats[id]=resolve;window.SaadNative.sendChat(JSON.stringify({message,language:"auto",messages}),id);});try{const r=await fetch(API_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,language:"auto",messages})});const d=await r.json().catch(()=>({}));if(!r.ok)return d.error||"AI server abhi jawab nahi de raha.";return typeof d.reply==="string"&&d.reply.trim()?d.reply.trim():"AI server se sahi jawab nahi mila.";}catch{return"AI server se connection nahi ho saka. Internet check karein.";}}
function speak(text){if(!voiceEnabled)return;if(window.SaadNative?.speak){window.SaadNative.speak(text,speechLanguage.value);return;}if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=speechLanguage.value;u.rate=.96;window.speechSynthesis.speak(u);}
promptInput.addEventListener("input",()=>{promptInput.style.height="auto";promptInput.style.height=Math.min(promptInput.scrollHeight,130)+"px";});
promptInput.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
form.addEventListener("submit",async e=>{e.preventDefault();const message=promptInput.value.trim();if(!message||sendButton.disabled)return;if(message.length>MAX_MESSAGE_LENGTH){hint.textContent="Message 4000 characters se chhota rakhein.";return;}addMessage("user",message);promptInput.value="";promptInput.style.height="auto";sendButton.disabled=true;const pending=addMessage("assistant","Ek pal...",false);try{const reply=await getReply(message);pending.querySelector("p").textContent=reply;history.push({role:"assistant",text:reply});history=history.slice(-MAX_HISTORY_MESSAGES);saveHistory();speak(reply);}catch{pending.querySelector("p").textContent="Kuchh gadbad hui. Dobara koshish karein.";}finally{sendButton.disabled=false;promptInput.focus();}});
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(window.SaadNative?.startListening){micButton.addEventListener("click",()=>window.SaadNative.startListening(speechLanguage.value));window.__saadNativeSpeechResult=text=>{if(!text){hint.textContent="Voice input nahi mil saka. Dobara koshish karein.";return;}promptInput.value=text;hint.textContent="Voice message text mein badal gaya.";promptInput.focus();};}
else if(SpeechRecognition){const rec=new SpeechRecognition();rec.lang=speechLanguage.value;rec.interimResults=false;rec.maxAlternatives=1;speechLanguage.addEventListener("change",()=>rec.lang=speechLanguage.value);micButton.addEventListener("click",()=>{try{rec.start();hint.textContent="Sun raha hoon...";}catch{hint.textContent="Voice input start nahi hua.";}});rec.addEventListener("result",e=>{promptInput.value=e.results[0][0].transcript;hint.textContent="Voice message text mein badal gaya.";});rec.addEventListener("error",()=>hint.textContent="Microphone permission check karein.");}
else{micButton.disabled=true;hint.textContent="Is browser mein voice recognition supported nahi hai.";}
function updateConnection(){connection.textContent=navigator.onLine?"Online · AI server required":"Offline mode";}
window.addEventListener("online",updateConnection);window.addEventListener("offline",updateConnection);updateConnection();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));


/* Remote settings: fetched from Worker, safely applied to bundled and PWA UI. */
const SETTINGS_API = "https://saad-ai-api.saad-ai-assistant-2026.workers.dev/api/settings";
const settingsPanel = document.querySelector("#settingsPanel");
const settingsStatus = document.querySelector("#settingsStatus");
const settingFields = {
  theme: document.querySelector("#adminTheme"),
  accent: document.querySelector("#adminAccent"),
  welcomeTitle: document.querySelector("#adminWelcomeTitle"),
  welcomeText: document.querySelector("#adminWelcomeText"),
  assistantName: document.querySelector("#adminAssistantName")
};
function applyRemoteSettings(s) {
  if (!s || typeof s !== "object") return;
  const themes = ["emerald", "midnight", "light"];
  if (themes.includes(s.theme)) document.documentElement.dataset.theme = s.theme;
  if (typeof s.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(s.accent)) document.documentElement.style.setProperty("--mint", s.accent);
  const title = document.querySelector(".welcome h2");
  const message = document.querySelector(".welcome>p:not(.eyebrow)");
  if (title && typeof s.welcomeTitle === "string") { title.textContent = s.welcomeTitle; const dot=document.createElement("span");dot.textContent=".";title.append(dot); }
  if (message && typeof s.welcomeText === "string") message.textContent = s.welcomeText;
  document.querySelectorAll(".brand-copy h1").forEach(el=>{if(typeof s.assistantName==="string"){const parts=s.assistantName.split(/\s+/);el.textContent=parts.shift()||"Saad";if(parts.length){const em=document.createElement("em");em.textContent=" "+parts.join(" ");el.append(em);}}});
  if (settingFields.theme && themes.includes(s.theme)) settingFields.theme.value=s.theme;
  for (const k of ["accent","welcomeTitle","welcomeText","assistantName"]) if(settingFields[k] && typeof s[k]==="string") settingFields[k].value=s[k];
}
async function loadRemoteSettings(showStatus=false) {
  try {
    const response=await fetch(SETTINGS_API,{cache:"no-store"});
    const data=await response.json();
    if(!response.ok || !data.settings) throw new Error(data.error||"Settings load failed");
    applyRemoteSettings(data.settings);
    if(showStatus && settingsStatus) settingsStatus.textContent="Remote settings loaded.";
  } catch(e) { if(showStatus && settingsStatus) settingsStatus.textContent=e.message||"Settings server unavailable."; }
}
document.querySelector("#settingsOpen")?.addEventListener("click",()=>{settingsPanel.hidden=false;loadRemoteSettings(true);});
document.querySelector("#settingsClose")?.addEventListener("click",()=>{settingsPanel.hidden=true;});
document.querySelector("#settingsLoad")?.addEventListener("click",()=>loadRemoteSettings(true));
document.querySelector("#settingsSave")?.addEventListener("click",async()=>{
  const token=document.querySelector("#adminToken").value.trim();
  if(!token){settingsStatus.textContent="Admin token enter karein.";return;}
  const settings={};for(const [key,input] of Object.entries(settingFields))settings[key]=input.value;
  const button=document.querySelector("#settingsSave");button.disabled=true;settingsStatus.textContent="Saving...";
  try{
    const response=await fetch(SETTINGS_API,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({settings})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Save failed");
    applyRemoteSettings(data.settings);settingsStatus.textContent="Settings Cloudflare par save ho gayi.";
  }catch(e){settingsStatus.textContent=e.message||"Save nahi ho saka.";}finally{button.disabled=false;}
});
loadRemoteSettings();
