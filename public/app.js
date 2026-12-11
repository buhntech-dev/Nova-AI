const $ = id => document.getElementById(id);
const state = { recognition: null, listening: false, speaking: false, busy: false };
const chatLog = $("chat-log");
async function api(url, options = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Anfrage fehlgeschlagen");
  return data;
}
function addMessage(role, content, speak = false) {
  const wrap = document.createElement("div"); wrap.className = `message ${role}`;
  const avatar = document.createElement("div"); avatar.className = "message-avatar"; avatar.textContent = role === "assistant" ? "N" : "D";
  const bubble = document.createElement("div"); bubble.className = "bubble";
  const name = document.createElement("b"); name.textContent = role === "assistant" ? "NOVA" : "DU";
  const p = document.createElement("p"); p.textContent = content;
  bubble.append(name,p); wrap.append(avatar,bubble); chatLog.append(wrap); chatLog.scrollTop = chatLog.scrollHeight;
  if (speak) say(content);
}
function say(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text); utterance.lang = "de-DE"; utterance.rate = 1; utterance.pitch = 1;
  const voices = speechSynthesis.getVoices();
  utterance.voice = voices.find(v => v.lang?.toLowerCase().startsWith("de")) || null;
  utterance.onstart = () => { state.speaking = true; $("voice-state").textContent = "NOVA spricht …"; $("voice-orb").classList.add("speaking"); };
  utterance.onend = () => { state.speaking = false; $("voice-state").textContent = "Sprachsystem bereit"; $("voice-orb").classList.remove("speaking"); };
  speechSynthesis.speak(utterance);
}
async function sendMessage(raw) {
  const message = raw.trim(); if (!message || state.busy) return;
  $("message-input").value = ""; addMessage("user",message); state.busy = true; $("send-btn").disabled = true;
  const typing = document.createElement("div"); typing.className = "typing"; typing.textContent = "NOVA denkt nach …"; chatLog.append(typing); chatLog.scrollTop = chatLog.scrollHeight;
  try {
    const data = await api("/api/chat",{method:"POST",body:JSON.stringify({message})});
    typing.remove(); addMessage("assistant",data.answer,true); refreshStats();
    if (data.action === "task_created") loadTasks();
    if (data.action === "memory_saved") loadMemories();
  } catch(e) { typing.remove(); addMessage("assistant",e.message); }
  finally { state.busy = false; $("send-btn").disabled = false; $("message-input").focus(); }
}
$("send-btn").addEventListener("click",()=>sendMessage($("message-input").value));
$("message-input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage($("message-input").value);}});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>{showView("assistant");sendMessage(b.dataset.prompt);}));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
$("clear-chat").addEventListener("click",async()=>{if(!confirm("Gesprächsverlauf wirklich löschen?"))return;await api("/api/messages",{method:"DELETE"});chatLog.innerHTML="";addMessage("assistant","Der Gesprächsverlauf wurde gelöscht.");refreshStats();});

function setupSpeech(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){$("mic-btn").disabled=true;$("voice-state").textContent="Spracheingabe in diesem Browser nicht verfügbar";return;}
  state.recognition=new SR();state.recognition.lang="de-DE";state.recognition.interimResults=true;state.recognition.continuous=false;
  state.recognition.onstart=()=>{state.listening=true;$("mic-btn").classList.add("listening");$("voice-orb").classList.add("listening");$("voice-state").textContent="Ich höre zu …";};
  state.recognition.onresult=e=>{let text="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)text+=e.results[i][0].transcript;if(text.trim()){const cleaned=text.trim().replace(/^hey\s+nova[, ]*/i,"");if(cleaned)sendMessage(cleaned);}};
  state.recognition.onerror=e=>{$("voice-state").textContent=e.error==="not-allowed"?"Mikrofonzugriff verweigert":"Spracherkennung: "+e.error;};
  state.recognition.onend=()=>{state.listening=false;$("mic-btn").classList.remove("listening");$("voice-orb").classList.remove("listening");if(!state.speaking)$("voice-state").textContent="Sprachsystem bereit";};
}
$("mic-btn").addEventListener("click",()=>{if(!state.recognition)return;if(state.listening)state.recognition.stop();else{try{window.speechSynthesis?.cancel();state.recognition.start();}catch{}}});

async function loadTasks(){
  const tasks=await api("/api/tasks");$("task-count").textContent=tasks.filter(t=>t.status!=="done").length;
  const list=$("task-list");list.innerHTML="";
  if(!tasks.length){list.innerHTML='<div class="empty">Noch keine Aufgaben vorhanden. Du kannst sie hier oder im Gespräch mit NOVA anlegen.</div>';return;}
  tasks.forEach(task=>{
    const el=document.createElement("article");el.className="item"+(task.status==="done"?" done":"");
    const title=document.createElement("div");title.className="item-text";title.textContent=task.title;
    const meta=document.createElement("small");meta.textContent=task.status==="done"?"Erledigt":"Offen";title.append(meta);
    if(task.status!=="done"){const done=document.createElement("button");done.textContent="Erledigt";done.onclick=async()=>{await api(`/api/tasks/${task.id}/complete`,{method:"POST",body:JSON.stringify({approved:true})});loadTasks();refreshStats();};el.append(done);}
    const del=document.createElement("button");del.textContent="Löschen";del.onclick=async()=>{if(confirm("Aufgabe löschen?")){await api(`/api/tasks/${task.id}`,{method:"DELETE"});loadTasks();refreshStats();}};
    el.append(title,del);list.append(el);
  });
}
$("task-form").addEventListener("submit",async e=>{e.preventDefault();const title=$("task-title").value.trim();if(!title)return;await api("/api/tasks",{method:"POST",body:JSON.stringify({title})});$("task-title").value="";loadTasks();refreshStats();});
async function loadMemories(){
  const memories=await api("/api/memories");const list=$("memory-list");list.innerHTML="";
  if(!memories.length){list.innerHTML='<div class="empty">Noch keine Erinnerungen. Schreibe NOVA „Merke dir …“ oder speichere hier eine Notiz.</div>';return;}
  memories.forEach(m=>{const el=document.createElement("article");el.className="item";const text=document.createElement("div");text.className="item-text";text.textContent=m.content;const del=document.createElement("button");del.textContent="Löschen";del.onclick=async()=>{if(confirm("Erinnerung endgültig löschen?")){await api(`/api/memories/${m.id}`,{method:"DELETE"});loadMemories();refreshStats();}};el.append(text,del);list.append(el);});
}
$("memory-form").addEventListener("submit",async e=>{e.preventDefault();const content=$("memory-content").value.trim();if(!content)return;await api("/api/memories",{method:"POST",body:JSON.stringify({content})});$("memory-content").value="";loadMemories();refreshStats();});
function showView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));
  document.querySelectorAll(".nav").forEach(n=>n.classList.toggle("active",n.dataset.view===name));
  $(name+"-view").classList.remove("hidden");
  $("page-title").textContent=({dashboard:"Dein Kontrollzentrum",assistant:"Mit NOVA sprechen",tasks:"Deine Aufgaben",memory:"Mein Gedächtnis",abilities:"Meine Fähigkeiten"})[name]||"NOVA";
  if(name==="tasks")loadTasks();if(name==="memory")loadMemories();if(name==="abilities")loadCapabilities();
}
document.querySelectorAll(".nav").forEach(btn=>btn.addEventListener("click",()=>showView(btn.dataset.view)));
async function refreshStats(){
  try{const s=await api("/api/status");$("stat-tasks").textContent=s.stats.tasks;$("stat-memories").textContent=s.stats.memories;$("stat-messages").textContent=s.stats.messages;$("stat-engine").textContent=s.engine==="ollama"?"OLLAMA":s.engine==="api-fallback"?"API":"CORE";$("engine-detail").textContent=s.engine==="ollama"?"Lokales Sprachmodell":s.engine==="api-fallback"?"API-Modell verbunden":"Basisfunktionen aktiv";$("system-summary").textContent=s.engine==="ollama"?"Lokales Modell ist als KI-Engine konfiguriert.":s.engine==="api-fallback"?"KI-API ist konfiguriert; lokales Modell wird zuerst versucht.":"NOVA Core, Gedächtnis und Aufgaben laufen. Für freie KI-Antworten fehlt noch ein Modell.";return s;}catch{return null;}
}
async function loadCapabilities(){
  const s=await api("/api/status");const list=$("capability-list");list.innerHTML="";
  s.capabilities.forEach(c=>{const el=document.createElement("article");el.className="capability";const badge=document.createElement("span");badge.className="module-state "+c.state;badge.textContent=c.state==="ready"?"AKTIV":c.state==="planned"?"GEPLANT":"EINRICHTBAR";const title=document.createElement("h3");title.textContent=c.name;const desc=document.createElement("p");desc.textContent=c.detail;el.append(badge,title,desc);list.append(el);});
}
async function init(){
  setupSpeech();
  try{
    const s=await refreshStats();$("status-dot").classList.add("online");
    $("status-text").textContent=s?.engine==="ollama"?"Lokales Modell bereit":s?.engine==="api-fallback"?"KI verbunden":"NOVA Core aktiv";
    const msgs=await api("/api/messages");if(msgs.length){chatLog.innerHTML="";msgs.forEach(m=>addMessage(m.role,m.content));}
    await loadTasks();await loadCapabilities();
  }catch{$("status-text").textContent="Backend nicht erreichbar";}
}
init();
