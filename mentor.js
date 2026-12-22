"use strict";

// Objetivos mostrados, no reconstruidos. El resultado se deriva de la serie
// actual para que corregirla o enviarla a la papelera no duplique estadísticas.
const Mentor=(()=>{
  const I=Insights;
  const grades=["Limpia","Mejorable","Comprometida"];
  const flags=["Recorrido incompleto","Con ayuda","Molestia","Fallo de agarre","Otra máquina"];
  const limited=t=>!!t.formGrade && t.formGrade!=="Limpia" || !!t.formFlags?.length;
  const pain=t=>Array.isArray(t.formFlags) && t.formFlags.includes("Molestia");
  const discomfort=ex=>ex.status!=="skipped" && ex.workingSets.some(pain);
  const kindLabels={good:"Ajustada",hard:"Exigente",easy:"Con margen extra",changed:"Otra carga",unknown:"Sin evaluar",form:"Revisar ejecución"};
  const valid=g=>g && Number.isFinite(g.weight) && g.weight>0 && Number.isSafeInteger(g.reps) && g.reps>0 &&
    typeof g.rir==="string" && typeof g.variant==="string" && I.identified(g.variant) &&
    ["raise","reduce","reps","hold","live"].includes(g.kind) && typeof g.copied==="boolean";

  function goalData(ex,i,plan,confidence) {
    const t=plan.targets?.[i];
    if (!t || !I.identified(ex.variant) || !offeredEquipment(ex.id,ex.variant)) return "";
    const goal={weight:t.weight,reps:t.reps,rir:String(ex.workingSets[i].targetRir),variant:ex.variant,kind:plan.kind,copied:false,confidence};
    return valid(goal)?escapeHtml(JSON.stringify(goal)):"";
  }
  function capture(ex,index,i,t,copied=false) {
    if (!untouched(t) || i!==ex.workingSets.findIndex(set=>!set.completed)) return;
    const card=main.querySelector(`.exercise-card[data-exercise="${index}"] .coach`);
    if (!card?.dataset.proposal || Number(card.dataset.position)!==i) return;
    const g=JSON.parse(card.dataset.proposal);
    if (valid(g) && g.variant===ex.variant && g.rir===String(t.targetRir)) t.coachGoal={...g,copied};
  }
  function outcome(ex,t) {
    const g=t.coachGoal;
    if (!t.completed || ex.status==="skipped" || !valid(g) || !offeredEquipment(ex.id,g.variant) ||
        I.variant(g.variant)!==I.variant(t.variant??ex.variant) || g.rir!==String(t.targetRir) ||
        g.reps<t.minReps || g.reps>t.maxReps || t.linked || t.autoSource) return null;
    const row=I.row(t,ex), target=/^(\d)(?:[-–](\d))?$/.exec(g.rir);
    if (limited(t)) return "form";
    if (!row) return "unknown";
    if (row.weight!==g.weight) return "changed";
    if (!target || row.rir===null) return "unknown";
    if (row.rir<+target[1]) return "hard";
    if (row.reps<g.reps) return row.rir>+(target[2]??target[1])?"unknown":"hard";
    return row.rir>+(target[2]??target[1])?"easy":"good";
  }
  function describe(ex,t) {
    const k=outcome(ex,t), g=t.coachGoal;
    const form=[grades.includes(t.formGrade)?t.formGrade:"",...flags.filter(f=>Array.isArray(t.formFlags)&&t.formFlags.includes(f))].filter(Boolean).join(" · ");
    return [k?"Propuesta"+(g.copied?" aceptada":"")+": "+kgText(g.weight)+" × "+g.reps+" · RIR "+g.rir+" → "+kindLabels[k]:"",form].filter(Boolean).join(" · ");
  }

  function trials(history,id,label,from,to) {
    const list=[];
    if (!I.identified(label)) return list;
    for (const s of history) {
      const day=I.dateKey(s.finishedAt);
      if (!day || day<from || day>to) continue;
      for (const ex of s.exercises) {
        if (ex.id!==id) continue;
        for (const t of I.done(ex)) {
          const result=outcome(ex,t);
          if (result && I.variant(t.coachGoal.variant)===I.variant(label))
            list.push({ex,t,day,result,i:ex.workingSets.indexOf(t)});
        }
      }
    }
    return list.sort((a,b)=>b.day.localeCompare(a.day));
  }

  // Una recomendación se modera solo por resultados comparables; nunca se
  // incrementa por una estimación, ni se restaura un objetivo que ya se vetó.
  function adapt(ex,plan,history,today,session) {
    const hold=text=>({kind:"hold",text});
    const sets=I.done(ex);
    if (discomfort(ex)) return hold("Has indicado una molestia. No se propone carga para este ejercicio.");
    if (!plan.targets) return plan;
    if (sets.some(limited)) return hold("Revisa la ejecución y el equipo antes de continuar. Esta serie no justifica una subida.");
    const groups=musclesFor(ex.id,ex.variant);
    const related=session?.exercises.find(other=>other.id!==ex.id && I.done(other).some(t=>{
      if (!musclesFor(other.id,t.variant??other.variant).some(m=>groups.includes(m))) return false;
      const r=I.row(t,other);
      return limited(t) || r && r.reps<t.minReps && r.rir!=null && r.rir<parseInt(t.targetRir,10);
    }));
    if (related && ["raise","reps","live"].includes(plan.kind))
      return hold("Revisa el esfuerzo: "+related.name+" trabaja músculos comunes y registraste una dificultad. No busques una subida.");
    if (!["raise","reps","live"].includes(plan.kind) || !I.identified(ex.variant)) return plan;
    const past=trials(history,ex.id,ex.variant,I.plus(today,-56),I.plus(today,-1));
    for (const [i,goal] of plan.targets.entries()) {
      if (ex.workingSets[i].completed) continue;
      const attempts=new Map();
      for (const x of past) {
        if (x.i!==i || !["good","hard","easy"].includes(x.result) ||
            x.t.coachGoal.weight!==goal.weight || x.t.coachGoal.reps!==goal.reps ||
            x.ex.workingSets.length!==ex.workingSets.length ||
            !x.ex.workingSets.every((t,j)=>["minReps","maxReps","targetRir"].every(k=>String(t[k])===String(ex.workingSets[j][k])))) continue;
        if (!attempts.has(x.day)) attempts.set(x.day,x.result);
        if (attempts.size===2) break;
      }
      if (attempts.size!==2 || ![...attempts.values()].every(k=>k==="hard")) continue;
      const why="S"+(i+1)+": "+kgText(goal.weight)+" × "+goal.reps+" resultó exigente en los dos últimos intentos comparables. ";
      if (goal.reps>ex.workingSets[i].minReps && plan.kind!=="raise") {
        const targets=plan.targets.map((g,j)=>j===i?{...g,reps:g.reps-1}:g);
        return {...plan,kind:sets.length?"live":"hold",targets,text:why+"Una repetición menos en esa serie, respetando el RIR."};
      }
      const previous=plan.trend?.weight;
      if (plan.kind==="raise" && previous>0 && previous<goal.weight)
        return {kind:"hold",weight:previous,targets:ex.workingSets.map(t=>({weight:previous,reps:t.minReps})),text:why+"Consolida la carga anterior antes de volver a intentarlo."};
      return hold(why+"Revisa la carga antes de repetir ese objetivo.");
    }
    return plan;
  }

  function contrasts(days) {
    // Dividir por la mediana personal, nunca por un umbral de salud.
    const notes=[];
    const avg=(rows,k)=>fmtN(rows.reduce((n,r)=>n+r[k],0)/rows.length);
    for (const [key,label,unit] of [["days","Separación","días"],["work","Trabajo previo","series"],["gap","Intervalo registrado","s"],["energy","Energía",""]]) {
      const known=days.filter(d=>d[key]!=null).sort((a,b)=>a[key]-b[key]);
      if (known.length<4) continue;
      const split=known[Math.floor((known.length-1)/2)][key];
      const low=known.filter(d=>d[key]<=split), high=known.filter(d=>d[key]>split);
      if (low.length<2 || high.length<2) continue;
      const group=rows=>{
        const values=rows.map(d=>key==="energy"?I.fields.energy[d[key]]:d[key]);
        const range=values[0]===values.at(-1)?values[0]:values[0]+"–"+values.at(-1);
        return range+" "+unit+" ("+rows.length+" días): "+avg(rows,"reps")+" reps · RIR "+avg(rows,"rir");
      };
      notes.push(`<p><b>${label}</b><br>${escapeHtml(group(low))}<br>${escapeHtml(group(high))}</p>`);
    }
    return notes.length?`<p>Medias a igual carga: reps totales y RIR por serie. Compara el margen antes de interpretar una diferencia.</p>${notes.join("")}`:"";
  }

  function profile(id,label,from,to) {
    if (!I.identified(label) || !offeredEquipment(id,label)) return "";
    const history=referenceHistory(id,true).filter(s=>s.finishedAt && I.dateKey(s.finishedAt)<=to);
    const results=trials(history,id,label,from,to);
    const counts=k=>results.filter(x=>x.result===k).length;
    const evidence=I.exposures(history,id,label,true).filter(x=>x.date>=from && x.date<=to);
    // Perfil retrospectivo: una parcial no borra el patrón anterior. Para
    // proponer un peso sí se conserva la interrupción de la serie histórica.
    const complete=evidence.filter(p=>p.full && !p.linked && p.rows.every(r=>r.rir!==null));
    const last=complete.at(-1);
    const samples=last?I.comparableDays(last.ex,complete,I.plus(last.date,1)):[];
    const weight=samples[0]?.rows[0].weight;
    const typical=weight && I.profile(last.ex,samples,weight);
    const context=[],days=[];
    if (typical) {
      const prefix=samples.slice(0,typical.n);
      const volume=new Map();
      const firstDay=history.reduce((old,s)=>I.sessionDate(s) && I.sessionDate(s)<old?I.sessionDate(s):old,to);
      for (const s of history) for (const ex of s.exercises) {
        const date=I.dateKey(s.finishedAt);
        for (const t of I.done(ex)) if (I.primary(ex,t)===I.primary(last.ex,last.ex.workingSets[0]))
          volume.set(date,(volume.get(date)||0)+1);
      }
      for (const [i,p] of prefix.entries()) {
        const sets=p.ex.workingSets;
        const gaps=sets.slice(1).map((t,j)=>(Date.parse(t.completedAt)-Date.parse(sets[j].completedAt))/1000);
        const interval=gaps.length && gaps.every(n=>n>0 && n<=900)?Math.round(gaps.reduce((a,b)=>a+b)/gaps.length):null;
        const prior=prefix[i+1];
        const work=I.days(firstDay,p.date)<7?null:
          [...volume].reduce((n,[date,v])=>date<p.date && I.days(date,p.date)<=7?n+v:n,0);
        const w=todayWellness(p.date);
        days.push({gap:interval,work,days:prior?I.days(prior.date,p.date):null,
          energy:w?.energy?I.fields.energy.indexOf(w.energy):null,
          reps:p.rows.reduce((n,r)=>n+r.reps,0),rir:p.rows.reduce((n,r)=>n+r.rir,0)/p.rows.length});
        const note=[w?.energy && "energía "+w.energy,w?.sleep && "sueño "+w.sleep,w?.fatigue && "fatiga "+w.fatigue].filter(Boolean).join(" · ");
        context.push(`<li><b>${fmtDay(p.date)} · ${p.rows.map(r=>r.reps).join(" / ")} reps</b>
          <small>RIR ${sets.map(t=>escapeHtml(t.actualRir)).join(" / ")}${prior?" · "+I.days(prior.date,p.date)+" días desde el anterior":""}
          ${interval?" · "+interval+" s entre registros de media":""} · ${work==null?"sin semana previa completa":work+" series previas en 7 días"}${note?" · "+escapeHtml(note):""}</small></li>`);
      }
    }
    const lastResult=results[0];
    const learning=Adaptive.feedbackText(samples);
    const contextNotes=Adaptive.context(samples,history);
    return `<details class="trainer-profile"><summary>Memoria del entrenador · ${results.length} ${results.length===1?"propuesta":"propuestas"}</summary>
      ${learning?`<p>${escapeHtml(learning)}</p>`:""}
      ${contextNotes?`<p>${escapeHtml(contextNotes)}</p><small>Reps totales de media a igual carga. Son coincidencias, no causas.</small>`:""}
      ${results.length?`<p>${Object.entries(kindLabels).map(([k,name])=>counts(k)?name+": "+counts(k):"").filter(Boolean).join(" · ")}</p>
        <p>Última · ${fmtDay(lastResult.day)} · S${lastResult.i+1}<br>${escapeHtml(describe(lastResult.ex,lastResult.t))}
        <br>Real: ${escapeHtml(kgText(lastResult.t.weight)+" × "+repText(lastResult.t)+" · RIR "+(lastResult.t.actualRir||"—"))}</p>`:
        "<p>Aún no hay propuestas registradas en este periodo. Los pesos anteriores siguen sirviendo de referencia.</p>"}
      <small>Solo series realizadas. Cambiar de peso, no anotar el RIR o indicar una incidencia no cuenta como fallo.</small>
      ${typical?`<p><b>Tu patrón a ${kgText(weight)}</b> · ${typical.typical.join(" / ")} reps habituales por serie.
        Cambio habitual de primera a última: ${typical.typical.at(-1)-typical.typical[0]} reps.</p>
        ${contrasts(days)}<ul>${context.join("")}</ul><small>Series previas del grupo principal. El intervalo no mide el descanso real. Estas coincidencias no demuestran una causa. RIR 4+ cuenta como 4.</small>`:
        "<p>El patrón necesita tres días comparables con el mismo peso, equipo, series y RIR registrado.</p>"}
      </details>`;
  }

  function controls(t,index,i,history=false) {
    const button=(value,selected)=>`<button type="button" data-action="form-mark" data-value="${value}" aria-pressed="${selected}">${value}</button>`;
    const marks=Array.isArray(t.formFlags)?t.formFlags:[];
    return `<div class="form-check" data-exercise="${index}" data-set="${i}" data-edit="${history}">
      <small>Técnica · opcional</small><div>${grades.map(v=>button(v,t.formGrade===v)).join("")}</div>
      <details><summary>Incidencias${marks.length?" · "+marks.length:""}</summary>
        <div>${flags.map(v=>button(v,marks.includes(v))).join("")}</div>
      </details></div>`;
  }
  function mark(btn) {
    const box=btn.closest(".form-check"), {exercise,set,edit}=box.dataset;
    const isDraft=edit==="true";
    const source=isDraft?historyDraft:state.activeSession;
    if (!source || source.pausedAt && !isDraft) return;
    const session=isDraft?source:structuredClone(source);
    const ex=session.exercises[+exercise], t=ex?.workingSets[+set];
    if (!t || ex.status==="skipped") return;
    const v=btn.dataset.value;
    if (grades.includes(v)) {
      if (t.formGrade===v) delete t.formGrade;
      else t.formGrade=v;
    } else if (flags.includes(v)) {
      const selection=new Set(Array.isArray(t.formFlags)?t.formFlags:[]);
      if (selection.has(v)) selection.delete(v);else selection.add(v);
      if (selection.size) t.formFlags=[...selection];else delete t.formFlags;
    } else return;
    if (!isDraft) {
      if (!storage.save({...state,activeSession:session},false,true)) return;
      state={...state,activeSession:session};
      if (v==="Molestia" || +set===0) {
        const card=box.closest(".exercise-card");
        const warmups=card.querySelector(".warmup-sets");
        if (warmups) warmups.innerHTML=ex.warmupSets.map((w,i)=>renderWarmupSet(ex,w,+exercise,i)).join("");
        for (const shortcuts of card.querySelectorAll(".fast"))
          shortcuts.outerHTML=shortcutButtons(ex,+exercise,+shortcuts.dataset.row);
        const panel=card.querySelector(".coach");
        if (!t.completed && panel) replaceCoach(panel,ex,+exercise);
      }
      refreshCoach(box,ex);
    }
    const marks=t.formFlags??[];
    box.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(t.formGrade===b.dataset.value || marks.includes(b.dataset.value))));
    box.querySelector("summary").textContent="Incidencias"+(marks.length?" · "+marks.length:"");
  }
  return {limited,pain,discomfort,goalData,capture,outcome,describe,adapt,trials,profile,controls,mark};
})();
