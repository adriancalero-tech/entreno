"use strict";

// Escenarios de lectura. Nunca escriben un objetivo en una serie o en el plan.
const Forecast=(()=>{
  const I=Insights, kg=p=>p.rows[0].weight, reps=p=>p.rows[0].reps;
  const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const met=(p,i=0)=>p.rows[i].reps>=p.ex.workingSets[i].minReps &&
    p.rows[i].rir>=parseInt(p.ex.workingSets[i].targetRir,10);
  function patterns(id,label) {
    const out=[];
    if (!I.identified(label) || !offeredEquipment(id,label)) return out;
    for (const day of workoutProgram.days) {
      const t=day.exercises.find(ex=>ex.id===id);
      if (!t || !/^\d/.test(t.workingSets[0].targetRir)) continue;
      const current=prescribedSets(t);
      const layouts=[current];
      if (t.thirdSet) layouts.push(current.length===2?[...current,current[1]]:t.workingSets);
      for (const sets of layouts) {
        if (!out.some(ex=>JSON.stringify(ex.workingSets)===JSON.stringify(sets)))
          out.push({...t,variant:label,group:t.group||day.group,workingSets:sets,alternative:sets!==current});
      }
    }
    return out;
  }
  function samples(ex,history,day) {
    const dates=new Map();
    const available=history.filter(s=>s.finishedAt && Number.isFinite(Date.parse(s.finishedAt)) && I.dateKey(s.finishedAt)<=day);
    for (const p of I.exposures(available,ex.id,ex.variant,true)) {
      if (!I.samePlan(p,ex) || p.linked || p.date>day ||
          !p.rows.every(r=>r.weight>0 && r.weight===kg(p) && r.rir!==null)) continue;
      dates.set(p.date,p);
    }
    return [...dates.values()];
  }
  function predict(data,weight,day) {
    if (!Number.isFinite(weight) || weight<=0) return null;
    const pool=data.filter(p=>p.date<=day && I.days(p.date,day)<=84).slice(-12);
    if (!pool.length || I.days(pool.at(-1).date,day)>21) return null;
    const at=w=>pool.filter(p=>kg(p)===w);
    const same=at(weight);
    if (same.length>=4) {
      const values=same.map(reps), n=values.length, center=mean(values);
      const deviation=Math.sqrt(mean(values.map(v=>(v-center)**2)));
      const min=Math.min(...values), max=Math.max(...values);
      const delta=mean(values.slice(-2))-mean(values.slice(-4,-2));
      const prev=values.slice(0,-1);
      const exceptional=n>=5 && values.at(-1)>=Math.max(...prev)+2 && met(same.at(-1));
      const hits=same.filter(p=>met(p)).length;
      return {n,hits,min,max,center,deviation,delta,exceptional};
    }
    // Solo entre dos cargas con datos repetidos. Nunca extrapolar a un máximo.
    const weights=[...new Set(pool.map(kg))].filter(w=>at(w).length>=3).sort((a,b)=>a-b);
    const lo=weights.filter(w=>w<weight).at(-1), hi=weights.find(w=>w>weight);
    if (same.length || !lo || !hi || hi>lo*1.1) return null;
    const left=at(lo).map(reps),right=at(hi).map(reps),a=mean(left),b=mean(right);
    if (a<b) return null;
    return {lo,hi,n:left.length+right.length,center:a+(b-a)*(weight-lo)/(hi-lo),
      min:Math.min(...left,...right),max:Math.max(...left,...right)};
  }

  // Evaluación cronológica. El peso es la condición común, no una predicción.
  function replay(ex,history,day) {
    const trials=[];
    for (const test of samples(ex,history,day).slice(-40)) {
      const prior=history.filter(s=>s.finishedAt && Number.isFinite(Date.parse(s.finishedAt)) && I.dateKey(s.finishedAt)<test.date);
      const past=samples(ex,prior,test.date);
      const estimate=predict(past,kg(test),test.date);
      if (!estimate || estimate.lo) continue;
      const {base,plan}=I.coach(ex,prior,defaults().settings,null,test.date,null);
      const goal=base.targets?.[0], personal=plan.targets?.[0];
      if (goal?.weight!==kg(test) || personal?.weight!==kg(test)) continue;
      const previous=past.at(-1);
      const survey=Interview.survey(prior.find(s=>s.exercises.includes(previous.ex)));
      const tired=previous.rows.some((_,i)=>!met(previous,i)) || survey.reserve==="Poca" ||
        survey.difficulty==="Difícil" || survey.accuracy==="Altos";
      const conservative=Math.max(ex.workingSets[0].minReps,goal.reps-1);
      const targets=[goal.reps,conservative,personal.reps,tired?Math.max(ex.workingSets[0].minReps,personal.reps-1):personal.reps,estimate.center];
      trials.push({date:test.date,targets,actual:reps(test)});
    }
    return trials;
  }
  function score(trials) {
    if (trials.length<3) return "Comparación de métodos: "+trials.length+"/3 días comunes necesarios.";
    const methods=["Progresión base","Conservador","Personalizado","Ajustado por esfuerzo previo","Media estadística"];
    return `<details><summary>Comparar 5 métodos · ${trials.length} días</summary>
      <p class="small">Error absoluto medio en repeticiones de S1, a igual peso. Menos es más cercano, no necesariamente mejor entrenamiento.</p>
      ${methods.map((m,i)=>`<div class="row small"><span>${m}</span><b>${fmtN(mean(trials.map(t=>Math.abs(t.targets[i]-t.actual))))}</b></div>`).join("")}
      <p class="small muted">Hasta 40 días comparables del historial. Cada estimación usa solo días anteriores, sin vínculos manuales y con saltos estándar. Comparamos objetivos reconstruidos y medias, no consejos seguidos. El conservador resta una repetición y el ajuste personal solo la resta tras esfuerzo alto o una valoración exigente, sin bajar del mínimo.</p></details>`;
  }

  function describe(data,weight,day,ex) {
    if (!Number.isFinite(weight) || weight<=0 || weight>2000) return "Indica un peso válido.";
    const gear=Equipment.profile(ex)?.weights;
    if (gear?.length && !gear.includes(weight)) return "Ese peso no figura en tu equipo.";
    const p=predict(data,weight,day);
    if (!p) return "Sin estimación a "+kgText(weight)+". Necesito 4 días a esa carga o dos pesos cercanos que la rodeen, con 3 días cada uno.";
    const intro=kgText(weight)+" · S1: ≈"+fmtN(p.center)+" reps. ";
    if (p.lo) return intro+"Interpolación entre "+kgText(p.lo)+" y "+kgText(p.hi)+"; "+p.n+" días, "+p.min+"–"+p.max+" reps observadas. Sin frecuencia directa.";
    const target=ex.workingSets[0];
    const change=p.delta===0?"estable":(p.delta>0?"+":"")+fmtN(p.delta)+" reps";
    return intro+p.n+" días, rango observado "+p.min+"–"+p.max+", desviación "+fmtN(p.deviation)+" reps. "+
      "Alcanzaste ≥"+target.minReps+" reps con RIR ≥"+parseInt(target.targetRir,10)+" en "+p.hits+"/"+p.n+
      " días ("+Math.round(100*p.hits/p.n)+" % observado, no garantizado). Últimos dos frente a los dos anteriores: "+change+"."+
      (p.exceptional?" Última S1 excepcional: superó al menos en dos reps todas las anteriores de la muestra con margen suficiente.":"");
  }
  function context(ex,now) {
    const day=I.dateKey(now);
    if (state.activeSession) return {warning:"Hay una sesión abierta. Sigue la orientación de la sesión hasta cerrarla."};
    const warning=I.caution(todayWellness(day),ex.group==="lower");
    if (warning) return {warning};
    const history=referenceHistory(ex.id,true).filter(s=>Date.parse(s.finishedAt)<=now);
    const data=samples(ex,history,day), last=data.at(-1);
    const plan=progression(ex,now,false);
    if (!last || I.days(last.date,day)>21) return {warning:"Falta una referencia completa en los últimos 21 días para esta pauta."};
    if (!plan.targets || plan.kind==="reduce") return {warning:plan.text};
    const latest=I.exposures(history,ex.id,ex.variant,true).at(-1);
    if (latest?.limited || latest?.ex.workingSets.length===ex.workingSets.length && latest.ex!==last.ex)
      return {warning:"La última referencia no es comparable. Revisa equipo, ejecución, series y RIR antes de simular."};
    return {history,data,last,day,plan};
  }
  function scenario(ex,i,now) {
    const c=context(ex,now);
    const mode=ex.thirdSet?(ex.alternative?" · alternativa sin activar":" · configurada"):"";
    const head=`<h3>${ex.workingSets.length} series · ${escapeHtml(ex.variant)}${mode}</h3>`;
    if (c.warning) return head+`<p class="small">${escapeHtml(c.warning)}</p>`;
    const {day,history,data,last,plan}=c, weight=kg(last);
    const back=I.days(last.date,day)+14<=21 && plan.targets.every(t=>t.weight>=weight) &&
      last.rows.every((_,j)=>met(last,j)) && (!Equipment.profile(ex)?.weights?.length || Equipment.profile(ex).weights.includes(weight));
    const pause=back?"Como techo de referencia, "+kgText(weight)+" del "+fmtDay(last.date)+". Empieza por las aproximaciones y revalora el RIR sin subir.":
      "Vuelve a valorar la carga con las aproximaciones; no proyectaría kilos.";
    return head+`<div data-forecast="${i}" class="forecast-block">
      <p class="personal small"><b>${ex.alternative?"Simulación de la pauta alternativa":"Propuesta actual"}</b><br>${escapeHtml(plan.text)}</p>
      <label>Peso hipotético · kg<input type="number" min="0.01" max="2000" step="any" inputmode="decimal" value="${weight}" data-sim-kg></label>
      <div class="pulse-options"><button type="button" data-try="same">Repetir</button><button type="button" data-try="extra">+2,5 kg</button><button type="button" data-try="custom">Calcular</button></div>
      <p class="small" role="status" data-estimate>${escapeHtml(describe(data,weight,day,ex))}</p>
      <p class="small"><strong>¿Y si paro 14 días desde hoy?</strong> ${pause}</p>
      <div data-outlook>${Strategy.render(ex,c,now)}</div>
      ${score(replay(ex,history,day))}</div>`;
  }
  function simulate(button) {
    const box=button.closest("[data-forecast]"), output=box.querySelector("[data-estimate]");
    const ex=patterns(uiStats.id,uiStats.variant)[Number(box.dataset.forecast)];
    if (!ex) return;
    const now=Date.now(), c=context(ex,now);
    const outlook=box.querySelector("[data-outlook]");
    const open=outlook.querySelector("details")?.open;
    outlook.replaceChildren();
    if (c.warning) {output.textContent=c.warning;return;}
    const input=box.querySelector("[data-sim-kg]");
    if (button.dataset.try!=="custom") input.value=String(kg(c.last)+(button.dataset.try==="extra"?2.5:0));
    output.textContent=describe(c.data,input.valueAsNumber,c.day,ex);
    outlook.innerHTML=Strategy.render(ex,c,now,input.valueAsNumber);
    if (open && outlook.querySelector("details")) outlook.querySelector("details").open=true;
  }
  function panel(id,variant) {
    return patterns(id,variant).length?`<details data-simulator><summary>¿Y si cambio el peso?</summary>
      <p class="small muted">Simulación, no una indicación para subir. Hasta 12 días comparables de las últimas 12 semanas, al margen del filtro de Evolución. Solo ejercicios completos con carga uniforme, equipo identificado y RIR. En búlgaras cuenta el lado con menos reps.</p>
      <div data-scenarios></div></details>`:"";
  }
  document.addEventListener("toggle",e=>{
    if (!e.target.open || !e.target.matches("[data-simulator]") || storage.readError) return;
    const now=Date.now();
    e.target.querySelector("[data-scenarios]").innerHTML=patterns(uiStats.id,uiStats.variant).map((ex,i)=>scenario(ex,i,now)).join("");
  },true);

  function tomorrow(now=Date.now()) {
    const day=I.plus(I.dateKey(now),1), d=dayById("3p1-d");
    const plan=state.plans.find(p=>p.date===day);
    const soon=state.plans.find(p=>p.dayId==="3p1-a" && p.date>day && p.date<=I.plus(day,2));
    const {overlap}=recoveryPlan(d,now);
    const reasons=[];
    if (plan && plan.dayId!==d.id) reasons.push("Mañana figura "+dayLabel(plan.dayId)+" en la agenda.");
    if (soon) reasons.push("Hay una A cercana el "+fmtDay(soon.date)+".");
    if (overlap && now+24*HOUR-overlap.at<48*HOUR) reasons.push("Dentro de 24 h aún no habrán pasado 48 h desde "+overlap.name+".");
    return "Si mañana ("+fmtDay(day)+") haces D, la siguiente será A. Valora dejar unas 48–72 h si coinciden estímulos exigentes. "+
      reasons.join(" ")+" D es opcional; confirma mañana tus sensaciones. Situación de hoy: "+Direction.optional(now).advice;
  }
  function planning(day) {
    return `<details class="panel" data-what-if><summary>¿Y si hago D mañana o solo tengo 40 min?</summary>
      <p class="small">${escapeHtml(tomorrow())}</p>
      <label>Plantilla para 40 minutos<select data-short-plan>${workoutProgram.days.map(d=>opt(d.id,dayLabel(d.id),day.id)).join("")}</select></label>
      <p class="small personal" data-short-result>${escapeHtml(Direction.budget(day,40).text)}</p>
      <small>Simulación sin cambios en la agenda, el ciclo o los descansos. Para probar pesos, ve a Evolución.</small></details>`;
  }
  function refreshBudget() {
    const box=main.querySelector("[data-what-if]");
    if (!box) return;
    const day=dayById(box.querySelector("[data-short-plan]").value);
    box.querySelector("[data-short-result]").textContent=Direction.budget(day,40).text;
  }
  return {patterns,samples,predict,replay,describe,context,simulate,panel,tomorrow,planning,refreshBudget};
})();
