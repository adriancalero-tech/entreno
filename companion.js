"use strict";

const Companion=(()=>{
  const I=Insights, M=Mentor;
  // La diferencia entre dos posiciones de la misma pauta evita confundir
  // una S1 especialmente buena con un mal día en todo el ejercicio.
  function loss(ex,samples,now) {
    const sets=I.done(ex), n=sets.length;
    if (n<2 || sets.some(M.limited) || !I.identified(ex.variant) || !I.performance(ex,samples,now)) return null;
    const rows=sets.map(t=>I.row(t,ex));
    const drop=rows[n-2].reps-rows[n-1].reps;
    const previous=[];
    for (const p of samples) {
      if (p.rows[0].weight!==rows[0].weight || previous.length>=6) break;
      previous.push(p.rows[n-2].reps-p.rows[n-1].reps);
    }
    if (previous.length<3) return null;
    const usual=previous.reduce((a,b)=>a+b,0)/previous.length;
    return {drop,usual,n:previous.length,unusual:drop>=2 && drop-usual>=2};
  }
  function adapt(ex,plan,samples,now) {
    if (!plan.targets || plan.kind!=="live" || !loss(ex,samples,now)?.unusual) return plan;
    return {...plan,targets:plan.targets.map((t,i)=>ex.workingSets[i].completed?t:
      {...t,reps:Math.min(t.reps,ex.workingSets[i].minReps)}),
      text:"Caída mayor de lo habitual. No persigas repeticiones extra. Revisa la carga y conserva el RIR.",extraDrop:true};
  }
  function assess(ex,s,now=Date.now()) {
    const sets=I.done(ex), i=sets.length-1, t=sets[i], next=ex.workingSets[i+1];
    if (!s || s.pausedAt || !t || !next || !ex.id.startsWith("3p1-") || sets.some((v,j)=>v!==ex.workingSets[j]) ||
        I.dateKey(t.completedAt)!==I.dateKey(now) || Date.parse(t.completedAt)>now) return null;
    const no=text=>({text,extend:false});
    if (M.discomfort(ex) || I.jointWarning(todayWellness(I.dateKey(now)))) return no("Molestia registrada. No uses un descanso extra para forzar la serie.");
    if (sets.some(M.limited)) return no("Revisa la ejecución registrada antes de comparar tu rendimiento.");
    if (!I.identified(ex.variant) || sets.some(v=>I.variant(v.variant??ex.variant)!==I.variant(ex.variant)))
      return no("Falta confirmar el equipo o ha cambiado. No comparo las series.");
    const row=I.row(t,ex);
    if (!row || row.rir===null) return null;
    const history=referenceHistory(ex.id).filter(h=>Date.parse(h.finishedAt)<=now);
    const samples=Adaptive.evidence(ex,history,I.dateKey(now)), last=samples[0];
    const change=loss(ex,samples,now), lines=[];
    const hard=row.rir<parseInt(t.targetRir,10) || row.reps<t.minReps;
    if (change?.unusual) lines.push("Has perdido "+change.drop+" reps entre S"+i+" y S"+(i+1)+
      ". Tu media a igual carga es "+fmtN(change.usual)+" ("+change.n+" días).");
    if (hard && last && row.weight>Personal.kg(last)) lines.push("Hoy usaste más peso que en la última referencia comparable.");
    const seconds=s.pausedMs?null:Adaptive.rest(ex,i,now);
    if (seconds!=null && seconds<ex.restSeconds) lines.push("Espera marcada: "+seconds+" s de "+ex.restSeconds+" s previstos.");
    const w=I.caution(todayWellness(I.dateKey(now)),ex.group==="lower");
    if (w) lines.push(w);
    const muscles=musclesFor(ex.id,ex.variant);
    const shared=s.exercises.find(other=>other!==ex && I.done(other).some(v=>
      Date.parse(v.completedAt)<Date.parse(t.completedAt) && musclesFor(other.id,v.variant??other.variant).some(g=>muscles.includes(g))));
    if (shared) lines.push("También trabajaste músculos comunes en "+shared.name+".");
    if (!hard && !change?.unusual) return null;
    if (samples.length && samples[0].rows[0].weight===row.weight) {
      const pairs=[];
      for (const p of samples) {
        if (p.rows[0].weight!==row.weight) break;
        if (history.find(h=>h.exercises.includes(p.ex))?.pausedMs) continue;
        const wait=Adaptive.rest(p.ex,i+1,p.at);
        if (wait!=null) pairs.push({wait,reps:p.rows[i+1].reps});
      }
      const more=pairs.filter(x=>x.wait>=ex.restSeconds+30), base=pairs.filter(x=>x.wait<=ex.restSeconds);
      const avg=a=>a.reduce((n,x)=>n+x.reps,0)/a.length;
      if (more.length>=2 && base.length>=2 && avg(more)>avg(base))
        lines.push("Con 30 s extra o más promediaste "+fmtN(avg(more))+" reps frente a "+fmtN(avg(base))+" sin ampliar.");
    }
    if (!lines.length) lines.push("La serie quedó por debajo del rango o del RIR. Revisa el esfuerzo.");
    return {text:lines.join(" "),extend:true};
  }
  function brief(ex,index) {
    const s=state.activeSession;
    if (s?.currentExercise!==index) return "";
    const info=assess(ex,s);
    if (!info) return "";
    const timer=s.timer;
    const offer=info.extend && timer?.kind==="between-sets" && timer.exerciseIndex===index && timer.extraChoice==null &&
      ["running","paused"].includes(timer.status) && timerRemaining(timer)>0;
    return `<div class="personal small" data-live-hint>${escapeHtml(info.text)}
      ${offer?`<div data-extend><p>¿Necesitas más descanso? Solo para esta pausa.</p><div class="pulse-options">
       <button type="button" data-extra="30">+30 s</button><button type="button" data-extra="60">+60 s</button>
       <button type="button" data-extra="0">Mantener</button></div></div>`:""}
      <small>Son indicios, no una causa confirmada.</small></div>`;
  }
  function extend(btn) {
    const s=state.activeSession, t=s?.timer, seconds=Number(btn.dataset.extra);
    const index=Number(btn.closest(".exercise-card")?.dataset.exercise);
    if (s && !s.pausedAt && t?.kind==="between-sets" && t.exerciseIndex===index && s.currentExercise===index &&
        t.extraChoice==null && ["running","paused"].includes(t.status) && timerRemaining(t)>0 && [0,30,60].includes(seconds) &&
        assess(s.exercises[index],s)?.extend) {
      t.extraChoice=seconds;
      if (seconds) adjustTimer(seconds*1000);
      else persist();
      if (!storage.readError) notify(seconds?"Descanso actual: +"+seconds+" s":"Descanso sin cambios");
    }
    clearOffer();
  }
  function clearOffer() {
    main.querySelector("[data-extend]")?.remove();
  }

  // Nunca se elige la voz por defecto: podría ser remota. Sin acceso al micro.
  function local() {
    try {return window.speechSynthesis?.getVoices().find(v=>v.localService===true && /^es(?:-|_|$)/i.test(v.lang));}
    catch {return null;}
  }
  function stop() {
    try {if (speaking) window.speechSynthesis.cancel();} catch {}
    speaking=null;
  }
  let speaking=null;
  function speak(text) {
    if (state.settings.localVoice!==true || document.hidden || !text || storage.readError) return false;
    const voice=local();
    if (!voice) return false;
    try {
      stop();
      const phrase=new window.SpeechSynthesisUtterance(text);
      phrase.voice=voice;phrase.lang=voice.lang;
      phrase.onend=phrase.onerror=()=>{if(speaking===phrase) speaking=null;};
      speaking=phrase;
      window.speechSynthesis.speak(phrase);
      return true;
    } catch {speaking=null;return false;}
  }
  function instruction(s) {
    const target=entryTarget(s);
    if (!target) return "";
    const ex=s.exercises[target.index], set=ex.workingSets[target.set];
    const title=dayById(s.dayId)?.exercises.find(t=>t.id===ex.id)?.name;
    if (!title) return "";
    if (target.series==="warmup") return title+". Aproximación "+(target.set+1)+".";
    const plan=progression(ex), goal=plan.targets?.[target.set];
    const line=target.set===ex.workingSets.length-1?"Última serie. ":"Serie "+(target.set+1)+". ";
    if (!goal || !untouched(set) || !I.identified(ex.variant) || !offeredEquipment(ex.id,ex.variant) ||
        M.discomfort(ex) || I.caution(todayWellness(),ex.group==="lower")) return title+". "+line+"Revisa la indicación en pantalla.";
    return title+". "+line+"Objetivo: "+kgText(goal.weight).replace(" kg"," kilos")+", "+goal.reps+
      " repeticiones"+("repsRight" in set?" por pierna":"")+". Margen: "+String(set.targetRir).replace("-"," a ")+".";
  }
  function announce(manual=false) {
    if (!state.settings.localVoice || route!=="session" || !state.activeSession || state.activeSession.pausedAt) return;
    const message=!manual && Live.mode()==="alerts"?"":instruction(state.activeSession);
    if (!speak((manual?"":"Descanso terminado. ")+message) && manual)
      notify(message?"No hay voz local en español disponible.":"Sin serie pendiente de la rutina actual.");
  }

  function settings() {
    return `<section class="panel"><label class="toggle"><span><strong>Guía por voz</strong>
      <small class="muted">Desactivada: silencio. Solo voz local en español con la app visible. Sin micrófono.</small></span>
      <input type="checkbox" data-voice ${state.settings.localVoice?"checked":""}></label>
      ${Live.options()}
      <button class="button secondary full" data-action="voice-test">Probar voz local</button></section>`;
  }
  function toggle(el) {
    if (!checkedSettings({localVoice:el.checked})) {el.checked=!el.checked;return;}
    if (!el.checked) stop();
    else test();
  }
  function test() {
    if (!state.settings.localVoice) return notify("Activa la guía por voz para probarla.");
    if (!speak("Guía de entrenamiento activada.")) notify("Sin voz local en español disponible. Se mantienen los avisos visuales.");
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden) stop();});
  return {loss,adapt,assess,brief,extend,clearOffer,instruction,announce,settings,toggle,test,stop,speak};
})();
