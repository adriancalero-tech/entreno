"use strict";

// Orientación de lectura: no edita plantillas, sesiones, agenda ni descansos.
const Direction=(()=>{
  const I=Insights;
  const goals={
    muscle:["Ganar músculo","Sigue las repeticiones y el margen a igual carga."],
    strength:["Mejorar fuerza","Compara cargas con las mismas repeticiones y margen."],
    balance:["Recomposición","Contrasta rendimiento y medidas. No equivalen a composición corporal."],
    keep:["Mantener músculo","Busca continuidad y rendimiento estable, sin forzar subidas."]
  };
  const groups=["pectorales","espalda","hombros","bíceps","tríceps","cuádriceps","cadena posterior","gemelos","abdominales"];
  function focus(raw=state.settings.coachFocus) {
    return {goal:typeof raw?.goal==="string" && Object.hasOwn(goals,raw.goal)?raw.goal:"",
      group:groups.includes(raw?.group)?raw.group:""};
  }
  function history(now) {
    return referenceHistory().filter(s=>Date.parse(s.finishedAt)<=now && I.count(s))
      .sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt));
  }
  function measures(from,to) {
    const dates=(state.settings.measurements||[]).filter(m=>m.date>=from && m.date<=to).sort((a,b)=>a.date.localeCompare(b.date));
    const text=[];
    for (const [key,label] of [["kg","Peso (kg)"],["waist","Cintura (cm)"]]) {
      const rows=dates.filter(m=>m[key]>0);
      if (rows.length>=2) text.push(label+": "+fmtN(rows[0][key])+" → "+fmtN(rows.at(-1)[key]));
    }
    return text.join(" · ") || "Aún no hay dos medidas de peso o cintura en este periodo.";
  }
  function report(now=Date.now(),prefs=focus()) {
    const today=I.dateKey(now), from=I.plus(today,-29);
    const data=history(now);
    const stats=I.aggregate(data,state.plans,from,today,today);
    // El balance no atribuye al mes mejoras cuya referencia está fuera de él.
    const rows=Journal.signals(data.filter(s=>I.sessionDate(s)>=from),from,today);
    const volumes=groups.map(name=>({name,sets:stats.muscles.get(name)||0})).sort((a,b)=>a.sets-b.sets);
    const key=x=>I.primary({id:x.id},{variant:x.label});
    const rank=x=>(prefs.group && key(x)===prefs.group?4:0)+
      (prefs.goal==="strength" && x.kind==="load" || prefs.goal==="muscle" && x.kind==="reps"?1:0);
    const byPriority=rows.sort((a,b)=>rank(b)-rank(a));
    const gains=byPriority.filter(x=>["load","reps","margin"].includes(x.kind));
    const steady=byPriority.filter(x=>x.kind==="steady");
    const review=byPriority.filter(x=>["decline","effort","dip","flat","reset"].includes(x.kind));
    const focusText=prefs.group?"Prioridad: "+prefs.group+" · "+(stats.muscles.get(prefs.group)||0)+" series principales. ":"";
    const note=(goals[prefs.goal]?.[1]||"Elige un objetivo para orientar tu balance.")+" "+focusText+
      (prefs.goal==="balance"?measures(from,today):"");
    return {stats,volumes,gains,steady,review,note,rows};
  }

  // Frecuencia descriptiva; no atribuir a D la causa de un mal día en A.
  function afterD(data) {
    let count=0, below=0;
    for (const [index,s] of data.entries()) {
      if (s.dayId!=="3p1-a" || data[index+1]?.dayId!=="3p1-d" ||
          I.days(I.sessionDate(data[index+1]),I.sessionDate(s))>7) continue;
      const margins=s.exercises.flatMap(ex=>I.done(ex).map(t=>{
        const rir=I.row(t,ex)?.rir, min=parseInt(t.targetRir,10);
        return rir!=null && Number.isFinite(min)?rir-min:null;
      })).filter(m=>m!==null);
      if (margins.length) {count++;if (margins.some(m=>m<0)) below++;}
    }
    return count?"En "+below+" de "+count+" sesiones A justo después de D (hasta 7 días) hubo alguna serie por debajo del RIR previsto. No indica la causa.":
      "Aún sin registros D → A seguidos con RIR comparable.";
  }
  function optional(now=Date.now(),prefs=focus()) {
    const data=history(now), today=I.dateKey(now), d=dayById("3p1-d");
    const {overlap,intro}=recoveryPlan(d,now);
    const {general,w,groups:map}=Readiness.review(data,state.wellness,now);
    const recent=data.filter(s=>I.days(I.sessionDate(s),today)<14);
    const boundary=recent.findIndex(s=>s.dayId===d.id);
    const base=boundary<0?recent:recent.slice(0,boundary);
    const missing=workoutProgram.days.slice(0,3).filter(day=>!base.some(s=>s.dayId===day.id && sessionResult(s)==="complete"));
    const pending=state.plans.filter(p=>p.date>=today && !I.planMatch(p,data));
    const near=pending.find(p=>p.dayId==="3p1-a" && p.date<=I.plus(today,2));
    const todayPlan=pending.find(p=>p.date===today);
    const shared=map.filter(g=>d.exercises.some(ex=>musclesFor(ex.id).includes(g.name)));
    const affected=shared.filter(g=>g.pain||g.dips.size).map(g=>g.name);
    const volume=shared.filter(g=>g.direct).map(g=>g.name+" "+g.direct);
    const reasons=[];
    if (state.activeSession) reasons.push("Ya hay una sesión abierta.");
    if (intro) reasons.push("Primeras 4 semanas: prioriza A, B y C.");
    if (cycleState().next!==d) reasons.push("D no es la siguiente del ciclo.");
    if (missing.length) reasons.push("Sin completar en los últimos 14 días desde la última D: "+missing.map(x=>x.letter).join(", ")+".");
    if (todayPlan && todayPlan.dayId!==d.id) reasons.push("Hoy figura en la agenda: "+dayLabel(todayPlan.dayId)+".");
    if (near) reasons.push("A está prevista el "+fmtDay(near.date)+". Reserva margen para el torso.");
    if (overlap && now-overlap.at<48*HOUR) reasons.push("Menos de 48 h desde "+overlap.name+" ("+overlap.muscles.join(", ")+").");
    if (general.text) reasons.push(general.text);
    if (affected.length) reasons.push("Revisa molestias o descensos en "+affected.join(", ")+".");
    const caution=shared.filter(g=>g.hard).map(g=>g.name);
    if (caution.length) reasons.push("Menos margen del previsto estos 7 días: "+caution.join(", ")+".");
    const match=d.exercises.some(ex=>prefs.group && (I.primary(ex,{})===prefs.group ||
      ex.id==="3p1-gemelos-abdominales" && musclesFor(ex.id).includes(prefs.group)));
    const advice=reasons.length?"Dejaría D para otro momento. "+reasons.join(" "):
      "D es opcional. Valórala solo si te notas recuperado y queda margen antes de A."+
      (overlap?" Todavía hay solapamiento en la ventana de 48–72 h.":"")+
      (!w?" No has registrado sensaciones hoy.":"");
    return {advice,detail:"Series principales en grupos de D · 7 días: "+(volume.join(", ")||"ninguna registrada")+". "+
      (prefs.group?(match?"D incluye":"D no incluye")+" trabajo principal de "+prefs.group+". ":"")+afterD(data)};
  }
  function estimate(list) {
    return Math.ceil(list.reduce((seconds,ex,i)=>{
      const sets=prescribedSets(ex).length;
      const warm=programWarmups(ex).reduce((n,t)=>n+30+t.restSeconds,0);
      return seconds+60+warm+sets*(ex.perLeg?90:45)+(sets-1)*ex.restSeconds+
        (i===list.length-1?0:ex.transitionRestSeconds);
    },0)/60);
  }
  function budget(day,minutes,prefs=focus()) {
    const list=day.exercises;
    const score=ex=>{
      const match=prefs.group && (I.primary(ex,{})===prefs.group ||
        ex.id==="3p1-gemelos-abdominales" && musclesFor(ex.id).includes(prefs.group));
      const compound=ex.restSeconds>=150;
      return (match?10:0)+(compound?2:0)+(prefs.goal==="strength" && ex.workingSets[0].minReps<=6?4:0);
    };
    let chosen=[];
    for (const ex of [...list].sort((a,b)=>score(b)-score(a))) {
      const trial=list.filter(x=>chosen.includes(x)||x===ex);
      if (estimate(trial)<=minutes) chosen=trial;
    }
    const pending=list.filter(x=>!chosen.includes(x));
    const text=day.letter+" · "+minutes+" min. "+(chosen.length?"Prioriza en este orden (≈"+estimate(chosen)+" min): "+
      chosen.map(x=>x.name).join(" → ")+". "+(pending.length?"Si queda tiempo: "+pending.map(x=>x.name).join(", ")+".":"Cabe la plantilla completa."):
      "No cabe un bloque entero con sus descansos. Valora reservar más tiempo.");
    return {chosen,pending,text};
  }
  const timeNote="Estimación con preparación, aproximaciones y descansos de la plantilla. No recorta descansos ni marca ejercicios. Finaliza como parcial si hace falta.";
  function timePanel(day) {
    const available=todayWellness()?.available||"35";
    const d=day.optional?optional():null;
    return `<details class="panel guidance" data-time-day="${day.id}"><summary>¿Cuánto tiempo tienes? · ≈${estimate(day.exercises)} min en total</summary>
      <label>Minutos disponibles<select data-minutes>${I.fields.available.map(n=>opt(n,n+" min",available)).join("")}</select></label>
      <p data-duration aria-live="polite">${escapeHtml(budget(day,available).text)}</p>
      <small class="muted">${timeNote}</small></details>`+
      (d?`<details class="panel guidance"><summary>¿Me conviene hacer D?</summary><p>${escapeHtml(d.advice)}</p><p class="muted">${escapeHtml(d.detail)}</p></details>`:"");
  }
  function balance() {
    const {stats,gains,review,steady,rows,note,volumes}=report();
    const d=optional();
    const line=(name,items)=>!items.length?"":`<h3>${name}</h3>${items.map(x=>`<p><b>${escapeHtml(x.name+" · "+x.label)}</b><br>${escapeHtml(x.title+": "+x.detail)}</p>`).join("")}`;
    return `<p>${escapeHtml(note)}</p><h3>Últimos 30 días</h3>
      <p>${stats.sessions} sesiones · ${stats.sets} series efectivas</p>
      ${line("Progresos",gains)}${line("Para revisar",review)}${line("Estabilidad",steady)}
      ${line("Otras referencias",rows.filter(x=>x.kind==="different"))}
      <p class="muted">${rows.length?"Solo ejercicios con datos comparables.":"Faltan días comparables con equipo y RIR."} El rendimiento no mide directamente el músculo ganado.</p>
      <details><summary>Series principales por grupo</summary>${volumes.map(v=>`<div class="row"><span>${v.name}</span><b>${v.sets}</b></div>`).join("")}
      <p class="muted">Sin trabajo indirecto. Menos series no significa déficit.</p></details>
      <h3>¿Añadir D?</h3><p>${escapeHtml(d.advice)}</p><p class="muted">${escapeHtml(d.detail)}</p>`;
  }
  function panel() {
    const {goal,group}=focus();
    return `<details class="panel guidance" data-direction><summary>Mi objetivo · balance de 30 días</summary>
      <label>Objetivo<select data-focus="goal">${opt("","Sin definir",goal)}${Object.entries(goals).map(([v,[label]])=>opt(v,label,goal)).join("")}</select></label>
      <label>Grupo prioritario<select data-focus="group">${opt("","Sin preferencia",group)}${groups.map(g=>opt(g,g,group)).join("")}</select></label>
      <small class="muted">Orienta tu balance y tus prioridades si tienes poco tiempo. La rutina y las cargas no cambian.</small>
      <div data-balance></div></details>`;
  }
  document.addEventListener("toggle",e=>{
    if (e.target.matches?.("[data-direction]") && e.target.open) e.target.querySelector("[data-balance]").innerHTML=balance();
  },true);
  document.addEventListener("change",({target})=>{
    if (target.matches("[data-minutes]")) {
      const box=target.closest("[data-time-day]");
      box.querySelector("[data-duration]").textContent=budget(dayById(box.dataset.timeDay),target.value).text;
    }
    if (target.matches("[data-focus]")) {
      const key=target.dataset.focus;
      const coachFocus=focus({...focus(),[key]:target.value});
      if (checkedSettings({coachFocus})) target.closest("[data-direction]").querySelector("[data-balance]").innerHTML=balance();
      else target.value=focus()[key];
    }
  });
  return {focus,history,report,optional,budget,estimate,timeNote,panel,timePanel};
})();
