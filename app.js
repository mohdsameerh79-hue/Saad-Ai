const chat=document.querySelector("#chat"),form=document.querySelector("#composer"),promptInput=document.querySelector("#prompt"),micButton=document.querySelector("#mic"),voiceToggle=document.querySelector("#voiceToggle"),clearButton=document.querySelector("#clearChat"),speechLanguage=document.querySelector("#speechLanguage"),sendButton=form.querySelector(".send"),connection=document.querySelector("#connection"),hint=document.querySelector("#hint");
const API_ENDPOINT="/api/chat",MAX_MESSAGE_LENGTH=4000,MAX_HISTORY_MESSAGES=50,HISTORY_KEY="saad-ai-chat-history",CHATS_KEY="saad-ai-conversations",MAX_CHATS=30,PROFILE_KEY="saad-ai-user-profile";
const CHAT_TIMEOUT_MS=90000,NATIVE_CHAT_TIMEOUT_MS=95000;
const imageInput=document.querySelector("#imageInput"),attachImageButton=document.querySelector("#attachImage"),imagePreview=document.querySelector("#imagePreview"),pdfInput=document.querySelector("#pdfInput"),attachPdfButton=document.querySelector("#attachPdf");
let selectedImage=null,selectedPdf=null;
const welcomePanel=document.querySelector(".welcome"),profilePanel=document.querySelector("#profilePanel"),profileForm=document.querySelector("#profileForm"),aboutPanel=document.querySelector("#aboutPanel");
const utilityScreen=document.querySelector("#utilityScreen");
const appMenu=document.querySelector("#appMenu"),menuToggle=document.querySelector("#menuToggle");
let updateBadgeActive=false;
function setUpdateBadge(available){
  updateBadgeActive=!!available;
  menuToggle?.classList.toggle("has-app-update",updateBadgeActive);
  menuToggle?.setAttribute("title",updateBadgeActive?"App update available — open Settings":"Open menu");
  menuToggle?.setAttribute("aria-label",updateBadgeActive?"Open menu, app update available":"Open menu");
}
const composerTools=document.querySelector("#composerTools"),toolsToggle=document.querySelector("#toolsToggle");
function setAppMenuOpen(open){
  if(!appMenu||!menuToggle)return;
  const visible=!!open;
  appMenu.hidden=!visible;
  menuToggle.setAttribute("aria-expanded",String(visible));
  menuToggle.setAttribute("aria-label",visible?"Close menu":(updateBadgeActive?"Open menu, app update available":"Open menu"));
}
function closeAppMenu(){setAppMenuOpen(false);}
function setComposerToolsOpen(open){
  if(!composerTools||!toolsToggle)return;
  const visible=!!open;
  composerTools.hidden=!visible;
  toolsToggle.setAttribute("aria-expanded",String(visible));
  toolsToggle.setAttribute("aria-label",visible?"Close extra tools":"More tools");
  toolsToggle.textContent=visible?"×":"＋";
}
function closeComposerTools(){setComposerToolsOpen(false);}
menuToggle?.addEventListener("click",()=>setAppMenuOpen(appMenu.hidden));
document.querySelector("#menuClose")?.addEventListener("click",closeAppMenu);
toolsToggle?.addEventListener("click",()=>setComposerToolsOpen(composerTools.hidden));
document.addEventListener("click",event=>{
  const target=event.target;
  if(appMenu&&!appMenu.hidden&&!appMenu.contains(target)&&!menuToggle?.contains(target))closeAppMenu();
  if(composerTools&&!composerTools.hidden&&!composerTools.contains(target)&&!toolsToggle?.contains(target))closeComposerTools();
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape"){closeAppMenu();closeComposerTools();}
});
function showUtilityScreen(panel){
  if(!utilityScreen||!panel)return;
  closeAppMenu();
  closeComposerTools();
  utilityScreen.hidden=false;
  utilityScreen.querySelectorAll(".utility-panel").forEach(item=>{item.hidden=item!==panel;});
  document.body.classList.add("utility-open");
}
function hideUtilityScreen(){
  if(utilityScreen)utilityScreen.hidden=true;
  document.body.classList.remove("utility-open");
}
let profile=loadProfile();
let voiceEnabled=false,sessions=loadSessions(),activeChatId=sessions[0]?.id||createChatRecord().id,history=getActiveMessages();
try{const lang=localStorage.getItem("saad-ai-speech-language");if(["hi-IN","ur-PK","en-IN"].includes(lang))speechLanguage.value=lang;}catch{}
try{voiceEnabled=localStorage.getItem("saad-ai-voice-enabled")==="true";}catch{}
updateVoiceButton();function renderImagePreview(){if(!imagePreview)return;imagePreview.replaceChildren();const attachment=selectedImage||selectedPdf;imagePreview.hidden=!attachment;if(!attachment)return;if(selectedImage){const img=document.createElement("img");img.src=selectedImage.dataUrl;img.alt="Selected image preview";imagePreview.append(img);}else{const icon=document.createElement("span");icon.className="pdf-icon";icon.textContent="PDF";imagePreview.append(icon);}const name=document.createElement("span");name.className="image-name";name.textContent=attachment.name;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove attachment");remove.addEventListener("click",()=>{selectedImage=null;selectedPdf=null;imageInput.value="";pdfInput.value="";renderImagePreview();});imagePreview.append(name,remove);}
async function compressImage(file){if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Sirf JPG, PNG ya WebP image attach karein.");if(file.size>12*1024*1024)throw new Error("Image 12 MB se chhoti honi chahiye.");if(typeof createImageBitmap!=="function")throw new Error("Is device par image compression supported nahi hai.");const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext("2d",{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height);const dataUrl=canvas.toDataURL("image/jpeg",.76);if(dataUrl.length>1500000)throw new Error("Image compress nahi ho saki. Chhoti image try karein.");return dataUrl;}finally{bitmap.close?.();}}
attachImageButton?.addEventListener("click",()=>imageInput.click());
imageInput?.addEventListener("change",async()=>{const file=imageInput.files?.[0];if(!file)return;hint.textContent="Image tayyar ho rahi hai...";attachImageButton.disabled=true;try{selectedPdf=null;pdfInput.value="";selectedImage={dataUrl:await compressImage(file),name:file.name.slice(0,80)||"Attached image"};renderImagePreview();hint.textContent="Image attach ho gayi. Ab apna sawal bhejein.";}catch(error){selectedImage=null;renderImagePreview();hint.textContent=error.message||"Image attach nahi ho saki.";}finally{attachImageButton.disabled=false;}});
async function readPdf(file){if(!file||file.type!=="application/pdf"||file.size>3*1024*1024)throw new Error("3 MB tak ki PDF file select karein.");const header=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());if(header!=="%PDF-")throw new Error("Valid PDF file select karein.");return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==="string"?resolve(reader.result):reject(new Error("PDF read nahi ho saki."));reader.onerror=()=>reject(new Error("PDF read nahi ho saki."));reader.readAsDataURL(file);});}
attachPdfButton?.addEventListener("click",()=>pdfInput.click());
pdfInput?.addEventListener("change",async()=>{const file=pdfInput.files?.[0];if(!file)return;hint.textContent="PDF tayyar ho rahi hai...";attachPdfButton.disabled=true;try{selectedImage=null;imageInput.value="";selectedPdf={dataUrl:await readPdf(file),name:file.name.slice(0,80)||"document.pdf"};renderImagePreview();hint.textContent="PDF attach ho gayi. Ab uske baare mein sawal bhejein.";}catch(error){selectedPdf=null;renderImagePreview();hint.textContent=error.message||"PDF attach nahi ho saki.";}finally{attachPdfButton.disabled=false;}});speechLanguage.addEventListener("change",()=>{try{localStorage.setItem("saad-ai-speech-language",speechLanguage.value);}catch{}});renderHistory();updateWelcome();

/* Firebase account access is native-only; browser/PWA visitors keep guest mode. */
const accountPanel=document.querySelector("#accountPanel");
const accountStatus=document.querySelector("#accountStatus");
const accountSignedOut=document.querySelector("#accountSignedOut");
const accountSignedIn=document.querySelector("#accountSignedIn");
const accountNameLabel=document.querySelector("#accountNameLabel");
const accountPasswordConfirmLabel=document.querySelector("#accountPasswordConfirmLabel");
const accountNameInput=document.querySelector("#accountName");
const accountPasswordInput=document.querySelector("#accountPassword");
const accountPasswordConfirmInput=document.querySelector("#accountPasswordConfirm");
const accountModeHint=document.querySelector("#accountModeHint");
const accountSignInModeButton=document.querySelector("#accountSignInMode");
const accountSignUpModeButton=document.querySelector("#accountSignUpMode");
const emailSignInButton=document.querySelector("#emailSignIn");
const emailCreateButton=document.querySelector("#emailCreate");
const passwordResetButton=document.querySelector("#passwordReset");
let accountMode="signin",signedInUser=null,authRequestSequence=0;
function setAccountMode(mode){
  accountMode=mode==="signup"?"signup":"signin";
  const signingUp=accountMode==="signup";
  accountNameLabel.hidden=!signingUp;
  accountPasswordConfirmLabel.hidden=!signingUp;
  accountNameInput.required=signingUp;
  accountPasswordConfirmInput.required=signingUp;
  emailSignInButton.hidden=signingUp;
  emailCreateButton.hidden=!signingUp;
  passwordResetButton.hidden=signingUp;
  accountPasswordInput.autocomplete=signingUp?"new-password":"current-password";
  accountPasswordConfirmInput.autocomplete="new-password";
  accountSignInModeButton.classList.toggle("active",!signingUp);
  accountSignUpModeButton.classList.toggle("active",signingUp);
  accountSignInModeButton.setAttribute("aria-pressed",String(!signingUp));
  accountSignUpModeButton.setAttribute("aria-pressed",String(signingUp));
  accountModeHint.textContent=signingUp
    ?"Naya account banane ke liye naam, email aur 8 ya usse zyada characters ka password dein. Email verification link bheja jayega."
    :"Pehle se account hai to sign in karein. Password bhool gaye hain to reset link mang sakte hain.";
}
accountSignInModeButton?.addEventListener("click",()=>setAccountMode("signin"));
accountSignUpModeButton?.addEventListener("click",()=>setAccountMode("signup"));
setAccountMode("signin");
function nativeAuthCall(method,args=[]){
  if(!window.SaadNative||typeof window.SaadNative[method]!=="function")return Promise.reject(new Error("Account sign-in Android app mein available hai. Guest mode use kar sakte hain."));
  const requestId="auth-"+Date.now()+"-"+(++authRequestSequence);
  window.__saadPendingAuth||={};
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{delete window.__saadPendingAuth[requestId];reject(new Error("Request ka jawab nahi mila. Dobara koshish karein."));},25000);
    window.__saadPendingAuth[requestId]=raw=>{clearTimeout(timer);try{const result=JSON.parse(raw);if(result.ok)resolve(result);else reject(new Error(result.error||"Account request fail ho gayi."));}catch{reject(new Error("Account response samajh nahi aaya."));}};
    try{window.SaadNative[method](...args,requestId);}catch(error){clearTimeout(timer);delete window.__saadPendingAuth[requestId];reject(error);}
  });
}
window.__saadAuthResult=(id,raw)=>{const resolve=window.__saadPendingAuth?.[id];if(!resolve)return;delete window.__saadPendingAuth[id];resolve(raw);};
function renderAccount(user){
  signedInUser=user||null;
  accountSignedOut.hidden=!!user;accountSignedIn.hidden=!user;
  if(user){
    document.querySelector("#accountDisplayName").textContent=user.displayName||"Saad AI user";
    document.querySelector("#accountDisplayEmail").textContent=user.email||"";
    document.querySelector("#accountProvider").textContent="Signed in · "+(user.provider==="google.com"?"Google":"Email");
    accountStatus.textContent=(user.provider!=="google.com"&&user.emailVerified===false)
      ?"Account active hai. Apne email inbox ya spam folder mein verification link check karein."
      :"Aapka account is device par signed in hai.";
  }else accountStatus.textContent=window.SaadNative?"Guest mode active. Aap Google ya Email se sign in kar sakte hain.":"Browser mein account sign-in available nahi; guest mode active hai.";
}
async function refreshAccount(){
  if(!window.SaadNative?.getCurrentUser){renderAccount(null);return;}
  try{const result=await nativeAuthCall("getCurrentUser");renderAccount(result.user||null);}catch(error){renderAccount(null);accountStatus.textContent=error.message;}
}
document.querySelector("#accountOpen")?.addEventListener("click",()=>{showUtilityScreen(accountPanel);refreshAccount();});
document.querySelector("#accountClose")?.addEventListener("click",hideUtilityScreen);
async function runAccountAction(method,args,successText){
  const buttons=accountPanel.querySelectorAll("button");buttons.forEach(button=>button.disabled=true);accountStatus.textContent="Please wait...";
  try{
    const pending=nativeAuthCall(method,args);
    if(method==="signInWithEmail"||method==="createAccount"){
      const passwordInput=document.querySelector("#accountPassword");
      if(passwordInput)passwordInput.value="";
      if(accountPasswordConfirmInput)accountPasswordConfirmInput.value="";
      if(Array.isArray(args))args.fill("");
    }
    const result=await pending;
    if(result.user)renderAccount(result.user);else if(method==="signOut")renderAccount(null);
    accountStatus.textContent=result.message||successText||"Done.";
  }
  catch(error){accountStatus.textContent=error.message||"Account request fail ho gayi.";}
  finally{buttons.forEach(button=>button.disabled=false);}
}
document.querySelector("#googleSignIn")?.addEventListener("click",()=>runAccountAction("signInWithGoogle",[],"Google sign-in successful."));
document.querySelector("#emailSignIn")?.addEventListener("click",()=>{
  const email=document.querySelector("#accountEmail").value.trim(),password=document.querySelector("#accountPassword").value;
  document.querySelector("#accountPassword").autocomplete="current-password";
  if(!email||!password){accountStatus.textContent="Email aur password enter karein.";return;}
  runAccountAction("signInWithEmail",[email,password],"Signed in successfully.");
});
emailCreateButton?.addEventListener("click",()=>{
  const name=accountNameInput.value.trim();
  const email=document.querySelector("#accountEmail").value.trim();
  const password=accountPasswordInput.value;
  const confirmation=accountPasswordConfirmInput.value;
  if(!name){accountStatus.textContent="Account banane ke liye apna naam enter karein.";return;}
  if(!email||password.length<8||password.length>128){accountStatus.textContent="Valid email aur 8 se 128 characters ka password enter karein.";return;}
  if(password!==confirmation){accountStatus.textContent="Dono password match nahi karte.";return;}
  runAccountAction("createAccount",[email,password,name],"Account created. Email verification link check karein.");
});
document.querySelector("#passwordReset")?.addEventListener("click",()=>{
  const email=document.querySelector("#accountEmail").value.trim();if(!email){accountStatus.textContent="Pehle email address enter karein.";return;}
  runAccountAction("sendPasswordReset",[email],"Agar is email par account hai to reset link bhej diya gaya hai.");
});
document.querySelector("#accountSignOut")?.addEventListener("click",()=>runAccountAction("signOut",[],"Signed out."));

function cleanMessages(value){return Array.isArray(value)?value.filter(x=>x&&["user","assistant"].includes(x.role)&&typeof x.text==="string"&&x.text.length<=MAX_MESSAGE_LENGTH).slice(-MAX_HISTORY_MESSAGES):[];}
function makeTitle(messages){const first=messages.find(x=>x.role==="user")?.text||"New chat";return first.length>34?first.slice(0,34).trim()+"…":first;}
function createChatRecord(){return{id:"chat-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),title:"New chat",updatedAt:Date.now(),messages:[]};}
function loadSessions(){try{const saved=JSON.parse(localStorage.getItem(CHATS_KEY)||"null");if(Array.isArray(saved)){const valid=saved.filter(x=>x&&typeof x.id==="string").map(x=>({id:x.id,title:typeof x.title==="string"?x.title.slice(0,60):"New chat",updatedAt:Number(x.updatedAt)||Date.now(),messages:cleanMessages(x.messages)})).slice(0,MAX_CHATS);if(valid.length)return valid;}const legacy=cleanMessages(JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]"));const first=createChatRecord();first.messages=legacy;first.title=makeTitle(legacy);return[first];}catch{return[createChatRecord()];}}
function getActiveMessages(){return sessions.find(x=>x.id===activeChatId)?.messages||[];}
function saveHistory(){const current=sessions.find(x=>x.id===activeChatId);if(current){current.messages=cleanMessages(history);current.updatedAt=Date.now();if(current.title==="New chat"&&history.some(x=>x.role==="user"))current.title=makeTitle(history);sessions.sort((a,b)=>b.updatedAt-a.updatedAt);}try{localStorage.setItem(CHATS_KEY,JSON.stringify(sessions.slice(0,MAX_CHATS)));localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(-MAX_HISTORY_MESSAGES)));renderChatList();}catch{hint.textContent="Chat history storage is unavailable or full.";}}
function renderChatList(){const list=document.querySelector("#chatList");if(!list)return;list.replaceChildren();for(const item of sessions){const row=document.createElement("div");row.className="chat-list-row"+(item.id===activeChatId?" active":"");const open=document.createElement("button");open.type="button";open.className="chat-list-open";open.textContent=item.title||"New chat";open.title=item.title||"New chat";open.addEventListener("click",()=>switchChat(item.id));const rename=document.createElement("button");rename.type="button";rename.className="chat-list-action";rename.textContent="✎";rename.title="Rename chat";rename.setAttribute("aria-label","Rename "+(item.title||"chat"));rename.addEventListener("click",()=>renameChat(item.id));const remove=document.createElement("button");remove.type="button";remove.className="chat-list-action";remove.textContent="×";remove.title="Delete chat";remove.setAttribute("aria-label","Delete "+(item.title||"chat"));remove.addEventListener("click",()=>deleteChat(item.id));row.append(open,rename,remove);list.append(row);}}
function switchChat(id){const target=sessions.find(x=>x.id===id);if(!target)return;closeAppMenu();activeChatId=id;history=target.messages.slice();renderHistory();renderChatList();hint.textContent="Saved conversation opened.";promptInput.focus();}
function startNewChat(){const fresh=createChatRecord();sessions.unshift(fresh);sessions=sessions.slice(0,MAX_CHATS);activeChatId=fresh.id;history=[];saveHistory();renderHistory();renderChatList();promptInput.focus();}
function renameChat(id){const target=sessions.find(x=>x.id===id);if(!target)return;const next=window.prompt("Chat ka naya naam:",target.title);if(next===null)return;const title=next.trim().slice(0,60);if(!title){hint.textContent="Chat name blank nahi ho sakta.";return;}target.title=title;target.updatedAt=Date.now();saveHistory();renderChatList();}
function deleteChat(id){const target=sessions.find(x=>x.id===id);if(!target||!window.confirm('"'+(target.title||"New chat")+'" delete kar dein?'))return;sessions=sessions.filter(x=>x.id!==id);if(!sessions.length)sessions=[createChatRecord()];if(activeChatId===id){activeChatId=sessions[0].id;history=getActiveMessages();renderHistory();}saveHistory();renderChatList();hint.textContent="Chat deleted.";}
function loadProfile(){try{const p=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}");return{name:typeof p.name==="string"?p.name.slice(0,40):"",language:["auto","hi","ur","en","hinglish"].includes(p.language)?p.language:"auto",purpose:["general","study","work","creative","technology"].includes(p.purpose)?p.purpose:"general",style:["friendly","professional","simple","creative","student"].includes(p.style)?p.style:"friendly"};}catch{return{name:"",language:"auto",purpose:"general",style:"friendly"};}}
function saveProfile(){try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));return true;}catch{return false;}}
function setWelcomeVisible(show){if(welcomePanel)welcomePanel.hidden=!show;}
function updateWelcome(){const title=document.querySelector("#welcomeTitle"),message=document.querySelector("#welcomeMessage");if(!title||!message)return;const lang=profile.language==="auto"?(speechLanguage.value==="ur-PK"?"ur":speechLanguage.value==="en-IN"?"en":"hinglish"):profile.language;const copy={hi:["नमस्ते","Saad AI में आपका स्वागत है। पढ़ाई, काम, तकनीक या किसी भी सवाल पर बातचीत शुरू करें।"],ur:["خوش آمدید","Saad AI میں خوش آمدید۔ تعلیم، کام، ٹیکنالوجی یا کسی بھی موضوع پر بات شروع کریں۔"],en:["Welcome","Welcome to Saad AI. Ask questions, explore ideas, or start a conversation."],hinglish:["Hello","Saad AI mein welcome! Padhai, kaam, technology ya kisi bhi topic par baat shuru karein."]};const c=copy[lang]||copy.hinglish;title.textContent=profile.name?c[0]+", "+profile.name:c[0];const dot=document.createElement("span");dot.textContent=".";title.append(dot);const styles={friendly:"Aaram se baat shuru karein.",professional:"How may I assist you today?",simple:"Apna sawal likhein — main madad karunga.",creative:"Aaj kya naya explore karein?",student:"Aaj kya seekhna hai?"};message.textContent=c[1]+" "+styles[profile.style];}
function syncProfileForm(){if(!profileForm)return;for(const key of ["name","language","purpose","style"])profileForm.querySelector("#profile"+key[0].toUpperCase()+key.slice(1)).value=profile[key];}
document.querySelector("#profileOpen")?.addEventListener("click",()=>{syncProfileForm();showUtilityScreen(profilePanel);});
document.querySelector("#profileClose")?.addEventListener("click",hideUtilityScreen);
document.querySelector("#aboutOpen")?.addEventListener("click",()=>showUtilityScreen(aboutPanel));
document.querySelector("#aboutClose")?.addEventListener("click",hideUtilityScreen);
profileForm?.addEventListener("submit",event=>{event.preventDefault();profile={name:profileForm.querySelector("#profileName").value.trim(),language:profileForm.querySelector("#profileLanguage").value,purpose:profileForm.querySelector("#profilePurpose").value,style:profileForm.querySelector("#profileStyle").value};const saved=saveProfile();updateWelcome();document.querySelector("#profileStatus").textContent=saved?"Profile saved on this device.":"Profile could not be saved on this device.";hideUtilityScreen();});
function renderHistory(){chat.replaceChildren();history.forEach(x=>addMessage(x.role,x.text,false,null,x.attachment?.type==="pdf"?x.attachment.name:null,x.attachment?.type||null));setWelcomeVisible(history.length===0);renderChatList();}
function updateVoiceButton(){voiceToggle.textContent=voiceEnabled?"🔊":"🔇";voiceToggle.setAttribute("aria-pressed",String(voiceEnabled));voiceToggle.title=voiceEnabled?"Voice replies on":"Voice replies off";}
voiceToggle.addEventListener("click",()=>{voiceEnabled=!voiceEnabled;try{localStorage.setItem("saad-ai-voice-enabled",String(voiceEnabled));}catch{}if(!voiceEnabled&&"speechSynthesis"in window)window.speechSynthesis.cancel();updateVoiceButton();});
clearButton.addEventListener("click",()=>{if(history.length&&!window.confirm("Is conversation ko clear kar dein?"))return;closeAppMenu();history=[];const current=sessions.find(x=>x.id===activeChatId);if(current){current.title="New chat";current.messages=[];}saveHistory();renderHistory();setWelcomeVisible(true);hint.textContent="Current chat clear kar di gayi.";});
document.querySelector("#newChat")?.addEventListener("click",()=>{closeAppMenu();startNewChat();});

function parseMarkdownBlocks(source){
  const lines=String(source??"").replace(/\r\n?/g,"\n").split("\n");
  const blocks=[];
  const fence=/^\s{0,3}\x60\x60\x60([\w+-]*)\s*$/;
  const heading=/^\s{0,3}(#{1,4})\s+(.+)$/;
  const quote=/^\s{0,3}>\s?(.*)$/;
  const list=/^\s{0,3}([-*+]|\d+[.)])\s+(.+)$/;
  const separator=/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;
  const cells=line=>line.trim().replace(/^\|/,"").replace(/\|$/,"").split("|").map(x=>x.trim());
  const isSpecial=i=>fence.test(lines[i])||heading.test(lines[i])||quote.test(lines[i])||list.test(lines[i])||(lines[i].includes("|")&&lines[i+1]&&separator.test(lines[i+1]));
  for(let i=0;i<lines.length;){
    const line=lines[i];
    if(!line.trim()){i++;continue;}
    const codeStart=fence.exec(line);
    if(codeStart){
      const language=codeStart[1].slice(0,24);
      i++;
      const code=[];
      while(i<lines.length&&!fence.test(lines[i]))code.push(lines[i++]);
      if(i<lines.length)i++;
      blocks.push({type:"code",language,content:code.join("\n")});
      continue;
    }
    const h=heading.exec(line);
    if(h){blocks.push({type:"heading",level:h[1].length,text:h[2]});i++;continue;}
    const q=quote.exec(line);
    if(q){
      const content=[];
      while(i<lines.length){const m=quote.exec(lines[i]);if(!m)break;content.push(m[1]);i++;}
      blocks.push({type:"quote",text:content.join("\n")});
      continue;
    }
    const item=list.exec(line);
    if(item){
      const ordered=/^\d/.test(item[1]);
      const items=[];
      while(i<lines.length){const m=list.exec(lines[i]);if(!m||/^\d/.test(m[1])!==ordered)break;items.push(m[2]);i++;}
      blocks.push({type:"list",ordered,items});
      continue;
    }
    if(line.includes("|")&&lines[i+1]&&separator.test(lines[i+1])){
      const headers=cells(line);
      i+=2;
      const rows=[];
      while(i<lines.length&&lines[i].trim()&&lines[i].includes("|")){rows.push(cells(lines[i]));i++;}
      blocks.push({type:"table",headers,rows});
      continue;
    }
    const paragraph=[line.trim()];
    i++;
    while(i<lines.length&&lines[i].trim()&&!isSpecial(i))paragraph.push(lines[i++].trim());
    blocks.push({type:"paragraph",text:paragraph.join(" ")});
  }
  return blocks;
}
function appendInlineMarkdown(parent,source){
  const text=String(source??"");
  const pattern=/(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*\n]+\*\*|__[^_\n]+__|\x60[^\x60\n]+\x60|\*[^*\n]+\*|_[^_\n]+_)/g;
  let cursor=0,match;
  while((match=pattern.exec(text))){
    if(match.index>cursor)parent.append(document.createTextNode(text.slice(cursor,match.index)));
    const token=match[0];
    const link=/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
    if(link){
      try{
        const url=new URL(link[2]);
        if(url.protocol==="https:"||url.protocol==="http:"){
          const anchor=document.createElement("a");
          anchor.textContent=link[1];anchor.href=url.href;anchor.target="_blank";anchor.rel="noopener noreferrer";
          parent.append(anchor);
        }else parent.append(document.createTextNode(token));
      }catch{parent.append(document.createTextNode(token));}
    }else{
      let tag="",value=token;
      if(token.startsWith("**")||token.startsWith("__")){tag="strong";value=token.slice(2,-2);}
      else if(token.startsWith("\x60")){tag="code";value=token.slice(1,-1);}
      else if(token.startsWith("*")||token.startsWith("_")){tag="em";value=token.slice(1,-1);}
      const node=document.createElement(tag||"span");
      node.textContent=value;
      parent.append(node);
    }
    cursor=pattern.lastIndex;
  }
  if(cursor<text.length)parent.append(document.createTextNode(text.slice(cursor)));
}
async function copyAssistantText(text,button){
  const value=String(text??"");
  try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
    else if(window.SaadNative?.copyText)window.SaadNative.copyText(value);
    else throw new Error("Clipboard unavailable");
    button.textContent="Copied";button.setAttribute("aria-label","Copied");
  }catch{
    if(window.SaadNative?.copyText){
      try{window.SaadNative.copyText(value);button.textContent="Copied";button.setAttribute("aria-label","Copied");return;}
      catch{}
    }
    hint.textContent="Copy nahi ho saka. Text ko select karke copy karein.";
  }
}
function renderAssistantMarkdown(container,source){
  if(!container)return;
  container.replaceChildren();
  for(const block of parseMarkdownBlocks(source)){
    if(block.type==="code"){
      const wrapper=document.createElement("section");wrapper.className="markdown-code";
      const header=document.createElement("div");header.className="markdown-code-header";
      const language=document.createElement("span");language.textContent=block.language||"Code";
      const button=document.createElement("button");button.type="button";button.className="markdown-copy";button.textContent="Copy";
      button.addEventListener("click",()=>copyAssistantText(block.content,button));
      header.append(language,button);
      const pre=document.createElement("pre"),code=document.createElement("code");code.textContent=block.content;pre.append(code);
      wrapper.append(header,pre);container.append(wrapper);
    }else if(block.type==="heading"){
      const node=document.createElement("h"+Math.min(4,block.level));appendInlineMarkdown(node,block.text);container.append(node);
    }else if(block.type==="list"){
      const node=document.createElement(block.ordered?"ol":"ul");
      for(const value of block.items){const item=document.createElement("li");appendInlineMarkdown(item,value);node.append(item);}
      container.append(node);
    }else if(block.type==="quote"){
      const node=document.createElement("blockquote");appendInlineMarkdown(node,block.text);container.append(node);
    }else if(block.type==="table"){
      const wrap=document.createElement("div");wrap.className="markdown-table-wrap";
      const table=document.createElement("table"),thead=document.createElement("thead"),headRow=document.createElement("tr");
      for(const value of block.headers){const cell=document.createElement("th");appendInlineMarkdown(cell,value);headRow.append(cell);}
      thead.append(headRow);table.append(thead);
      const tbody=document.createElement("tbody");
      for(const row of block.rows){const tr=document.createElement("tr");for(let i=0;i<block.headers.length;i++){const cell=document.createElement("td");appendInlineMarkdown(cell,row[i]||"");tr.append(cell);}tbody.append(tr);}
      table.append(tbody);wrap.append(table);container.append(wrap);
    }else{
      const node=document.createElement("p");appendInlineMarkdown(node,block.text);container.append(node);
    }
  }
}
function updateAssistantMessage(article,text){
  const body=article?.querySelector(".message-content");
  if(body)renderAssistantMarkdown(body,text);
}

function addMessage(role,text,persist=true,imageData=null,pdfName=null,attachmentType=null){const article=document.createElement("article");article.className=`message ${role}`;const head=document.createElement("div");head.className="message-head";const sender=document.createElement("span");sender.className="sender";sender.textContent=role==="user"?"Aap":"Saad AI";head.append(sender);if(role==="assistant"){const copy=document.createElement("button");copy.type="button";copy.className="message-copy";copy.textContent="Copy";copy.setAttribute("aria-label","Copy assistant response");copy.addEventListener("click",()=>copyAssistantText(text,copy));head.append(copy);}const body=document.createElement("div");body.className="message-content";if(role==="assistant")renderAssistantMarkdown(body,text);else body.textContent=text;article.append(head,body);if(imageData){const image=document.createElement("img");image.className="message-attachment";image.src=imageData;image.alt="Image attached to this message";image.loading="lazy";article.append(image);}else if(pdfName||attachmentType==="pdf"||attachmentType==="image"){const note=document.createElement("div");note.className="file-attachment-note";note.textContent=pdfName?"📄 PDF attached: "+pdfName:attachmentType==="pdf"?"📄 PDF attached (not stored)": "📷 Image attached (not stored)";article.append(note);}chat.append(article);chat.scrollTop=chat.scrollHeight;if(persist){history.push({role,text,attachment:imageData?{type:"image"}:pdfName?{type:"pdf",name:pdfName}:undefined});history=history.slice(-MAX_HISTORY_MESSAGES);saveHistory();}return article;}
function offlineReply(input){const s=input.toLowerCase();if(/salam|assalam|السلام/.test(s))return"Wa alaikum assalam! Sab khairiyat? Bataiye, main kis kaam mein madad karun?";if(/hello|hi|kaise ho|kaisa hai/.test(s))return"Main taiyar hoon. Aap bataiye, kya karna hai?";return"Aap abhi offline hain. Internet aane par main AI server se jawab de sakunga.";}
window.__saadNativeChatResult=(id,raw)=>{const resolve=window.__saadPendingChats?.[id];if(!resolve)return;try{const data=JSON.parse(raw);resolve(data.reply||data.error||"AI server se jawab nahi mila.");}catch{resolve("AI server se sahi jawab nahi mila.");}};
async function getReply(message,imageData=null,pdfData=null){const messages=history.slice(-12).map(({role,text})=>({role,content:text}));if(!navigator.onLine)return imageData||pdfData?"File samajhne ke liye internet connection zaroori hai.":offlineReply(message);const payload={message,language:profile.language||"auto",messages,userProfile:profile,...(imageData?{image:imageData}:{}),...(pdfData?{pdf:pdfData}:{})};if(window.SaadNative?.sendChat)return new Promise(resolve=>{const id=`saad-${Date.now()}-${Math.random().toString(36).slice(2)}`;window.__saadPendingChats||={};let settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);delete window.__saadPendingChats[id];resolve(value);};const timer=setTimeout(()=>finish("AI server se jawab aane mein zyada samay lag gaya. Internet check karke dobara koshish karein."),NATIVE_CHAT_TIMEOUT_MS);window.__saadPendingChats[id]=value=>finish(value);try{window.SaadNative.sendChat(JSON.stringify(payload),id);}catch{finish("Android chat connection start nahi ho saka. Dobara koshish karein.");}});const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),CHAT_TIMEOUT_MS);try{const r=await fetch(API_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});const d=await r.json().catch(()=>({}));if(!r.ok)return d.error||"AI server abhi jawab nahi de raha.";return typeof d.reply==="string"&&d.reply.trim()?d.reply.trim():"AI server se sahi jawab nahi mila.";}catch(error){return error?.name==="AbortError"?"AI server ka jawab timeout ho gaya. Dobara koshish karein.":"AI server se connection nahi ho saka. Internet check karein.";}finally{clearTimeout(timer);}}
function speak(text){if(!voiceEnabled)return;if(window.SaadNative?.speak){window.SaadNative.speak(text,speechLanguage.value);return;}if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=speechLanguage.value;u.rate=.96;window.speechSynthesis.speak(u);}
promptInput.addEventListener("input",()=>{promptInput.style.height="auto";promptInput.style.height=Math.min(promptInput.scrollHeight,130)+"px";});
promptInput.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
form.addEventListener("submit",async e=>{e.preventDefault();const message=promptInput.value.trim();if(!message||sendButton.disabled)return;closeComposerTools();if(message.length>MAX_MESSAGE_LENGTH){hint.textContent="Message 4000 characters se chhota rakhein.";return;}const replyChatId=activeChatId;const imageData=selectedImage?.dataUrl||null;const pdfData=selectedPdf?.dataUrl||null;const pdfName=selectedPdf?.name||null;addMessage("user",message,true,imageData,pdfName);selectedImage=null;selectedPdf=null;imageInput.value="";pdfInput.value="";renderImagePreview();setWelcomeVisible(false);profilePanel.hidden=true;promptInput.value="";promptInput.style.height="auto";sendButton.disabled=true;const pending=addMessage("assistant","Ek pal...",false);try{const reply=await getReply(message,imageData,pdfData);const target=sessions.find(x=>x.id===replyChatId);if(target){target.messages.push({role:"assistant",text:reply});target.messages=cleanMessages(target.messages);target.updatedAt=Date.now();if(target.id===activeChatId){updateAssistantMessage(pending,reply);history=target.messages.slice();saveHistory();}else{try{localStorage.setItem(CHATS_KEY,JSON.stringify(sessions));}catch{}}}else if(replyChatId===activeChatId){updateAssistantMessage(pending,reply);}if(replyChatId===activeChatId)speak(reply);}catch{if(replyChatId===activeChatId)updateAssistantMessage(pending,"Kuchh gadbad hui. Dobara koshish karein.");}finally{sendButton.disabled=false;promptInput.focus();}});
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
document.querySelector("#settingsOpen")?.addEventListener("click",()=>{showUtilityScreen(settingsPanel);loadRemoteSettings(true);checkForAppUpdate(false);});
document.querySelector("#settingsClose")?.addEventListener("click",hideUtilityScreen);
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

/* Signed Android app updates: check official GitHub Releases, verify SHA-256, then request Android installer consent. */
const appUpdateStatus=document.querySelector("#appUpdateStatus");
const appVersionLabel=document.querySelector("#appVersionLabel");
const checkAppUpdateButton=document.querySelector("#checkAppUpdate");
try{
  const installedVersion=window.SaadNative?.getAppVersion?.();
  if(appVersionLabel)appVersionLabel.textContent=installedVersion
    ?"Installed Android version: "+installedVersion
    :"Version details are available in the installed Android app.";
}catch{if(appVersionLabel)appVersionLabel.textContent="Installed version could not be read.";}
const installAppUpdateButton=document.querySelector("#installAppUpdate");
let appUpdateAvailable=null,appUpdateRequestSequence=0;
function nativeUpdateCall(method,args=[]){
  if(!window.SaadNative||typeof window.SaadNative[method]!=="function"){
    return Promise.reject(new Error("App update sirf installed Android app mein available hai."));
  }
  const requestId="update-"+Date.now()+"-"+(++appUpdateRequestSequence);
  window.__saadPendingUpdates||={};
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{
      delete window.__saadPendingUpdates[requestId];
      reject(new Error("Update server se jawab nahi mila. Dobara check karein."));
    },method==="installUpdate"?5*60*1000:60000);
    window.__saadPendingUpdates[requestId]={resolve,reject,timer};
    try{window.SaadNative[method](...args,requestId);}
    catch(error){clearTimeout(timer);delete window.__saadPendingUpdates[requestId];reject(error);}
  });
}
window.__saadUpdateResult=(id,raw)=>{
  const pending=window.__saadPendingUpdates?.[id];
  if(!pending)return;
  delete window.__saadPendingUpdates[id];
  clearTimeout(pending.timer);
  try{pending.resolve(JSON.parse(raw));}
  catch{pending.reject(new Error("Update server ka jawab samajh nahi aaya."));}
};
function handleUpdateEvent(result){
  if(!appUpdateStatus||!result||typeof result!=="object")return;
  if(result.available&&result.apkUrl&&result.sha256){
    appUpdateAvailable=result;
    setUpdateBadge(true);
    installAppUpdateButton.hidden=false;
    appUpdateStatus.textContent="Naya version "+result.versionName+" available hai. "+(result.notes||"");
    return;
  }
  if(result.available===false){
    appUpdateAvailable=null;
    setUpdateBadge(false);
    installAppUpdateButton.hidden=true;
  }
  if(result.stage==="downloading"){
    appUpdateStatus.textContent=result.message||"Update download ho raha hai...";
    return;
  }
  if(result.message)appUpdateStatus.textContent=result.message;
  else if(result.error)appUpdateStatus.textContent=result.error;
  if(result.ok===false&&result.error)installAppUpdateButton.hidden=!appUpdateAvailable;
}
window.__saadUpdateEvent=raw=>{
  try{handleUpdateEvent(typeof raw==="string"?JSON.parse(raw):raw);}catch{}
};
async function checkForAppUpdate(manual=true){
  if(!appUpdateStatus)return;
  if(!window.SaadNative?.checkForUpdates){
    appUpdateStatus.textContent="Update check installed Android app mein hi available hai.";
    return;
  }
  checkAppUpdateButton.disabled=true;
  if(manual)appUpdateStatus.textContent="Naya version check ho raha hai...";
  try{
    const result=await nativeUpdateCall("checkForUpdates");
    if(!result.ok)throw new Error(result.error||"Update check nahi ho saka.");
    appUpdateAvailable=result.available?result:null;
    setUpdateBadge(result.available);
    installAppUpdateButton.hidden=!result.available;
    appUpdateStatus.textContent=result.available
      ?"Naya version "+result.versionName+" available hai. "+(result.notes||"")
      :(result.message||"Saad AI latest version par hai.");
    try{localStorage.setItem("saad-ai-update-last-check",String(Date.now()));}catch{}
  }catch(error){
    appUpdateStatus.textContent=error.message||"Update check nahi ho saka.";
  }finally{checkAppUpdateButton.disabled=false;}
}
checkAppUpdateButton?.addEventListener("click",()=>checkForAppUpdate(true));
installAppUpdateButton?.addEventListener("click",async()=>{
  if(!appUpdateAvailable)return;
  installAppUpdateButton.disabled=true;
  appUpdateStatus.textContent="Official APK download aur verification shuru ho rahi hai...";
  try{
    const result=await nativeUpdateCall("installUpdate",[appUpdateAvailable.apkUrl,appUpdateAvailable.sha256,appUpdateAvailable.signingCertSha256,String(appUpdateAvailable.apkSizeBytes),String(appUpdateAvailable.versionCode),appUpdateAvailable.versionName]);
    if(!result.ok)throw new Error(result.error||"Update shuru nahi ho saka.");
    appUpdateStatus.textContent=result.message||"Android installer open ho raha hai.";
  }catch(error){
    appUpdateStatus.textContent=error.message||"Update install nahi ho saka.";
  }finally{installAppUpdateButton.disabled=false;}
});

try{
  const last=Number(localStorage.getItem("saad-ai-update-last-check")||0);
  if(window.SaadNative?.checkForUpdates&&Date.now()-last>6*60*60*1000){
    setTimeout(()=>checkForAppUpdate(false),1800);
  }
}catch{}

