"use strict";

// Clasificador local por similitud con ejemplos en español. La respuesta se calcula,
// no se genera: las cifras siempre salen de la misma sesión o del historial local.
const Trainer=(()=>{
  const I=Insights, D=Direction;
  const normalize=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
  const examples={
    effort:["estoy entrenando demasiado cerca del fallo","como voy de rir","esfuerzo y margen","voy al fallo","me paso de intensidad"],
    volume:["que musculos estoy trabajando menos","cuantas series por grupo muscular","volumen de entrenamiento","que musculo me falta trabajar","que grupo hago mas"],
    today:["me conviene entrenar hoy o descansar","estoy recuperado","que toca hoy","que me recomiendas hoy","deberia descansar","como voy de fatiga","siguiente entrenamiento"],
    strength:["como ha evolucionado mi fuerza desde que empece","evolucion de fuerza","he ganado fuerza","cuanto he mejorado desde el inicio","progreso historico"],
    load:["por que me recomiendas mantener este peso","que peso uso","subo carga","cuantos kilos pongo","cuantas repeticiones hago","cuanto peso me toca","que me recomiendas para la siguiente serie","puedo subir de peso"],
    last:["que puedo mejorar del entrenamiento que acabo de terminar","resume mi ultima sesion","como me ha ido el ultimo entrenamiento","analiza mi entrenamiento de hoy","que tal me ha ido","resumen de la sesion","como voy en esta sesion"],
    optional:["estoy aprovechando bien la cuarta sesion","me conviene hacer d","cuando hago la complementaria","hago la d opcional","debo saltarme el cuarto dia","merece la pena la sesion d"],
    plateau:["que ejercicio lleva mas tiempo estancado","donde estoy estancado","mis estancamientos","que ejercicios no mejoran"],
    progress:["por que no estoy progresando","por que no mejoro","como voy","he progresado","mi evolucion","mi ultima marca","como me fue","mi progreso"],
    report:["balance de 30 dias","puntos fuertes y debiles","como voy este mes","informe mensual","objetivo y medidas","que puedo mejorar"],
    time:["tengo minutos","poco tiempo hoy","que priorizo en min","poco tiempo para entrenar"]
  };
  const features=text=>{
    const f=new Set();
    for (const token of normalize(text).split(" ")) {
      if (/^(|a|la|el|y|de|es|en|que|por|si|lo|para|mi|me|del|las|un|una|al|los|con|no|este|se|ha|he)$/.test(token)) continue;
      f.add("="+token);
      const word="_"+token+"_";
      for(let i=0;i<word.length-2;i++) f.add(word.slice(i,i+3));
    }
    return f;
  };
  const samples=Object.entries(examples).flatMap(([intent,list])=>list.map(x=>({intent,f:features(x)})));
  const counts=new Map();
  for (const {f} of samples) for (const t of f) counts.set(t,(counts.get(t)||0)+1);
  const weight=t=>(t.startsWith("=")?3:1)*Math.log(1+samples.length/(counts.get(t)||1));
  const norm=f=>Math.sqrt([...f].reduce((n,k)=>n+weight(k),0));
  for (const s of samples) s.norm=norm(s.f);
  function classify(text) {
    const f=features(text), length=norm(f);
    let intent="", score=0.36;
    for (const s of samples) {
      let dot=0;
      for (const t of f) if (s.f.has(t)) dot+=weight(t);
      const similarity=dot/(length*s.norm);
      if (similarity>score) {intent=s.intent;score=similarity;}
    }
    return intent;
  }
  const aliases={
    "inclinado":"press inclinado|inclinado","plano":"press plano|press de banca|press banca|plano",
    "press-hombro":"press de hombros?|press militar","jalon-alternativo":"jalon (?:al pecho )?(?:agarre )?alternativo",
    "jalon":"jalon(?: al pecho)?","remo-apoyado":"remo (?:con pecho )?apoyado","remo-maquina":"remo (?:en )?maquina",
    "laterales":"(?:elevaciones )?laterales","predicador":"(?:curl )?predicador","triceps-cabeza":"triceps sobre la cabeza",
    "extension-triceps":"extension de triceps","bulgara":"(?:sentadilla )?bulgara","sentadilla":"sentadilla(?: libre)?",
    "peso-muerto":"peso muerto(?: convencional)?","prensa":"prensa(?: de piernas)?","curl-tumbado":"curl (?:femoral|tumbado)(?: tumbado)?",
    "extension-cuadriceps":"extension de cuadriceps","reverse":"reverse pec deck|pajaros","curl-biceps":"curl de biceps",
    "gemelos":"gemelos?","abdominales":"abdominales"
  };
  function identify(text) {
    const matches=Object.entries(aliases).map(([id,pattern])=>({id,match:text.match(new RegExp("\\b(?:"+pattern+")\\b"))}))
      .filter(x=>x.match).sort((a,b)=>b.match[0].length-a.match[0].length);
    return matches[0]?{id:"3p1-"+matches[0].id,term:matches[0].match[0]}:{};
  }
  function effort(data,id) {
    let count=0, hard=0, low=0;
    for (const session of data) for (const ex of session.exercises) {
      if (id && ex.id!==id) continue;
      for (const set of I.done(ex)) {
        const rir=I.row(set,ex)?.rir, min=parseInt(set.targetRir,10);
        if (rir==null || !Number.isFinite(min)) continue;
        count++;if (rir<=1) hard++;if (rir<min) low++;
      }
    }
    return count?"30 días · "+hard+" de "+count+" series con RIR 0–1. "+low+" por debajo del mínimo previsto. "+
      (low?"Revisa el margen objetivo antes de subir.":"No veo series por debajo de tu objetivo de RIR."):
      "Sin series con RIR registrado y objetivo numérico en los últimos 30 días.";
  }

  function references(data,id) {
    const groups=new Map();
    for (const s of data) for (const ex of s.exercises) {
      if (!ex.id.startsWith("3p1-") || id && ex.id!==id) continue;
      for (const t of I.done(ex)) {
        const label=String(t.variant??ex.variant??"").trim();
        if (!I.identified(label) || !offeredEquipment(ex.id,label)) continue;
        const key=ex.id+"|"+I.variant(label);
        if (!groups.has(key)) groups.set(key,{id:ex.id,label,name:ex.name});
      }
    }
    return [...groups.values()];
  }
  function strength(data,refs) {
    // Compara la primera serie a iguales reps, RIR y prescripción, no estima un 1RM.
    const results=[];
    for (const {id,label,name} of refs) {
      const records=I.exposures(data,id,label,true).filter(p=>p.full && !p.linked &&
        p.rows[0].rir!=null && p.rows[0].weight>0);
      const end=records.at(-1);
      const start=records.find(p=>p.date<end.date && p.rows[0].reps===end.rows[0].reps &&
        p.rows[0].rir===end.rows[0].rir && p.rows.length===end.rows.length &&
        p.ex.workingSets.every((s,i)=>["minReps","maxReps","targetRir"].every(k=>s[k]===end.ex.workingSets[i][k])));
      if (!start) continue;
      results.push(name+" · "+label+" ("+end.rows[0].reps+" reps, RIR "+end.rows[0].rir+"): "+
        kgText(start.rows[0].weight)+" ("+start.date+") → "+kgText(end.rows[0].weight)+" ("+end.date+").");
    }
    return results.length?"Primera serie, desde el primer registro comparable al último válido:\n"+results.slice(0,4).join("\n"):
      "Aún no puedo comparar fuerza. Necesito dos días completos con el mismo equipo, series, repeticiones y RIR en la primera serie.";
  }
  function plateau(data,refs,today) {
    const matches=[];
    for (const {id,label,name} of refs) {
      const evidence=I.exposures(data,id,label,true), last=evidence.at(-1);
      if (!last || I.days(last.date,today)>21 || Journal.signal(last.ex,evidence,today)?.kind!=="flat") continue;
      const days=I.comparableDays(last.ex,evidence,I.plus(last.date,1));
      let n=4;
      while (n<days.length && Journal.signal(last.ex,days.slice(n-3,n+1).reverse(),today)?.kind==="flat") n++;
      matches.push({name,label,n,span:I.days(days[n-1].date,last.date)});
    }
    const best=matches.sort((a,b)=>b.span-a.span || b.n-a.n)[0];
    return best?best.name+" · "+best.label+": posible estancamiento en "+best.n+" entrenamientos durante "+best.span+
      " días (hasta 12 registros comparables). Revisa técnica, descansos y margen.":
      "No detecto una racha reciente de 4 días comparables sin avances en carga, repeticiones ni margen.";
  }
  function todayAdvice(data,now,today) {
    if (state.activeSession) return "Hay una sesión abierta: "+state.activeSession.dayName+". Revisa lo pendiente antes de empezar otra.";
    const plan=state.plans.find(p=>p.date===today);
    if (plan?.dayId==="rest") return "Hoy tienes descanso en la agenda. La secuencia no cambia.";
    if (data.some(s=>I.dateKey(s.finishedAt)===today)) return "Ya registraste trabajo hoy. El siguiente entrenamiento no es una cita para hoy.";
    const day=dayById(plan?.dayId)||cycleState().next;
    if (day.optional) return D.optional(now).advice;
    const {overlap}=recoveryPlan(day,now), {general,w}=Readiness.review(data,state.wellness,now);
    const recovery=overlap?"Han pasado "+Math.floor((now-overlap.at)/HOUR)+" h desde "+overlap.name+
      ". "+(now-overlap.at<48*HOUR?"Valora descansar. ":"")+"Referencia orientativa: 48–72 h si se solapan esfuerzos. ":"";
    return (plan?"Agenda: ":"Secuencia, sin fecha fija: ")+dayLabel(day.id)+". "+recovery+
      (general.text || (w?"Revisa sensaciones antes de empezar.":"Sin registro de recuperación hoy. Valora cómo te encuentras."));
  }
  function exerciseAdvice(intent,id,day,data,equipment,now) {
    const live=state.activeSession?.exercises.find(x=>x.id===id);
    const days=workoutProgram.days.filter(d=>d.exercises.some(x=>x.id===id));
    if (!days.length) return "No encuentro este ejercicio en la rutina 3+1.";
    const selected=days.find(d=>d.id===state.activeSession?.dayId) || days.find(d=>d===day) || days[0];
    const template=selected.exercises.find(ex=>ex.id===id);
    const lead=template.name+" · ";
    if (intent==="load" && state.activeSession && !live) return lead+"No pertenece a la sesión abierta. Consulta la vista previa de "+selected.letter+".";
    const refs=references(data,id);
    const using=live && I.identified(live.variant)?live.variant:"";
    let label=equipment||using;
    if (!label && refs.length>1) return lead+"¿Qué equipo? "+refs.slice(0,5).map(x=>x.label).join(" / ")+".";
    label ||= refs[0]?.label || (template.variants?.length===1?template.variants[0]:"");
    if (!label || !offeredEquipment(id,label)) return lead+"Sin referencia segura. Identifica el equipo al registrar tus series.";
    if (intent==="load") {
      if (live && (!using || I.variant(using)!==I.variant(label))) return lead+"Confirma el equipo en la sesión antes de pedir la carga.";
      const ex=live||{...template,workingSets:prescribedSets(template),variant:label,group:template.group||selected.group};
      if (live && ["completed","skipped"].includes(exerciseStatus(live))) return lead+"Ya no hay series pendientes de este ejercicio.";
      const index=ex.workingSets.findIndex(s=>!s.completed);
      const plan=progression(ex,now,!!live), target=plan.targets?.[index];
      return lead+label+" · "+selected.letter+" · "+(target?"S"+(index+1)+": "+kgText(target.weight)+" × "+target.reps+
        (ex.perLeg?" por pierna":"")+" · RIR "+ex.workingSets[index].targetRir+". ":"")+plan.text;
    }
    const evidence=I.exposures(data,id,label,true), last=evidence.at(-1);
    if (!last) return lead+label+". Sin series registradas con ese equipo.";
    const signal=Journal.signal(last.ex,evidence,I.dateKey(now));
    return lead+label+" · "+last.date+". "+(signal?signal.title+". "+signal.detail:
      "Faltan días completos comparables con RIR. No puedo confirmar un estancamiento.")+
      (last.rows.length?" Último registro: "+last.rows.map(r=>kgText(r.weight)+" × "+r.reps).join(" / ")+".":"");
  }

  const help="Puedo consultar tu rutina e historial. Prueba «¿Qué toca hoy?», «¿Cómo voy en press inclinado?» o «¿Qué músculos trabajo menos?».";
  // Solo heredar un ejercicio cuando queden palabras propias de la consulta.
  const loadTerms=new Set(("y que como cual cuanto cuanta cuantos cuantas con de a del al en por para el la los las un una mi mis se si no me lo le te "+
    "toca tocan uso usar usando pongo poner hago hacer levanto levantar tengo debo deberia puedo podria recomiendas aconsejas sugieres "+
    "carga cargas peso pesos kilos kg reps repeticiones repeticion rir margen serie series este esta ese esa actual ahora hoy siguiente proxima primer primera segunda tercera "+
    "mantengo mantener mantienes subo subir suba bajo bajar aumento aumentar mas menos explicame nuevo nueva otra vez entreno").split(" "));
  function clearLoadRequest(rest) {
    return !rest || rest.split(/\s+/).every(word=>loadTerms.has(word));
  }
  function answer(question,context={},now=Date.now()) {
    const text=normalize(question.slice(0,240));
    const reply=(message,intent="",id="",equipment="")=>({message,intent,id,equipment});
    if (/\b(dolor\w*|duele\w*|molestia\w*|lesion\w*|mare\w+|pinchazo\w*|herni\w*)\b/.test(text))
      return reply("No puedo evaluar síntomas ni recomendarte una carga con molestias. Consulta a un profesional sanitario.");
    if (!text || /\b(calorias|nutricion|dieta|rumano|sentado|hack|suplementos|medicamento|borrar|eliminar)\b/.test(text)) return reply(help);
    const data=D.history(now), today=I.dateKey(now);
    const day=dayById(state.activeSession?.dayId)||cycleState().next;
    const entity=identify(text);
    const withoutExercise=text.replace(entity.term||"","");
    if (entity.id && identify(withoutExercise).id) return reply("Pregunta por un solo ejercicio para no mezclar referencias.");
    if (!entity.id && /\b(press|banca|remo|curl)\b/.test(text))
      return reply("¿Qué ejercicio exactamente? Indica el nombre de la plantilla, por ejemplo «press plano» o «remo en máquina».","load");
    const minutes=text.match(/\b(\d{1,3}) *(?:min|minutos?)\b/);
    const requested=text.match(/\b(?:entrenamiento|dia|sesion|plantilla|para(?: la)?|en la) ([abcd])\b/);
    const selected=requested?dayById("3p1-"+requested[1]):day;
    const liveIndex=entryTarget(state.activeSession)?.index??state.activeSession?.currentExercise;
    const current=state.activeSession?.exercises[liveIndex];
    const id=entity.id || context.id || current?.id;
    const labels=id?references(data,id).map(x=>x.label).sort((a,b)=>b.length-a.length):[];
    const exact=labels.find(label=>normalize(label) && (" "+withoutExercise+" ").includes(" "+normalize(label)+" "));
    const equip=withoutExercise.match(/\b(?:maquina|polea|barra|mancuernas?|multipower|smith)(?: \d+)?\b/)?.[0];
    const rest=withoutExercise.replace(exact?normalize(exact):equip||"","").trim().replace(/ +/g," ");
    const analyses=["decisions","sleep","same","extra"];
    let intent=minutes?"time":CoachDialog.intent(rest)||classify(rest);
    if (/\bque ejercicios? (?:hago|toca|tocan|entreno) hoy\b/.test(text)) intent="today";
    if (/^(?:y )?(?:la )?d(?: o descanso)?$/.test(text)) intent="optional";
    if (intent==="time" && !minutes && !/\b(minutos?|min|poco tiempo|priorizo)\b/.test(text)) return reply(help);
    if (/^(?:y )?por que$/.test(text) && context.id) intent=context.intent;
    if ((entity.id || exact || equip) && rest.split(" ").every(w=>["","y","en","el","la","con","para","de","del"].includes(w)))
      intent=["load","strength","plateau","effort","raise",...analyses].includes(context.intent)?context.intent:"progress";
    if (intent==="watch") return reply(CoachDialog.watch(day,data,today),intent);
    if (intent==="muscle") return reply(CoachDialog.answer(intent,now,data),intent);
    if (analyses.includes(intent) && intent!=="extra" && !entity.id && !equip && !exact && !(context.id && /^y /.test(text)))
      return reply(CoachDialog.answer(intent,now,data),intent);
    if (intent==="progress" && !id) intent="report";
    if (intent==="time") {
      const n=Number(minutes?.[1]||todayWellness(today)?.available);
      if (!n || n>240) return reply("¿Cuántos minutos tienes? Prueba «35 min para la A».");
      return reply("Plantilla desde el inicio. "+D.budget(selected,n).text+" "+D.timeNote,intent);
    }
    if (/\b(descarga|fatiga acumulada|cansancio acumulado)\b/.test(text)) {
      const {title,notes}=Review.fatigue(data,state.wellness,now);
      return reply([title,...notes,Review.followUp(data,state.settings.deloadDate)].filter(Boolean).join(" "),"fatigue");
    }
    if (intent==="optional") {
      const {advice,detail}=D.optional(now);
      return reply(advice+" "+detail+" "+Review.compareD(data),intent);
    }
    if (intent==="today") return reply(todayAdvice(data,now,today),intent);
    if (intent==="last") {
      const s=state.activeSession && !/ultima|termin|acabo/.test(text)?state.activeSession:data[0];
      if (!s) return reply("Sin sesión registrada para analizar.",intent);
      const review=Debrief.evaluate(s,data,state.wellness,now);
      return reply(s.dayName+(s.finishedAt?" · "+I.sessionDate(s):" · en curso")+" · "+review.done+" series. "+review.headline,intent);
    }
    if (intent==="report" || intent==="volume") {
      const r=D.report(now);
      if (!r.stats.sets) return reply("Sin series registradas en los últimos 30 días. "+r.note,intent);
      if (intent==="volume") return reply("Series principales · 30 días, de menos a más: "+
        r.volumes.map(v=>v.name+" "+v.sets).join(", ")+". No incluye el trabajo indirecto ni implica déficit.",intent);
      const names=items=>items.slice(0,3).map(x=>x.name+" ("+x.label+")").join(", ")||"sin señales comparables";
      return reply("30 días: "+r.stats.sessions+" sesiones, "+r.stats.sets+" series. "+r.note+
        "\nProgresos: "+names(r.gains)+". Para revisar: "+names(r.review)+".",intent);
    }
    if (intent==="effort") {
      const recent=data.filter(s=>I.sessionDate(s)>=I.plus(today,-29));
      return reply(effort(recent,entity.id),intent,entity.id);
    }
    if (!["progress","load","strength","plateau","raise",...analyses].includes(intent)) return reply(help);
    // Un nombre no reconocido no debe heredar el ejercicio anterior ni el activo.
    if (intent==="load" && !clearLoadRequest(rest)) return reply("No identifico con seguridad el ejercicio y la variante. Pregunta por un solo ejercicio con el nombre de la rutina.","load");
    const followUp=["load","raise","progress","extra"].includes(intent) || exact || equip || /^y /.test(text);
    const target=entity.id || (followUp && !/desde que empece|que ejercicio/.test(text)?id:"");
    if (target==="3p1-plano" && /barra|multipower|smith/.test(text)) return reply("Press plano: solo máquina identificada o mancuernas. No mezclo el historial con barra.");
    let equipment=exact || (target && target===context.id?context.equipment:"");
    if (equip && !exact && target) {
      const choices=labels.filter(l=>normalize(l).split(" ")[0]===equip || /^mancuernas?$/.test(equip) && /^mancuernas?$/.test(normalize(l)));
      if (choices.length!==1 || !I.identified(equip)) return reply(choices.length?"¿Qué equipo? "+choices.join(" / "):"No hay referencias identificadas para ese equipo.",intent,target);
      equipment=choices[0];
    }
    if (intent==="strength" || intent==="plateau") {
      const refs=references(data,target).filter(r=>!equipment || I.variant(r.label)===I.variant(equipment));
      return reply(intent==="strength"?strength(data,refs):plateau(data,refs,today),intent,target,equipment);
    }
    if (!target || !target.startsWith("3p1-")) return reply("¿En qué ejercicio? Por ejemplo, «press inclinado».",intent);
    if (analyses.includes(intent)) {
      if (!equipment && labels.length>1) return reply("¿Qué equipo? "+labels.slice(0,5).join(" / "),intent,target);
      equipment ||= labels[0];
      if (!equipment) return reply("No encuentro un equipo identificado para este ejercicio.",intent,target);
      const name=references(data,target).find(x=>x.label===equipment)?.name;
      return reply(name+" · "+equipment+". "+CoachDialog.answer(intent,now,data,target,equipment),intent,target,equipment);
    }
    const activeLabel=state.activeSession?.exercises.find(x=>x.id===target)?.variant;
    if (!equipment && I.identified(activeLabel) && offeredEquipment(target,activeLabel)) equipment=activeLabel;
    if (!equipment && labels.length===1) equipment=labels[0];
    const advice=exerciseAdvice(intent==="raise"?"load":intent,target,selected,data,equipment,now);
    if (intent==="raise") return reply(advice+" No puedo fijar una fecha. Importan el rango de todas las series, el RIR y tu recuperación.",intent,target,equipment);
    const note=intent==="progress" && !advice.includes("¿Qué equipo")?
      Review.barriers(data,today,target).find(x=>advice.startsWith(x.name+" · "))?.action:"";
    return reply(advice+(note?" "+note:""),intent,target,equipment);
  }

  const prompts=["¿Qué toca hoy?","¿Me conviene hacer D?","¿Cómo voy de RIR?","¿Qué peso uso?","Mi última sesión","¿He ganado fuerza?",
    "¿Qué ejercicio vigilar hoy?","¿Mejoro sin subir peso?","¿Qué pasa cuando duermo mal?","¿Qué decisiones han funcionado?"];
  function panel() {
    return `<details class="panel guidance" data-trainer><summary>Mi entrenador · preguntar</summary>
      <p class="small muted">Entiende preguntas sobre tu 3+1 con ejemplos en español. Usa datos locales, sin conexión. La conversación es temporal. Escribe «Recuerda que…» para guardar una preferencia tras confirmarla.</p>
      <div class="ask-list">${prompts.map(q=>`<button type="button" data-ask>${q}</button>`).join("")}</div>
      <div class="dialogue" role="log" aria-label="Consultas"></div>
      <div class="ask-list" data-followup></div>
      <form data-question autocomplete="off"><label>Pregunta sobre tus registros
        <input type="text" maxlength="240" required placeholder="¿Cómo voy en press inclinado?" enterkeyhint="send"></label>
        <div class="row"><button class="button secondary" type="button" data-forget>Limpiar</button><button class="button" type="submit">Preguntar</button></div></form></details>`;
  }
  const memory=new WeakMap();
  function ask(box,question) {
    if (storage.readError) return;
    const active=state.activeSession;
    const current=active && !active.pausedAt?active.exercises[active.currentExercise]:null;
    const preference=Personal.parse(question,memory.get(box),current);
    if (preference) return Personal.confirm(preference);
    const log=box.querySelector(".dialogue"), input=box.querySelector("input");
    const result=answer(question,memory.get(box));
    memory.set(box,result);
    box.querySelector("[data-followup]").innerHTML=result.id && result.intent?
      ["¿Y cuándo podré subir?","¿Y si descanso 30 segundos más?","¿Y tus aciertos?"].map(q=>`<button type="button" data-ask>${q}</button>`).join(""):"";
    while (log.children.length>=6) log.firstElementChild.remove();
    const item=document.createElement("div");
    item.innerHTML=`<b>${escapeHtml(question)}</b><p>${escapeHtml(result.message)}</p>`;
    log.append(item);log.scrollTop=log.scrollHeight;
    input.value="";
  }
  document.addEventListener("submit",e=>{
    if (!e.target.matches("[data-question]")) return;
    e.preventDefault();
    ask(e.target.closest("[data-trainer]"),e.target.querySelector("input").value.trim());
  });
  document.addEventListener("click",({target})=>{
    const box=target.closest("[data-trainer]");
    if (!box) return;
    if (target.matches("[data-ask]")) ask(box,target.textContent);
    if (target.matches("[data-forget]")) {
      memory.delete(box);box.querySelector(".dialogue").replaceChildren();box.querySelector("[data-followup]").replaceChildren();box.querySelector("input").value="";
    }
  });
  return {answer,classify,panel,identify,normalize};
})();
