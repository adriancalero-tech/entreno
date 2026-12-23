"use strict";

// Análisis por equipo y pauta. Reutiliza el filtro de días completos de Insights
// y los objetivos que realmente se mostraron, no reconstruye consejos antiguos.
const Adaptive=(()=>{
  const I=Insights, M=Mentor;
  const total=p=>p.rows.reduce((n,r)=>n+r.reps,0);
  const kg=p=>p.rows[0].weight;
  const ok=p=>p.rows.every((r,i)=>r.reps>=p.ex.workingSets[i].minReps && r.rir>=parseInt(p.ex.workingSets[i].targetRir,10));
  const enough=p=>p.rows.every((r,i)=>r.reps>=p.ex.workingSets[i].maxReps) && ok(p);
  function learning(samples) {
    const jumps=[],reps=[],feedback=[];
    for (let i=0;i<samples.length;i++) {
      const p=samples[i], prior=samples[i+1], next=samples[i-1];
      if (prior && kg(p)>kg(prior)) {
        let n=1;
        while (samples[i+1+n] && kg(samples[i+1+n])===kg(prior)) n++;
        jumps.push({from:kg(prior),to:kg(p),met:ok(p),n});
      }
      if (prior && kg(p)===kg(prior)) reps.push(total(p)>total(prior) && ok(p));
      const first=p.ex.workingSets[0], result=M.outcome(p.ex,first);
      if (first.coachGoal?.kind!=="raise" || !["good","hard","easy"].includes(result)) continue;
      const follow=!next?null:kg(next)<kg(p)?"down":ok(next)?"met":"hard";
      feedback.push({date:p.date,result,follow});
    }
    const recent=feedback.slice(0,6), hard=recent.filter(x=>x.result==="hard").length;
    const caution=recent.length>=4 && hard*3>=recent.length*2 && recent[0].result==="hard";
    return {jumps,reps,feedback,caution,hard};
  }
  function feedbackText(samples) {
    const {jumps,reps,feedback,caution,hard}=learning(samples);
    const notes=[];
    if (reps.length) notes.push("A igual peso: más reps con margen suficiente en "+reps.filter(Boolean).length+" de "+reps.length+" comparaciones.");
    if (jumps.length) {
      notes.push("Al subir: "+jumps.filter(j=>j.met).length+" de "+jumps.length+" saltos con reps y RIR suficientes.");
      if (jumps.length>=2) notes.push("Media de días de entrenamiento registrados al peso anterior: "+fmtN(jumps.reduce((n,j)=>n+j.n,0)/jumps.length)+".");
    }
    if (feedback.length) {
      const follow=feedback.filter(x=>x.follow);
      notes.push("Subidas propuestas y realizadas en S1: "+hard+" exigentes de las últimas "+Math.min(6,feedback.length)+".");
      if (follow.length) notes.push("En la siguiente sesión comparable: "+follow.filter(x=>x.follow==="met").length+
        " con margen y al menos la misma carga, "+follow.filter(x=>x.follow==="down").length+" a menor carga y "+
        follow.filter(x=>x.follow==="hard").length+" por debajo del objetivo.");
      if (caution) notes.push("Se pide una confirmación más antes del siguiente salto.");
    }
    return notes.join(" ");
  }
  function evidence(ex,history,cutoff) {
    return I.comparableDays(ex,I.exposures(history,ex.id,ex.variant,true),cutoff);
  }
  function confidence(ex,plan,now=Date.now()) {
    const i=ex.workingSets.findIndex(t=>!t.completed), target=plan.targets?.[i];
    if (!target || !I.identified(ex.variant)) return {level:"insuficiente",n:0};
    const history=referenceHistory(ex.id).filter(s=>Date.parse(s.finishedAt)<=now);
    const samples=evidence(ex,history,I.dateKey(now));
    const streak=[];
    for (const p of samples) {
      if (kg(p)!==target.weight || streak.length===6) break;
      streak.push(p);
    }
    const n=streak.length, reps=streak.map(p=>p.rows[i].reps);
    const consistent=n>=2 && Math.max(...reps)-Math.min(...reps)<=2 && streak.every(ok);
    const perf=I.performance(ex,samples,now);
    const last=I.done(ex);
    const changed=last.length && (!perf || perf.low || last.some(M.limited));
    const limited=plan.kind==="reduce" || plan.warmCaution || changed;
    const level=!samples.length?"insuficiente":limited?"baja":n>=4 && consistent?"alta":n>=2?"media":"baja";
    let forecast=null, method="";
    if (n>=3 && !limited) {
      // Mediana individual ajustada por el desvío de las series ya hechas hoy.
      const typical=I.profile(ex,samples,target.weight).typical[i];
      const delta=perf?Math.round(perf.delta/perf.count):0;
      const test=n===6?Audit.replay(Audit.clean(samples,history),I.dateKey(now),i,target.weight):null;
      if (test?.best) method=test.name;
      forecast=Math.max(0,(method?test.estimate:typical)+delta);
    }
    return {level,n,forecast,method,feedback:feedbackText(samples),other:samples.filter(p=>kg(p)!==target.weight).length};
  }
  function finalWarmup(ex,now) {
    const warmups=ex.warmupSets||[];
    if (warmups.some(w=>w.status==="pending")) return null;
    const w=warmups.findLast(w=>w.status==="completed" && w.completed);
    return w && I.dateKey(w.completedAt)===I.dateKey(now) && Date.parse(w.completedAt)<=now &&
      I.variant(w.variant??ex.variant)===I.variant(ex.variant)?w:null;
  }
  function adapt(ex,plan,samples,live,now) {
    if (!plan.targets || !["raise","reps","live","hold"].includes(plan.kind)) return plan;
    const warm=live && finalWarmup(ex,now);
    if (warm?.warmFeeling==="Difícil") {
      if (!I.done(ex).length) return {kind:"hold",text:"Aproximación más difícil de lo habitual. Revisa la carga y conserva el RIR antes de empezar. No se propone una subida."};
      if (plan.kind==="live") return {...plan,warmCaution:true,text:"Aproximación difícil. Mantén margen y no persigas repeticiones extra.",
        targets:plan.targets.map((t,i)=>({...t,reps:Math.min(t.reps,ex.workingSets[i].minReps)}))};
    }
    if (plan.kind!=="raise" || !learning(samples).caution || samples.slice(0,3).every(p=>kg(p)===kg(samples[0]) && enough(p))) return plan;
    const prior=kg(samples[0]);
    if (prior>=plan.targets[0].weight) return plan;
    return {...plan,kind:"hold",weight:prior,targets:ex.workingSets.map(t=>({weight:prior,reps:t.minReps})),
      text:"Varias subidas propuestas fueron exigentes. Confirma un día más al peso anterior, sin forzar el máximo."};
  }

  function rest(ex,i,now=Date.now()) {
    const t=ex.workingSets[i], prev=ex.workingSets[i-1];
    if (!prev?.completed || !t || I.variant(prev.variant??ex.variant)!==I.variant(t.variant??ex.variant)) return null;
    const start=Date.parse(t.beganAt), end=Date.parse(prev.completedAt);
    if (!Number.isFinite(start-end) || start<=end || start>now || start-end>900000 ||
        t.completed && !(Date.parse(t.completedAt)>=start)) return null;
    return Math.round((start-end)/1000);
  }
  function context(samples,history) {
    // Solo contar orden observado, nunca el de la plantilla.
    const timings=[],orders=[],intervals=[];
    for (const [j,p] of samples.entries()) {
      if (kg(p)!==kg(samples[0])) break;
      const session=history.find(s=>s.exercises.includes(p.ex));
      if (!session) continue;
      const start=Date.parse(p.ex.workingSets[0].completedAt);
      const others=session.exercises.filter(x=>x!==p.ex).flatMap(I.done);
      if (Number.isFinite(start) && others.every(t=>Number.isFinite(Date.parse(t.completedAt))))
        orders.push([others.filter(t=>Date.parse(t.completedAt)<start).length,total(p)]);
      const prior=samples[j+1];
      if (prior && kg(prior)===kg(p)) intervals.push([I.days(prior.date,p.date),total(p)]);
      if (session.pausedMs) continue;
      const times=p.rows.slice(1).map((_,i)=>rest(p.ex,i+1,p.at));
      if (times.length && times.every(n=>n>0)) timings.push([Math.round(times.reduce((a,b)=>a+b)/times.length),total(p)]);
    }
    const compare=(pairs,label,unit)=>{
      if (pairs.length<4) return "";
      pairs.sort((a,b)=>a[0]-b[0]);
      const cut=pairs.findIndex((p,i)=>i>=2 && i<=pairs.length-2 && p[0]>pairs[i-1][0]);
      if (cut<0) return "";
      const average=rows=>fmtN(rows.reduce((n,r)=>n+r[1],0)/rows.length);
      return label+" · hasta "+pairs[cut-1][0]+unit+": "+average(pairs.slice(0,cut))+" reps ("+cut+" días); por encima: "+
        average(pairs.slice(cut))+" reps ("+(pairs.length-cut)+" días).";
    };
    return [compare(orders,"Series previas en la sesión",""),compare(intervals,"Entre entrenamientos"," días"),
      compare(timings,"Espera marcada antes de empezar"," s")].filter(Boolean).join(" ");
  }
  function briefing(ex,plan,index,guided,assessment) {
    if (!ex.id.startsWith("3p1-")) return "";
    const i=ex.workingSets.findIndex(t=>!t.completed), prior=ex.workingSets[i-1];
    if (i<0) return "";
    const {level,n,forecast,method,feedback,other}=assessment||confidence(ex,plan);
    const expected=forecast!=null?"Estimación S"+(i+1)+": ≈"+forecast+" reps"+("repsRight" in ex.workingSets[i]?" por pierna":"")+(method?" · "+method:"")+". No es una meta.":"";
    const seconds=rest(ex,i);
    const recent=prior?.completed && I.dateKey(prior.completedAt)===I.dateKey();
    const hard=recent && I.row(prior,ex)?.rir!=null && I.row(prior,ex).rir<parseInt(prior.targetRir,10);
    const w=finalWarmup(ex,Date.now());
    const warm=w && !I.done(ex).length;
    const mark=recent && !state.activeSession.pausedMs && !ex.workingSets.some((t,j)=>j>=i && t.completed) &&
      I.variant(prior.variant??ex.variant)===I.variant(ex.workingSets[i].variant??ex.variant);
    return `<div class="brief">
      ${warm?`<div class="warm-check">Última aproximación · ¿cómo fue?<div>${["Fácil","Normal","Difícil"].map(v=>
        `<button type="button" data-adapt="warm" data-exercise="${index}" data-value="${v}" aria-pressed="${w.warmFeeling===v}">${v}</button>`).join("")}</div></div>`:""}
      <small>Confianza ${level}${plan.targets?" · "+n+" días a esta carga":" para proponer peso"}${other?" · "+other+" a otras cargas":""}</small>
      ${expected?`<small>${expected}</small>`:""}
      ${guided && (plan.kind==="reduce" || plan.comparison?.low || plan.warmCaution)?`<strong>${escapeHtml(plan.text)}</strong>`:""}
      ${hard?"<strong>RIR inferior al previsto. Respeta el descanso completo y revisa el margen.</strong>":""}
      ${mark?`<button type="button" class="wait-mark" data-adapt="start" data-exercise="${index}" data-set="${i}" aria-pressed="${seconds!=null}">${seconds==null?"Empiezo S"+(i+1)+" · opcional":"Espera marcada: "+seconds+" s · deshacer"}</button>`:""}
      ${feedback && !guided?`<details><summary>Cómo te han ido las propuestas</summary><p>${escapeHtml(feedback)}</p></details>`:""}
    </div>`;
  }
  function annotate(button) {
    const current=state.activeSession;
    if (!current || current.pausedAt || storage.readError) return;
    const s=structuredClone(current), index=Number(button.dataset.exercise), ex=s.exercises[index];
    if (!ex || ["completed","skipped"].includes(exerciseStatus(ex))) return;
    if (button.dataset.adapt==="warm") {
      const w=finalWarmup(ex,Date.now()), value=button.dataset.value;
      if (!w || I.done(ex).length || !["Fácil","Normal","Difícil"].includes(value)) return;
      if (w.warmFeeling===value) delete w.warmFeeling;else w.warmFeeling=value;
    } else {
      const i=Number(button.dataset.set), t=ex.workingSets[i];
      if (s.pausedMs || !t || i!==ex.workingSets.findIndex(x=>!x.completed) || !ex.workingSets[i-1]?.completed) return;
      if (rest(ex,i)!=null) delete t.beganAt;
      else {
        t.beganAt=new Date().toISOString();
        if (rest(ex,i)==null) return notify("No se puede medir esta espera. Revisa hora, equipo e intervalo.");
      }
    }
    if (!storage.save({...state,activeSession:s},false,true)) return;
    state={...state,activeSession:s};
    replaceCoach(button.closest(".coach"),ex,index);
  }
  return {learning,feedbackText,context,evidence,confidence,adapt,briefing,annotate,rest};
})();
