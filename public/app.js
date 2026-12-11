// NOVA AI — GitHub Pages edition (static, browser-only)
const $ = id => document.getElementById(id);
const STORE = { messages:"nova.pages.messages.v1", tasks:"nova.pages.tasks.v1", memories:"nova.pages.memories.v1" };
const state = { recognition:null, listening:false, speaking:false, busy:false };
const chatLog = $("chat-log");
function read(key){try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return []}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
function escapeText(s){return String(s??"")}
function addMessage(role,content,speak=false,save=true){
  const wrap=document.createElement("div");wrap.className="message "+role;
  const avatar=document.createElement("div");avatar.className="message-avatar";avatar.textContent=role==="assistant"?"N":"D";
  const bubble=document.createElement("div");bubble.className="bubble";
  const name=document.createElement("b");name.textContent=role==="assistant"?"NOVA":"DU";
  const p=document.createElement("p");p.textContent=content;bubble.append(name,p);wrap.append(avatar,bubble);chatLog.append(wrap);chatLog.scrollTop=chatLog.scrollHeight;
  if(save){const msgs=read(STORE.messages);msgs.push({role,content:String(content),at:Date.now()});write(STORE.messages,msgs.slice(-100))}
  if(speak)say(content);
}
function say(text){
  if(!("speechSynthesis" in window))return;
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="de-DE";u.rate=1;u.pitch=1;
  u.voice=speechSynthesis.getVoices().find(v=>v.lang?.toLowerCase().startsWith("de"))||null;
  u.onstart=()=>{state.speaking=true;$("voice-state").textContent="NOVA spricht …";$("voice-orb").classList.add("speaking")};
  u.onend=()=>{state.speaking=false;$("voice-state").textContent="Sprachsystem bereit";$("voice-orb").classList.remove("speaking")};
  speechSynthesis.speak(u);
}
function makeTask(title){const tasks=read(STORE.tasks);tasks.unshift({id:crypto.randomUUID?.()||String(Date.now()),title,status:"open",createdAt:Date.now()});write(STORE.tasks,tasks);loadTasks();refreshStats()}
function makeMemory(content){const memories=read(STORE.memories);memories.unshift({id:crypto.randomUUID?.()||String(Date.now()),content,createdAt:Date.now()});write(STORE.memories,memories);loadMemories();refreshStats()}
function respond(input){
  const m=input.trim(), low=m.toLowerCase();
  const taskMatch=m.match(/(?:erstelle|erstell|lege|füg|hinzufügen|hinzufüg)\s+(?:mir\s+)?(?:eine?\s+)?aufgabe(?:\s*[:：]\s*|\s+)(.+)/i);
  const memoryMatch=m.match(/(?:merke dir|merk dir|speichere(?: dir)?|erinnere dich(?: daran)?)\s*[:：]?\s*(.+)/i);
  if(taskMatch){makeTask(taskMatch[1].trim());return "Erledigt. Ich habe die Aufgabe lokal in deinem Browser gespeichert."}
  if(memoryMatch){makeMemory(memoryMatch[1].trim());return "Ich habe diese Information in deinem lokalen NOVA-Gedächtnis gespeichert."}
  if(/(zeige|zeig).*(aufgabe)|aufgaben.*(offen|liste)/i.test(low)){const t=read(STORE.tasks).filter(x=>x.status!=="done");return t.length?"Deine offenen Aufgaben:\n"+t.map((x,i)=>(i+1)+". "+x.title).join("\n"):"Du hast gerade keine offenen Aufgaben."}
  if(/(was hast du|zeige|zeig).*(gemerkt|gespeichert|gedächtnis)/i.test(low)){const a=read(STORE.memories);return a.length?"Das habe ich gespeichert:\n"+a.map((x,i)=>(i+1)+". "+x.content).join("\n"):"Dein Gedächtnis ist noch leer."}
  if(/(was kannst du|fähigkeiten|hilfe|help)/i.test(low))return "Ich kann Aufgaben verwalten, Notizen merken, deinen Gesprächsverlauf lokal speichern und mit der Browser-Sprachausgabe sprechen. Für freie, umfangreiche KI-Antworten ist in dieser reinen GitHub-Pages-Version kein KI-Modell oder externer Dienst eingebunden.";
  if(/(hallo|hi|hey|guten morgen|guten tag|guten abend)/i.test(low))return "Hallo! Schön, dass du da bist. Was möchtest du erledigen?";
  if(/(danke|vielen dank)/i.test(low))return "Gern geschehen! Was kann ich als Nächstes für dich tun?";
  if(/(plan|organisier).*(tag|heute)/i.test(low)){const t=read(STORE.tasks).filter(x=>x.status!=="done");return "Lass uns deinen Tag strukturieren. "+(t.length?"Deine offenen Aufgaben sind:\n"+t.map((x,i)=>(i+1)+". "+x.title).join("\n"):"Du hast noch keine Aufgaben eingetragen.")+" Füge weitere Schritte über „Erstelle eine Aufgabe: …“ hinzu."}
  return "Ich habe deine Nachricht verstanden, aber diese GitHub-only-Version besitzt kein großes Sprachmodell. Ich kann Aufgaben und Erinnerungen verwalten. Probiere zum Beispiel „Erstelle eine Aufgabe: Einkauf erledigen“ oder „Merke dir: …“.";
}
async function sendMessage(raw){
  const message=raw.trim();if(!message||state.busy)return;
  $("message-input").value="";addMessage("user",message);state.busy=true;$("send-btn").disabled=true;
  const typing=document.createElement("div");typing.className="typing";typing.textContent="NOVA verarbeitet …";chatLog.append(typing);chatLog.scrollTop=chatLog.scrollHeight;
  try{const answer=respond(message);typing.remove();addMessage("assistant",answer,true);refreshStats()}
  catch(e){typing.remove();addMessage("assistant","Das hat nicht geklappt: "+e.message)}
  finally{state.busy=false;$("send-btn").disabled=false;$("message-input").focus()}
}
$("send-btn").addEventListener("click",()=>sendMessage($("message-input").value));
$("message-input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage($("message-input").value)}});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>{showView("assistant");sendMessage(b.dataset.prompt)}));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
$("clear-chat").addEventListener("click",()=>{if(!confirm("Gesprächsverlauf wirklich löschen?"))return;write(STORE.messages,[]);chatLog.innerHTML="";addMessage("assistant","Der Gesprächsverlauf wurde gelöscht.");refreshStats()});
function setupSpeech(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){$("mic-btn").disabled=true;$("voice-state").textContent="Spracheingabe in diesem Browser nicht verfügbar";return}
 state.recognition=new SR();state.recognition.lang="de-DE";state.recognition.interimResults=true;state.recognition.continuous=false;
 state.recognition.onstart=()=>{state.listening=true;$("mic-btn").classList.add("listening");$("voice-orb").classList.add("listening");$("voice-state").textContent="Ich höre zu …"};
 state.recognition.onresult=e=>{let text="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)text+=e.results[i][0].transcript;if(text.trim()){const cleaned=text.trim().replace(/^hey\s+nova[, ]*/i,"");if(cleaned)sendMessage(cleaned)}};
 state.recognition.onerror=e=>$("voice-state").textContent=e.error==="not-allowed"?"Mikrofonzugriff verweigert":"Spracheingabe: "+e.error;
 state.recognition.onend=()=>{state.listening=false;$("mic-btn").classList.remove("listening");$("voice-orb").classList.remove("listening");if(!state.speaking)$("voice-state").textContent="Sprachsystem bereit"};
}
$("mic-btn").addEventListener("click",()=>{if(!state.recognition)return;if(state.listening)state.recognition.stop();else{try{speechSynthesis?.cancel();state.recognition.start()}catch{}}});
function loadTasks(){
 const tasks=read(STORE.tasks);$("task-count").textContent=tasks.filter(t=>t.status!=="done").length;const list=$("task-list");list.innerHTML="";
 if(!tasks.length){list.innerHTML='<div class="empty">Noch keine Aufgaben vorhanden. Erstelle hier oder im Chat eine Aufgabe.</div>';return}
 tasks.forEach(task=>{const el=document.createElement("article");el.className="item"+(task.status==="done"?" done":"");const title=document.createElement("div");title.className="item-text";title.textContent=task.title;const meta=document.createElement("small");meta.textContent=task.status==="done"?"Erledigt":"Offen";title.append(meta);if(task.status!=="done"){const done=document.createElement("button");done.textContent="Erledigt";done.onclick=()=>{const all=read(STORE.tasks);const x=all.find(t=>t.id===task.id);if(x)x.status="done";write(STORE.tasks,all);loadTasks();refreshStats()};el.append(done)}const del=document.createElement("button");del.textContent="Löschen";del.onclick=()=>{if(confirm("Aufgabe löschen?")){write(STORE.tasks,read(STORE.tasks).filter(t=>t.id!==task.id));loadTasks();refreshStats()}};el.append(title,del);list.append(el)})
}
$("task-form").addEventListener("submit",e=>{e.preventDefault();const title=$("task-title").value.trim();if(title){makeTask(title);$("task-title").value=""}});
function loadMemories(){
 const memories=read(STORE.memories),list=$("memory-list");list.innerHTML="";
 if(!memories.length){list.innerHTML='<div class="empty">Noch keine Erinnerungen. Schreibe NOVA „Merke dir …“ oder speichere hier eine Notiz.</div>';return}
 memories.forEach(m=>{const el=document.createElement("article");el.className="item";const text=document.createElement("div");text.className="item-text";text.textContent=m.content;const del=document.createElement("button");del.textContent="Löschen";del.onclick=()=>{if(confirm("Erinnerung endgültig löschen?")){write(STORE.memories,read(STORE.memories).filter(x=>x.id!==m.id));loadMemories();refreshStats()}};el.append(text,del);list.append(el)})
}
$("memory-form").addEventListener("submit",e=>{e.preventDefault();const content=$("memory-content").value.trim();if(content){makeMemory(content);$("memory-content").value=""}});
function showView(name){
 document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));document.querySelectorAll(".nav").forEach(n=>n.classList.toggle("active",n.dataset.view===name));$(name+"-view").classList.remove("hidden");
 $("page-title").textContent=({dashboard:"Dein Kontrollzentrum",assistant:"Mit NOVA sprechen",tasks:"Deine Aufgaben",memory:"Mein Gedächtnis",abilities:"Meine Fähigkeiten"})[name]||"NOVA";
 if(name==="tasks")loadTasks();if(name==="memory")loadMemories();if(name==="abilities")loadCapabilities();
}
document.querySelectorAll(".nav").forEach(btn=>btn.addEventListener("click",()=>showView(btn.dataset.view)));
function refreshStats(){
 const tasks=read(STORE.tasks),memories=read(STORE.memories),messages=read(STORE.messages);
 $("stat-tasks").textContent=tasks.filter(t=>t.status!=="done").length;$("stat-memories").textContent=memories.length;$("stat-messages").textContent=messages.length;$("stat-engine").textContent="CORE";$("engine-detail").textContent="Browser-Core · ohne Cloud-KI";$("system-summary").textContent="NOVA läuft direkt in deinem Browser. Aufgaben, Notizen und Chat werden lokal gespeichert.";return {stats:{tasks:tasks.length,memories:memories.length,messages:messages.length},capabilities:[]};
}
function loadCapabilities(){
 const list=$("capability-list");list.innerHTML="";
 const caps=[["Chat und Befehle","Einfache lokale Antworten und erkannte NOVA-Befehle.","ready"],["Aufgabenverwaltung","Aufgaben erstellen, abhaken und löschen.","ready"],["Lokales Gedächtnis","Notizen werden in diesem Browser gespeichert.","ready"],["Sprachsteuerung","Spracheingabe und Sprachausgabe, abhängig vom Browser.","ready"],["Großes Sprachmodell","In der GitHub-only-Version nicht enthalten.","planned"],["Hintergrund-Aktivierung","Mikrofon läuft nicht dauerhaft im Hintergrund.","planned"],["Synchronisierung zwischen Geräten","Keine zentrale Datenbank oder Cloud-Synchronisierung.","planned"]];
 caps.forEach(c=>{const el=document.createElement("article");el.className="capability";const badge=document.createElement("span");badge.className="module-state "+c[2];badge.textContent=c[2]==="ready"?"AKTIV":"NICHT ENTHALTEN";const title=document.createElement("h3");title.textContent=c[0];const desc=document.createElement("p");desc.textContent=c[1];el.append(badge,title,desc);list.append(el)});
}
function init(){
 setupSpeech();$("status-dot").classList.add("online");$("status-text").textContent="Browser-Core aktiv";refreshStats();
 const msgs=read(STORE.messages);if(msgs.length){chatLog.innerHTML="";msgs.forEach(m=>addMessage(m.role,m.content,false,false))}
 loadTasks();loadCapabilities();
}
init();
