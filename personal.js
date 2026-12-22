"use strict";

// Solo se guardan indicaciones breves confirmadas. Nunca se conserva el diálogo.
const Personal=(()=>{
  const I=Insights, name=id=>workoutProgram.days.flatMap(d=>d.exercises).find(e=>e.id===id)?.name;
  const list=()=>state.settings.coachMemory||[];
  function validate(items=[],voice=false) {
    if (typeof voice!=="boolean" || !Array.isArray(items) || items.length>60 ||
      !items.every(m=>record(m) && ["note","slow","machine"].includes(m.kind) &&
        typeof m.text==="string" && !!m.text.trim() && m.text.length<=240 &&
        typeof m.id==="string" && (m.id===""?m.kind==="note":!!name(m.id)) &&
        typeof m.equipment==="string" && m.equipment.length<=80 &&
        (m.equipment?m.id && I.identified(m.equipment) && offeredEquipment(m.id,m.equipment):m.kind!=="machine")))
      throw Error("Preferencias de entrenador no válidas.");
  }
  function relevant(ex) {
    return list().filter(m=>m.id===ex.id && (!m.equipment || I.variant(m.equipment)===I.variant(ex.variant)));
  }
  function label(m) {
    return [name(m.id),m.equipment,m.text].filter(Boolean).join(" · ");
  }
  function memory() {
    return `<details class="panel guidance" data-memory><summary>Memoria del entrenador · ${list().length}</summary>
      <p>En «Mi entrenador» escribe «Recuerda que entreno después del trabajo» o «Prefiero progresar más despacio en sentadilla». Solo se guarda lo que confirmes.</p>
      ${list().map((m,i)=>`<div class="personal"><p>${escapeHtml(label(m))}</p>
        <small>${m.kind==="note"?"Recordatorio":"Progresión prudente"}</small>
        <button type="button" class="button secondary" data-remove-memory="${i}">Olvidar</button></div>`).join("")}
      <p class="small muted">La progresión prudente pide tres confirmaciones al máximo antes de proponer más peso. Los incrementos se gestionan por equipo en la sesión.</p></details>`;
  }
  function reminder(ex) {
    const notes=ex?relevant(ex):list().filter(m=>!m.id);
    return notes.length?`<details class="brief"><summary>Tus preferencias · ${notes.length}</summary>${notes.map(m=>`<p>${escapeHtml(m.text)}</p>`).join("")}</details>`:"";
  }
  function parse(raw,context={},live) {
    const text=raw.trim().slice(0,240);
    const norm=Trainer.normalize(text);
    if (!text || /[¿?]/.test(text) || /^(que|como|cuando|cuant\w+|por que|puedo|deberia|me conviene)\b/.test(norm) ||
        /\b(dolor\w*|duele\w*|molestia\w*|lesion\w*|mare\w+|pinchazo\w*|herni\w*|presion|tension|medic\w*|enfermedad\w*|diagnostic\w*|hipertension|cardiac\w*)\b/.test(norm)) return;
    const slow=/\b(progresar|avanzar|subir)\b.*\b(despacio|lento|poco a poco)\b/.test(norm);
    const machine=/\b(esta maquina|este equipo)\b.*\b(dificil|cuesta|dura)\b/.test(norm);
    const step=/\bmancuernas\b.*\b(suben|saltos?|incrementos?)\b/.test(norm);
    if (!slow && !machine && !step && !/^(recuerda|memoriza|normalmente entreno)\b/.test(norm)) return;
    const entity=Trainer.identify(norm);
    if (entity.id && Trainer.identify(norm.replace(entity.term,"")).id) return {error:"Indica un solo ejercicio para guardar la preferencia."};
    const id=entity.id || (slow||machine||step?live?.id||context.id:"") || "";
    const equipment=machine||step?(live?.id===id?live.variant:context.id===id?context.equipment:""):"";
    if (id && !name(id) || slow && !id || (machine||step) && (!id || !I.identified(equipment) ||
        !offeredEquipment(id,equipment) || equipment.length>80)) return {error:"Indica el ejercicio y confirma el equipo en la sesión antes de guardar."};
    if (machine && !/^(?:máquina|maquina|polea|multipower|smith|equipo)\b/.test(I.variant(equipment)))
      return {error:"Confirma la máquina exacta en la sesión antes de guardar."};
    if (step) {
      const match=text.match(/(?:suben|saltos?|incrementos?)\s+de\s+(\d+(?:[.,]\d+)?)(?:\s+en\s+(\d+(?:[.,]\d+)?))?\s*kg\b/i);
      const n=Number(match?.[1].replace(",","."));
      if (!/^mancuernas?\b/.test(I.variant(equipment)) || !(n>=0.05 && n<=50) ||
          match[2] && Number(match[2].replace(",","."))!==n)
        return {error:"Confirma las mancuernas del ejercicio y escribe, por ejemplo, «Las mancuernas suben de 2 en 2 kg»."};
      return {id,equipment,step:n,text:"Incremento disponible: "+kgText(n)};
    }
    return {id,equipment,kind:machine?"machine":slow?"slow":"note",text};
  }

  function confirm(m) {
    if (m.error) return notify(m.error);
    if (!m.step && list().length>=60 && !list().some(x=>label(x)===label(m)))
      return notify("Límite de 60 preferencias. Olvida una en Ajustes → Memoria del entrenador.");
    const reason=m.step?"Sustituye el incremento de este equipo.":m.kind==="note"?"Solo recordatorio.":"Pedirá tres confirmaciones al máximo para subir.";
    showModal("¿Guardar esta preferencia?",label(m)+" · "+reason+" Se incluye en tus exportaciones.",[
      {label:"CANCELAR",className:"secondary"},
      {label:"GUARDAR PREFERENCIA",action:()=>{
        const changes=m.step?{variantSteps:{...state.settings.variantSteps,[m.id+"|"+I.variant(m.equipment)]:m.step}}:
          {coachMemory:[...list().filter(x=>label(x)!==label(m)),m]};
        if (checkedSettings(changes)) {render();notify("Preferencia guardada");}
      }}
    ]);
  }
  function forget(i) {
    const item=list()[i];
    if (!item) return;
    showModal("¿Olvidar preferencia?",label(item),[{label:"CANCELAR",className:"secondary"},
      {label:"OLVIDAR",action:()=>{
        if (checkedSettings({coachMemory:list().filter(x=>x!==item)})) {
          renderSettings();main.querySelector("[data-memory]").open=true;
        }
      }}]);
  }

  const kg=p=>p.rows[0].weight, total=p=>p.rows.reduce((n,r)=>n+r.reps,0);
  const met=p=>p.rows.every((r,i)=>r.reps>=p.ex.workingSets[i].minReps && r.rir>=parseInt(p.ex.workingSets[i].targetRir,10));
  // Solo objetivos registrados y evaluables de S1, a la carga y con la pauta actuales.
  function calibration(samples) {
    if (!samples.length) return {attempts:[],caution:false};
    const attempts=[];
    for (const [j,p] of samples.entries()) {
      if (kg(p)!==kg(samples[0]) || attempts.length>=6) break;
      const t=p.ex.workingSets[0], result=Mentor.outcome(p.ex,t);
      if (!["good","hard","easy"].includes(result)) continue;
      const next=samples[j-1];
      attempts.push({date:p.date,result,follow:next && kg(next)===kg(p)?met(next):null});
    }
    const hard=attempts.filter(x=>x.result==="hard").length;
    const caution=attempts.length>=4 && hard*3>=attempts.length*2 && attempts[0].result==="hard" &&
      attempts[0].date===samples[0].date;
    return {attempts,hard,caution};
  }
  function moderate(ex,plan,samples) {
    if (!["raise","reps"].includes(plan.kind) || !plan.targets || !samples.length ||
        I.done(ex).length || !I.identified(ex.variant)) return plan;
    const slow=relevant(ex).some(m=>m.kind!=="note");
    const {caution}=calibration(samples);
    const weight=kg(samples[0]);
    const confirmed=samples.length>=3 && samples.slice(0,3).every(p=>kg(p)===weight && met(p) &&
      p.rows.every((r,i)=>r.reps>=ex.workingSets[i].maxReps));
    if (plan.kind==="raise" && slow && !confirmed && plan.targets.every(t=>t.weight>weight))
      return {kind:"hold",weight,targets:ex.workingSets.map(t=>({weight,reps:t.minReps})),
        text:"Progresión prudente: confirma el máximo con margen en tres días comparables antes de subir."};
    if (!caution || plan.kind!=="reps" || plan.targets.some(t=>t.weight!==weight)) return plan;
    return {...plan,kind:"hold",targets:plan.targets.map((t,i)=>({...t,reps:Math.min(t.reps,
      Math.max(ex.workingSets[i].minReps,samples[0].rows[i].reps))})),
      text:"Varias propuestas recientes de S1 fueron exigentes. Consolida las repeticiones sin añadir esfuerzo."};
  }

  function profile(samples,wellness) {
    if (!samples.length) return [];
    const same=samples.filter(p=>kg(p)===kg(samples[0])), notes=[];
    const avg=rows=>rows.reduce((n,p)=>n+total(p),0)/rows.length;
    const {attempts,hard,caution}=calibration(samples), next=attempts.filter(a=>a.follow!==null);
    if (attempts.length) notes.push("Objetivos reales de S1 a esta carga: "+hard+" exigentes de "+attempts.length+
      "; con margen extra: "+attempts.filter(a=>a.result==="easy").length+"."+
      (next.length?" Siguiente día a igual peso: "+next.filter(a=>a.follow).length+"/"+next.length+" con mínimos y RIR.":"")+
      (caution?" Se modera el aumento de repeticiones.":""));
    for (const [k,v,label] of [["sleep","Malo","Sueño malo"],["energy","Baja","Energía baja"],["stress","Alto","Estrés alto"]]) {
      const pairs=same.map(p=>[p,wellness.find(w=>w.date===p.date)?.[k]]).filter(([,value])=>value);
      const group=yes=>pairs.filter(([,value])=>(value===v)===yes).map(([p])=>p);
      const a=group(true), b=group(false);
      if (a.length>=2 && b.length>=2) notes.push(label+": "+fmtN(avg(a))+" reps totales ("+a.length+" días) frente a "+
        fmtN(avg(b))+" con otras respuestas ("+b.length+" días) a "+kgText(kg(same[0]))+".");
    }
    const gaps=new Map();
    for (const [i,p] of samples.entries()) {
      const prev=samples[i+1];
      if (!prev || kg(p)!==kg(same[0]) || kg(p)!==kg(prev)) continue;
      const days=I.days(prev.date,p.date);
      if (!gaps.has(days)) gaps.set(days,[]);
      gaps.get(days).push(met(p) && total(p)>=total(prev));
    }
    for (const [days,results] of gaps) if (results.length>=2)
      notes.push("Con "+days+" días entre sesiones a "+kgText(kg(same[0]))+": igualaste o mejoraste reps con margen en "+results.filter(Boolean).length+"/"+results.length+".");
    return notes;
  }
  return {validate,memory,reminder,parse,confirm,forget,moderate,calibration,profile,met,kg,total};
})();
