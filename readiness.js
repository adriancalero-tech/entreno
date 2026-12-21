"use strict";

// Señales descriptivas, nunca una medición de la recuperación de un tejido.
const Readiness=(()=>{
  const I=Insights, names=()=>Object.keys(recoveryGroups);
  const primary=(id,label)=>{
    const key=I.primary({id,variant:label},{});
    return key==="cadena posterior"?"isquios":key;
  };
  function review(history,wellness,now=Date.now()) {
    const today=I.dateKey(now), from=I.plus(today,-6);
    const previous=history.filter(s=>Date.parse(s.finishedAt)<=now);
    const signals=Journal.signals(previous,I.plus(today,-13),today);
    const general=Journal.recovery(signals,wellness,today);
    const w=wellness.find(x=>x.date===today);
    const groups=names().map(name=>({name,direct:0,indirect:0,hard:0,last:0,dips:new Set(),pain:false}));
    for (const s of previous) {
      const end=Date.parse(s.finishedAt);
      if (I.dateKey(s.finishedAt)<from) continue;
      for (const ex of s.exercises) for (const t of I.done(ex)) {
        const stamp=Date.parse(t.completedAt);
        const at=Number.isFinite(stamp)&&stamp<=end?stamp:end;
        if (I.dateKey(at)<from) continue;
        const label=t.variant??ex.variant, primary=I.primary(ex,t);
        if (ex.id==="3p1-gemelos-abdominales" && primary==="sin clasificar") continue;
        const row=I.row(t,ex);
        for (const group of groups) {
          if (!musclesFor(ex.id,label).includes(group.name)) continue;
          group.last=Math.max(group.last,at);
          const direct=primary===group.name || primary==="cadena posterior" && group.name==="isquios";
          if (direct) group.direct++;else group.indirect++;
          if (row?.rir!=null && row.rir<parseInt(t.targetRir,10)) group.hard++;
          if (Mentor.pain(t)) group.pain=true;
        }
      }
    }
    for (const g of groups) {
      for (const signal of signals) {
        if (signal.kind==="decline" && primary(signal.id,signal.label)===g.name) g.dips.add(signal.id);
      }
      const lower=["glúteos","isquios","cuádriceps","gemelos","aductores"].includes(g.name);
      g.hours=g.last?Math.floor((now-g.last)/HOUR):null;
      g.status=g.pain?"Molestia en un ejercicio":g.dips.size?"Descenso repetido":
        lower && w?.left && w.left!=="Sin molestias"?"Revisa la pierna izquierda":
        !g.last?"Sin datos recientes":g.hard?"Menos margen del previsto":
        g.hours<48?"Estímulo reciente":g.hours<72?"Revisa sensaciones":"Sin alerta en las series";
    }
    const declining=signals.filter(x=>x.kind==="decline");
    const affected=new Set(declining.map(x=>primary(x.id,x.label)));
    const pattern=affected.size>=2?"Descenso en grupos distintos":
      declining.length?"Descenso localizado":signals.some(x=>x.kind==="dip")?"Bajada puntual":"";
    return {groups,general,pattern,w};
  }
  function panel(day) {
    const {groups,general,pattern,w}=review(referenceHistory(),state.wellness);
    const target=new Set(day.exercises.flatMap(ex=>musclesFor(ex.id,ex.variant)));
    const recent=groups.filter(g=>target.has(g.name) && (g.pain || g.dips.size || g.hours!==null && g.hours<48));
    const estimate=I.durationHint(day.id,state.history);
    const time=w?.available?"Dispones de "+w.available+" min · "+(estimate.estimated?"referencia":"duración habitual")+" de "+day.name+": "+estimate.minutes+" min. "+
      (+w.available<estimate.minutes?"Puedes guardar una parcial sin acortar descansos.":""):"";
    const context=[w?.sleep==="Malo"?"poco descanso":"",w?.stress==="Alto"?"estrés alto":"",w?.motivation==="Baja"?"motivación baja":""].filter(Boolean);
    const summary=general.text || (recent.length?"Antes de "+day.name+", revisa "+recent.map(g=>g.name).join(", ")+".":context.length?
      "Has anotado "+context.join(" y ")+". Contrasta el objetivo con tu primera serie.":w?"Comprueba tu margen en la primera serie.":"Sin valoración de hoy. Puedes registrar tus sensaciones.");
    return `<details class="panel readiness"><summary>Mapa de recuperación<small>${escapeHtml(summary)}</small>
        ${time?`<small>${escapeHtml(time)}</small>`:""}</summary>
      ${pattern?`<p>${pattern} · últimos 14 días. ${pattern==="Bajada puntual"?"Una sesión no define una tendencia.":""}</p>`:""}
      <p class="muted small">Últimos 7 días · series principales + indirectas. Cada serie puede implicar varios grupos.</p>
      ${groups.map(g=>`<div class="muscle"><div><b>${g.name}</b> · ${g.direct} + ${g.indirect}
          <small>${g.hours==null?"":g.hours+" h desde la última"}${g.hard?" · "+g.hard+" con RIR bajo":""}</small></div>
          <span class="${g.dips.size||g.pain||g.hard?"attention":""}">${g.status}</span></div>`).join("")}
      <small>El tiempo entre estímulos es orientativo. Los avisos de un ejercicio no localizan una lesión ni miden la recuperación. No cambia la rutina.</small></details>`;
  }
  return {review,panel};
})();
