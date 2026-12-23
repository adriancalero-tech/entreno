"use strict";

// Laboratorio de lectura. El historial es la única fuente: corregir, recuperar
// o archivar una sesión también actualiza la validación y las observaciones.
const Lab=(()=>{
  const I=Insights, {kg,met}=Personal;
  const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const fmt=x=>x.toFixed(1).replace(".",",");
  const names=["Media reciente","Media ponderada","Tendencia lineal","Tendencia moderada"];
  const levels=["alta","media","baja","insuficiente"];

  function samples(ex,now,source) {
    const history=source||referenceHistory(ex.id,true).filter(s=>Date.parse(s.finishedAt)<=now);
    const closed=new Map();
    for (const s of history) for (const e of s.exercises) closed.set(e,s);
    // Excluir exposiciones que no estaban disponibles al cerrar ese día.
    return Forecast.samples(ex,history,I.dateKey(now)).filter(p=>{
      const s=closed.get(p.ex);
      return I.dateKey(s.finishedAt)===p.date && p.ex.workingSets.every(t=>
        !t.completedAt || I.dateKey(t.completedAt)===p.date && Date.parse(t.completedAt)<=Date.parse(s.finishedAt));
    }).map(p=>({...p,paused:!!closed.get(p.ex).pausedMs}));
  }
  function estimates(xs) {
    const n=xs.length, center=mean(xs), mid=(n-1)/2;
    let cov=0, variance=0, weighted=0;
    xs.forEach((v,i)=>{
      cov+=(i-mid)*(v-center);
      variance+=(i-mid)**2;
      weighted+=(i+1)*v;
    });
    const project=lambda=>Math.min(Math.max(...xs)+1,Math.max(1,Math.min(...xs)-1,
      center+cov*(n-mid)/(variance+lambda)));
    return [center,weighted*2/(n*(n+1)),project(0),project(2*variance)];
  }
  // Cuatro días de arranque. Un error por fecha posterior, calculado ANTES
  // de incluirla en la ventana. En empate se conserva el modelo básico.
  function model(values) {
    const xs=values.slice(-20);
    if (xs.length<4) return null;
    const trials=[];
    for (let i=4;i<xs.length;i++) {
      const prior=xs.slice(Math.max(0,i-8),i);
      trials.push(estimates(prior).map(v=>Math.abs(v-xs[i])));
    }
    const n=trials.length, errors=names.map((_,j)=>n?mean(trials.map(t=>t[j])):null);
    let best=0;
    for (let j=1;j<names.length;j++) {
      if (n>=4 && errors[j]<=errors[0]-.25 && errors[j]<errors[best] &&
          trials.filter(t=>t[j]<t[0]).length>n/2) best=j;
    }
    const value=estimates(xs.slice(-8))[best], latest=trials.at(-1)?.[best];
    const unusual=n>=4 && latest>=Math.max(2,2*mean(trials.slice(0,-1).map(t=>t[best])));
    const delta=mean(xs.slice(-2))-mean(xs.slice(-4,-2));
    return {best,value,n,errors,unusual,delta};
  }

  function quality(history,id,variant) {
    const groups=new Map(), all={hits:0,n:0};
    for (const s of history) {
      if (!s.finishedAt) continue;
      for (const ex of s.exercises) {
        if (id && ex.id!==id) continue;
        for (const t of I.done(ex)) {
          if (id && I.variant(t.variant??ex.variant)!==I.variant(variant)) continue;
          const result=Mentor.outcome(ex,t);
          if (!["good","easy","hard"].includes(result)) continue;
          const hit=Number(result!=="hard");
          all.n++; all.hits+=hit;
          const level=t.coachGoal.confidence;
          if (!levels.includes(level)) continue;
          const row=groups.get(level)||{hits:0,n:0};
          row.n++; row.hits+=hit;
          groups.set(level,row);
        }
      }
    }
    return {...all,groups};
  }
  function qualityText(q) {
    if (!q.n) return "Aún no hay objetivos evaluables a la carga propuesta.";
    const rows=levels.filter(k=>q.groups.has(k)).map(k=>{
      const g=q.groups.get(k);
      return k+" "+g.hits+"/"+g.n;
    });
    return "Objetivos logrados: "+q.hits+"/"+q.n+" series a la carga propuesta con RIR evaluable. "+
      (rows.length?"Con confianza registrada: "+rows.join(" · ")+".":"Sin niveles de confianza registrados.");
  }

  // Cada día se clasifica una sola vez. Comparamos el mismo trabajo en S1
  // y medimos S2, incluido su margen. Un hueco sin reloj no es un descanso.
  function contrast(points,kind,seconds) {
    const groups=new Map();
    for (const [i,p] of points.entries()) {
      if (p.paused || !p.rows[1]) continue;
      const first=p.rows[0], second=p.rows[1], rest=Adaptive.rest(p.ex,1,p.at);
      const key=[kg(p),first.reps,first.rir].join("/");
      let slot;
      if (kind==="rest") {
        if (rest==null) continue;
        if (Math.abs(rest-seconds)<=10) slot=0;
        else if (Math.abs(rest-seconds-30)<=10) slot=1;
      } else {
        const gap=i?(p.at-points[i-1].at)/HOUR:0;
        if (gap>=48 && gap<72) slot=0;
        else if (gap>=72 && gap<=120) slot=1;
      }
      if (slot==null) continue;
      const pair=groups.get(key)||[[],[]];
      pair[slot].push(second);
      groups.set(key,pair);
    }
    const size=pair=>Math.min(...pair.map(g=>g.length));
    return [...groups.values()].sort((a,b)=>size(b)-size(a) ||
      b.flat().length-a.flat().length)[0]||[[],[]];
  }
  function consolidation(points) {
    const {jumps}=Adaptive.learning(points.slice(-40).reverse());
    const groups=new Map();
    for (const jump of jumps) {
      const key=kgText(jump.from)+" → "+kgText(jump.to);
      const pair=groups.get(key)||[[],[]];
      pair[Number(jump.n>=3)].push(jump.met);
      groups.set(key,pair);
    }
    const match=[...groups].find(([,pair])=>pair.every(g=>g.length>=2));
    if (!match) return "Faltan dos saltos idénticos tras 1–2 días a la carga anterior y dos tras 3 o más.";
    const [label,pair]=match;
    const rate=g=>g.filter(Boolean).length+"/"+g.length;
    return label+" · mínimos cumplidos tras 1–2 días a la carga anterior: "+rate(pair[0])+
      "; tras 3 o más: "+rate(pair[1])+". Asociación, no causa.";
  }
  const reminders={
    rest:"Observa la espera antes de S2. Marca su inicio si quieres comparar el descanso habitual con 30 s más.",
    gap:"Observa si varía S2 según la separación entre días comparables.",
    jump:"Observa el margen al subir tras consolidar la carga. No adelantes la subida para comparar."
  };
  function reminder(kind) {
    return `<button type="button" class="button secondary full" data-observation="${kind}">Recordármelo con este equipo</button>`;
  }
  document.addEventListener("click",event=>{
    const button=event.target.closest("[data-observation]");
    if (!button || storage.readError || !button.closest("[data-lab]")) return;
    const {id,variant}=uiStats, kind=button.dataset.observation;
    if (!Object.hasOwn(reminders,kind) || !Forecast.patterns(id,variant).length) return;
    Personal.confirm({id,equipment:variant,kind:"note",text:reminders[kind]});
  });
  function observation(ex,points,kind) {
    const rest=kind==="rest", secs=ex.restSeconds;
    const labels=rest?[secs+" s",secs+30+" s"]:["48–72 h","72–120 h"];
    const pair=contrast(points,kind,secs), enough=pair.every(g=>g.length>=2);
    const rows=pair.map((group,i)=>labels[i]+": "+group.length+" días"+
      (enough?" · "+fmt(mean(group.map(r=>r.reps)))+" reps, RIR "+fmt(mean(group.map(r=>r.rir))):""));
    return `<details><summary>${rest?"¿Qué ocurre con 30 s más de descanso?":"¿Cambia S2 según la separación?"}</summary>
      <p>${rest?"Si se da esa diferencia, marca el inicio de S2. Solo cuentan esperas medidas (±10 s).":
        "Horas entre los finales de este ejercicio en dos días comparables, no entre entrenamientos cualesquiera."}</p>
      <p>${rows.join("<br>")}</p>
      <small>${enough?"Medias de S2, sin demostrar causalidad.":"Faltan datos: mínimo dos días por condición."}
      Mismo peso, reps y RIR iniciales. Se muestra el grupo con mejor cobertura. Sin pausas.</small>${reminder(kind)}</details>`;
  }
  function report(ex,now) {
    const data=samples(ex,now), last=data.at(-1), set=ex.workingSets[0];
    const head=`<h3>${ex.workingSets.length} series · S1 ${set.minReps}–${set.maxReps}</h3>`;
    if (!last) return head+"<p>Faltan días completos comparables con RIR.</p>";
    const points=data.filter(p=>kg(p)===kg(last)).slice(-20);
    const result=model(points.map(p=>p.rows[0].reps));
    const hits=points.filter(met).length;
    let text=`<p><b>${kgText(kg(last))}</b> · ${points.length} días · mínimos de reps y RIR en todas las series: ${hits}/${points.length}.</p>`;
    if (!result) text+="<p>Con cuatro días podrás ver tu tendencia de S1.</p>";
    else {
      const {best,n,value,errors,unusual,delta}=result;
      const context=Forecast.context(ex,now);
      const allowed=!context.warning && context.last.at===last.at && kg(context.last)===kg(last);
      text+=`<p>Últimos dos días frente a los dos anteriores · ${delta>0?"+":""}${fmt(delta)} reps de media en S1.
        ${unusual?"Último resultado atípico. Revisa el registro y las condiciones.":""}</p>
        <p>${allowed && !unusual?"S1 a esta carga: ≈"+fmt(value)+" reps. Probabilidad orientativa de cumplir los mínimos: "+
          Math.round(100*(hits+1)/(points.length+2))+" % (frecuencia suavizada, no garantía).":"Solo histórico. Sin proyección para hoy."}</p>
        <p><b>${names[best]}</b> · ${n} días de contraste.
        ${n>=4?"Error medio en reps de S1: "+names.map((name,i)=>name+" "+fmt(errors[i])).join(" · ")+".":"Se mantiene la media hasta contrastar al menos cuatro días posteriores."}</p>`;
    }
    text+='<details><summary>¿Me ayuda consolidar antes de subir?</summary><p>'+escapeHtml(consolidation(data))+
      '</p><small>Hasta 40 días comparables por pauta.</small>'+reminder("jump")+'</details>';
    return head+text+(ex.workingSets.length<2?"":observation(ex,points,"rest")+observation(ex,points,"gap"));
  }

  function panel(id,variant) {
    return Forecast.patterns(id,variant).length?`<details class="guidance" data-lab>
      <summary>Laboratorio · qué te funciona</summary><div data-study></div></details>`:"";
  }
  document.addEventListener("toggle",({target})=>{
    if (!target.open || storage.readError || !target.matches?.("[data-lab]")) return;
    const {id,variant}=uiStats, now=Date.now(), history=Direction.history(now);
    target.querySelector("[data-study]").innerHTML=`<p>${escapeHtml(qualityText(quality(history,id,variant)))}</p>
      <small>Todo tu historial para este equipo. Estimaciones con hasta 20 días a la última carga por pauta.
      Cada predicción se contrasta usando solo días anteriores. No cambia objetivos ni descansos.
      Abre una comparación para observar tus propios resultados sin alterar la rutina.</small>
      ${Forecast.patterns(id,variant).map(ex=>report(ex,now)).join("")}
      <details><summary>Rutina · ¿cómo llego a A tras D?</summary><p>${escapeHtml(Review.compareD(history))}</p></details>`;
  },true);
  return {samples,model,quality,qualityText,contrast,consolidation,report,panel};
})();
