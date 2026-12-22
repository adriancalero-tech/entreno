"use strict";

// Fases orientativas derivadas del trabajo real, no son un calendario de cargas.
const Roadmap=(()=>{
  const I=Insights, P=Personal;
  function block(now=Date.now()) {
    const data=Direction.history(now), today=I.dateKey(now);
    const recent=data.filter(s=>dayById(s.dayId) && I.days(I.sessionDate(s),today)>=0 &&
      I.days(I.sessionDate(s),today)<42 && s.dayId!=="3p1-d");
    const count=workoutProgram.days.slice(0,3).map(d=>new Set(recent.filter(s=>s.dayId===d.id &&
      sessionResult(s)==="complete").map(I.sessionDate)).size);
    const sets=recent.reduce((n,s)=>n+I.count(s),0);
    const fatigue=Review.fatigue(data,state.wellness,now);
    const signals=Journal.signals(data,I.plus(today,-20),today);
    const gains=signals.filter(x=>["load","margin","reps"].includes(x.kind));
    const issues=signals.filter(x=>["decline","effort","flat","dip"].includes(x.kind));
    const last=recent[0], pause=!last || I.days(I.sessionDate(last),today)>21;
    const caution=I.caution(todayWellness(today),true);
    let phase="Acumulación", text="Busca continuidad y completa el registro de reps y RIR sin perseguir kilos.";
    if (fatigue.deload || caution || fatigue.title==="Revisa la recuperación") {
      phase="Recuperación";text=caution || fatigue.notes.join(" ");
    } else if (pause || Math.min(...count)<2) {
      phase="Adaptación";text=pause?"Establece referencias recientes con tu equipo habitual.":"Consolida dos sesiones completas de cada plantilla principal. Las parciales también aportan datos.";
    } else if (issues.length || gains.some(x=>x.kind==="load")) {
      phase="Consolidación";
      const item=issues[0]||gains.find(x=>x.kind==="load");
      text=item.name+" · "+item.label+": "+item.detail+" Comprueba el margen antes de volver a progresar.";
    } else if (gains.length>=2) {
      phase="Progresión";text=gains.length+" mejoras comparables en 21 días. Sigue la propuesta específica de cada serie, no subas todos los pesos a la vez.";
    }
    const group=new Map();
    for (const x of signals) {
      const key=I.primary({id:x.id},{variant:x.label});
      if (key==="sin clasificar") continue;
      const item=group.get(key)||{good:0,review:0};
      if (gains.includes(x)) item.good++;
      if (issues.includes(x)) item.review++;
      group.set(key,item);
    }
    return {phase,text,sets,count,group,signals};
  }
  function body(now=Date.now()) {
    const {phase,text,sets,count,group,signals}=block(now);
    return `<p class="eyebrow">FASE ORIENTATIVA</p><h3>${phase}</h3>
      <p class="personal">${escapeHtml(text)}</p>
      <p>En 42 días · ${sets} series de A, B y C, incluidas las parciales. Días con sesión completa: ${count.map((n,i)=>"ABC"[i]+" "+n).join(" · ")}.</p>
      <small>La fase se recalcula con tus datos. No modifica la rutina ni se reinicia el lunes. D sigue siendo opcional.</small>
      <h3>Señales por grupo · 21 días</h3>
      ${[...group].map(([key,v])=>`<p>${escapeHtml(key)} · ${v.good} avances · ${v.review} para revisar</p>`).join("")||"<p>Faltan días comparables.</p>"}
      <small>Una señal por ejercicio y equipo. No mide el crecimiento muscular.</small>
      ${signals.length?`<details><summary>Ver los ejercicios</summary>${signals.map(x=>`<p><b>${escapeHtml(x.name+" · "+x.label)}</b><br>${escapeHtml(x.title+" · "+x.detail)}</p>`).join("")}</details>`:""}
      <details><summary>Cómo influye D en A</summary><p>${escapeHtml(Review.compareD(Direction.history(now)))}</p></details>
      <p class="muted">En Evolución → Por ejercicio tienes tu hoja de ruta por equipo.</p>`;
  }
  function pace(samples,cap) {
    if (samples.length<5) return "";
    const five=samples.slice(0,5), totals=five.map(P.total);
    if (!five.every(p=>P.kg(p)===P.kg(five[0]) && P.met(p)) || totals[0]>=cap ||
        totals.some((v,i)=>i && (v>totals[i-1] || totals[i-1]-v>3))) return "";
    const rate=(totals[0]-totals.at(-1))/4;
    if (rate<0.5) return "";
    const sessions=Math.ceil((cap-totals[0])/rate);
    return sessions<=6?"Al ritmo de los últimos 5 días comparables, ≈"+sessions+" sesiones de este ejercicio para alcanzar el máximo. No es una fecha ni garantiza una subida.":"";
  }

  function status(ex,samples) {
    if (!samples.length) return "Sin evidencia reciente de la misma pauta. Revisa equipo, ejecución, continuidad y RIR.";
    const last=samples[0], recent=samples.slice(0,4);
    if (!P.met(last)) return "En la última referencia faltaron reps o margen. Revisa la exigencia.";
    if (recent.length<2) return "Una referencia no permite identificar un estancamiento.";
    const same=recent.filter(p=>P.kg(p)===P.kg(last));
    if (same.length!==recent.length) return "Cambio de carga. Consolida la nueva referencia antes de comparar repeticiones.";
    const first=same.at(-1), change=P.total(last)-P.total(first);
    const margin=p=>p.rows.reduce((n,r)=>n+r.rir,0);
    if (change>0) return "Progreso a igual peso: "+P.total(first)+" → "+P.total(last)+" reps totales en "+same.length+" días comparables."+
      (margin(last)<margin(first)?" Con menos margen registrado.":"");
    if (change<0) return "Menos reps a igual peso. Comprueba descanso, orden y margen antes de cambiar la carga.";
    if (margin(last)>margin(first) && last.rows.every((r,i)=>r.rir>=first.rows[i].rir && r.reps===first.rows[i].reps))
      return "Más RIR con las mismas repeticiones. Es una mejora del margen registrado.";
    if (last.rows.every((r,i)=>r.reps>=ex.workingSets[i].maxReps)) return "Máximo del rango alcanzado. Confirma la ejecución y el salto disponible.";
    if (same.length===4 && same.every(p=>P.met(p) && P.total(p)===P.total(last) && margin(p)===margin(last)))
      return "Posible estancamiento: cuatro días con las mismas reps y RIR totales. Revisa técnica, descansos y salto de peso.";
    return "Rendimiento variable o todavía estable. No hay un bloqueo confirmado.";
  }

  function exercise(ex,now=Date.now()) {
    const history=referenceHistory(ex.id,true).filter(s=>Date.parse(s.finishedAt)<=now);
    const today=I.dateKey(now);
    const all=I.exposures(history,ex.id,ex.variant,true);
    const samples=I.comparableDays(ex,all,I.plus(today,1));
    const last=samples[0], cap=ex.workingSets.reduce((n,t)=>n+t.maxReps,0);
    const title=ex.workingSets.length+" series · "+ex.variant+(ex.alternative?" · alternativa sin activar":"");
    const notes=[status(ex,samples)];
    if (all.at(-1)?.limited) notes.unshift("Hay una incidencia de ejecución. No la uso para progresar.");
    if (last) {
      const current=P.kg(last), p=I.profile(ex,samples,current);
      notes.unshift(fmtDay(last.date)+" · "+kgText(current)+" × "+last.rows.map(r=>r.reps).join(" / ")+" · RIR "+last.rows.map(r=>r.rir).join(" / ")+".");
      if (p) notes.push("Patrón habitual: "+p.typical.join(" / ")+" reps en "+p.n+" días. Cambio medio de "+fmtN(p.pace)+" reps totales por sesión.");
      const step=I.loadStep(ex,state.settings);
      if (step>current*0.05) notes.push("El salto de "+kgText(step)+" supera el 5 % del peso. Revisa los incrementos de este equipo.");
      const jumps=Adaptive.learning(samples).jumps;
      for (const delta of new Set(jumps.map(j=>+(j.to-j.from).toFixed(3)))) {
        const trials=jumps.filter(j=>+(j.to-j.from).toFixed(3)===delta);
        if (trials.length>=2) notes.push("Saltos de "+kgText(delta)+": "+trials.filter(j=>j.met).length+"/"+trials.length+" con reps y margen suficientes.");
      }
      notes.push(...P.profile(samples,state.wellness));
    }
    const plan=state.activeSession?null:progression(ex,now,false);
    const safe=last && plan?.targets && plan.kind!=="reduce" && !I.caution(todayWellness(today),ex.group==="lower");
    const lines=safe?plan.targets.map(t=>kgText(t.weight)+" × "+t.reps):[];
    const goals=new Set(lines).size===1?lines.length+" series de "+lines[0]:lines.join(" / ");
    const eta=safe && plan.kind==="reps"?pace(samples,cap):"";
    return `<h3>${escapeHtml(title)}</h3>
      <p class="personal">${escapeHtml(notes[0])}</p>
      ${goals?`<p><b>Próximo objetivo</b> · ${escapeHtml(goals)}<br>Tope del rango: ${cap} reps${ex.perLeg?" por pierna":""}. Respeta el RIR.</p>`:""}
      <p>${escapeHtml(plan?.text||"Sigue la guía de la sesión abierta.")}</p>
      ${eta?`<p>${escapeHtml(eta)}</p>`:""}
      ${notes.slice(1).map(n=>`<p>${escapeHtml(n)}</p>`).join("")}`;
  }
  function panel(id,variant) {
    return Forecast.patterns(id,variant).length?`<details class="guidance" data-roadmap><summary>Mi hoja de ruta · equipo y progreso</summary>
      <div data-path></div><small>Hasta 12 días recientes por pauta. Las comparaciones son asociaciones, no causas. Solo lecturas con RIR, equipo y series completas.</small></details>`:"";
  }
  document.addEventListener("toggle",({target})=>{
    if (!target.open || storage.readError) return;
    if (target.matches?.("[data-block]")) target.querySelector("[data-stage]").innerHTML=body();
    if (target.matches?.("[data-roadmap]")) target.querySelector("[data-path]").innerHTML=
      Forecast.patterns(uiStats.id,uiStats.variant).map(ex=>exercise(ex)).join("");
  },true);
  return {block,body,pace,status,exercise,panel};
})();
