"use strict";

// Lectura del entrenamiento tal como se registró. No añade campos al historial.
const Debrief=(()=>{
  const I=Insights;
  function assess(ex,set) {
    const row=I.row(set,ex), index=ex.workingSets.indexOf(set);
    const lo=Number(set.minReps), hi=Number(set.maxReps);
    const hasRange=Number.isInteger(lo) && lo>0 && Number.isInteger(hi) && hi>=lo;
    const target=/^(\d)(?:[-–](\d))?$/.exec(String(set.targetRir??"").trim());
    const reps=!row || !hasRange ? null : row.reps<lo ? "low" :
      Math.max(row.left,row.right??0)>hi ? "high" : "ok";
    const effort=!target || row?.rir==null ? null : row.rir<+target[1] ? "hard" :
      row.rir>+(target[2]??target[1]) ? "easy" : "ok";
    const label=String(set.variant??ex.variant??"").trim();
    const previous=ex.workingSets[index-1];
    const gap=previous?.completed ? (Date.parse(set.completedAt)-Date.parse(previous.completedAt))/1000 : NaN;
    const short=gap>=1 && gap<ex.restSeconds ? Math.floor(gap) : null;
    return {set,row,index,label,reps,effort,short,hasRange,needsRir:!!target};
  }

  // Solo ejercicios completos y días anteriores. Un cambio de carga no se
  // interpreta como una ganancia o pérdida de repeticiones.
  function compare(ex,sets,prior,date) {
    const note=text=>({text});
    const label=sets[0].label;
    if (sets.some(s=>Mentor.limited(s.set))) return note("Sin comparación por la técnica o incidencia anotada.");
    if (!I.identified(label) || !offeredEquipment(ex.id,label) ||
        sets.some(s=>I.variant(s.label)!==I.variant(label) || s.set.linked)) return note("Sin comparación: confirma el mismo equipo en todas las series.");
    if (sets.length!==ex.workingSets.length || sets.some(s=>!s.reps || !s.effort)) return note("");
    const weight=sets[0].row.weight;
    if (!weight || sets.some(s=>s.row.weight!==weight)) return note("Sin comparación de totales: carga variable o sin lastre.");
    const samples=I.comparableDays(ex,I.exposures(prior,ex.id,label,true),date);
    const prev=samples[0];
    if (!prev) return note("Sin un día reciente comparable con todas las series y el RIR.");
    const before=prev.rows[0].weight;
    const ref="Frente al "+fmtDay(prev.date)+(prev.automatic?" (referencia recuperada)":"")+": ";
    if (before!==weight) return note(ref+kgText(before)+" → "+kgText(weight)+". No se comparan reps a distinto peso.");
    const patterns=[];
    for (const s of sets) {
      const last=prev.rows[s.index];
      if (s.effort==="hard" && last.rir<parseInt(s.set.targetRir,10))
        patterns.push("S"+(s.index+1)+" · Dos días a "+kgText(weight)+" con poco margen (RIR "+last.rir+" → "+s.row.rir+", objetivo "+s.set.targetRir+"). Revisa el peso antes de subir.");
      else if (s.reps==="low" && last.reps<s.set.minReps)
        patterns.push("S"+(s.index+1)+" · Dos días a "+kgText(weight)+" por debajo del mínimo ("+last.reps+" → "+s.row.reps+" reps). Revisa la carga y el descanso.");
    }
    const delta=sets.reduce((n,s,i)=>n+s.row.reps-prev.rows[i].reps,0);
    const less=sets.filter((s,i)=>s.row.rir<prev.rows[i].rir);
    const more=sets.filter((s,i)=>s.row.rir>prev.rows[i].rir);
    const margin=less.length && more.length?"el RIR varió según la serie":
      less.length?"con menos margen en "+less.map(s=>"S"+(s.index+1)).join(", "):
      more.length?"con más margen en "+more.map(s=>"S"+(s.index+1)).join(", "):"con el mismo RIR";
    const typical=I.profile(ex,samples,weight);
    const baseline=typical?" En tus "+typical.n+" días anteriores a esta carga: "+typical.typical.join(" / ")+" reps habituales; aquí: "+sets.map(s=>s.row.reps).join(" / ")+".":"";
    const text=ref+(delta?(delta>0?"+":"")+delta+" reps":"mismas reps totales")+" a "+kgText(weight)+", "+margin+"."+baseline;
    if (patterns.length) return {text,priority:[0,patterns[0]]};
    const older=samples[1];
    if (delta<0 && !more.length && older?.rows[0].weight===weight &&
        prev.rows.every((r,i)=>r.rir<=older.rows[i].rir)) {
      const total=rows=>rows.reduce((n,r)=>n+r.reps,0);
      const first=total(older.rows), second=total(prev.rows);
      if (first>second) return {text,priority:[3,first+" → "+second+" → "+(second+delta)+" reps a "+kgText(weight)+". Dos descensos sin ganar margen. Revisa la recuperación."]};
    }
    return {text};
  }

  function focus(ex,sets) {
    if (sets.some(s=>Mentor.pain(s.set))) return [-2,"Molestia registrada. No se propone una subida."];
    if (sets.some(s=>Mentor.limited(s.set))) return [-1,"Revisa la técnica o incidencia registrada. No se usa para justificar subidas."];
    const hard=sets.find(s=>s.effort==="hard"), low=sets.find(s=>s.reps==="low");
    const high=sets.find(s=>s.reps==="high"), invalid=sets.find(s=>!s.row);
    const missing=sets.find(s=>s.needsRir && s.effort===null);
    const at=s=>"S"+(s.index+1)+" · ";
    if (hard) return [1,at(hard)+"RIR "+hard.row.rir+" frente a "+hard.set.targetRir+". Recupera margen antes de buscar más reps."];
    if (low) return [2,at(low)+low.row.reps+" de "+low.set.minReps+" reps mínimas. Revisa la carga y el descanso antes de subir."];
    if (invalid) return [3,at(invalid)+"faltan datos válidos de carga o reps. Revisa el registro."];
    if (high) return [4,at(high)+"superaste el máximo de "+high.set.maxReps+" reps. Respeta el rango y revisa el RIR."];
    if (missing) return [5,at(missing)+"sin RIR registrado. Anótalo para valorar el esfuerzo."];
    if (sets.some(s=>!s.reps)) return [6,"Sin rango de repeticiones evaluable."];
    const short=sets.find(s=>s.short);
    if (short) return [7,at(short)+"comprueba si respetaste los "+ex.restSeconds+" s de descanso."];
    if (sets.length!==ex.workingSets.length) return [8,"Reps en rango en las series realizadas. Faltan series para comparar el ejercicio."];
    if (sets.every(s=>s.effort && s.row.reps===+s.set.maxReps)) return [9,"Techo del rango con margen suficiente. Consulta la propuesta al repetir el equipo."];
    const easy=sets.find(s=>s.effort==="easy");
    if (easy) return [10,at(easy)+"más margen del previsto. Comprueba el RIR al repetir esta carga."];
    return [11,sets.every(s=>s.effort==="ok")?"Reps y RIR dentro del objetivo.":"Reps dentro del objetivo."];
  }

  function evaluate(session,history,wellness,now=Date.now()) {
    const date=I.sessionDate(session);
    const prior=history.filter(s=>s.id!==session.id && s.finishedAt && I.dateKey(s.finishedAt)<date);
    const items=[];
    for (const ex of session.exercises) {
      const sets=I.done(ex).map(t=>assess(ex,t));
      if (!sets.length) continue;
      const {text:comparison,priority}=I.validDay(date)?compare(ex,sets,prior,date):{text:""};
      const normal=focus(ex,sets);
      const [rank,action]=priority && priority[0]<normal[0]?priority:normal;
      items.push({ex,sets,rank,action,comparison});
    }
    const rows=items.flatMap(item=>item.sets);
    const score=key=>{
      const known=rows.filter(s=>s[key]);
      return {within:known.filter(s=>s[key]==="ok").length,known:known.length};
    };
    const priority=items.reduce((best,item)=>!best || item.rank<best.rank?item:best,null);
    const day=session.finishedAt?I.dateKey(session.finishedAt):I.dateKey(now);
    const w=wellness.find(w=>w.date===day);
    const warning=I.caution(w,items.some(item=>item.ex.group==="lower")).replace("hoy",session.finishedAt?"ese día":"hoy");
    const headline=warning || (priority?priority.ex.name+" · "+priority.action:"Sin series efectivas confirmadas.");
    return {items,headline,warning,reps:score("reps"),effort:score("effort"),done:rows.length,
      missing:rows.filter(s=>s.needsRir && !s.effort && s.row).length,
      unequal:rows.filter(s=>s.row?.right!=null && s.row.left!==s.row.right).length,
      skipped:session.exercises.filter(ex=>ex.status==="skipped").length,
      warmups:session.exercises.filter(ex=>ex.status!=="skipped").reduce((n,ex)=>n+(ex.warmupSets??[]).filter(s=>s.status==="completed").length,0)};
  }

  function setLine(s,showLabel,ex) {
    const {set,row}=s;
    const label=showLabel?" · "+(s.label||"Sin equipo identificado"):"";
    const reps=row?kgText(row.weight)+" × "+repText(set):"Datos incompletos";
    const rir=row?.rir!=null?" · RIR "+set.actualRir:s.needsRir?" · Sin RIR":"";
    const notes=[];
    const coaching=Mentor.describe(ex,set);
    if (s.reps==="low") notes.push("Por debajo del mínimo");
    if (s.reps==="high") notes.push("Por encima del rango");
    if (s.effort==="hard") notes.push("Menos margen");
    if (s.effort==="easy") notes.push("Más margen");
    if (s.short) notes.push(s.short+" s entre registros");
    return `<li><b>S${s.index+1}</b><div>${escapeHtml(reps+rir+label)}
      <small>${escapeHtml([s.hasRange?set.minReps+"–"+set.maxReps+" reps":"Sin rango",set.targetRir?"RIR "+set.targetRir:""].filter(Boolean).join(" · "))}</small>
      ${coaching?`<small>${escapeHtml(coaching)}</small>`:""}
      ${notes.length?`<span>${notes.join(" · ")}</span>`:""}</div></li>`;
  }
  function body(report) {
    const {items,done,missing,unequal,skipped,warmups}=report;
    const ratio=r=>r.known?r.within+"/"+r.known:"—";
    return `<div class="review-stats"><div><b>${done}</b>Efectivas</div>
      <div><b>${ratio(report.reps)}</b>Reps en rango</div><div><b>${ratio(report.effort)}</b>RIR en rango</div></div>
      <small>Solo series evaluables por objetivo. ${missing?missing+" sin RIR. ":""}${warmups} aproximaciones aparte · ${skipped} ejercicios omitidos.</small>
      ${unequal?`<p>Reps distintas entre lados en ${unequal} ${unequal===1?"serie":"series"}. Se compara el lado con menos reps y se comprueba el rango en ambos.</p>`:""}
      ${items.map(({ex,sets,action,comparison})=>{
        const mixed=sets.some(s=>I.variant(s.label)!==I.variant(sets[0].label));
        return `<details class="review-item"><summary>${escapeHtml(ex.name)} · ${sets.length}/${ex.workingSets.length}
          <small>${escapeHtml(mixed?"Varios equipos":sets[0].label||"Equipo sin identificar")}</small></summary>
          <p>${escapeHtml(action)}</p>${comparison?`<p class="personal">${escapeHtml(comparison)}</p>`:""}
          <ul>${sets.map(s=>setLine(s,mixed,ex)).join("")}</ul></details>`;
      }).join("")}
      <small>El intervalo entre registros no mide el descanso real. Las comparaciones usan días anteriores con igual equipo y objetivos. No se evalúa la técnica.</small>`;
  }

  function read(session) {return evaluate(session,referenceHistory(undefined,true),state.wellness);}
  function panel(session,mode) {
    if (!session || !I.count(session)) return "";
    const lazy=mode==="history";
    const date=I.sessionDate(session);
    const title=lazy?"Analizar esta sesión":mode==="live"?"Entrenador en directo":
      "Último entreno · "+session.dayName+(I.validDay(date)?" · "+fmtDay(date):"");
    const report=lazy?null:read(session);
    return `<details class="session-review ${lazy?"":"panel"}" data-review="${mode}">
      <summary>${escapeHtml(title)}${report?`<span>${escapeHtml(report.headline)}</span>`:""}</summary>
      <div data-breakdown>${mode==="live"?liveNote(session):""}${report?body(report):""}</div></details>`;
  }
  function liveNote(s) {
    const note=Review.live(s);
    return note?`<p class="pre-session-note">${escapeHtml(note)}</p>`:"";
  }
  function refreshLive() {
    const box=main.querySelector('[data-review="live"]');
    if (!box || !state.activeSession) return;
    const report=read(state.activeSession);
    box.querySelector("summary span").textContent=report.headline;
    const target=box.querySelector("[data-breakdown]");
    const expanded=Array.from(target.querySelectorAll("details"),item=>item.open);
    target.innerHTML=liveNote(state.activeSession)+body(report);
    target.querySelectorAll("details").forEach((item,i)=>item.open=expanded[i]);
  }
  document.addEventListener("toggle",e=>{
    const box=e.target;
    if (!box.open || !box.matches?.('[data-review="history"]') || storage.readError) return;
    const session=state.history.find(s=>s.id===box.closest(".history-item")?.dataset.session);
    if (!session) return;
    const report=read(session);
    box.querySelector("[data-breakdown]").innerHTML=`<p>${escapeHtml(report.headline)}</p>`+body(report);
  },true);
  return {evaluate,body,panel,refreshLive};
})();
