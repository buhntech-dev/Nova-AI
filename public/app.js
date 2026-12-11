/* NOVA AI 2.1 — GitHub Pages, browser-only */
const $ = id => document.getElementById(id);
const STORE={messages:"nova.pages.messages.v2",tasks:"nova.pages.tasks.v2",memories:"nova.pages.memories.v2",settings:"nova.pages.settings.v2"};
const state={recognition:null,listening:false,speaking:false,busy:false,model:null,modelState:"unavailable",speakReplies:true};
const chatLog=$("chat-log");
const safeRead=(key,fallback=[])=>{try{const v=JSON.parse(localStorage.getItem(key)||"null");return v??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
const uid=()=>crypto.randomUUID?.()||String(Date.now()+Math.random());
function setStatus(text,online=true){$("status-text").textContent=text;$("status-dot").classList.toggle("online",online)}
function addMessage(role,content,{speak=false,persist=true}={}){
 const wrap=document.createElement("div");wrap.className="message "+role;
 const avatar=document.createElement("div");avatar.className="message-avatar";avatar.textContent=role==="assistant"?"N":"D";
 const bubble=document.createElement("div");bubble.className="bubble";
 const name=document.createElement("b");name.textContent=role==="assistant"?"NOVA":"DU";
 const p=document.createElement("p");p.textContent=String(content);bubble.append(name,p);wrap.append(avatar,bubble);chatLog.append(wrap);chatLog.scrollTop=chatLog.scrollHeight;
 if(persist){const all=safeRead(STORE.messages);all.push({role,content:String(content),at:Date.now()});save(STORE.messages,all.slice(-120));}
 if(speak&&state.speakReplies)say(content);
}
function say(text){
 if(!("speechSynthesis"in window))return;
 speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(String(text));utterance.lang="de-DE";utterance.rate=1;utterance.pitch=1;
 const voices=speechSynthesis.getVoices();utterance.voice=voices.find(v=>v.lang?.toLowerCase().startsWith("de"))||null;
 utterance.onstart=()=>{state.speaking=true;$("voice-state").textContent="NOVA spricht …";$("voice-orb").classList.add("speaking")};
 utterance.onend=()=>{state.speaking=false;$("voice-state").textContent="Sprachsystem bereit";$("voice-orb").classList.remove("speaking")};
 speechSynthesis.speak(utterance);
}
function tasks(){return safeRead(STORE.tasks)}
function memories(){return safeRead(STORE.memories)}
function makeTask(title){const all=tasks();all.unshift({id:uid(),title,status:"open",createdAt:Date.now()});save(STORE.tasks,all);renderTasks();refreshStats()}
function makeMemory(content){const all=memories();all.unshift({id:uid(),content,createdAt:Date.now()});save(STORE.memories,all);renderMemories();refreshStats()}
function renderTasks(){
 const all=tasks(),list=$("task-list");list.replaceChildren();$("task-count").textContent=all.filter(x=>x.status!=="done").length;
 if(!all.length){list.innerHTML='<div class="empty">Noch keine Aufgaben. Füge oben deine erste Aufgabe hinzu.</div>';return}
 all.forEach(task=>{
  const item=document.createElement("article");item.className="item"+(task.status==="done"?" done":"");
  const title=document.createElement("div");title.className="item-text";title.textContent=task.title;
  const meta=document.createElement("small");meta.textContent=task.status==="done"?"Erledigt":"Offen";title.append(meta);item.append(title);
  const edit=document.createElement("button");edit.textContent="Bearbeiten";edit.onclick=()=>{const value=prompt("Aufgabe bearbeiten:",task.title);if(value?.trim()){const a=tasks(),t=a.find(x=>x.id===task.id);if(t)t.title=value.trim();save(STORE.tasks,a);renderTasks();refreshStats()}};item.append(edit);
  const toggle=document.createElement("button");toggle.textContent=task.status==="done"?"Wieder öffnen":"Erledigt";toggle.onclick=()=>{const a=tasks(),t=a.find(x=>x.id===task.id);if(t)t.status=t.status==="done"?"open":"done";save(STORE.tasks,a);renderTasks();refreshStats()};item.append(toggle);
  const del=document.createElement("button");del.textContent="Löschen";del.onclick=()=>{if(confirm("Aufgabe löschen?")){save(STORE.tasks,tasks().filter(x=>x.id!==task.id));renderTasks();refreshStats()}};item.append(del);list.append(item);
 });
}
function renderMemories(){
 const list=$("memory-list");list.replaceChildren();const all=memories();
 if(!all.length){list.innerHTML='<div class="empty">Dein Gedächtnis ist noch leer. Du kannst Notizen speichern oder NOVA darum bitten.</div>';return}
 all.forEach(entry=>{const item=document.createElement("article");item.className="item";const content=document.createElement("div");content.className="item-text";content.textContent=entry.content;item.append(content);
  const edit=document.createElement("button");edit.textContent="Bearbeiten";edit.onclick=()=>{const value=prompt("Notiz bearbeiten:",entry.content);if(value?.trim()){const a=memories(),m=a.find(x=>x.id===entry.id);if(m)m.content=value.trim();save(STORE.memories,a);renderMemories();refreshStats()}};item.append(edit);
  const del=document.createElement("button");del.textContent="Löschen";del.onclick=()=>{if(confirm("Notiz endgültig löschen?")){save(STORE.memories,memories().filter(x=>x.id!==entry.id));renderMemories();refreshStats()}};item.append(del);list.append(item);
 });
}
function showView(name){
 document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));document.querySelectorAll(".nav").forEach(n=>n.classList.toggle("active",n.dataset.view===name));
 $(name+"-view")?.classList.remove("hidden");$("page-title").textContent=({dashboard:"Dein Kontrollzentrum",assistant:"Mit NOVA sprechen",tasks:"Deine Aufgaben",memory:"Mein Gedächtnis",abilities:"Meine Fähigkeiten"})[name]||"NOVA";
 if(name==="tasks")renderTasks();if(name==="memory")renderMemories();if(name==="abilities")renderCapabilities();
}
function refreshStats(){
 const t=tasks(),m=memories(),msgs=safeRead(STORE.messages);
 $("stat-tasks").textContent=t.filter(x=>x.status!=="done").length;$("stat-memories").textContent=m.length;$("stat-messages").textContent=msgs.length;
 $("stat-engine").textContent=state.model?"LOKAL": "BROWSER";$("engine-detail").textContent=state.model?"On-device KI aktiv":"Ohne Cloud-KI";
 $("system-summary").textContent=state.model?"Das lokale Sprachmodell läuft in deinem Browser. Deine Daten bleiben auf diesem Gerät.":"NOVA läuft lokal im Browser. Chat, Aufgaben und Gedächtnis werden auf diesem Gerät gespeichert.";
}
function renderCapabilities(){
 const list=$("capability-list");list.replaceChildren();
 const caps=[["Lokales Sprachmodell",state.model?"Auf diesem Gerät geladen.":"Optional über die integrierte Browser-KI, falls verfügbar.",state.model?"ready":"configurable"],["Aufgabenverwaltung","Aufgaben erstellen, bearbeiten, abhaken und löschen.","ready"],["Lokales Gedächtnis","Notizen speichern, bearbeiten und in KI-Kontext einbeziehen.","ready"],["Sprachsteuerung","Spracheingabe und Sprachausgabe über Browser-Funktionen.","ready"],["Cloud-Synchronisierung","Nicht enthalten – keine Daten werden an einen Server gesendet.","planned"],["Hintergrund-Aktivierung","Kein dauerhaftes Mikrofon und kein Aktivierungswort im Hintergrund.","planned"]];
 caps.forEach(([title,desc,status])=>{const el=document.createElement("article");el.className="capability";const badge=document.createElement("span");badge.className="module-state "+status;badge.textContent=status==="ready"?"AKTIV":status==="configurable"?"OPTIONAL":"NICHT ENTHALTEN";const h=document.createElement("h3");h.textContent=title;const p=document.createElement("p");p.textContent=desc;el.append(badge,h,p);list.append(el)});
}
async function activateLocalAI(){
 const button=$("enable-ai");button.disabled=true;button.textContent="Prüfe Browser-KI …";
 try{
  if(!("LanguageModel"in window)){throw new Error("Dein Browser stellt keine integrierte lokale KI-Schnittstelle bereit. Nutze einen aktuellen Browser, der die Prompt API unterstützt.");}
  let availability=await LanguageModel.availability();
  if(availability==="unavailable")throw new Error("Auf diesem Gerät ist kein lokales Sprachmodell verfügbar.");
  button.textContent=availability==="downloadable"||availability==="downloading"?"Lokales Modell wird vorbereitet …":"Lokales Modell wird geladen …";
  state.model=await LanguageModel.create({initialPrompts:[{role:"system",content:"Du bist NOVA, ein hilfreicher persönlicher Assistent. Antworte auf Deutsch, klar und freundlich. Nutze den bereitgestellten lokalen Kontext nur wenn relevant. Du kannst Aufgaben und Erinnerungen über die App verwalten; behaupte nicht, Aktionen ausgeführt zu haben, wenn dies nicht geschehen ist."}]});
  state.modelState="ready";$("ai-status").textContent="Lokale KI aktiv";button.textContent="Lokale KI ist aktiv";button.disabled=false;setStatus("Lokale KI aktiv");refreshStats();renderCapabilities();
 }catch(error){state.model=null;state.modelState="unavailable";$("ai-status").textContent=error.message;button.textContent="Lokale KI erneut prüfen";button.disabled=false;refreshStats();}
}
function localCommand(message){
 const m=message.trim();
 let match=m.match(/^(?:erstelle|erstell|lege|füge hinzu|füg hinzu)\s+(?:mir\s+)?(?:eine?\s+)?aufgabe(?:\s*[:：]\s*|\s+)(.+)$/i);
 if(match){makeTask(match[1].trim());return "Erledigt – die Aufgabe wurde lokal gespeichert."}
 match=m.match(/^(?:merke dir|merk dir|speichere(?: dir)?|erinnere dich daran)\s*[:：]?\s*(.+)$/i);
 if(match){makeMemory(match[1].trim());return "Das habe ich in deinem lokalen Gedächtnis gespeichert."}
 if(/^(zeige|zeig).*(aufgabe)|aufgaben.*(offen|liste)/i.test(m)){const open=tasks().filter(x=>x.status!=="done");return open.length?"Deine offenen Aufgaben:\n"+open.map((x,i)=>(i+1)+". "+x.title).join("\n"):"Du hast keine offenen Aufgaben."}
 if(/(was hast du|zeige|zeig).*(gemerkt|gespeichert|gedächtnis)/i.test(m)){const a=memories();return a.length?"Das ist gespeichert:\n"+a.map((x,i)=>(i+1)+". "+x.content).join("\n"):"Dein Gedächtnis ist noch leer."}
 return null;
}
async function generateReply(message){
 const command=localCommand(message);if(command)return command;
 if(state.model){
  const context=memories().slice(0,20).map(x=>"- "+x.content).join("\n")||"Noch keine gespeicherten Erinnerungen.";
  const history=safeRead(STORE.messages).slice(-12).map(x=>({role:x.role==="assistant"?"assistant":"user",content:x.content}));
  const prompt="Relevantes Gedächtnis des Nutzers:\n"+context+"\n\nAntworte auf die aktuelle Nachricht. Wenn der Nutzer eine Aufgabe oder Erinnerung anlegen möchte, erkläre kurz, dass er dafür 'Erstelle eine Aufgabe: …' oder 'Merke dir: …' verwenden kann.\n\nVerlauf:\n"+history.map(x=>x.role.toUpperCase()+": "+x.content).join("\n")+"\nUSER: "+message;
  return await state.model.prompt(prompt);
 }
 if(/\b(hallo|hi|hey|guten morgen|guten tag|guten abend)\b/i.test(message))return "Hallo! Schön, dass du da bist. Was möchtest du heute erledigen?";
 if(/\b(danke|vielen dank)\b/i.test(message))return "Sehr gern! Was kann ich als Nächstes für dich tun?";
 if(/(was kannst du|fähigkeiten|hilfe|help)/i.test(message))return "Ich kann Aufgaben und Erinnerungen lokal verwalten, deinen Verlauf speichern und mit dir per Sprache interagieren. Für freie KI-Antworten kannst du oben versuchen, das lokale Browser-Sprachmodell zu aktivieren.";
 return "Ich kann das gerade noch nicht frei beantworten, weil kein lokales Sprachmodell aktiv ist. Aktiviere oben die lokale KI, sofern dein Browser und Gerät sie unterstützen. Aufgaben und Erinnerungen funktionieren auch ohne KI.";
}
async function sendMessage(raw){
 const message=raw.trim();if(!message||state.busy)return;
 $("message-input").value="";addMessage("user",message);state.busy=true;$("send-btn").disabled=true;
 const typing=document.createElement("div");typing.className="typing";typing.textContent="NOVA denkt nach …";chatLog.append(typing);chatLog.scrollTop=chatLog.scrollHeight;
 try{const answer=await generateReply(message);typing.remove();addMessage("assistant",answer,{speak:true});}
 catch(e){typing.remove();addMessage("assistant","Bei der Antwort ist ein Fehler aufgetreten: "+e.message)}
 finally{state.busy=false;$("send-btn").disabled=false;$("message-input").focus();refreshStats()}
}
$("send-btn").addEventListener("click",()=>sendMessage($("message-input").value));
$("message-input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage($("message-input").value)}});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>{showView("assistant");sendMessage(b.dataset.prompt)}));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
$("clear-chat").addEventListener("click",()=>{if(confirm("Gesprächsverlauf wirklich löschen?")){save(STORE.messages,[]);chatLog.replaceChildren();addMessage("assistant","Der Gesprächsverlauf wurde gelöscht.");refreshStats()}});
$("task-form").addEventListener("submit",e=>{e.preventDefault();const input=$("task-title"),v=input.value.trim();if(v){makeTask(v);input.value=""}});
$("memory-form").addEventListener("submit",e=>{e.preventDefault();const input=$("memory-content"),v=input.value.trim();if(v){makeMemory(v);input.value=""}});
$("enable-ai").addEventListener("click",activateLocalAI);
$("speak-toggle").addEventListener("change",e=>{state.speakReplies=e.target.checked;if(!state.speakReplies)speechSynthesis?.cancel()});
function setupSpeech(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){$("mic-btn").disabled=true;$("voice-state").textContent="Spracheingabe wird von diesem Browser nicht unterstützt";return}
 state.recognition=new SR();state.recognition.lang="de-DE";state.recognition.interimResults=true;state.recognition.continuous=false;
 state.recognition.onstart=()=>{state.listening=true;$("mic-btn").classList.add("listening");$("voice-orb").classList.add("listening");$("voice-state").textContent="Ich höre zu …"};
 state.recognition.onresult=e=>{let text="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)text+=e.results[i][0].transcript;if(text.trim())sendMessage(text.trim().replace(/^hey\s+nova[, ]*/i,""))};
 state.recognition.onerror=e=>$("voice-state").textContent=e.error==="not-allowed"?"Mikrofonzugriff verweigert":"Spracheingabe: "+e.error;
 state.recognition.onend=()=>{state.listening=false;$("mic-btn").classList.remove("listening");$("voice-orb").classList.remove("listening");if(!state.speaking)$("voice-state").textContent="Sprachsystem bereit"};
}
$("mic-btn").addEventListener("click",()=>{if(!state.recognition)return;if(state.listening)state.recognition.stop();else{try{speechSynthesis?.cancel();state.recognition.start()}catch{}}});
function init(){
 const settings=safeRead(STORE.settings,{});state.speakReplies=settings.speakReplies!==false;$("speak-toggle").checked=state.speakReplies;
 setupSpeech();setStatus("Browser-Core aktiv");refreshStats();renderTasks();renderMemories();renderCapabilities();
 const history=safeRead(STORE.messages);if(history.length){chatLog.replaceChildren();history.forEach(x=>addMessage(x.role,x.content,{persist:false}))}
 if(!("LanguageModel"in window))$("ai-status").textContent="Lokale KI-Schnittstelle in diesem Browser nicht verfügbar.";
 else $("ai-status").textContent="Lokale KI kann auf Verfügbarkeit geprüft werden.";
 $("speak-toggle").addEventListener("change",()=>save(STORE.settings,{speakReplies:state.speakReplies}));
}
init();