"use strict";

const uiPlan = {date:Insights.dateKey(), view:"month"};
const uiStats = {weeks:"4",id:"",variant:"",metric:"weight",bucket:"weeks"};
const todayWellness = (date=Insights.dateKey()) => state.wellness.find(w=>w.date===date);
const fmtN = n => new Intl.NumberFormat("es-ES",{maximumFractionDigits:1}).format(n);
const kgText = n => String(n).replace(".",",")+" kg";
const fmtDay = (key,opts={day:"numeric",month:"short"}) => new Intl.DateTimeFormat("es-ES",{...opts,timeZone:"UTC"}).format(new Date(key+"T12:00:00Z"));
const opt = (val,label,selected) => `<option value="${escapeHtml(val)}" ${val===selected?"selected":""}>${escapeHtml(label)}</option>`;
const dayLabel = id => {const d=dayById(id);return d ? d.letter+" · "+d.name+(d.optional?" (opcional)":"") : "Descanso";};
function replaceFeatureState(next) {
  if (!storage.save(next)) return false;
  state=next;
  return true;
}
const wellLabels={energy:"Energía",fatigue:"Fatiga muscular",soreness:"Agujetas",pain:"Molestias",left:"Pierna izquierda",sleep:"Sueño",stress:"Estrés",motivation:"Motivación",available:"Tiempo (min)"};
function wellnessForm() {
  const date=Insights.dateKey(), w=todayWellness(date) || {};
  return `<details class="panel compact"><summary>Recuperación de hoy <small>${w.date?"Registrada · editar":"Opcional · registrar"}</small></summary>
    <div class="feature-fields">${Object.entries(Insights.fields).map(([k,options])=>`<label>${wellLabels[k]}<select data-well="${k}">${opt("","Sin registrar",w[k]||"")}${options.map(v=>opt(v,v,w[k])).join("")}</select></label>`).join("")}</div>
    <label>Observaciones breves<textarea maxlength="300" data-well="note">${escapeHtml(w.note||"")}</textarea></label>
    <button class="button secondary full" data-action="well-save" data-date="${date}">Guardar recuperación</button>
    <p class="small muted">Puedes dejar cualquier campo en blanco. Este registro orienta el esfuerzo; no es un diagnóstico.</p></details>`;
}
function recentEquipment(id) {
  const found=new Map();
  for (const s of referenceHistory(id)) {
    if (!s.finishedAt) continue;
    for (const ex of s.exercises) {
      if (ex.id!==id) continue;
      for (const set of Insights.done(ex).reverse()) {
        if (Mentor.limited(set)) continue;
        const label=String(set.variant??ex.variant??"").trim(), key=Insights.variant(label);
        const date=Insights.dateKey(set.completedAt)||Insights.sessionDate(s);
        if (!Insights.identified(label)||!offeredEquipment(id,label)||label.length>80||!date||date>Insights.dateKey()) continue;
        if (!found.has(key)) found.set(key,{label,dates:new Set(),latest:""});
        const item=found.get(key);item.dates.add(date);
        if(date>=item.latest){item.latest=date;item.label=label;}
      }
    }
  }
  return [...found.values()].sort((a,b)=>b.dates.size-a.dates.size||b.latest.localeCompare(a.latest)).slice(0,3).map(x=>x.label);
}
function quickEquipment(ex,index,template) {
  if (Insights.identified(ex.variant) || !template || ex.status==="completed") return "";
  const labels=recentEquipment(ex.id);
  for (const [k,p] of Object.entries(state.settings.gear||{})) {
    if (k.startsWith(ex.id+"|") && offeredEquipment(ex.id,p.label) &&
        !labels.some(l=>Insights.variant(l)===Insights.variant(p.label))) labels.push(p.label);
  }
  if(ex.id==="3p1-plano") {
    // Máquina sin número abre las opciones para identificarla; no mezcla su historial.
    for (const label of ["Máquina","Mancuernas"]) if (!labels.some(item=>Insights.variant(item)===Insights.variant(label))) labels.push(label);
    return `<div class="equipment-shortcuts"><span>Press plano · máquina o mancuernas</span>${labels.map(label=>
      `<button type="button" class="button secondary" data-action="pick-equipment" data-exercise="${index}" data-equipment="${escapeHtml(label)}">${escapeHtml(label)}</button>`).join("")}</div>`;
  }
  for (const label of template.variants||[]) {
    if (Insights.identified(label) && !labels.some(item=>Insights.variant(item)===Insights.variant(label))) labels.push(label);
  }
  if (!labels.length) return "";
  return `<div class="equipment-shortcuts"><span>¿Qué equipo usas hoy? ${recentEquipment(ex.id).length?"Primero, tu equipo habitual.":""}</span>${labels.slice(0,3).map(label=>
    `<button type="button" class="button secondary" data-action="pick-equipment" data-exercise="${index}" data-equipment="${escapeHtml(label)}">${escapeHtml(label)}</button>`).join("")}</div>`;
}
function previewFor(ex,day) {
  const label=ex.variants?.length===1?ex.variants[0]:recentEquipment(ex.id)[0];
  if (!label) return null;
  const plan=progression({...ex,workingSets:prescribedSets(ex),variant:label,group:ex.group||day.group});
  const target=plan.targets?.[0];
  if (!target) return null;
  return {label,plan,goal:kgText(target.weight)+" × "+target.reps};
}
function dayPreview(ex,day) {
  if (state.activeSession) return "";
  const preview=previewFor(ex,day);
  if (!preview) return uncertainPanel(ex.id);
  return `<p class="day-goal"><b>S1 · ${preview.goal}</b> si usas ${escapeHtml(preview.label)}<br>${escapeHtml(preview.plan.text)}</p>${uncertainPanel(ex.id)}`;
}
function homeInsights(next) {
  const today=Insights.dateKey(), from=Insights.plus(today,-6);
  const recent=Insights.aggregate(state.history,[],from,today,today);
  const last=state.history.find(s=>s.finishedAt && Insights.count(s)>0);
  const upcoming=state.plans.filter(p=>p.date>=today && !Insights.planMatch(p,state.history)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,2);
  const w=todayWellness(today);
  const refs=[];
  if (!state.activeSession) for (const ex of next.exercises) {
    const preview=previewFor(ex,next);
    if (preview) refs.push(`<li><b>${escapeHtml(ex.name)} · ${preview.goal}</b><br>${escapeHtml(preview.label)} · ${escapeHtml(preview.plan.text)}</li>`);
  }
  return `<section class="panel overview"><p class="eyebrow">DE UN VISTAZO</p><h2>Tu semana</h2>
    <p><strong>${recent.sessions} entrenos · ${recent.sets} series efectivas</strong><br><small class="muted">Últimos 7 días · ${last?"Último: "+escapeHtml(last.dayName)+" ("+escapeHtml(Insights.sessionDate(last))+")":"Todavía no hay entrenamientos con efectivas."}</small></p>
    <p class="small"><strong>Agenda:</strong> ${upcoming.map(p=>fmtDay(p.date)+" · "+dayLabel(p.dayId)).join(" / ")||"Sin próximas fechas."}</p>
    <p class="small"><strong>Recuperación:</strong> ${Insights.caution(w,next.exercises.some(ex=>(ex.group||next.group)==="lower"))||(w?"Registro disponible; ajusta el esfuerzo a tus sensaciones.":"Sin registro de hoy.")}</p>
    ${state.activeSession?"":`<details><summary>Objetivos para ${next.letter} · ${refs.length}</summary>${refs.length?`<p class="small">Primera serie si repites el equipo indicado.</p><ul class="goal-list">${refs.join("")}</ul>`:'<p class="small">Por ahora no hay objetivos de carga. Elige el equipo y registra tus efectivas para recibir propuestas.</p>'}</details>`}</section>`;
}
const untouched = set => !set.completed && ["weight","reps","repsRight","actualRir"].every(k=>set[k]==null || set[k]==="");
function personalNote({personal:p,jump}) {
  if (!p && !jump) return "";
  const pace=p && (p.pace===0?"ritmo estable":"cambio medio: "+(p.pace>0?"+":"")+fmtN(p.pace)+" reps por sesión");
  return `<div class="personal small">
    ${p?`<b>Tu patrón · ${p.n} días a ${kgText(p.weight)}</b><br>${p.typical.join(" / ")} reps habituales · ${pace}`:""}
    ${jump?`<p>Salto a ${kgText(jump.weight)}: ${jump.met} de ${jump.tried} intentos con reps y RIR suficientes.</p>`:""}
  </div>`;
}
function suggestionCard(ex,index) {
  const s=progression(ex);
  const i=ex.workingSets.findIndex(set=>!set.completed);
  const set=ex.workingSets[i], goal=s.targets?.[i];
  const guided=state.activeSession?.guided && index===state.activeSession.currentExercise && !!goal;
  const key=ex.id+"|"+Insights.variant(ex.variant);
  const label={raise:"Valora subir",reps:"Suma una repetición",reduce:"Valora bajar",live:"Según tu última serie",hold:"Mantén la carga",none:"Falta una referencia"};
  const title=goal?label[s.kind]:"Orientación";
  const equipment=!Insights.identified(ex.variant) && ex.workingSets.every(untouched)?recentEquipment(ex.id)[0]:null;
  const conditional=equipment?progression({...ex,variant:equipment},Date.now(),true):null;
  const action=!goal?"":untouched(set)
    ? `<button class="button full" data-action="accept-load" data-weight="${goal.weight}" data-exercise="${index}" data-set="${i}" data-equipment="${escapeHtml(ex.variant)}">Usar ${kgText(goal.weight)} en S${i+1}</button>`
    : `<button class="button full secondary" disabled>S${i+1} en edición</button>`;
  const trend=s.delta==null?"":` · ${s.delta>0?"+":""}${s.delta} reps totales a igual carga`;
  const targets=goal?s.targets.map((t,j)=>ex.workingSets[j].completed || guided && i!==j?"":`<span class="goal-set ${i===j?"next":""}">S${j+1} · ${kgText(t.weight)} × ${t.reps}</span>`).join(""):"";
  const completed=Insights.done(ex);
  const previous=goal && latestExercise(ex,true);
  const line=series=>series.map(t=>t.completed?kgText(t.weight)+" × "+repText(t):"–").join("  /  ");
  const assessment=Adaptive.confidence(ex,s);
  return `<div class="progress-note coach ${goal && s.kind!=="reduce"?"available":""}" data-criteria="${s.kind}" data-position="${i}" data-proposal="${Mentor.goalData(ex,i,s,assessment.level)}">
    <div class="coach-head" ${guided?"data-focus98":""}><strong>${title}</strong><small>Serie ${i+1}/${ex.workingSets.length} · ${formatTime(ex.restSeconds)}</small></div>
    ${guided && i>0?Live.previous(ex,i-1):""}
    ${goal?`<div class="goal-sets">${targets}</div><small>Objetivo · ${"repsRight" in set?"por pierna · ":""}RIR ${escapeHtml(set.targetRir)} · ${escapeHtml(ex.variant)}</small>`:""}
    ${guided?"":`<p class="advice-text">${escapeHtml(s.text)}</p>`}
    ${Adaptive.briefing(ex,s,index,guided,assessment)}
    ${Companion.brief(ex,index)}${Personal.reminder(ex)}${Follow.live(ex)}
    ${conditional?.targets?.[i] && untouched(set)?`<p class="small"><b>Si repites ${escapeHtml(equipment)}:</b> ${kgText(conditional.targets[i].weight)} × ${conditional.targets[i].reps}. Confirma el equipo de hoy arriba.</p>`:""}
    ${goal?action:""}
    ${guided?`<details class="quick-why"><summary>¿Por qué esta propuesta?</summary><p>${escapeHtml(s.text)}</p>`:""}
    ${goal?"<small>Solo se copia el peso en una serie vacía.</small>":""}
    ${previous && !Insights.done(previous).some(Mentor.limited)?`<small>Anterior · ${escapeHtml(line(previous.workingSets))}</small>`:""}
    ${completed.length?`<small>Hoy · ${escapeHtml(line(ex.workingSets))}</small>`:""}
    ${s.personal||s.jump||s.trend?.n||s.ago!=null?`<details class="coach-why"><summary>Tu evolución y referencias</summary>${personalNote(s)}${trendText(s.trend)}
      ${s.ago!=null?`<small>Referencia: hace ${s.ago} días${trend}</small>`:""}</details>`:""}
    ${ex.id.startsWith("3p1-") && Insights.identified(ex.variant)?`<details class="coach-step"><summary>Salto de carga · ${kgText(Insights.loadStep(ex,state.settings))}</summary><label>Salto disponible (kg)<input type="number" step="0.05" min="0.05" max="50" data-step value="${escapeHtml(state.settings.variantSteps?.[key]??"")}" placeholder="Predeterminado"></label>${Equipment.stepHint(ex)}<button class="button secondary" data-action="save-step" data-exercise="${index}">Guardar incremento</button></details>`:""}${guided?"</details>":""}</div>`;
}
function refreshCoach(control,ex) {
  const repeat=control.closest?.(".set-card")?.querySelector(".repeat");
  if (repeat) repeat.disabled=!untouched(ex.workingSets[Number(control.dataset.set)]);
  const set=ex.workingSets[Number(control.dataset.set)];
  // Corregir una efectiva ya confirmada puede cambiar también las cargas restantes.
  if (set.completed) {
    Debrief.refreshLive();
    for (const card of main.querySelectorAll(".exercise-card")) {
      const index=Number(card.dataset.exercise);
      if (index!==Number(control.dataset.exercise)) replaceCoach(card.querySelector(".coach"),state.activeSession.exercises[index],index);
    }
  }
  const panel=control.closest?.(".exercise-card")?.querySelector(".coach");
  if (!panel) return;
  const button=panel.querySelector('[data-action="accept-load"]');
  if (!set.completed && Number(button?.dataset.set)!==Number(control.dataset.set) && !untouched(set)) return;
  replaceCoach(panel,ex,Number(control.dataset.exercise));
}
function replaceCoach(panel,ex,index) {
  if (!panel) return;
  // Solo cambia la recomendación. Conserva el foco y el ajuste de salto en edición.
  const options=panel.querySelector(".coach-step");
  const next=document.createElement("template");
  next.innerHTML=suggestionCard(ex,index);
  const coach=next.content.firstElementChild;
  if (options) coach.querySelector(".coach-step")?.replaceWith(options);
  if (panel.querySelector(".coach-why")?.open) coach.querySelector(".coach-why")?.setAttribute("open","");
  if (panel.querySelector(".quick-why")?.open) coach.querySelector(".quick-why")?.setAttribute("open","");
  panel.replaceWith(coach);
}
function calendarDay(key,byDate,plans) {
  const sessions=byDate.get(key)||[], p=plans.get(key);
  const complete=sessions.some(s=>sessionResult(s)==="complete"), partial=sessions.some(s=>sessionResult(s)==="partial");
  const marks=[complete&&["ok","✓","Completa"],partial&&["partial","◐","Parcial"],p&&[p.dayId==="rest"?"rest":"plan",p.dayId==="rest"?"–":dayById(p.dayId).letter,dayLabel(p.dayId)]].filter(Boolean);
  return `<button class="cal-day ${key===uiPlan.date?"selected":""}" aria-pressed="${key===uiPlan.date}" aria-label="${key} · ${marks.map(m=>m[2]).join(", ")||"Sin registro"}" data-action="pick-date" data-date="${key}"><b>${Number(key.slice(-2))}</b><span>${marks.map(([cls,badge])=>`<i class="${cls}">${badge}</i>`).join("")}</span></button>`;
}
function forecastFor(date,except) {
  return Insights.forecast(cycleState().next.id,state.plans.filter(p=>p.id!==except),state.history,date,Insights.dateKey());
}
function agendaAdvice(p) {
  if (!dayById(p.dayId)) return "";
  const hits=Insights.conflicts(p,state.plans,state.history);
  const expected=forecastFor(p.date,p.id);
  return [!expected.includes(p.dayId)?"Esta fecha no sigue la secuencia prevista. El orden real solo avanza al finalizar un entrenamiento.":"",
    hits.length?"Posible solapamiento con "+hits.join("; ")+". Son fechas sin hora: orienta la separación hacia 48–72 h según tu recuperación.":""].filter(Boolean).map(s=>`<p class="pre-session-note recovery-note">${escapeHtml(s)}</p>`).join("");
}
function weekPanel(today) {
  const {intro}=recoveryPlan({exercises:[]});
  const dates=Array.from({length:7},(_,i)=>Insights.plus(today,i));
  const choices=dates.map(date=>{
    const plan=state.plans.find(p=>p.date===date);
    const trained=state.history.some(s=>s.finishedAt && Insights.sessionDate(s)===date);
    const label=fmtDay(date,{weekday:"short",day:"numeric",month:"short"});
    return `<label class="slot"><span>${label}</span>${trained||plan
      ?`<small>${trained?"Entreno registrado":dayLabel(plan.dayId)}</small>`
      :`<select data-slot="${date}"><option value="0">No disponible</option>${WeekPlan.options.map(n=>opt(n,n===360?"Sin límite":n+" min",0)).join("")}</select>`}</label>`;
  }).join("");
  return `<details class="panel compact smart-week" data-week="${today}"><summary>Organizar mis próximos 7 días<small>Según tu tiempo, tu ciclo y los descansos</small></summary>
    ${state.activeSession?'<p class="small">Termina o cancela la sesión abierta para calcular la semana con el ciclo actualizado.</p>':`
    <p class="small">Elige cuándo puedes entrenar. Los planes guardados se respetan. Si faltas un día, vuelve a calcular con las fechas libres.</p>
    ${WeekPlan.controls()}${choices}
    ${intro?'<p class="small muted">Primeras cuatro semanas: solo se proponen A, B y C. D sigue disponible manualmente.</p>':
      '<label class="allow-d"><input type="checkbox" data-optional> Incluir D si hay margen</label>'}
    <button class="button full secondary" data-action="preview-week">Proponer semana</button>
    <div data-preview aria-live="polite"></div>`}</details>`;
}
function handleWeek(button,today) {
  const panel=button.closest("[data-week]");
  if (!panel || state.activeSession || panel.dataset.week!==today) {
    renderCalendar();notify("La situación ha cambiado. Revisa las fechas.");return;
  }
  const slots=Object.fromEntries([...panel.querySelectorAll("[data-slot]")].map(s=>[s.dataset.slot,Number(s.value)]));
  const out=panel.querySelector("[data-preview]");
  const optional=!!panel.querySelector("[data-optional]")?.checked;
  const {added,reasons,note}=WeekPlan.propose(panel,today,slots,optional);
  const signature=JSON.stringify({added,note});
  if (button.dataset.action==="add-week" && added.length && out.dataset.signature===signature) {
    const plans=added.map(({date,dayId})=>({id:uid(),date,dayId}));
    if (replaceFeatureState({...state,plans:[...state.plans,...plans]})) {
      uiPlan.date=plans[0].date;renderCalendar();notify("Agenda actualizada. El ciclo y el historial no cambian.");
    }
    return;
  }
  out.dataset.signature=signature;
  out.innerHTML=added.length?`<h3>Tu propuesta</h3>${added.map(p=>`<div class="week-pick"><span>${fmtDay(p.date,{weekday:"short",day:"numeric",month:"short"})} · ${p.short?"Hueco corto: "+slots[p.date]+" min":"≈"+p.minutes+" min"+(p.estimated?"*":"")}</span><b>${dayLabel(p.dayId)}</b>
    ${p.short?`<small>${escapeHtml(p.short)} La agenda guarda solo la fecha y la sesión, sin recortar la plantilla.</small>`:""}
    ${p.close?'<small>Dos fechas de diferencia con trabajo coincidente. Revisa las horas.</small>':""}</div>`).join("")}
    <p class="small muted">${added.some(p=>p.estimated)?"* 60 min sin duración histórica. ":""}Fechas sin hora: comprueba que tienes unas 48–72 h entre estímulos coincidentes. D es opcional.</p>
    <button class="button full" data-action="add-week">Añadir a mi agenda (${added.length})</button>`
    :`<p class="small">${Object.values(slots).some(Boolean)?"No hay hueco para la siguiente sesión. Revisa "+(reasons.join(", ")||"los planes existentes")+". Puedes planificar manualmente.":"Elige al menos un día disponible."}</p>`;
  if (note) out.insertAdjacentHTML("afterbegin",`<p class="small">${escapeHtml(note)}</p>`);
}
function renderCalendar() {
  setHeader("AGENDA","PLAN FLEXIBLE");
  const key=uiPlan.date,today=Insights.dateKey(),monthly=uiPlan.view==="month";
  const first=monthly?key.slice(0,7)+"-01":Insights.monday(key);
  const start=Insights.monday(first);
  const size=monthly?Math.ceil(Insights.days(start,Insights.month(key,1))/7)*7:7;
  const byDate=new Map(), plans=new Map(state.plans.map(p=>[p.date,p]));
  for (const s of state.history) {
    if (!s.finishedAt) continue;
    const date=Insights.sessionDate(s); if (!date) continue;
    if (!byDate.has(date)) byDate.set(date,[]); byDate.get(date).push(s);
  }
  const entries=byDate.get(key)||[], p=plans.get(key), matched=p && Insights.planMatch(p,state.history);
  const modeled=forecastFor(key,p?.id), proposed=p || {id:"preview",date:key,dayId:modeled[0]};
  const editor=!matched && (p || key>=today && !entries.length);
  main.innerHTML=`<section class="panel"><p class="eyebrow">EUROPE/MADRID</p><div class="row"><h2>${monthly?fmtDay(key,{month:"long",year:"numeric"}):fmtDay(start)+" – "+fmtDay(Insights.plus(start,6),{day:"numeric",month:"short",year:"numeric"})}</h2>
    <select aria-label="Vista de agenda" data-feature="cal-view">${opt("month","Mes",uiPlan.view)+opt("week","Semana",uiPlan.view)}</select></div>
    <div class="period-nav"><button data-action="cal-prev" aria-label="Periodo anterior">←</button><button data-action="cal-today">Hoy</button><button data-action="cal-next" aria-label="Periodo siguiente">→</button></div>
    <div class="cal-grid">${["L","M","X","J","V","S","D"].map(d=>"<small>"+d+"</small>").join("")}${Array.from({length:size},(_,i)=>calendarDay(Insights.plus(start,i),byDate,plans)).join("")}</div>
    <p class="small muted">✓ Completa · ◐ Parcial · A/B/C/D Plan · – Descanso. Sin marca: sin registro.</p></section>
    ${weekPanel(today)}
    <section class="panel"><p class="eyebrow">DÍA SELECCIONADO</p><h2>${fmtDay(key,{weekday:"long",day:"numeric",month:"long"})}</h2>
    ${entries.map(s=>`<p><strong>${escapeHtml(s.dayName)}</strong> · ${sessionResult(s)==="complete"?"Completa":"Parcial"}<br><small>${Insights.count(s)} series efectivas · ${escapeHtml(formatDate(s.startedAt))}</small></p>`).join("")||'<p class="muted small">Ninguna sesión registrada en esta fecha.</p>'}
    ${p?`<p><strong>Plan:</strong> ${dayLabel(p.dayId)}${matched?" · realizada":""}</p>`:""}
    ${editor?`<div class="feature-fields"><label>Plan de entrenamiento<select data-agenda-kind>${[...workoutProgram.days.map(d=>d.id),"rest"].map(id=>opt(id,dayLabel(id),proposed.dayId)).join("")}</select></label>
    <label>Fecha prevista<input type="date" min="${today}" value="${key}" data-agenda-date></label></div>
    <div data-agenda-advice>${agendaAdvice(proposed)}</div>
    <button class="button full" data-action="save-plan">${p?"Guardar cambios del plan":"Planificar"}</button>
    ${p?'<button class="button ghost full" data-action="remove-plan">Eliminar solo el plan</button>':""}`:""}
    </section><button class="button secondary full" data-action="export-ics">Exportar próximos entrenamientos (.ics)</button>`;
}

function plot(points,label,unit) {
  const valid=points.filter(p=>Number.isFinite(p.value));
  if (!valid.length) return '<p class="muted small">Aún no hay valores comparables para esta gráfica.</p>';
  const lo=valid.reduce((v,p)=>Math.min(v,p.value),Infinity), hi=valid.reduce((v,p)=>Math.max(v,p.value),-Infinity);
  const n=valid.length, first=valid[0].date, last=valid.at(-1).date, span=Insights.days(first,last);
  const x=p=>span?10+280*Insights.days(first,p.date)/span:150, y=p=>hi===lo?40:73-(p.value-lo)*62/(hi-lo);
  // Los puntos son observaciones. No se interpolan registros inexistentes.
  return `<figure class="trend"><figcaption>${escapeHtml(label)} · ${escapeHtml(unit)}</figcaption>
    <svg viewBox="0 0 300 84" role="img" aria-label="${escapeHtml(label)}: ${n} registros, de ${fmtN(lo)} a ${fmtN(hi)} ${escapeHtml(unit)}"><path d="M8 12H292 M8 42H292 M8 73H292" fill="none" stroke="var(--border)"/>
      ${valid.map(p=>`<circle cx="${x(p).toFixed(2)}" cy="${y(p).toFixed(2)}" r="3.5"><title>${p.date} · ${fmtN(p.value)} ${escapeHtml(unit)}</title></circle>`).join("")}</svg>
    <div class="row small muted"><span>${first}</span><span>${fmtN(lo)}–${fmtN(hi)} ${escapeHtml(unit)}</span><span>${last}</span></div></figure>`;
}
const metricNames={weight:"Carga máxima registrada",reps:"Reps a carga fija",volume:"Volumen comparable",estimate:"1RM estimada"};
const rowText=r=>fmtN(r.weight)+" kg × "+(r.right===null?r.reps:r.left+" izq. / "+r.right+" der.");
function replayPanel(id,equipment,from,to) {
  if (!Insights.identified(equipment) || !id.startsWith("3p1-") || !offeredEquipment(id,equipment)) return "";
  const history=referenceHistory(id,true);
  const seen=new Set(), reports=[];
  for (const day of workoutProgram.days) {
    const template=day.exercises.find(ex=>ex.id===id);
    if (!template) continue;
    const prescriptions=[template.workingSets];
    if (template.thirdSet) prescriptions.push([...template.workingSets,template.workingSets[1]]);
    for (const sets of prescriptions) {
      const signature=JSON.stringify(sets);
      if (seen.has(signature)) continue;
      seen.add(signature);
      const ex={...template,workingSets:sets,group:template.group||day.group,variant:equipment};
      const trials=Insights.replay(ex,history,from,to);
      if (!trials.length) continue;
      const total=key=>trials.filter(t=>t[key]).length;
      const n=total("sameWeight");
      reports.push(`<div class="personal small"><b>${sets.length} series · ${trials.length} simulaciones</b>
        <p>La propuesta cambió en ${total("changed")}. Coincidencia de peso con lo registrado: anterior ${total("baseWeight")}/${trials.length} · personal ${total("planWeight")}/${trials.length}.</p>
        ${n?`Objetivos alcanzados con el mismo peso y RIR suficiente: anterior ${total("baseMet")}/${n} · personal ${total("planMet")}/${n}.`:"Sin cargas comunes para comparar los objetivos."}</div>`);
    }
  }
  return `<details class="replay"><summary>¿Cómo encajan los objetivos en tu historial?</summary>
    ${reports.join("")||'<p class="small">Aún faltan días comparables con equipo, series completas y RIR.</p>'}
    <p class="small muted">Simulación, no consejos que hayas seguido. Hasta 40 registros recientes del periodo por esquema de series, usando solo días anteriores, saltos predeterminados y sin datos de recuperación ni vínculos manuales. Un objetivo más fácil puede cumplirse más veces sin significar más progreso.</p></details>`;
}
function renderEvolution() {
  setHeader("EVOLUCIÓN","TUS REGISTROS");
  const today=Insights.dateKey();
  const dates=[today,...state.history.filter(s=>s.finishedAt).map(Insights.sessionDate),...state.plans.map(p=>p.date)].filter(k=>k && k<=today);
  const from=uiStats.weeks==="all"?dates.reduce((a,b)=>a<b?a:b):Insights.plus(today,1-7*Number(uiStats.weeks));
  const length=1+Insights.days(from,today);
  const stats=Insights.aggregate(state.history,state.plans,from,today,today);
  const prev=uiStats.weeks!=="all" && Insights.aggregate(state.history,state.plans,Insights.plus(from,-length),Insights.plus(from,-1),today);
  const catalog=new Map(workoutProgram.days.flatMap(d=>d.exercises.map(ex=>[ex.id,ex.name])));
  for (const s of state.history) for (const ex of s.exercises) if (!catalog.has(ex.id)) catalog.set(ex.id,ex.name);
  if (!catalog.has(uiStats.id)) uiStats.id=catalog.keys().next().value;
  const variants=new Map();
  let unknown=0;
  for (const s of state.history) {
    for (const ex of s.exercises.filter(ex=>ex.id===uiStats.id)) for (const set of Insights.done(ex)) {
      const raw=set.variant??ex.variant;
      if (Insights.identified(raw)) variants.set(Insights.variant(raw),raw); else unknown++;
    }
  }
  const projected=referenceHistory();
  for (const p of projected) for (const ex of p.exercises) if (ex.id===uiStats.id)
    for (const t of Insights.done(ex)) if (Insights.identified(t.variant)) variants.set(Insights.variant(t.variant),t.variant);
  if (!variants.has(uiStats.variant)) uiStats.variant=variants.keys().next().value||"";
  const all=Insights.exposures(uiStats.id.startsWith("3p1-")?projected:state.history,uiStats.id,uiStats.variant).filter(p=>p.date<=today).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
  const records=all.filter(p=>p.date>=from && !p.limited), best=Insights.best(records.flatMap(p=>p.rows)), lifetime=Insights.best(all.filter(p=>!p.limited).flatMap(p=>p.rows));
  const ref=records.length?Insights.best(records.at(-1).rows).weight:null;
  const repPR=all.filter(p=>!p.limited).reduce((top,p)=>p.rows.reduce((n,r)=>r.weight===ref?Math.max(n,r.reps):n,top),0);
  const metric=p=>{
    if (uiStats.metric==="weight") return Insights.best(p.rows).weight;
    if (uiStats.metric==="volume") return p.rows.reduce((n,r)=>n+r.volume,0);
    const values=uiStats.metric==="reps"?p.rows.filter(r=>r.weight===ref).map(r=>r.reps):p.rows.map(r=>r.estimate).filter(v=>v!==null);
    return values.length?Math.max(...values):null;
  };
  const unit={weight:"kg",volume:"kg·rep",reps:"reps",estimate:"kg estimados"}[uiStats.metric];
  const lastTwo=records.map(p=>({date:p.date,value:metric(p)})).filter(p=>p.value!==null);
  const change=lastTwo.length>1?lastTwo.at(-1).value-lastTwo.at(-2).value:null;
  const bucket=stats[uiStats.bucket], weekly=uiStats.bucket==="weeks";
  const points=[];
  for (let key=weekly?Insights.monday(from):from.slice(0,7)+"-01";key<=today;key=weekly?Insights.plus(key,7):Insights.month(key,1)) points.push({date:key,value:bucket.get(weekly?key:key.slice(0,7))||0});
  const minuteAvg=stats.minutes.length?fmtN(stats.minutes.reduce((a,b)=>a+b,0)/stats.minutes.length)+" min":"Sin duración válida";
  const latestWell=state.wellness.filter(w=>w.date>=from && w.date<=today).sort((a,b)=>b.date.localeCompare(a.date));
  const cap=uiStats.limit||12;
  main.innerHTML=`<section class="panel"><div class="row"><h2>Resumen</h2><label>Periodo<select data-feature="weeks">${["4","8","12","all"].map(v=>opt(v,v==="all"?"Todo el historial":v+" semanas",uiStats.weeks)).join("")}</select></label></div>
    <p class="small muted">${from} — ${today} · Madrid</p><div class="session-summary"><div class="stat"><strong>${stats.sessions}</strong><span>ENTRENOS</span></div><div class="stat"><strong>${stats.sets}</strong><span>EFECTIVAS</span></div><div class="stat"><strong>${fmtN(7*stats.sessions/length)}</strong><span>POR SEMANA</span></div></div>
    <p class="small">${stats.partial} parciales con trabajo · Duración media: ${minuteAvg}${stats.minutes.length?" (n="+stats.minutes.length+")":""}.</p>
    ${prev?`<p class="small muted">Periodo anterior de igual duración: ${prev.sessions} entrenos y ${prev.sets} efectivas registradas.</p>`:""}
    <p class="small">${stats.due?`Plan cumplido: ${stats.met}/${stats.due} (${fmtN(100*stats.met/stats.due)} %). Parciales: ${stats.planPartial}.`:"Sin planes vencidos evaluables."}</p>
    <label>Agrupar entrenamientos<select data-feature="bucket">${opt("weeks","Por semana",uiStats.bucket)+opt("months","Por mes",uiStats.bucket)}</select></label>
    ${plot(points,"Entrenos registrados "+(weekly?"por semana":"por mes"),"sesiones")}
    <details><summary>Ver recuentos y grupos musculares</summary><p class="small">${points.map(p=>fmtDay(p.date,{day:"numeric",month:"short",year:"numeric"})+": "+p.value).join(" · ")}</p>
    ${[...stats.muscles].sort((a,b)=>b[1]-a[1]).map(([m,n])=>`<div class="row small"><span>${escapeHtml(m)}</span><strong>${n} series</strong></div>`).join("")||"Sin series registradas."}
    <p class="small muted">Una efectiva cuenta una vez, en su grupo principal. Sentadilla y búlgaras: cuádriceps; peso muerto y curl femoral: cadena posterior. Sin atribución segura: sin clasificar.</p></details></section>
    ${Patterns.general()}${Audit.panel()}
    <section class="panel"><p class="eyebrow">MISMA VARIANTE · MISMO EQUIPO</p><h2>Por ejercicio</h2><div class="feature-fields">
    <label>Ejercicio<select data-feature="exercise">${[...catalog].map(([id,name])=>opt(id,name+(id.startsWith("3p1-")?"":" · rutina anterior"),uiStats.id)).join("")}</select></label>
    <label>Variante exacta<select data-feature="variant">${variants.size?[...variants].map(([id,v])=>opt(id,v,uiStats.variant)).join(""):opt("","Sin variante identificada","")}</select></label></div>
    <p class="small muted">${unknown?unknown+" efectivas sin equipo original identificado. Para compararlas, confirma su equipo en Recuperar pesos anteriores.":"Solo se comparan efectivas con peso y repeticiones válidos."}</p>
    <label>Medida<select data-feature="metric">${Object.entries(metricNames).map(([id,name])=>opt(id,name,uiStats.metric)).join("")}</select></label>
    ${plot(records.map(p=>({date:p.date,value:metric(p)})),metricNames[uiStats.metric]+(uiStats.metric==="reps"&&ref!==null?" · "+fmtN(ref)+" kg":""),unit)}
    ${relativeLoad(records)}
    ${Roadmap.panel(uiStats.id,uiStats.variant)}
    ${Patterns.panel(uiStats.id,uiStats.variant)}${Audit.panel(true)}
    ${Lab.panel(uiStats.id,uiStats.variant)}
    ${Forecast.panel(uiStats.id,uiStats.variant)}
    ${Mentor.profile(uiStats.id,uiStats.variant,from,today)}
    ${replayPanel(uiStats.id,uiStats.variant,from,today)}
    ${change===null?"":`<p class="small">Cambio entre los dos últimos valores comparables: ${change>0?"+":""}${fmtN(change)} ${unit}.</p>`}
    ${best?"<p>Mejor serie del periodo: <strong>"+rowText(best)+"</strong></p>":"<p>No hay series comparables en este periodo.</p>"}
    ${lifetime?"<p class='small'>Récord de carga (desempate por reps): "+rowText(lifetime)+" · todo el historial.</p>":""}
    ${repPR?"<p class='small'>Récord a "+fmtN(ref)+" kg: "+repPR+" reps · todo el historial.</p>":""}
    <p class="small muted">Volumen: kg anotados × reps realizadas; en búlgaras se suman ambos lados y se usa la pierna de menos reps para comparar rendimiento. 1RM: estimación Epley solo en básicos con barra libre, 2–10 reps y RIR registrado 0–2.</p>
    ${records.length?`<details><summary>Series por sesión (${records.length})</summary>${records.slice(-cap).reverse().map(p=>`<p class="small"><strong>${p.date}</strong> · ${p.rows.map(rowText).join(" · ")}<br>${fmtN(p.rows.reduce((n,r)=>n+r.volume,0))} kg·rep registrados</p>`).join("")}${cap<records.length?'<button class="button secondary" data-action="more-series">Ver más series</button>':""}</details>`:""}</section>
    <details class="panel compact"><summary>Registros de recuperación <small>${latestWell.length} en el periodo</small></summary>${latestWell.map(w=>`<p class="small"><strong>${w.date}</strong> · ${Object.keys(wellLabels).filter(k=>w[k]).map(k=>wellLabels[k]+": "+escapeHtml(w[k])).join(" · ")} ${escapeHtml(w.note||"")}</p>`).join("")||"Sin registros."}</details>
    ${Journal.panel()}${bodyPanel()}${Album.panel()}${linkPanel()}`;
}

function featureClick(button) {
  const action=button.dataset.action, today=Insights.dateKey(), current=state.plans.find(p=>p.date===uiPlan.date);
  if (action==="preview-week" || action==="add-week") {
    handleWeek(button,today);
  } else if (action==="well-save") {
    if (button.dataset.date!==today) { render(); notify("Ha cambiado la fecha. Revisa el registro de hoy."); return true; }
    const w={date:today}, form=button.closest("details");
    for (const el of form.querySelectorAll("[data-well]")) if (el.value.trim()) w[el.dataset.well]=el.value.trim();
    const wellness=state.wellness.filter(item=>item.date!==today);
    if (Object.keys(w).length>1) wellness.push(w);
    if (replaceFeatureState({...state,wellness})) {render();notify("Recuperación guardada");}
  } else if (action==="pick-equipment" || action==="accept-load" || action==="save-step") {
    const index=Number(button.dataset.exercise), active=state.activeSession;
    if (!active || active.pausedAt) return true;
    const ex=active.exercises[index];
    if (!ex || ex.status==="skipped" || ex.status==="completed") return true;
    if (action==="pick-equipment") {
      const label=button.dataset.equipment;
      if (!offeredEquipment(ex.id,label) || label.length>80 || Insights.identified(ex.variant)) return true;
      if(ex.id==="3p1-plano" && label==="Máquina") {
        const options=button.closest(".exercise-card")?.querySelector(".exercise-options");
        if(options) {
          options.open=true;
          const input=options.querySelector('[data-option="variant"]');
          input.value="Máquina";input.focus();
          notify("Indica qué máquina usas, por ejemplo Máquina 2.");
        }
        return true;
      }
      if (!Insights.identified(label)) return true;
      const next=structuredClone(active);
      selectEquipment(next.exercises[index],label);
      if (!replaceFeatureState({...state,activeSession:next})) return true;
    } else if (!Insights.identified(ex.variant)) return true;
    else if (action==="save-step") {
      const input=button.closest("details").querySelector("[data-step]");
      if (!input.reportValidity()) return true;
      const variantSteps={...state.settings.variantSteps}, key=ex.id+"|"+Insights.variant(ex.variant);
      if (input.value) variantSteps[key]=Number(input.value); else delete variantSteps[key];
      if (!replaceFeatureState({...state,settings:{...state.settings,variantSteps}})) return true;
    } else {
      const i=ex.workingSets.findIndex(set=>!set.completed);
      const suggested=progression(ex).targets?.[i];
      if (!suggested || i!==Number(button.dataset.set) || !untouched(ex.workingSets[i]) ||
          ex.variant!==button.dataset.equipment || suggested.weight!==Number(button.dataset.weight)) {
        renderSession();notify("La serie ha cambiado. Revisa la propuesta actual.");return true;
      }
      const next=structuredClone(active);
      Mentor.capture(ex,index,i,next.exercises[index].workingSets[i],true);
      Object.assign(next.exercises[index].workingSets[i],{weight:String(suggested.weight),variant:ex.variant});
      if (!replaceFeatureState({...state,activeSession:next})) return true;
    }
    renderSession();
    const card=main.querySelector('.exercise-card[data-exercise="'+index+'"]'); if (card) card.open=true;
    if (action==="accept-load") {
      const input=card?.querySelector(`[data-field="weight"][data-series="working"][data-set="${button.dataset.set}"]`);
      input?.scrollIntoView({block:"center"});
    }
    notify(action==="pick-equipment"?"Equipo confirmado para las series nuevas":action==="save-step"?"Incremento guardado":"Carga propuesta copiada; la serie sigue pendiente");
  } else if (["pick-date","cal-prev","cal-next","cal-today"].includes(action)) {
    const dir=action==="cal-prev"?-1:1;
    uiPlan.date=action==="pick-date"?button.dataset.date:action==="cal-today"?today:uiPlan.view==="week"?Insights.plus(uiPlan.date,dir*7):Insights.month(uiPlan.date,dir);
    renderCalendar();
  } else if (action==="save-plan") {
    const input=main.querySelector("[data-agenda-date]"), date=input.value, dayId=main.querySelector("[data-agenda-kind]").value;
    if (!input.reportValidity() || !Insights.validDay(date) || date<today) return true;
    if ((current && Insights.planMatch(current,state.history)) || state.history.some(s=>s.finishedAt && Insights.sessionDate(s)===date) || state.plans.some(p=>p.id!==current?.id && p.date===date)) {notify("Ya existe un plan o entrenamiento en esa fecha.");return true;}
    const p={id:current?.id||uid(),date,dayId};
    if (replaceFeatureState({...state,plans:[...state.plans.filter(item=>item.id!==p.id),p]})) {uiPlan.date=date;renderCalendar();notify("Plan guardado; el ciclo no cambia");}
  } else if (action==="remove-plan") {
    if (!current || Insights.planMatch(current,state.history)) return true;
    showModal("¿Eliminar solo el plan?","No se eliminará ningún entrenamiento realizado.",[{label:"VOLVER"},{label:"ELIMINAR PLAN",action:()=>{
      if (replaceFeatureState({...state,plans:state.plans.filter(p=>p.id!==current.id)})) renderCalendar();
    }}]);
  } else if (action==="export-ics") {
    const plans=state.plans.filter(p=>p.dayId!=="rest" && p.date>=today && !Insights.planMatch(p,state.history));
    if (!plans.length) {notify("No hay entrenamientos futuros planificados");return true;}
    const url=URL.createObjectURL(new Blob([Insights.ics(plans)],{type:"text/calendar;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="entreno-agenda-"+today+".ics";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  } else if (action==="more-series") {
    uiStats.limit=(uiStats.limit||12)+24; renderEvolution();
    const section=main.querySelectorAll("section.panel")[1]?.querySelector("details"); if (section) section.open=true;
  } else return false;
  return true;
}
function featureChange(el) {
  if (el.matches("[data-slot], [data-optional], [data-limit], [data-short-week], [data-when]")) {
    WeekPlan.clear(el.closest("[data-week]"));return true;
  }
  if (el.matches("[data-agenda-kind], [data-agenda-date]")) {
    const date=main.querySelector("[data-agenda-date]").value;
    if (Insights.validDay(date)) main.querySelector("[data-agenda-advice]").innerHTML=agendaAdvice({id:state.plans.find(p=>p.date===uiPlan.date)?.id||"preview",date,dayId:main.querySelector("[data-agenda-kind]").value});
    return true;
  }
  const k=el.dataset.feature; if (!k) return false;
  if (k==="cal-view") {uiPlan.view=el.value;renderCalendar();}
  else {
    if (k==="exercise") {uiStats.id=el.value;uiStats.variant="";}
    else if (["weeks","metric","variant","bucket"].includes(k)) uiStats[k]=el.value;
    uiStats.limit=12;renderEvolution();
  }
  return true;
}
