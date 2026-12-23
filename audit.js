"use strict";

// Dos fuentes separadas: planes que realmente se mostraron y predicciones
// simuladas a posteriori. Ninguna escribe en el historial o decide los kg.
const Audit=(()=>{
  const I=Insights, P=Personal;
  const methods=["Equilibrada","Conservadora","Progresión","Tendencia","Separación"];
  const kinds={raise:"Subir",hold:"Mantener",reps:"Sumar reps",reduce:"Reducir",live:"Ajuste en sesión"};
  const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const median=xs=>{
    const sorted=[...xs].sort((a,b)=>a-b);
    return Math.round((sorted[Math.floor((xs.length-1)/2)]+sorted[Math.floor(xs.length/2)])/2);
  };

  function predictions(prior,day,i) {
    const days=prior.slice(-6), reps=days.map(p=>p.rows[i].reps), base=median(reps);
    const last=days.at(-1), previous=days.at(-2);
    const gain=P.met(last) && P.met(previous) && reps.at(-1)>reps.at(-2)?1:0;
    const series=reps.map((_,j)=>j), mid=mean(series);
    const slope=mean(series.map(j=>(j-mid)*reps[j]))/mean(series.map(j=>(j-mid)**2));
    const gap=I.days(last.date,day);
    const similar=days.filter((p,j)=>j>0 && Math.abs(I.days(days[j-1].date,p.date)-gap)<=1);
    const estimates=[base,Math.min(base,reps.at(-1),reps.at(-2)),reps.at(-1)+gain,
      Math.round(mean(reps)+slope*(reps.length-mid)),
      similar.length>=2?median(similar.map(p=>p.rows[i].reps)):base];
    return estimates.map(v=>Math.max(1,Math.min(Math.max(...reps)+1,v)));
  }

  // Solo días cerrados antes de la fecha a predecir. Una racha se rompe al
  // cambiar de carga, de pauta, tras una pausa larga o una fecha ambigua.
  function replay(samples,day,i,weight) {
    const streak=[];
    let until=day;
    for (const p of samples) {
      if (p.date>=until || I.days(p.date,until)>21 || P.kg(p)!==weight ||
          !p.rows[i] || p.ex.workingSets.some(t=>t.completedAt && I.dateKey(t.completedAt)!==p.date)) break;
      streak.unshift(p);
      until=p.date;
    }
    const trials=[];
    for (let j=4;j<streak.length;j++) {
      const actual=streak[j].rows[i].reps;
      trials.push(predictions(streak.slice(0,j),streak[j].date,i).map(v=>Math.abs(v-actual)));
    }
    const n=trials.length;
    if (!n) return {n,best:0};
    const errors=methods.map((_,k)=>mean(trials.map(t=>t[k])));
    let best=0;
    for (let k=1;k<methods.length;k++) {
      if (n>=4 && errors[k]<=errors[0]-.25 && errors[k]<errors[best] &&
          trials.filter(t=>t[k]<t[0]).length>n/2) best=k;
    }
    const estimates=predictions(streak,day,i);
    return {n,best,errors,estimate:estimates[best],name:methods[best]};
  }

  function records(history,id,label) {
    const list=[];
    for (const s of history) for (const ex of s.exercises) {
      if (id && ex.id!==id) continue;
      for (const t of I.done(ex)) {
        const outcome=Mentor.outcome(ex,t);
        if (!["good","easy","hard"].includes(outcome)) continue;
        const g=t.coachGoal;
        if (label && I.variant(label)!==I.variant(g.variant)) continue;
        const i=ex.workingSets.indexOf(t);
        const key=JSON.stringify([ex.id,I.variant(g.variant),ex.workingSets.map(x=>[x.minReps,x.maxReps,String(x.targetRir)])]);
        list.push({ex,t,g,i,key,day:I.dateKey(s.finishedAt),hit:outcome!=="hard",outcome});
      }
    }
    return list.sort((a,b)=>b.day.localeCompare(a.day)||a.i-b.i);
  }
  function groups(rows,key) {
    const by=new Map();
    for (const r of rows) {
      const k=key(r);
      if (!by.has(k)) by.set(k,[]);
      by.get(k).push(r);
    }
    return [...by.values()];
  }
  const score=rows=>rows.filter(r=>r.hit).length+"/"+rows.length;
  const label=r=>r.ex.name+" · "+r.g.variant+" · "+r.ex.workingSets.length+" series";

  function summary(rows) {
    if (!rows.length) return "Aún no hay propuestas evaluables. Necesito el peso propuesto, reps, RIR y ejecución sin incidencias.";
    const by=groups(rows,r=>r.g.kind).sort((a,b)=>b.filter(r=>r.hit).length/b.length-a.filter(r=>r.hit).length/a.length);
    return "Objetivos logrados: "+score(rows)+". "+by.map(xs=>kinds[xs[0].g.kind]+": "+score(xs)).join(" · ")+
      ". Por serie evaluable, no por sesión. No demuestra qué decisión causó el resultado.";
  }
  function timeline(xs) {
    const seen=new Map();
    return xs.slice(0,30).map(r=>{
      const key=[r.i,r.g.weight,r.g.reps,r.g.rir].join("/");
      const after=seen.get(key);
      if (!after || after.day!==r.day) seen.set(key,r);
      const next=after && after.day>r.day?"Repetido el "+after.day+": "+(after.hit?"logrado":"exigente"):"Sin repetición posterior comparable";
      const actual=I.row(r.t,r.ex);
      const result=r.hit?"Logrado":actual.reps<r.g.reps?"Faltaron reps":"Menos margen";
      return "<li>"+escapeHtml(r.day+" · S"+(r.i+1)+" · "+kinds[r.g.kind]+" · "+fmtN(r.g.weight)+" kg × "+r.g.reps+
        " · RIR "+r.g.rir)+"<br>"+escapeHtml(result+": "+actual.reps+" reps · RIR "+actual.rir)+
        "<br><small>"+next+"</small></li>";
    }).join("");
  }
  function clean(samples,history) {
    const dates=new Map();
    for (const s of history) for (const ex of s.exercises) dates.set(ex,I.dateKey(s.finishedAt));
    const cut=samples.findIndex(p=>dates.get(p.ex)!==p.date);
    return cut<0?samples:samples.slice(0,cut);
  }
  function models(ex,now) {
    const day=I.dateKey(now);
    const history=referenceHistory(ex.id).filter(s=>Date.parse(s.finishedAt)<=now);
    const samples=clean(Adaptive.evidence(ex,history,day),history);
    if (!samples.length) return "";
    const weight=P.kg(samples[0]);
    const tests=ex.workingSets.map((_,i)=>replay(samples,day,i,weight));
    // Una pauta se compara completa o no se muestra. No publicar errores
    // medios de distintas ventanas como si procedieran de los mismos días.
    if (!tests.length || tests.some(t=>!t.n || t.n!==tests[0].n || !t.errors)) return "";
    return `<h3>Previsión · ${fmtN(weight)} kg · ${tests.length} series</h3>
      <small>Error medio en reps sobre ${tests[0].n} días posteriores. Menor es mejor.</small>
      <ul class="pattern-list">${tests.map((t,i)=>`<li>S${i+1} · <strong>${t.name}</strong><br>
        ${methods.map((m,k)=>m+" "+fmtN(t.errors[k])).join(" · ")}</li>`).join("")}</ul>`;
  }
  function report(now,id,equipment) {
    const rows=records(Direction.history(now),id,equipment);
    const sections=groups(rows,r=>r.key).map(xs=>{
      const misses=xs.filter(r=>!r.hit), jumps=misses.filter(r=>r.g.kind==="raise");
      return `<details><summary>${escapeHtml(label(xs[0]))} · ${score(xs)}</summary>
        <p>${escapeHtml(summary(xs))}</p>
        ${misses.length?`<p>${jumps.length} de ${misses.length} fallos al subir. ${jumps.length?"Revisa el salto disponible en este equipo.":""}</p>`:""}
        <small>Últimas 30 decisiones. Seguimiento: mismo objetivo y posición, otro día.</small>
        <ul class="pattern-list">${timeline(xs)}</ul></details>`;
    });
    const forecasts=id?Forecast.patterns(id,equipment).map(ex=>models(ex,now)).join(""):"";
    return `<p>${escapeHtml(summary(rows))}</p>${sections.join("")}
      ${id?`<h3>Simulación de cinco métodos</h3>
      <small>Hasta 12 días previos a hoy a igual carga, equipo y pauta. Cada prueba usa solo días anteriores. Separación compara intervalos similares. Se mantiene la mediana salvo que otro método gane en más de la mitad de al menos 4 pruebas y reduzca el error medio ≥0,25 reps. Solo cambia la estimación, nunca el objetivo.</small>
      ${forecasts||"<p>Faltan días completos comparables para la primera prueba (mínimo 5).</p>"}`:"<p>Selecciona un ejercicio y equipo para comparar previsiones.</p>"}`;
  }
  function panel(single=false) {
    return `<details class="${single?"":"panel "}guidance" data-audit="${single?"one":"all"}">
      <summary>${single?"Decisiones y previsiones":"¿Acierta el entrenador?"}</summary><div></div></details>`;
  }
  document.addEventListener("toggle",({target})=>{
    if (!target.open || storage.readError || !target.matches?.("[data-audit]")) return;
    target.querySelector("div").innerHTML=target.dataset.audit==="one"?report(Date.now(),uiStats.id,uiStats.variant):report(Date.now());
  },true);
  return {panel,replay,clean,records,summary,report,groups};
})();
