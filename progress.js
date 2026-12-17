"use strict";

// Identidades candidatas, no equivalencias automáticas. Nunca transferir un rumano
// al peso muerto convencional, ni una hack a la sentadilla libre.
const candidates = {
  inclinado:["press-inclinado"], plano:["press-plano-barra","press-plano-mancuernas"],
  jalon:["dominadas-jalon","jalon-neutro"], "remo-apoyado":["remo-pecho"],
  laterales:["elevaciones-laterales","elevaciones-laterales-polea"], predicador:["curl-predicador"],
  "triceps-cabeza":["extension-triceps-cabeza"], "extension-triceps":["extension-triceps-polea","jalon-triceps"],
  "curl-tumbado":["curl-femoral-a"], prensa:["prensa","prensa-pies-altos"],
  "extension-cuadriceps":["extension-cuadriceps"], abdominales:["abdominal"],
  gemelos:["gemelo-a","gemelo-b"], bulgara:["sentadilla-bulgara"],
  reverse:["pajaros"], "press-hombro":["press-hombro"], "curl-biceps":["curl-cable"]
};
const metrics = {kg:"Peso (kg)",waist:"Cintura (cm)",arm:"Brazo (cm)",chest:"Pecho (cm)",thigh:"Muslo (cm)"};
const linkKey=l=>JSON.stringify([l.session,l.source,l.equipment]);
const isCandidate=(source,target)=>source===target || target.startsWith("3p1-") &&
  (candidates[target.slice(4)]||[]).includes(source);
const record=v=>v && typeof v==="object" && !Array.isArray(v);
const metricValue=v=>Number.isFinite(v) && v>0 && v<=1000;
function validateTracking(settings) {
  const {loadLinks=[],measurements=[],personalGoal="",recycle=[]}=settings;
  if (!Array.isArray(loadLinks) || !loadLinks.every(l=>record(l) &&
      ["session","source","target","equipment","label"].every(k=>typeof l[k]==="string" && l[k].length<=256)
      && l.label.length<=80 && Insights.identified(l.label) && l.equipment===Insights.variant(l.equipment)) ||
      new Set(loadLinks.map(linkKey)).size!==loadLinks.length) throw Error("Asociaciones de equipo inválidas.");
  if (!Array.isArray(measurements) || !measurements.every(m=>record(m) && Insights.validDay(m.date) &&
      Object.keys(metrics).some(k=>metricValue(m[k])) &&
      Object.entries(m).every(([k,v])=>k==="date" || Object.hasOwn(metrics,k) && metricValue(v))) ||
      new Set(measurements.map(m=>m.date)).size!==measurements.length ||
      typeof personalGoal!=="string" || personalGoal.length>200) throw Error("Medidas u objetivo no válidos.");
  if (!Array.isArray(recycle)) throw Error("Papelera no válida.");
  return recycle;
}
function checkedSettings(changes, redraw) {
  const settings={...state.settings,...changes};
  try { validateTracking(settings); } catch(e) { notify(e.message);return false; }
  if (!storage.save({...state,settings},false,true)) return false;
  state={...state,settings};
  redraw?.();
  return true;
}

const replaceWarning="Se sustituirán sesión, historial, agenda, recuperación, ajustes, papelera, asociaciones y medidas. Antes se guardará el original en Ajustes → Copias previas a importación o borrado. El álbum independiente no cambia.";
function resetCurrent() {
  const clean=defaults();
  if (!storage.save(clean,true,true)) return;
  stopTimerUiOnly();releaseTimerAudio();
  state=clean;editingHistoryId=historyDraft=null;route="settings";render();
  notify("Datos reiniciados. Copia anterior disponible.");
}
function changeArchive(id,restore) {
  const prior=state, recycle=state.settings.recycle||[];
  const item=(restore?recycle:state.history).find(s=>s.id===id);
  if (!item || state.activeSession?.id===id || (restore?state.history:recycle).some(s=>s.id===id)) return;
  const history=state.history.filter(s=>s.id!==id);
  if (restore) {
    const time=s=>Number.isFinite(Date.parse(s.finishedAt))?Date.parse(s.finishedAt):Date.parse(s.startedAt)||0;
    const i=history.findIndex(s=>time(s)<time(item) || time(s)===time(item) && s.id>item.id);
    history.splice(i<0?history.length:i,0,item);
  }
  const settings={...state.settings,recycle:restore?recycle.filter(s=>s.id!==id):[item,...recycle]};
  const describe=c=>c.next.letter+(c.last && settings.optionalSkippedAfter===c.last.id?" (D omitida)":"");
  const change=describe(cycleState())+" → "+describe(cycleState(history));
  showModal(restore?"¿Restaurar entrenamiento?":"¿Mover a la papelera?",item.dayName+
    ". Siguiente en el ciclo: "+change+". La sesión activa no cambia. Puedes deshacerlo desde Historial.",
    [{label:"VOLVER"},{label:restore?"RESTAURAR":"MOVER A PAPELERA",action:()=>{
      if (state!==prior || !storage.save({...state,history,settings},false,true)) return;
      state={...state,history,settings};
      if (editingHistoryId===id) editingHistoryId=historyDraft=null;
      renderHistory();
    }}]);
}
function archivePanel() {
  const bin=state.settings.recycle||[], seen=new Set(), suspects=[];
  for (const s of state.history) {
    if (!s.startedAt || !Insights.count(s)) continue;
    const key=JSON.stringify([s.startedAt,s.dayId,s.exercises.map(e=>[e.id,Insights.done(e).map(t=>[t.variant??e.variant,t.weight,t.reps,t.repsRight])])]);
    if (seen.has(key)) suspects.push(escapeHtml(s.dayName)+" · "+Insights.sessionDate(s));
    seen.add(key);
  }
  return (suspects.length?`<section class="panel">Posibles duplicados · revisa antes de eliminar<p>${suspects.join("<br>")}</p></section>`:"")+
    (bin.length?`<details class="panel archive"><summary>Papelera · ${bin.length}</summary>${bin.map(s=>`<p>${escapeHtml(s.dayName)} · ${Insights.sessionDate(s)}</p><button class="button secondary" data-action="restore-session" data-session="${escapeHtml(s.id)}">Restaurar sesión</button>`).join("")}</details>`:"");
}
function backupStatus() {
  let day;
  try {day=localStorage.getItem("entreno.export.request");} catch {return "";}
  const today=Insights.dateKey(),valid=Insights.validDay(day) && day<=today;
  const due=(!valid||Insights.days(day,today)>=7) && (state.history.length||state.settings.measurements?.length||state.settings.recycle?.length);
  return `<p class="small muted">${due?'<strong class="accent">Copia recomendada · </strong>':""}Última exportación solicitada: ${valid?day:"sin registrar"}. Comprueba que se guardó el archivo. El álbum se exporta aparte.</p>`;
}

// Proyección efímera para referencias. No cambia la fuente ni su identidad en el historial.
function referenceHistory() {
  const links=state.settings.loadLinks;
  if (!links?.length) return state.history;
  const lookup=new Map(links.map(l=>[linkKey(l),l]));
  return state.history.map(s=>{
    const exercises=s.exercises.map(ex=>{
      if (!Insights.done(ex).length) return ex;
      let target;
      const workingSets=ex.workingSets.map(set=>{
        const equipment=Insights.variant(set.variant??ex.variant);
        const l=lookup.get(linkKey({session:s.id,source:ex.id,equipment}));
        if (!set.completed || !l || !isCandidate(ex.id,l.target) ||
            ex.id===l.target && Insights.identified(equipment)) return set;
        target=l.target;
        return {...set,variant:l.label,linked:true};
      });
      if (!target) return ex;
      if (target===ex.id) return {...ex,workingSets};
      // Una variante antigua sin confirmar nunca hereda el equipo de otra.
      return {...ex,id:target,warmupSets:[],workingSets:workingSets.map((set,i)=>
        set===ex.workingSets[i]?{...set,variant:""}:set)};
    });
    return {...s,exercises};
  });
}
function trendText(t) {
  if (!t?.n) return "";
  return `<p class="trend">${t.status} · ${t.n} días a ${kgText(t.weight)}${t.n>1?" · "+(t.delta>0?"+":"")+t.delta+" reps":""}<br>Confianza ${t.confidence} · según días comparables y RIR${t.asymmetry?"<br>Diferencia máxima: "+t.asymmetry+" reps entre piernas. Guía: lado con menos reps.":""}</p>`;
}

function shortcutButtons(ex,index,i) {
  const set=ex.workingSets[i];
  if (set.completed || !("variant" in ex)) return "";
  const step=kgText(Insights.loadStep({...ex,variant:set.variant??ex.variant},state.settings));
  const controls=(field,title,unit)=>`<div class="step-controls">
    <button class="button secondary" type="button" aria-label="Restar ${unit} · ${title}" data-action="step-down" data-input="${field}">−</button>
    <span>${title} · ${unit}</span>
    <button class="button secondary" type="button" aria-label="Sumar ${unit} · ${title}" data-action="step-up" data-input="${field}">+</button></div>`;
  const dual="repsRight" in set;
  const previous=Insights.jointWarning(todayWellness())?null:priorWeight(ex,i);
  return `<div class="fast" data-index="${index}" data-row="${i}">
    ${controls("weight","Peso",step)}
    ${controls("reps",dual?"Izq.":"Reps","1")}
    ${dual?controls("repsRight","Der.","1"):""}
    ${previous!=null?`<button class="button secondary repeat" data-action="repeat-weight" data-kg="${previous}" ${untouched(set)?"":"disabled"}>Repetir ${kgText(previous)}</button>`:""}
    </div>`;
}
function priorWeight(ex,i) {
  if (!Insights.identified(ex.variant)) return null;
  const previous=ex.workingSets.slice(0,i).reverse().find(s=>s.completed && Insights.variant(s.variant??ex.variant)===Insights.variant(ex.variant));
  if (previous) return Insights.row(previous,ex)?.weight;
  return Insights.exposures(referenceHistory(),ex.id,ex.variant).filter(p=>p.date<=Insights.dateKey()).at(-1)?.rows.at(-1)?.weight;
}
function adjustEntry(button) {
  const group=button.closest(".fast"), i=Number(group.dataset.row);
  const active=state.activeSession, ex=active?.exercises[Number(group.dataset.index)], set=ex?.workingSets[i];
  if (!set || active.pausedAt || set.completed || exerciseStatus(ex)==="skipped") return;
  const field=button.dataset.input||"weight";
  const input=group.closest(".set-card").querySelector('[data-field="'+field+'"]');
  if (!input) return;
  let value;
  if (button.dataset.action==="repeat-weight") {
    if (!untouched(set) || Insights.jointWarning(todayWellness())) return;
    value=priorWeight(ex,i);
    if(value!==Number(button.dataset.kg)) {renderSession();return notify("La referencia ha cambiado. Revisa el peso.");}
  } else {
    const isKg=field==="weight", step=isKg?Insights.loadStep({...ex,variant:set.variant??ex.variant},state.settings):1;
    if (input.value==="" && isKg) return notify("Introduce un peso o acepta la propuesta primero.");
    if (!input.value && button.dataset.action==="step-down") return;
    value=!input.value?set.minReps:+(Number(input.value)+(button.dataset.action==="step-up"?step:-step)).toFixed(4);
  }
  if (!Number.isFinite(value)||value<0) return;
  const next=structuredClone(active);
  const target=next.exercises[Number(group.dataset.index)].workingSets[i];
  recordEntry(next,ex,target,input.dataset,String(value));
  if (!storage.save({...state,activeSession:next},false,true)) return;
  state={...state,activeSession:next}; input.value=String(value);
  refreshCoach(input,next.exercises[Number(group.dataset.index)]);
}
function plates(weight,bar) {
  if (!Number.isFinite(weight)||!Number.isFinite(bar)||bar<=0||weight<bar||weight>2000)
    return "Revisa el peso total y el de la barra.";
  let rest=(weight-bar)/2;
  const parts=[];
  for(const kg of [25,20,15,10,5,2.5,1.25]) {
    const n=Math.floor(rest/kg);
    if (n) {parts.push(n+" × "+kgText(kg));rest-=n*kg;}
  }
  return (parts.length?"Por lado: "+parts.join(" + "):"Solo barra")+
    (rest>1e-8?". No exacto: faltan "+kgText(+rest.toFixed(4))+" por lado.":"");
}
function sessionTools(s) {
  const pending=s.exercises.filter(ex=>exerciseStatus(ex)!=="skipped").reduce((n,e)=>n+e.workingSets.filter(t=>!t.completed).length,0);
  const times=state.history.filter(x=>x.dayId===s.dayId && sessionResult(x)==="complete")
    .map(x=>(Date.parse(x.finishedAt)-Date.parse(x.startedAt)-(x.pausedMs||0))/60000)
    .filter(x=>x>0&&x<=360).slice(0,6).sort((a,b)=>a-b);
  const minutes=times.length?times[Math.floor(times.length/2)]:60;
  const remaining=Math.round(minutes*pending/Math.max(1,pending+completedSetCount(s)));
  const end=new Date(Date.now()+remaining*60000).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
  return `<div class="panel pace"><strong>${pending} efectivas pendientes</strong>
    ${pending?`<span>≈ ${remaining} min · fin ${end}</span><small>Según series restantes y ${times.length?"duración habitual de esta sesión":"referencia de 60 min"}</small>`:""}
    <details><summary>Discos por lado</summary>
      <div class="feature-fields"><label>Total kg<input type="number" inputmode="decimal" data-plate min="0"></label>
      <label>Barra kg<input type="number" inputmode="decimal" data-bar value="20"></label></div>
      <output>Discos disponibles: 25 / 20 / 15 / 10 / 5 / 2,5 / 1,25 kg.</output>
    </details></div>`;
}

function linkOptions() {
  const options=[];
  for(const s of state.history) for(const ex of s.exercises) {
    const target=workoutProgram.days.flatMap(d=>d.exercises).find(t=>isCandidate(ex.id,t.id));
    if(!target) continue;
    const groups=new Map();
    for(const set of Insights.done(ex)) {
      const equipment=Insights.variant(set.variant??ex.variant);
      if (ex.id===target.id && Insights.identified(equipment)) continue;
      if (!groups.has(equipment)) groups.set(equipment,[]);
      if (set.weight!=null && String(set.weight).trim()) groups.get(equipment).push(set.weight);
    }
    for (const [equipment,weights] of groups) {
      if(!weights.length) continue;
      const link={session:s.id,source:ex.id,equipment,target:target.id};
      const current=state.settings.loadLinks?.find(l=>linkKey(l)===linkKey(link));
      options.push({link,current,text:Insights.sessionDate(s)+" · "+ex.name+" · "+(equipment||"Sin identificar")+" · "+weights.join("/")+" kg → "+target.name});
    }
  }
  return options;
}
function linkPanel() {
  const options=linkOptions();
  return `<details class="panel mappings"><summary>Recuperar pesos anteriores · ${options.length}</summary>
    <p class="small muted">Selecciona un registro y confirma solo si el ejercicio y el equipo eran los mismos. El original no cambia. Sin RIR o con series distintas, los kilos sirven como referencia.</p>
    ${options.length?`<label>Registro anterior<select data-source>${options.map((o,i)=>opt(String(i),o.text+(o.current?" ✓ "+o.current.label:""),"0")).join("")}</select></label>
    <p data-source-title>${escapeHtml(options[0].text)}</p>
    <label>Equipo exacto actual<input maxlength="80" data-label placeholder="Ej. Barra o Máquina 2" value="${escapeHtml(options[0].current?.label||"")}"></label>
    <button class="button" data-action="link">Confirmar asociación</button>
    <button class="button secondary" data-action="unlink">Desvincular</button>`:"No hay referencias pendientes de identificar."}</details>`;
}
function changeLink(panel,remove) {
  const option=linkOptions()[Number(panel.querySelector("[data-source]").value)];
  if (!option) return;
  const label=panel.querySelector("[data-label]").value.trim();
  if (!remove && !Insights.identified(label)) return notify("Indica el equipo concreto, por ejemplo Máquina 2.");
  const loadLinks=(state.settings.loadLinks||[]).filter(l=>linkKey(l)!==linkKey(option.link));
  if (!remove) loadLinks.push({...option.link,label});
  const prior=state;
  showModal(remove?"¿Desvincular?":"¿Mismo ejercicio y equipo?",option.text+(remove?"":" · "+label)+". Afecta a las referencias, no al historial.",
    [{label:"VOLVER"},{label:"CONFIRMAR",action:()=>{
      if (state!==prior || !checkedSettings({loadLinks})) return;
      uiStats.id=option.link.target;uiStats.variant=Insights.variant(label);
      renderEvolution(); main.querySelector(".mappings").open=true;
      notify(remove?"Asociación eliminada":"Referencia vinculada");
    }}]);
}
function weeklyWeights(rows) {
  const weeks=new Map();
  for(const m of rows) if(m.kg) {
    const week=Insights.monday(m.date),values=weeks.get(week)||[];
    values.push(m.kg);weeks.set(week,values);
  }
  return [...weeks].sort(([a],[b])=>b.localeCompare(a)).map(([date,v])=>({date,value:v.reduce((a,b)=>a+b)/v.length,n:v.length}));
}
function relativeLoad(records) {
  const ratios=[];
  for(const p of records) {
    const m=(state.settings.measurements||[]).filter(m=>m.kg && m.date<=p.date && Insights.days(m.date,p.date)<=7).sort((a,b)=>b.date.localeCompare(a.date))[0];
    const weight=Insights.best(p.rows)?.weight;
    if(m&&weight) ratios.push(p.date+" · "+(weight/m.kg).toFixed(2).replace(".",",")+" × peso corporal ("+kgText(m.kg)+" del "+m.date+")");
  }
  return ratios.length?`<details><summary>Carga relativa · ${ratios.length} registros</summary><p class="small">Máximo anotado / peso corporal de los 7 días previos o del propio día. No estima la fuerza máxima.</p>${ratios.reverse().map(v=>`<p>${v}</p>`).join("")}</details>`:"";
}

function bodyPanel() {
  const rows=[...(state.settings.measurements||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const means=weeklyWeights(rows), today=Insights.dateKey(), current=rows.find(m=>m.date===today);
  return `<details class="panel body-log"><summary>Medidas y objetivos · ${rows.length} días</summary>
    <label>Objetivo personal<input data-goal maxlength="200" value="${escapeHtml(state.settings.personalGoal||"")}"></label>
    <label>Fecha<input type="date" data-measure-day value="${today}" max="${today}"></label>
    <div class="feature-fields">${Object.entries(metrics).map(([k,label])=>`<label>${label}<input type="number" step="any" min="0.01" max="1000" inputmode="decimal" data-metric="${k}" value="${current?.[k]??""}"></label>`).join("")}</div>
    <p class="small muted">Opcional · Si dejas una casilla vacía se conserva el valor anterior del día.</p>
    <button class="button full" data-action="measure">Guardar seguimiento</button>
    <h3>Media de peso por semana</h3>${means.map(m=>`<p>${m.date} · ${fmtN(m.value)} kg · ${m.n} días</p>`).join("")||"Sin pesajes."}
    ${rows.map(m=>`<p><b>${m.date}</b> · ${Object.entries(metrics).filter(([k])=>m[k]).map(([k,label])=>label+": "+fmtN(m[k])).join(" · ")}</p>`).join("")}
  </details>`;
}
function saveBody(panel) {
  const date=panel.querySelector("[data-measure-day]").value;
  if (!Insights.validDay(date)||date>Insights.dateKey()) return notify("Revisa la fecha.");
  const old=state.settings.measurements||[], m={...old.find(r=>r.date===date),date};
  for (const el of panel.querySelectorAll("[data-metric]")) {
    if (!el.reportValidity()) return;
    if (el.value) m[el.dataset.metric]=Number(el.value);
  }
  const personalGoal=panel.querySelector("[data-goal]").value.trim();
  const measurements=Object.keys(m).length>1?[...old.filter(r=>r.date!==date),m]:old;
  if (!checkedSettings({measurements,personalGoal})) return;
  renderEvolution(); main.querySelector(".body-log").open=true;notify("Seguimiento guardado");
}
function trackingChange(el) {
  if (el.matches("[data-measure-day]")) {
    const row=state.settings.measurements?.find(m=>m.date===el.value);
    for(const input of el.closest(".body-log").querySelectorAll("[data-metric]")) input.value=row?.[input.dataset.metric]??"";
  } else if (el.matches("[data-source]")) {
    const box=el.closest(".mappings"),opt=linkOptions()[Number(el.value)];
    box.querySelector("[data-label]").value=opt.current?.label||"";
    box.querySelector("[data-source-title]").textContent=opt.text;
  } else if (el.matches("[data-photo],[data-album]")) void Album.handle(el);
  else return false;
  return true;
}
function trackingAction(btn) {
  const {action,session}=btn.dataset;
  if(action==="restore-session")changeArchive(session,true);
  else if(action==="link"||action==="unlink")changeLink(btn.closest(".mappings"),action==="unlink");
  else if(action==="measure")saveBody(btn.closest(".body-log"));
  else if(action==="export-photos")void Album.handle(btn);
  else if(action==="remove-photo")showModal("¿Eliminar foto?","Se eliminará esta foto del álbum local. No se puede deshacer.",
    [{label:"VOLVER"},{label:"ELIMINAR FOTO",action:()=>Album.handle(btn)}]);
  else if(["step-up","step-down","repeat-weight"].includes(action))adjustEntry(btn);
  else return false;
  return true;
}
document.addEventListener("input",e=>{
  if(!e.target.matches("[data-plate],[data-bar]"))return;
  const panel=e.target.closest(".pace");
  panel.querySelector("output").textContent=plates(panel.querySelector("[data-plate]").valueAsNumber,panel.querySelector("[data-bar]").valueAsNumber);
});

function weeklyReport(history,plans,from,to) {
  const aggregate=Insights.aggregate(history,plans,from,to,to);
  const variants=new Map(), highlights=[];
  for(const s of history) {
    const date=Insights.sessionDate(s);
    if(!date||!s.finishedAt||date<from||date>to)continue;
    for(const ex of s.exercises) for(const t of Insights.done(ex)){
      const label=t.variant??ex.variant;
      if (Insights.identified(label)) variants.set(JSON.stringify([ex.id,Insights.variant(label)]),{ex,label});
    }
  }
  for(const {ex,label} of variants.values()) {
    const all=Insights.exposures(history,ex.id,label).filter(p=>p.date<=to);
    const period=all.filter(p=>p.date>=from);
    if(!period.length)continue;
    const before=Insights.best(all.filter(p=>p.date<from).flatMap(p=>p.rows)), best=Insights.best(period.flatMap(p=>p.rows));
    const record=before && (best.weight>before.weight || best.weight===before.weight && best.reps>before.reps);
    const t=Insights.trend(period.at(-1).ex,all);
    if (!period.at(-1).full && !record) continue;
    const title=record?"Récord · "+kgText(best.weight)+" × "+best.reps:t.status==="Progresando"?"Progreso · +"+t.delta+" reps":
      t.status==="Estable"?"Estable · revisa el objetivo si se repite":t.status==="En descenso"?"Descenso · revisa esfuerzo y recuperación":"";
    if (title) highlights.push(escapeHtml(ex.name)+" · "+escapeHtml(label)+" · "+title);
  }
  return {...aggregate,highlights};
}
function reports() {
  const today=Insights.dateKey(), monday=Insights.monday(today), history=referenceHistory();
  return `<details class="panel report"><summary>Informe semanal</summary>${[0,-7].map(offset=>{
    const from=Insights.plus(monday,offset), to=offset?Insights.plus(monday,-1):today;
    const r=weeklyReport(history,state.plans,from,to);
    const minutes=Math.round(r.minutes.reduce((sum,n)=>sum+n,0));
    return `<h3>${offset?"Semana anterior":"Esta semana"} · ${fmtDay(from)} – ${fmtDay(to)}</h3>
      <p>${r.sessions} entrenos · ${r.sets} series · ${r.minutes.length?minutes+" min registrados":"sin duración"}</p>
      ${r.highlights.map(line=>`<p class="small">${line}</p>`).join("")||"Sin cambios comparables."}`;
  }).join("")}</details>`;
}
