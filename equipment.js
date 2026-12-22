"use strict";

const Equipment=(()=>{
  const I=Insights;
  const key=ex=>ex.id+"|"+I.variant(ex.variant);
  const known=ex=>ex.id.startsWith("3p1-") && I.identified(ex.variant) &&
    I.variant(ex.variant).length<=80 && offeredEquipment(ex.id,ex.variant);
  const profile=(ex,settings=state.settings)=>known(ex)?settings.gear?.[key(ex)]:undefined;
  const fields={seat:"Asiento",back:"Respaldo",notes:"Ajustes y agarre"};
  function validate(gear={}) {
    const valid=(id,p)=>record(p) && typeof p.label==="string" && p.label.length<=80 &&
      I.identified(p.label) && id.startsWith("3p1-") && id.slice(id.indexOf("|")+1)===I.variant(p.label) && id.includes("|") &&
      Object.keys(fields).every(k=>typeof p[k]==="string" && p[k].length<=(k==="notes"?160:40)) &&
      typeof p.photo==="string" && (!p.photo || /^[a-z0-9-]{1,80}$/.test(p.photo)) &&
      Array.isArray(p.weights) && p.weights.length<=80 && p.weights.every((n,i)=>Number.isFinite(n) &&
        n>0 && n<=2000 && (!i || n>p.weights[i-1]));
    if (!record(gear) || !Object.entries(gear).every(([id,p])=>valid(id,p))) throw Error("Ficha de equipo no válida.");
  }
  function parseWeights(value) {
    if (!value.trim()) return [];
    const items=value.trim().split(/[\s;]+/);
    if (!items.every(x=>/^\d+(?:[.,]\d{1,3})?$/.test(x))) return null;
    const values=[...new Set(items.map(x=>Number(x.replace(",","."))))].sort((a,b)=>a-b);
    return values.length<=80 && values.every(n=>n>0 && n<=2000)?values:null;
  }
  function observations(ex,history,today=I.dateKey()) {
    const seen=new Set(),loads=[];
    const data=I.exposures(history,ex.id,ex.variant,true);
    for (const p of data.reverse()) {
      if (p.date>today || seen.has(p.date) || !p.full || p.linked || p.rows[0].weight<=0 ||
          p.rows.some(r=>r.weight!==p.rows[0].weight)) continue;
      seen.add(p.date);loads.push(p.rows[0].weight);
      if (loads.length===12) break;
    }
    const deltas=loads.slice(1).map((w,i)=>+Math.abs(w-loads[i]).toFixed(4)).filter(Boolean);
    const step=Math.min(...deltas);
    const consistent=step>=0.05 && step<=50 && Math.abs(step*20-Math.round(step*20))<1e-6 &&
      deltas.filter(n=>n===step).length>=2 && deltas.every(n=>Math.abs(n/step-Math.round(n/step))<1e-6);
    return {step:consistent?step:null,loads:[...new Set(loads)].sort((a,b)=>a-b)};
  }
  function stepHint(ex) {
    if (!known(ex) || state.settings.variantSteps?.[key(ex)]) return "";
    const {step}=observations(ex,referenceHistory(ex.id));
    return step?`<p class="small">Salto observado varias veces: ${kgText(step)}. Confirma que existe en tu equipo.</p>
      <button class="button secondary" data-action="fill-step" data-increment="${step}">Probar ${kgText(step)} en el campo</button>`:"";
  }
  function panel(ex,index) {
    if (!known(ex)) return "";
    const p=profile(ex), values=p?.weights||[];
    const label=String(ex.variant).trim();
    const seen=observations(ex,referenceHistory(ex.id)).loads;
    const memory=p?[p.seat&&"Asiento "+p.seat,p.back&&"Respaldo "+p.back,p.notes].filter(Boolean).join(" · "):"";
    return `<details class="gear" data-gear="${index}" data-photo-ref="${escapeHtml(p?.photo||"")}">
      <summary>Ficha · ${escapeHtml(label)}${p?.photo?" · Foto":""}${memory?`<small>${escapeHtml(memory)}</small>`:""}</summary>
      <div class="feature-fields">${Object.entries(fields).map(([field,title])=>`<label>${title}<input type="text" data-gear-field="${field}" maxlength="${field==="notes"?160:40}" value="${escapeHtml(p?.[field]||"")}"></label>`).join("")}</div>
      <label>Pesos disponibles (kg)<input type="text" data-weights value="${values.map(n=>String(n).replace(".",",")).join(" ")}" placeholder="10 12,5 15 17,5"></label>
      <p class="small muted">Separa los pesos con espacios. Usa el mismo criterio que en tus series. Solo se sugerirán kilos de la lista si la rellenas.</p>
      ${seen.length?`<p class="small">Registrados antes: ${seen.map(kgText).join(" · ")}</p>`:""}
      <div class="gear-photo"></div>
      <button class="button secondary full" data-action="choose-photo">Elegir foto del álbum</button>
      <div class="gear-gallery"></div>
      <p class="small muted">Puedes añadir fotos en Evolución → Fotos. Se exportan por separado en el álbum local.</p>
      <button class="button full" data-action="save-gear">Guardar ficha de equipo</button>
    </details>`;
  }
  async function loadPhoto(box,gallery=false) {
    const target=box.querySelector(gallery?".gear-gallery":".gear-photo");
    target.replaceChildren();
    const id=box.dataset.photoRef;
    if (!gallery && !id) return;
    try {
      const photos=await Album.read();
      if (!box.isConnected || !box.open || id!==box.dataset.photoRef) return;
      if (gallery) {
        target.innerHTML=photos.map(p=>`<button class="button secondary" data-action="use-photo" data-id="${escapeHtml(p.id)}"><img loading="lazy" alt="Foto del ${escapeHtml(p.date)}" src="${escapeHtml(p.data)}">${escapeHtml(p.date)}</button>`).join("")||"El álbum está vacío.";
      } else {
        const photo=photos.find(p=>p.id===id);
        target.innerHTML=(photo?`<img alt="Equipo" src="${escapeHtml(photo.data)}">`:"Foto no disponible en el álbum local.")+
          '<button class="button secondary full" data-action="use-photo" data-id="">Desvincular sin borrar la foto</button>';
      }
    } catch { target.textContent="No se pudo leer el álbum. La ficha se conserva."; }
  }
  document.addEventListener("toggle",e=>{
    if (!e.target.matches?.(".gear")) return;
    if (e.target.open) void loadPhoto(e.target);
    else for(const div of e.target.querySelectorAll(".gear-photo,.gear-gallery"))div.replaceChildren();
  },true);
  function handle(btn) {
    const action=btn.dataset.action;
    if (action==="fill-step") {
      const input=btn.closest("details").querySelector("[data-step]");
      input.value=btn.dataset.increment;input.focus();return true;
    }
    const box=btn.closest?.(".gear");
    if (!box) return false;
    const index=Number(box.dataset.gear),active=state.activeSession,ex=active?.exercises[index];
    if (!ex || active.pausedAt || !known(ex)) return true;
    if (action==="choose-photo") void loadPhoto(box,true);
    if (action==="use-photo") {
      box.dataset.photoRef=btn.dataset.id;
      box.querySelector(".gear-gallery").replaceChildren();
      void loadPhoto(box);
      notify("Guarda la ficha para confirmar el cambio.");
    }
    if (action==="save-gear") {
      const weights=parseWeights(box.querySelector("[data-weights]").value);
      if (!weights) {notify("Revisa los kg: máximo 80 pesos de hasta 2000 kg separados por espacios.");return true;}
      const p={label:String(ex.variant).trim(),weights,photo:box.dataset.photoRef};
      for (const el of box.querySelectorAll("[data-gear-field]")) p[el.dataset.gearField]=el.value.trim();
      if (checkedSettings({gear:{...state.settings.gear,[key(ex)]:p}})) {
        renderSession();
        const card=main.querySelector('.exercise-card[data-exercise="'+index+'"]');
        if (card) card.open=true;
        notify("Ficha guardada para este ejercicio y equipo.");
      }
    }
    return true;
  }
  function available(ex,plan) {
    const weights=profile(ex)?.weights;
    if (!weights?.length || !plan.targets) return plan;
    const unavailable=plan.targets.find((t,i)=>!ex.workingSets[i].completed && !weights.includes(t.weight));
    if (!unavailable) return plan;
    const note=kgText(unavailable.weight)+" no figura en tu equipo. ";
    const existing=plan.trend?.weight;
    if (plan.kind==="raise" && weights.includes(existing)) {
      return {...plan,kind:"hold",weight:existing,text:note+"Conserva la carga anterior. Revisa el salto disponible.",
        targets:ex.workingSets.map(set=>({weight:existing,reps:set.minReps}))};
    }
    return {kind:"hold",text:note+"Revisa los pesos disponibles y respeta el RIR antes de continuar."};
  }
  function unusual(ex,set,history,today) {
    const label=set.variant??ex.variant, weight=Number(set.weight);
    if (!known({...ex,variant:label}) || !(weight>0)) return "";
    const weights=profile({...ex,variant:label})?.weights;
    if (weights?.length && !weights.includes(weight)) return "No figura en los pesos disponibles.";
    const loads=[];
    for (const p of I.exposures(history,ex.id,label).reverse()) {
      if (p.date>today || p.linked || p.rows.some(r=>r.weight<=0)) continue;
      loads.push(Math.max(...p.rows.map(r=>r.weight)));
      if (loads.length===5) break;
    }
    if (!loads.length) return "";
    const middle=loads.sort((a,b)=>a-b)[Math.floor(loads.length/2)];
    return weight>=middle*2 || weight<=middle/3?"Referencia reciente: "+kgText(middle)+".":"";
  }
  // Solo en memoria. Una corrección, otra sesión o recargar exige volver a revisar.
  const confirmed=new WeakMap();
  function confirm(entries,proceed) {
    const warnings=[];
    for (const {ex,set} of entries) {
      const equipment={...ex,variant:set.variant??ex.variant};
      const signature=JSON.stringify([set.weight,equipment.variant,profile(equipment)?.weights]);
      if (confirmed.get(set)===signature || !known(equipment)) continue;
      const message=unusual(ex,set,referenceHistory(ex.id),I.dateKey());
      if (message) warnings.push({set,signature,text:ex.name+" · S"+set.number+" · "+kgText(Number(set.weight))+". "+message});
    }
    if (!warnings.length) return proceed();
    showModal("¿Es correcto el peso?",warnings.map(w=>w.text).join("\n")+"\n¿Has cambiado de máquina? Revisa el equipo, la coma decimal y la unidad antes de confirmar.",
      [{label:"REVISAR"},{label:"CONFIRMAR PESO",action:()=>{
        for (const w of warnings) confirmed.set(w.set,w.signature);
        proceed();
      }}]);
  }
  function finishedEntries(session,original) {
    return session.exercises.flatMap((ex,i)=>ex.status==="skipped"?[]:ex.workingSets.flatMap((set,j)=>
      set.completed && (!original || original.exercises[i].workingSets[j].weight!==set.weight)?[{ex,set}]:[]));
  }
  return {validate,parseWeights,observations,profile,stepHint,panel,handle,available,unusual,confirm,finishedEntries};
})();
