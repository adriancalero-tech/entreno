"use strict";

// Las respuestas previas son el registro diario ya existente, no una copia.
const Interview=(()=>{
  const I=Insights;
  const before={
    sleep:["Sueño",I.fields.sleep],energy:["Energía",I.fields.energy],
    pain:["Molestias",I.fields.pain],fatigue:["Recuperación muscular",["Alta","Media","Baja"],["Poca","Media","Buena"]]
  };
  const after={
    difficulty:["Dificultad",["Fácil","Media","Difícil"]],
    reserve:["Energía al terminar",["Poca","Media","Alta"]],
    accuracy:["Pesos sugeridos",["Bajos","Bien","Altos","Sin usar"]]
  };
  const reason=["¿Por qué terminaste antes?",["Tiempo","Fatiga","Otro"]];
  const questions=s=>s.finishedAt && sessionResult(s)==="partial"?{...after,reason}:after;
  const worked=s=>s.exercises.filter(ex=>I.done(ex).length);
  function survey(s) {
    const saved=s.exitSurvey, result={};
    if (!saved || !I.count(s)) return result;
    for (const [k,[,values]] of Object.entries(questions(s))) if (values.includes(saved[k])) result[k]=saved[k];
    if (typeof saved.hardest==="string" && worked(s).some(ex=>ex.id===saved.hardest)) result.hardest=saved.hardest;
    return result;
  }
  function choices(fields,values) {
    return Object.entries(fields).map(([k,[title,items,labels=items]])=>`<div role="group" aria-label="${title}">
      <span>${title}</span><div class="pulse-options">${items.map((v,i)=>`<button type="button" data-pulse="${k}" data-answer="${v}" aria-pressed="${values[k]===v}">${labels[i]}</button>`).join("")}</div></div>`).join("");
  }
  function preview(question="") {
    const date=I.dateKey(), w=todayWellness(date)||{};
    return `<details class="pulse" data-before="${date}"><summary>${question||"¿Cómo llegas hoy?"} · ${Object.keys(before).filter(k=>w[k]).length}/4</summary>
      <p class="small muted">Opcional · Se guarda en Recuperación de hoy. Toca otra vez para quitar.</p>
      ${choices(before,w)}<p class="small" role="status">${escapeHtml(I.caution(w,true))}</p></details>`;
  }
  function closing(s,finished=false) {
    if (!s || !I.count(s) || finished && I.dateKey(s.finishedAt)!==I.dateKey()) return "";
    const values=survey(s);
    return `<details class="pulse${finished?" panel":""}" data-survey="${escapeHtml(s.id)}" data-closed="${finished}">
      <summary>¿Cómo ha ido${finished?" "+escapeHtml(s.dayName):""}? · ${Object.keys(values).length}/${Object.keys(questions(s)).length+1}</summary>
      <p class="small muted">Opcional · Se guarda con la sesión. Toca otra vez para quitar.</p>
      ${choices(questions(s),values)}
      <label>¿Qué ejercicio te costó más?<select data-hardest>${opt("","Sin indicar",values.hardest||"")}${worked(s).map(ex=>opt(ex.id,ex.name,values.hardest)).join("")}</select></label>
      <p class="small" role="status"></p></details>`;
  }
  function record(s) {
    const answers=survey(s), labels=Object.entries(questions(s)).filter(([k])=>answers[k]).map(([k,[title]])=>title+": "+answers[k]);
    if (answers.hardest) labels.push("Más difícil: "+worked(s).find(ex=>ex.id===answers.hardest).name);
    return labels.length?`<p class="small personal">${escapeHtml(labels.join(" · "))}</p>`:"";
  }
  function respond(el) {
    const box=el.closest(".pulse"), today=I.dateKey(), k=el.dataset.pulse||"hardest";
    const pre=box.hasAttribute("data-before"), closed=box.dataset.closed==="true";
    const s=pre?null:closed?state.history.find(x=>x.id===box.dataset.survey):state.activeSession;
    if (pre?box.dataset.before!==today || state.activeSession:
      !s || s.id!==box.dataset.survey || !I.count(s) || (closed?I.dateKey(s.finishedAt)!==today:s.pausedAt)) {
      render();notify("Revisa la fecha y la sesión antes de responder.");return;
    }
    const values=pre?{date:today,...todayWellness(today)}:survey(s);
    if (k==="hardest" && !pre) {
      if (el.value && worked(s).some(ex=>ex.id===el.value)) values.hardest=el.value;
      else delete values.hardest;
    } else {
      const fields=pre?before:questions(s), v=el.dataset.answer;
      if (!Object.hasOwn(fields,k) || !fields[k][1].includes(v)) return;
      if (values[k]===v) delete values[k]; else values[k]=v;
    }
    const next={...state};
    if (pre) {
      next.wellness=state.wellness.filter(w=>w.date!==today);
      if (Object.keys(values).length>1) next.wellness.push(values);
    } else {
      const updated={...s};
      if (Object.keys(values).length) updated.exitSurvey=values; else delete updated.exitSurvey;
      if (closed) next.history=state.history.map(x=>x===s?updated:x);
      else next.activeSession=updated;
    }
    if (!storage.save(next,false,true)) {
      if (k==="hardest") el.value=survey(s).hardest||"";
      return;
    }
    state=next;
    if (pre) {
      renderDay();
      const panel=main.querySelector("[data-before]");
      panel.open=true;
      panel.querySelector(`[data-pulse="${k}"][data-answer="${el.dataset.answer}"]`).focus({preventScroll:true});
    } else {
      for (const b of box.querySelectorAll("[data-pulse]")) b.setAttribute("aria-pressed",values[b.dataset.pulse]===b.dataset.answer);
      const title=box.querySelector("summary");
      title.textContent=title.textContent.replace(/\d+\/\d+$/,Object.keys(values).length+"/"+(Object.keys(questions(s)).length+1));
      box.querySelector("[role=status]").textContent="Valoración guardada";
      if (closed) for (const report of main.querySelectorAll(".report[open]")) Journal.update(report);
    }
  }

  // Asociaciones descriptivas por día, no inferimos causas ni cambiamos la carga.
  function balance(history,wellness,from,to,r) {
    const sessions=history.filter(s=>s.finishedAt && I.count(s) && I.sessionDate(s)>=from && I.sessionDate(s)<=to);
    if (!sessions.length) return "";
    const answers=sessions.map(survey), hard=answers.filter(v=>v.difficulty==="Difícil" || v.reserve==="Poca").length;
    const rated=answers.filter(v=>v.accuracy && v.accuracy!=="Sin usar");
    const high=rated.filter(v=>v.accuracy==="Altos").length, low=rated.filter(v=>v.accuracy==="Bajos").length;
    const names=answers.flatMap((v,i)=>v.hardest?[worked(sessions[i]).find(ex=>ex.id===v.hardest).name]:[]);
    const rows=[];
    for (const s of sessions) for (const ex of worked(s)) for (const t of I.done(ex)) {
      const row=I.row(t,ex), target=parseInt(t.targetRir,10);
      if (row && !Mentor.limited(t) && row.rir!==null && Number.isFinite(target))
        rows.push({date:I.dateKey(t.completedAt)||I.sessionDate(s),hit:row.rir>=target && row.reps>=t.minReps});
    }
    const ratio=items=>items.filter(t=>t.hit).length+"/"+items.length;
    const good=r.gains[0], issue=r.concerns[0];
    const points=[];
    if (r.recovery.text) points.push("Revisa tu recuperación antes de progresar. D sigue siendo opcional.");
    if (high || hard) points.push("Contrasta las cargas con el RIR real"+(names.length?" en "+names[0]:"")+" antes de añadir kilos.");
    if (issue) points.push(issue.name+" · "+issue.label+": compara la próxima primera serie con la anterior sin forzar el margen.");
    if (low && !high) points.push("Si los pesos te parecieron bajos, confirma el rango y el RIR antes de subir.");
    if (good && !r.recovery.text) points.push("Consolida el avance en "+good.name+" con el mismo equipo.");
    if (rows.length<r.sets) points.push("Completa el RIR cuando proceda y anota la variante exacta.");
    if (!points.length) points.push("Mantén la continuidad de A, B y C. Valora D solo si estás recuperado.");
    const groups=[[],[]];
    for (const w of wellness) {
      if (w.date<from || w.date>to || !w.sleep || !w.energy || !w.fatigue || !w.pain) continue;
      const group=I.caution(w,true) || w.sleep==="Malo"?0:1;
      groups[group].push(...rows.filter(t=>t.date===w.date));
    }
    const contrast=groups.every(g=>new Set(g.map(t=>t.date)).size>=2)?
      "Con sueño malo o señales de cautela: "+ratio(groups[0])+" series en objetivo; sin esas señales: "+ratio(groups[1])+". Pueden ser ejercicios distintos; no implica causalidad.":"";
    const text=[
      rows.length?ratio(rows)+" series evaluables con mínimo de reps y margen de RIR.":"Sin suficientes datos de reps y RIR.",
      hard?"Sesiones difíciles o con poca energía al terminar: "+hard+".":"",
      names.length?"Mayor dificultad: "+[...new Set(names)].join(", ")+".":"",
      rated.length?"Pesos sugeridos · adecuados: "+(rated.length-high-low)+", altos: "+high+", bajos: "+low+".":"",
      contrast
    ].filter(Boolean);
    return `<section data-coach-week><h3>Balance semanal</h3><p class="small">${escapeHtml(text.join(" "))}</p>
      <strong>Prioridades para la próxima semana</strong><ol>${points.slice(0,3).map(p=>`<li>${escapeHtml(p)}</li>`).join("")}</ol></section>`;
  }
  return {preview,closing,respond,survey,record,balance};
})();
