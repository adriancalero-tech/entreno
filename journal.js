"use strict";

// Análisis de lectura. Ninguna señal escribe en el historial o en la rutina.
const Journal=(()=>{
  const I=Insights;
  const sum=(p,key)=>p.rows.reduce((n,r)=>n+r[key],0);
  const kg=p=>p.rows[0].weight;
  const effortOK=p=>p.rows.every((r,i)=>{
    const target=p.ex.workingSets[i];
    return r.reps>=target.minReps && r.rir>=parseInt(target.targetRir,10);
  });
  const trends={
    load:"Más carga",reps:"Más repeticiones",margin:"Más margen",dip:"Bajada puntual",
    decline:"Descenso repetido",flat:"Posible estancamiento",steady:"Estable",
    reset:"Vuelta tras una pausa",effort:"Revisa el esfuerzo",different:"Cambio de carga"
  };
  function signal(ex,evidence,to) {
    // Incluir el último día del informe y no inferir RIR cuando falta.
    const latest=evidence.at(-1);
    if (!latest || latest.date>to) return null;
    const samples=I.comparableDays(ex,evidence,I.plus(latest.date,1));
    const [last,prior]=samples;
    if (!last || last!==evidence.at(-1)) return null;
    const result=(kind,detail)=>({kind,detail,title:trends[kind],date:last.date});
    if (!prior) {
      const earlier=evidence.findLast(p=>p.date<last.date);
      return earlier && I.days(earlier.date,last.date)>21
        ? result("reset","Más de tres semanas sin datos comparables. Revalora la referencia al volver.") : null;
    }
    const weight=kg(last), label=kgText(weight), reps=p=>sum(p,"reps");
    const diff=reps(last)-reps(prior), margin=sum(last,"rir")-sum(prior,"rir");
    if (weight!==kg(prior)) {
      if (weight>kg(prior) && effortOK(last)) return result("load",kgText(kg(prior))+" → "+label+" con reps y RIR suficientes.");
      return result("different",kgText(kg(prior))+" → "+label+". No compares las repeticiones a distinto peso.");
    }
    const atWeight=[];
    for (const p of samples) {
      if (kg(p)!==weight) break;
      atWeight.push(p);
    }
    const moreMargin=last.rows.every((r,i)=>r.rir>=prior.rows[i].rir);
    if (!diff && margin>0 && moreMargin && last.rows.every((r,i)=>r.reps===prior.rows[i].reps))
      return result("margin",reps(last)+" reps a "+label+" con mayor RIR registrado.");
    if (diff<0 && margin<=0) {
      const third=atWeight[2];
      if (third && reps(third)>reps(prior) && sum(prior,"rir")<=sum(third,"rir"))
        return result("decline",[third,prior,last].map(reps).join(" → ")+" reps a "+label+". Revisa esfuerzo y recuperación.");
      return result("dip",diff+" reps a "+label+". Observa la próxima sesión antes de sacar conclusiones.");
    }
    if (!effortOK(last)) return result("effort","Alguna serie quedó por debajo del mínimo de reps o RIR. Prioriza el margen.");
    if (diff>0) return result("reps","+"+diff+" reps totales a "+label+(margin<0?" con menos margen.":"."));
    if (atWeight.length>=4 && atWeight.slice(0,4).every(p=>reps(p)===reps(last) &&
        sum(p,"rir")===sum(last,"rir") && effortOK(p)) &&
        last.rows.some((r,i)=>r.reps<ex.workingSets[i].maxReps))
      return result("flat","4 días con "+reps(last)+" reps a "+label+" y el mismo RIR total. Revisa técnica y descansos.");
    return result("steady",label+" · "+reps(last)+" reps. Sin un patrón claro de cambio.");
  }

  function signals(history,from,to) {
    const rows=[];
    const variants=new Map();
    for (const s of history) {
      if (!s.finishedAt || I.sessionDate(s)<from || I.sessionDate(s)>to) continue;
      for (const ex of s.exercises) for (const t of I.done(ex)) {
        const label=String(t.variant??ex.variant??"").trim();
        if (!ex.id.startsWith("3p1-") || !I.identified(label) || !offeredEquipment(ex.id,label)) continue;
        variants.set(JSON.stringify([ex.id,I.variant(label)]),{id:ex.id,label});
      }
    }
    for (const {id,label} of variants.values()) {
      const all=I.exposures(history,id,label,true).filter(p=>p.date<=to);
      const latest=all.at(-1);
      if (!latest || latest.date<from) continue;
      const item=signal(latest.ex,all,to);
      if (item) rows.push({...item,id,label,name:latest.ex.name,sets:latest.ex.workingSets.length});
    }
    return rows.sort((a,b)=>b.date.localeCompare(a.date));
  }
  function recovery(rows,wellness,to) {
    const recent=wellness.filter(w=>w.date<=to && I.days(w.date,to)<7 && Object.keys(I.fields).some(k=>w[k]));
    const tired=recent.filter(w=>w.fatigue==="Alta" || w.energy==="Baja" || w.soreness==="Intensas").length;
    const dips=new Set(rows.filter(r=>r.kind==="decline" && I.days(r.date,to)<14).map(r=>r.id)).size;
    const today=recent.find(w=>w.date===to);
    const caution=I.caution(today,true);
    let text="";
    if (I.jointWarning(today)) text=caution;
    else if (dips>=2) text="Descenso repetido en "+dips+" ejercicios en los últimos 14 días. "+
      (tired>=2?"También hay varios días con fatiga, poca energía o agujetas. Valora una descarga temporal si persiste.":"Revisa cómo estás recuperando antes de buscar nuevas marcas.");
    else if (tired>=2) text="Has registrado fatiga, poca energía o agujetas intensas en "+tired+" de los últimos 7 días. Revisa tu recuperación.";
    else if (caution) text=caution;
    return {dips,tired,text,recorded:recent.length};
  }
  function recoveryCard(history,today) {
    const rows=signals(history,I.plus(today,-13),today);
    const r=recovery(rows,state.wellness,today);
    if (!r.text || r.dips<2 && r.tired<2) return "";
    return `<aside class="recovery-flag"><strong>Revisa tu recuperación</strong><p>${escapeHtml(r.text)}</p><small>Orientativo · no cambia tu rutina.</small></aside>`;
  }
  function period(today,key) {
    const monthly=key.startsWith("month"),previous=key.endsWith("-prev");
    const start=monthly?today.slice(0,7)+"-01":I.monday(today);
    return {from:previous?(monthly?I.month(start,-1):I.plus(start,-7)):start,to:previous?I.plus(start,-1):today};
  }
  function summary(history,plans,wellness,from,to) {
    const aggregate=weeklyReport(history,plans,from,to);
    const rows=signals(history,from,to);
    const coverage=workoutProgram.days.map(day=>{
      const entries=history.filter(s=>s.dayId===day.id && s.finishedAt && I.sessionDate(s)>=from &&
        I.sessionDate(s)<=to && I.count(s));
      const complete=entries.filter(s=>sessionResult(s)==="complete").length;
      return {letter:day.letter,complete,partial:entries.length-complete};
    });
    const concerns=rows.filter(r=>["decline","effort","flat","reset","dip"].includes(r.kind));
    const gains=rows.filter(r=>["load","reps","margin"].includes(r.kind));
    return {...aggregate,coverage,gains,concerns,rows,recovery:recovery(signals(history,I.plus(to,-13),to),wellness,to)};
  }
  const options=[["week","Esta semana"],["week-prev","Semana anterior"],["month","Este mes"],["month-prev","Mes anterior"]];
  function reportHistory(now) {
    // Excluir borradores y cierres futuros. Si el cierre antiguo no se puede
    // interpretar, aggregate mantiene el recuento por fecha de inicio válida.
    return referenceHistory().filter(s=>s.finishedAt && !(Date.parse(s.finishedAt)>now));
  }
  function reportBody(key,today=I.dateKey()) {
    const {from,to}=period(today,key);
    const history=reportHistory(Date.now());
    const r=summary(history,state.plans,state.wellness,from,to);
    const minutes=Math.round(r.minutes.reduce((sum,n)=>sum+n,0));
    const headline=r.recovery.text || (r.concerns.length?"Prioridad: "+r.concerns[0].name+". "+r.concerns[0].detail:
      r.gains.length?"Consolida tu mejora en "+r.gains[0].name+" respetando el RIR.":
      r.sets?"Anota equipo y RIR para comparar tus próximas sesiones.":"No hay series efectivas en este periodo.");
    const list=items=>items.map(item=>`<li><strong>${escapeHtml(item.name)}</strong> · ${escapeHtml(item.label)}
      <small>${item.sets} series · ${fmtDay(item.date)}</small>
      <p>${item.title} · ${escapeHtml(item.detail)}</p></li>`).join("");
    const other=r.rows.filter(item=>!r.gains.includes(item)&&!r.concerns.includes(item));
    return `<p class="small muted">${fmtDay(from)} – ${fmtDay(to)} · Madrid</p>
      <div class="session-summary"><div class="stat"><strong>${r.sessions}</strong><span>ENTRENOS</span></div>
      <div class="stat"><strong>${r.partial}</strong><span>PARCIALES</span></div>
      <div class="stat"><strong>${r.sets}</strong><span>EFECTIVAS</span></div></div>
      <div class="coverage">${r.coverage.map(c=>`<span><b>${c.letter}${c.letter==="D"?"*":""}</b> ${c.complete}${c.partial?" + "+c.partial+" P":""}</span>`).join("")}</div>
      <small>Completas + parciales (P) · * D opcional</small>
      <p class="small">${r.minutes.length?minutes+" min registrados":"Sin duración registrada"}${r.due?" · Agenda: "+r.met+"/"+r.due+" completas":""}</p>
      <p class="personal small">${escapeHtml(headline)}</p>
      ${key.startsWith("week")?Interview.balance(history,state.wellness,from,to,r):Monthly.panel(history,state.wellness,from,to,r)}
      ${r.gains.length?`<h3>Tus avances</h3><ul>${list(r.gains)}</ul>`:""}
      ${r.concerns.length?`<h3>Para revisar</h3><ul>${list(r.concerns)}</ul>`:""}
      ${other.length?`<details><summary>Otros resultados · ${other.length}</summary><ul>${list(other)}</ul></details>`:""}
      ${r.highlights.length?`<details><summary>Récords de carga · ${r.highlights.length}</summary>${r.highlights.map(line=>`<p class="small">${line}</p>`).join("")}</details>`:""}
      <p class="small muted">Último resultado del periodo por ejercicio y equipo frente a días anteriores comparables. Los parciales cuentan solo con trabajo real. Recuperación: ${r.recovery.recorded} registros en los 7 días hasta el cierre. Sin registro no se presupone recuperación.</p>`;
  }
  function panel() {
    return `<details class="panel report"><summary>Informes · semana y mes</summary>
      <label>Periodo del informe<select data-report>${options.map(([value,name])=>opt(value,name,"week")).join("")}</select></label>
      <div data-report-body aria-live="polite"></div></details>`;
  }
  function update(box) {
    if (!box.open || storage.readError) return;
    box.querySelector("[data-report-body]").innerHTML=reportBody(box.querySelector("[data-report]").value);
  }
  document.addEventListener("toggle",e=>{if(e.target.matches?.(".report"))update(e.target);},true);
  document.addEventListener("change",e=>{if(e.target.matches?.("[data-report]"))update(e.target.closest(".report"));});
  return {signal,signals,recovery,recoveryCard,period,summary,reportHistory,panel,update};
})();
