"use strict";

// Observaciones con muestras comparables; no diagnostican ni programan descansos.
const Review=(()=>{
  const I=Insights, D=Direction;
  const total=p=>p.rows.reduce((n,r)=>n+r.reps,0);
  const mean=ns=>ns.reduce((n,x)=>n+x,0)/ns.length;
  const effort=p=>p.rows.reduce((n,r)=>n+r.rir,0);
  function live(session,now=Date.now()) {
    const low=[], hard=[], limited=[];
    for (const ex of session.exercises) {
      const sets=I.done(ex);
      if (!sets.length) continue;
      if (sets.some(Mentor.limited)) {limited.push(ex.name);continue;}
      const samples=Adaptive.evidence(ex,referenceHistory(ex.id).filter(s=>Date.parse(s.finishedAt)<=now),I.dateKey(now));
      const perf=I.performance(ex,samples,now);
      if (perf?.low && sets.every((t,i)=>I.row(t,ex).rir<=samples[0].rows[i].rir)) low.push(ex);
      for (const t of sets) {
        const r=I.row(t,ex);
        if (r?.rir!=null && r.rir<parseInt(t.targetRir,10)) hard.push(ex);
      }
    }
    const groups=new Set(low.map(ex=>I.primary(ex,ex.workingSets[0])));
    if (groups.size>=2) return "Bajada en varios grupos: "+low.map(ex=>ex.name).join(", ")+". Revisa la recuperación antes de buscar marcas.";
    if (low.length) return "Bajada localizada en "+low.map(ex=>ex.name).join(", ")+". No implica un mal día general.";
    if (limited.length) return "Incidencias en "+limited.join(", ")+". Revisa la ejecución; no uses esas series como referencia.";
    if (hard.length===1) return "Una serie con menos margen en "+hard[0].name+". Comprueba la siguiente sin forzar.";
    return hard.length?hard.length+" series por debajo del RIR objetivo. Revisa el esfuerzo.":"";
  }
  function fatigue(data,wellness,now) {
    const today=I.dateKey(now), from=I.plus(today,-6);
    const {pattern,general,groups}=Readiness.review(data,wellness,now);
    const w=wellness.filter(x=>x.date>=from && x.date<=today);
    const context=[["sleep","Malo","mal sueño"],["stress","Alto","estrés alto"],["motivation","Baja","motivación baja"]]
      .map(([k,v,label])=>[label,w.filter(x=>x[k]===v).length]).filter(([,n])=>n);
    const sessions=data.filter(s=>I.sessionDate(s)>=from);
    const counts=sessions.flatMap(s=>s.exercises.flatMap(ex=>I.done(ex).map(t=>({row:I.row(t,ex),t}))));
    const measured=counts.filter(x=>x.row?.rir!=null && Number.isFinite(parseInt(x.t.targetRir,10)));
    const hard=measured.filter(x=>x.row.rir<parseInt(x.t.targetRir,10));
    const repeated=new Set(groups.filter(g=>g.dips.size).map(g=>g.name)).size>=2;
    const watch=general.tired>=2 || context.some(([,n])=>n>=2) || hard.length>=3;
    const deload=repeated && watch;
    const intervals=sessions.slice(1).map((s,i)=>Math.floor((Date.parse(sessions[i].startedAt)-Date.parse(s.finishedAt))/HOUR)).filter(n=>n>=0);
    const pain=groups.some(g=>g.pain);
    const title=deload?"Valora una descarga":pattern || (watch||general.text||pain?"Revisa la recuperación":"Sin patrón de fatiga confirmado");
    const notes=[
      "7 días: "+sessions.length+" sesiones · "+counts.length+" series"+(intervals.length?" · mínimo "+Math.min(...intervals)+" h entre sesiones":"")+".",
      measured.length?hard.length+" de "+measured.length+" series evaluables por debajo del RIR previsto.":"Faltan series con RIR evaluable.",
      "Incidencias de ejecución: "+counts.filter(x=>Mentor.limited(x.t)).length+".",
      pain?"Has registrado molestias. No fuerces el movimiento.":"",
      context.map(([label,n])=>label+": "+n+" días").join(" · "),
      deload?I.caution(w.find(x=>x.date===today),true):general.text,
      deload?"Coinciden descensos repetidos en grupos diferentes y señales de esfuerzo o recuperación. Valora un periodo de menor exigencia; no se aplica ningún cambio.":"",
      !w.length?"Sin sensaciones registradas esta semana.":""
    ].filter(Boolean);
    return {title,notes,deload};
  }
  // Cada punto es un ejercicio completo con equipo, series, objetivos y carga idénticos.
  function points(data) {
    const list=[];
    for (const [i,s] of data.entries()) for (const ex of s.exercises) {
      const label=I.done(ex)[0]?.variant??ex.variant;
      if (!ex.id.startsWith("3p1-") || !I.identified(label) || !offeredEquipment(ex.id,label)) continue;
      const p=I.exposures([s],ex.id,label,true).find(x=>x.ex===ex);
      if (!p?.full || !p.rows.length || p.linked || !p.rows.every(r=>r.weight>0 && r.weight===p.rows[0].weight && r.rir!==null)) continue;
      const key=JSON.stringify([ex.id,I.variant(label),p.rows[0].weight,ex.workingSets.map(t=>[t.minReps,t.maxReps,String(t.targetRir)])]);
      list.push({key,s,prior:data[i+1],p,label});
    }
    return list;
  }

  function compareD(data) {
    const groups=new Map();
    for (const {key,s,prior,p,label} of points(data)) {
      if (s.dayId!=="3p1-a" || !prior || !dayById(prior.dayId)) continue;
      const gap=(Date.parse(s.startedAt)-Date.parse(prior.finishedAt))/HOUR;
      if (!(gap>=0 && gap<=168)) continue;
      const group=groups.get(key)||{name:p.ex.name,label,weight:p.rows[0].weight,withD:[],without:[],days:new Set()};
      if (group.days.has(p.date)) continue;
      group.days.add(p.date);
      const bucket=prior.dayId==="3p1-d"?group.withD:group.without;
      bucket.push({reps:total(p),margin:effort(p)/p.rows.length,hours:gap});
      groups.set(key,group);
    }
    const text=rows=>fmtN(mean(rows.map(r=>r.reps)))+" reps, RIR "+fmtN(mean(rows.map(r=>r.margin)))+
      " y "+Math.round(mean(rows.map(r=>r.hours)))+" h de separación ("+rows.length+" días)";
    const results=[...groups.values()].filter(g=>g.withD.length>=2 && g.without.length>=2);
    return results.length?"A · medias con la misma pauta. "+results.slice(0,3).map(g=>g.name+" · "+g.label+" · "+kgText(g.weight)+
      ": tras D, "+text(g.withD)+"; tras otra sesión, "+text(g.without)+".").join(" ")+
      " No demuestra una causa.":"Para comparar A faltan dos días tras D y dos tras otra sesión, a igual peso, pauta y equipo con RIR.";
  }
  function followUp(data,marker) {
    if (!I.validDay(marker)) return "";
    const rows=points(data), changes=[], seen=new Set();
    for (const x of rows) {
      if (x.p.date<=marker || seen.has(x.key) || I.days(marker,x.p.date)>28) continue;
      const before=rows.find(y=>y.key===x.key && y.p.date<marker && I.days(y.p.date,marker)<=28);
      if (!before) continue;
      seen.add(x.key);
      changes.push(x.p.ex.name+" · "+x.label+" · "+kgText(x.p.rows[0].weight)+": "+total(before.p)+" → "+total(x.p)+
        " reps, RIR medio "+fmtN(effort(before.p)/before.p.rows.length)+" → "+fmtN(effort(x.p)/x.p.rows.length)+".");
    }
    return "Descarga marcada el "+marker+". "+(changes.length?"Registros más recientes a cada lado (28 días): "+changes.slice(0,4).join(" ")+
      " No atribuye el cambio a la descarga.":"Sin días comparables antes y después a igual peso, equipo y pauta con RIR.");
  }
  function barriers(data,today,id) {
    const signals=Journal.signals(data,I.plus(today,-27),today);
    const results=[];
    for (const signal of signals) {
      if (id && signal.id!==id) continue;
      const all=I.exposures(data,signal.id,signal.label,true);
      const last=all.at(-1), samples=I.comparableDays(last.ex,all,I.plus(last.date,1));
      const key=signal.kind;
      let action="";
      if (key==="reset") action="Hubo una pausa larga. Revalida el peso sin forzar.";
      else if (samples.length>=2) {
        const [p,q]=samples;
        const misses=samples.slice(0,3).filter(x=>x.rows[0].rir<parseInt(x.ex.workingSets[0].targetRir,10));
        const short=samples.slice(0,3).filter(x=>x.rows.slice(1).some((_,j)=>{
          const gap=Adaptive.rest(x.ex,j+1,x.at);
          return gap!=null && gap<x.ex.restSeconds;
        }));
        const jumps=Adaptive.learning(samples).jumps;
        if (jumps.length>=2 && jumps.slice(0,2).every(j=>!j.met))
          action="Dos saltos exigentes. Revisa el incremento real del equipo antes de subir.";
        else if (misses.length>=2) action="Menos RIR del previsto en S1 en varios días. Reserva margen desde el inicio.";
        else if (short.length>=2) action="Esperas marcadas más cortas en varios días. Respeta el descanso completo y vuelve a comparar.";
        else if (key==="flat") action="Mismo rendimiento en cuatro días. Revisa la técnica y contrasta S1 con la última serie.";
        else if (key==="decline" || key==="effort") action="Revisa recuperación y margen en la próxima sesión.";
        else if (key==="dip") action="Bajada aislada. Observa si se repite antes de cambiar nada.";
        else if (key==="steady") action="Rendimiento estable. Sin evidencia suficiente de bloqueo.";
        if (action && p.rows[0].weight===q.rows[0].weight) action+=" Última comprobación: "+total(q)+" → "+total(p)+" reps a "+kgText(p.rows[0].weight)+
          ", RIR medio "+fmtN(effort(q)/q.rows.length)+" → "+fmtN(effort(p)/p.rows.length)+".";
      }
      if (action) results.push({name:signal.name+" · "+signal.label,action,steady:key==="steady"});
    }
    for (const s of data) {
      if (I.days(I.sessionDate(s),today)>13) continue;
      for (const ex of s.exercises) {
        if (id && ex.id!==id || !ex.id.startsWith("3p1-")) continue;
        const sets=I.done(ex);
        if (!sets.length) continue;
        const variants=new Set(sets.map(t=>I.variant(t.variant??ex.variant)));
        const action=sets.some(Mentor.limited)?"Incidencia anotada. Revisa la ejecución antes de comparar.":
          variants.size>1 || !I.identified([...variants][0])?"Equipo mixto o sin identificar. Confirma la variante para comparar.":"";
        if (action && !results.some(x=>x.name===ex.name)) results.push({name:ex.name,action});
      }
    }
    return results.sort((a,b)=>Number(!!a.steady)-Number(!!b.steady)).slice(0,5);
  }

  function body(now=Date.now()) {
    const data=D.history(now), today=I.dateKey(now);
    const {title,notes}=fatigue(data,state.wellness,now);
    const focus=barriers(data,today);
    const marked=state.settings.deloadDate;
    return `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(notes.join(" "))}</p>
      <h3>Qué revisar · 28 días</h3>
      ${focus.map(x=>`<p><b>${escapeHtml(x.name)}</b><br>${escapeHtml(x.action)}</p>`).join("")||"<p>No hay alertas comparables. Registra el equipo y el RIR.</p>"}
      <small>Son pistas, no diagnósticos. El balance se actualiza al terminar otra sesión.</small>
      <h3>Cómo rindes después de D</h3><p>${escapeHtml(compareD(data))}</p>
      <h3>Seguimiento de descarga</h3>
      <p>${escapeHtml(followUp(data,marked)||"Si decides bajar la exigencia, puedes marcar hoy como referencia para comparar más adelante.")}</p>
      <button type="button" class="button secondary full" data-action="deload-mark">${marked===today?"Deshacer marca de hoy":"Marcar inicio hoy"}</button>
      <small>Solo guarda una fecha de referencia. No altera series, agenda ni descansos.</small>`;
  }
  function panel() {
    return '<details class="panel guidance" data-review84><summary>Fatiga y seguimiento personal</summary><div data-observe></div></details>';
  }
  document.addEventListener("toggle",({target})=>{
    if (target.matches?.("[data-review84]") && target.open && !storage.readError) target.querySelector("[data-observe]").innerHTML=body();
  },true);
  function mark(btn) {
    const today=I.dateKey(), old=state.settings.deloadDate;
    const change=()=>checkedSettings({deloadDate:old===today?"":today},()=>{
      btn.closest("[data-observe]").innerHTML=body();
    });
    if (old && old!==today) return showModal("¿Actualizar referencia?","Se usará hoy en lugar de la fecha anterior. El historial no cambia.",
      [{label:"VOLVER"},{label:"ACTUALIZAR",action:change}]);
    change();
  }
  return {live,fatigue,compareD,followUp,barriers,body,panel,mark};
})();
