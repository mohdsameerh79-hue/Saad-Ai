const chat=document.querySelector("#chat"),form=document.querySelector("#composer"),promptInput=document.querySelector("#prompt"),micButton=document.querySelector("#mic"),voiceToggle=document.querySelector("#voiceToggle"),clearButton=document.querySelector("#clearChat"),speechLanguage=document.querySelector("#speechLanguage"),sendButton=form.querySelector(".send"),connection=document.querySelector("#connection"),hint=document.querySelector("#hint");
const API_ENDPOINT="/api/chat",MAX_MESSAGE_LENGTH=4000,MAX_HISTORY_MESSAGES=50,HISTORY_KEY="saad-ai-chat-history",CHATS_KEY="saad-ai-conversations",MAX_CHATS=30,PROFILE_KEY="saad-ai-user-profile";
const welcomePanel=document.querySelector(".welcome"),profilePanel=document.querySelector("#profilePanel"),profileForm=document.querySelector("#profileForm");
let profile=loadProfile();
let voiceEnabled=false,sessions=loadSessions(),activeChatId=sessions[0]?.id||createChatRecord().id,history=getActiveMessages();
try{const lang=localStorage.getItem("saad-ai-speech-language");if(["hi-IN","ur-PK","en-IN"].includes(lang))speechLanguage.value=lang;}catch{}
try{voiceEnabled=localStorage.getItem("saad-ai-voice-enabled")==="true";}catch{}
updateVoiceButton();speechLanguage.addEventListener("change",()=>{try{localStorage.setItem("saad-ai-speech-language",speechLanguage.value);}catch{}});renderHistory();updateWelcome();
function cleanMessages(value){return Array.isArray(value)?value.filter(x=>x&&["user","assistant"].includes(x.role)&&typeof x.text==="string"&&x.text.length<=MAX_MESSAGE_LENGTH).slice(-MAX_HISTORY_MESSAGES):[];}
function makeTitle(messages){const first=messages.find(x=>x.role==="user")?.text||"New chat";return first.length>34?first.slice(0,34).trim()+"…":first;}
function createChatRecord(){return{id:"chat-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),title:"New chat",updatedAt:Date.now(),messages:[]};}
function loadSessions(){try{const saved=JSON.parse(localStorage.getItem(CHATS_KEY)||"null");if(Array.isArray(saved)){const valid=saved.filter(x=>x&&typeof x.id==="string").map(x=>({id:x.id,title:typeof x.title==="string"?x.title.slice(0,60):"New chat",updatedAt:Number(x.updatedAt)||Date.now(),messages:cleanMessages(x.messages)})).slice(0,MAX_CHATS);if(valid.length)return valid;}const legacy=cleanMessages(JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]"));const first=createChatRecord();first.messages=legacy;first.title=makeTitle(legacy);return[first];}catch{return[createChatRecord()];}}
function getActiveMessages(){return sessions.find(x=>x.id===activeChatId)?.messages||[];}
function saveHistory(){const current=sessions.find(x=>x.id===activeChatId);if(current){current.messages=cleanMessages(history);current.updatedAt=Date.now();if(current.title==="New chat"&&history.some(x=>x.role==="user"))current.title=makeTitle(history);sessions.sort((a,b)=>b.updatedAt-a.updatedAt);}try{localStorage.setItem(CHATS_KEY,JSON.stringify(sessions.slice(0,MAX_CHATS)));localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(-MAX_HISTORY_MESSAGES)));renderChatList();}catch{hint.textContent="Chat history storage is unavailable or full.";}}
function renderChatList(){const list=document.querySelector("#chatList");if(!list)return;list.replaceChildren();for(const item of sessions){const row=document.createElement("div");row.className="chat-list-row"+(item.id===activeChatId?" active":"");const open=document.createElement("button");open.type="button";open.className="chat-list-open";open.textContent=item.title||"New chat";open.title=item.title||"New chat";open.addEventListener("click",()=>switchChat(item.id));const rename=document.createElement("button");rename.type="button";rename.className="chat-list-action";rename.textContent="✎";rename.title="Rename chat";rename.setAttribute("aria-label","Rename "+(item.title||"chat"));rename.addEventListener("click",()=>renameChat(item.id));const remove=document.createElement("button");remove.type="button";remove.className="chat-list-action";remove.textContent="×";remove.title="Delete chat";remove.setAttribute("aria-label","Delete "+(item.title||"chat"));remove.addEventListener("click",()=>deleteChat(item.id));row.append(open,rename,remove);list.append(row);}}
function switchChat(id){const target=sessions.find(x=>x.id===id);if(!target)return;activeChatId=id;history=target.messages.slice();renderHistory();renderChatList();hint.textContent="Saved conversation opened.";promptInput.focus();}
function startNewChat(){const fresh=createChatRecord();sessions.unshift(fresh);sessions=sessions.slice(0,MAX_CHATS);activeChatId=fresh.id;history=[];saveHistory();renderHistory();renderChatList();promptInput.focus();}
function renameChat(id){const target=sessions.find(x=>x.id===id);if(!target)return;const next=window.prompt("Chat ka naya naam:",target.title);if(next===null)return;const title=next.trim().slice(0,60);if(!title){hint.textContent="Chat name blank nahi ho sakta.";return;}target.title=title;target.updatedAt=Date.now();saveHistory();renderChatList();}
function deleteChat(id){const target=sessions.find(x=>x.id===id);if(!target||!window.confirm('"'+(target.title||"New chat")+'" delete kar dein?'))return;sessions=sessions.filter(x=>x.id!==id);if(!sessions.length)sessions=[createChatRecord()];if(activeChatId===id){activeChatId=sessions[0].id;history=getActiveMessages();renderHistory();}saveHistory();renderChatList();hint.textContent="Chat deleted.";}
function loadProfile(){try{const p=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}");return{name:typeof p.name==="string"?p.name.slice(0,40):"",language:["auto","hi","ur","en","hinglish"].includes(p.language)?p.language:"auto",purpose:["general","study","work","creative","technology"].includes(p.purpose)?p.purpose:"general",style:["friendly","professional","simple","creative","student"].includes(p.style)?p.style:"friendly"};}catch{return{name:"",language:"auto",purpose:"general",style:"friendly"};}}
function saveProfile(){try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));return true;}catch{return false;}}
function setWelcomeVisible(show){if(welcomePanel)welcomePanel.hidden=!show;}
function updateWelcome(){const title=document.querySelector("#welcomeTitle"),message=document.querySelector("#welcomeMessage");if(!title||!message)return;const lang=profile.language==="auto"?(speechLanguage.value==="ur-PK"?"ur":speechLanguage.value==="en-IN"?"en":"hinglish"):profile.language;const copy={hi:["नमस्ते","Saad AI में आपका स्वागत है। पढ़ाई, काम, तकनीक या किसी भी सवाल पर बातचीत शुरू करें।"],ur:["خوش آمدید","Saad AI میں خوش آمدید۔ تعلیم، کام، ٹیکنالوجی یا کسی بھی موضوع پر بات شروع کریں۔"],en:["Welcome","Welcome to Saad AI. Ask questions, explore ideas, or start a conversation."],hinglish:["Hello","Saad AI mein welcome! Padhai, kaam, technology ya kisi bhi topic par baat shuru karein."]};const c=copy[lang]||copy.hinglish;title.textContent=profile.name?c[0]+", "+profile.name:c[0];const dot=document.createElement("span");dot.textContent=".";title.append(dot);const styles={friendly:"Aaram se baat shuru karein.",professional:"How may I assist you today?",simple:"Apna sawal likhein — main madad karunga.",creative:"Aaj kya naya explore karein?",student:"Aaj kya seekhna hai?"};message.textContent=c[1]+" "+styles[profile.style];}
function syncProfileForm(){if(!profileForm)return;for(const key of ["name","language","purpose","style"])profileForm.querySelector("#profile"+key[0].toUpperCase()+key.slice(1)).value=profile[key];}
document.querySelector("#profileOpen")?.addEventListener("click",()=>{syncProfileForm();profilePanel.hidden=false;});
document.querySelector("#profileClose")?.addEventListener("click",()=>{profilePanel.hidden=true;});
profileForm?.addEventListener("submit",event=>{event.preventDefault();profile={name:profileForm.querySelector("#profileName").value.trim(),language:profileForm.querySelector("#profileLanguage").value,purpose:profileForm.querySelector("#profilePurpose").value,style:profileForm.querySelector("#profileStyle").value};const saved=saveProfile();updateWelcome();document.querySelector("#profileStatus").textContent=saved?"Profile saved on this device.":"Profile could not be saved on this device.";profilePanel.hidden=true;});
function renderHistory(){chat.replaceChildren();history.forEach(x=>addMessage(x.role,x.text,false));setWelcomeVisible(history.length===0);renderChatList();}
function updateVoiceButton(){voiceToggle.textContent=voiceEnabled?"🔊":"🔇";voiceToggle.setAttribute("aria-pressed",String(voiceEnabled));voiceToggle.title=voiceEnabled?"Voice replies on":"Voice replies off";}
voiceToggle.addEventListener("click",()=>{voiceEnabled=!voiceEnabled;try{localStorage.setItem("saad-ai-voice-enabled",String(voiceEnabled));}catch{}if(!voiceEnabled&&"speechSynthesis"in window)window.speechSynthesis.cancel();updateVoiceButton();});
clearButton.addEventListener("click",()=>{if(history.length&&!window.confirm("Is conversation ko clear kar dein?"))return;history=[];const current=sessions.find(x=>x.id===activeChatId);if(current){current.title="New chat";current.messages=[];}saveHistory();renderHistory();setWelcomeVisible(true);hint.textContent="Current chat clear kar di gayi.";});
document.querySelector("#newChat")?.addEventListener("click",startNewChat);
function addMessage(role,text,persist=true){const article=document.createElement("article");article.className=`message ${role}`;const sender=document.createElement("span");sender.className="sender";sender.textContent=role==="user"?"Aap":"Saad AI";const body=document.createElement("p");body.textContent=text;article.append(sender,body);chat.append(article);chat.scrollTop=chat.scrollHeight;if(persist){history.push({role,text});history=history.slice(-MAX_HISTORY_MESSAGES);saveHistory();}return article;}
function offlineReply(input){const s=input.toLowerCase();if(/salam|assalam|السلام/.test(s))return"Wa alaikum assalam! Sab khairiyat? Bataiye, main kis kaam mein madad karun?";if(/hello|hi|kaise ho|kaisa hai/.test(s))return"Main taiyar hoon. Aap bataiye, kya karna hai?";return"Aap abhi offline hain. Internet aane par main AI server se jawab de sakunga.";}
window.__saadNativeChatResult=(id,raw)=>{const resolve=window.__saadPendingChats?.[id];if(!resolve)return;delete window.__saadPendingChats[id];try{const data=JSON.parse(raw);resolve(data.reply||data.error||"AI server se jawab nahi mila.");}catch{resolve("AI server se sahi jawab nahi mila.");}};
async function getReply(message){const messages=history.slice(-7).map(({role,text})=>({role,content:text}));if(!navigator.onLine)return offlineReply(message);if(window.SaadNative?.sendChat)return new Promise(resolve=>{const id=`saad-${Date.now()}-${Math.random().toString(36).slice(2)}`;window.__saadPendingChats||={};window.__saadPendingChats[id]=resolve;window.SaadNative.sendChat(JSON.stringify({message,language:"auto",messages,userProfile:profile}),id);});try{const r=await fetch(API_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,language:profile.language||"auto",messages,userProfile:profile})});const d=await r.json().catch(()=>({}));if(!r.ok)return d.error||"AI server abhi jawab nahi de raha.";return typeof d.reply==="string"&&d.reply.trim()?d.reply.trim():"AI server se sahi jawab nahi mila.";}catch{return"AI server se connection nahi ho saka. Internet check karein.";}}
function speak(text){if(!voiceEnabled)return;if(window.SaadNative?.speak){window.SaadNative.speak(text,speechLanguage.value);return;}if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=speechLanguage.value;u.rate=.96;window.speechSynthesis.speak(u);}
promptInput.addEventListener("input",()=>{promptInput.style.height="auto";promptInput.style.height=Math.min(promptInput.scrollHeight,130)+"px";});
promptInput.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
form.addEventListener("submit",async e=>{e.preventDefault();const message=promptInput.value.trim();if(!message||sendButton.disabled)return;if(message.length>MAX_MESSAGE_LENGTH){hint.textContent="Message 4000 characters se chhota rakhein.";return;}const replyChatId=activeChatId;addMessage("user",message);setWelcomeVisible(false);profilePanel.hidden=true;promptInput.value="";promptInput.style.height="auto";sendButton.disabled=true;const pending=addMessage("assistant","Ek pal...",false);try{const reply=await getReply(message);const target=sessions.find(x=>x.id===replyChatId);if(target){target.messages.push({role:"assistant",text:reply});target.messages=cleanMessages(target.messages);target.updatedAt=Date.now();if(target.id===activeChatId){pending.querySelector("p").textContent=reply;history=target.messages.slice();saveHistory();}else{try{localStorage.setItem(CHATS_KEY,JSON.stringify(sessions));}catch{}}}else if(replyChatId===activeChatId){pending.querySelector("p").textContent=reply;}if(replyChatId===activeChatId)speak(reply);}catch{if(replyChatId===activeChatId)pending.querySelector("p").textContent="Kuchh gadbad hui. Dobara koshish karein.";}finally{sendButton.disabled=false;promptInput.focus();}});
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
  assistantName: document.querySelector("#adminAssistantName")
};
function applyRemoteSettings(s) {
  if (!s || typeof s !== "object") return;
  const themes = ["emerald", "midnight", "light"];
  if (themes.includes(s.theme)) document.documentElement.dataset.theme = s.theme;
  if (typeof s.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(s.accent)) document.documentElement.style.setProperty("--mint", s.accent);
  document.querySelectorAll(".brand-copy h1").forEach(el=>{if(typeof s.assistantName==="string"){const parts=s.assistantName.split(/\s+/);el.textContent=parts.shift()||"Saad";if(parts.length){const em=document.createElement("em");em.textContent=" "+parts.join(" ");el.append(em);}}});
  if (settingFields.theme && themes.includes(s.theme)) settingFields.theme.value=s.theme;
  for (const k of ["accent","assistantName"]) if(settingFields[k] && typeof s[k]==="string") settingFields[k].value=s[k];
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
