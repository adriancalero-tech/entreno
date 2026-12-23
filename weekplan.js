"use strict";

const WeekPlan=(()=>{
  const I=Insights, names=["domingo","lunes","martes","miercoles","jueves","viernes","sabado"];
  const options=[15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,105,120,360];
  function controls() {
    return `<details class="guidance"><summary>Escribir disponibilidad</summary>
      <label>Días y tiempo<input data-when type="text" maxlength="160" placeholder="lunes, jueves 35 min y sábado una hora"></label>
      <small>Solo los días disponibles. Sin duración = sin límite. Copiar sustituye los huecos del formulario, no tu agenda.</small>
      <button type="button" class="button secondary full" data-copy-days>Copiar al formulario</button>
      <p role="status" data-copied></p></details>
      <label>Máximo de sesiones nuevas<select data-limit>${[4,3,2,1].map(n=>opt(n,n===4?"Hasta 4":String(n),4)).join("")}</select></label>
      <label class="allow-d"><input type="checkbox" data-short-week> Admitir sesiones cortas si no cabe la completa</label>`;
  }
  function parse(text,today) {
    const input=text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/\buna hora\b/g,"60 min").trim();
    const slots={};
    for (const token of input.split(/\s*[,;]\s*|\s+y\s+/)) {
      const match=/^([a-z]+)(?:\s+(\d{1,3})(?:\s*(?:min|minutos?))?)?$/.exec(token.trim());
      if (!match || !names.includes(match[1])) return null;
      const dow=new Date(today+"T12:00:00Z").getUTCDay();
      const date=I.plus(today,(names.indexOf(match[1])-dow+7)%7);
      const n=Number(match[2]??360);
      if (slots[date] || !options.includes(n) || match[2] && n===360) return null;
      slots[date]=n;
    }
    return slots;
  }
  document.addEventListener("click",event=>{
    const button=event.target.closest("[data-copy-days]");
    if (!button || state.activeSession || storage.readError) return;
    const panel=button.closest("[data-week]"), status=panel.querySelector("[data-copied]");
    const slots=parse(panel.querySelector("[data-when]").value,panel.dataset.week);
    if (!slots) {
      status.textContent="Usa solo días sin repetir, separados por comas o «y», con minutos del selector.";
      return;
    }
    for (const el of panel.querySelectorAll("[data-slot]")) {
      el.value=String(slots[el.dataset.slot]||0);
      delete slots[el.dataset.slot];
    }
    clear(panel);
    status.textContent=Object.keys(slots).length?"Solo se han copiado los días libres. Hay fechas ocupadas.":"Disponibilidad copiada. Revisa los días antes de proponer.";
  });
  function clear(panel) {
    const out=panel.querySelector("[data-preview]");
    out.replaceChildren();
    delete out.dataset.signature;
  }

  // Preferencias de desempate: solo evidencia reciente con comparaciones
  // a ambos lados de 72 h. Nunca convertir un calendario en una orden.
  function preferences(db) {
    const changes=Patterns.comparisons(db).filter(p=>I.days(p.date,db.today)<56);
    const groupNames=[...new Set(changes.map(p=>p.group))];
    const prefer=groupNames.filter(name=>{
      const pair=Patterns.recovery(changes.filter(p=>p.group===name));
      const rate=g=>g.filter(Patterns.maintained).length/g.length;
      return pair && rate(pair[1])-rate(pair[0])>=.25;
    });
    const recent=db.history.filter(s=>I.days(I.sessionDate(s),db.today)<14);
    const partials=recent.filter(s=>sessionResult(s)==="partial");
    const tired=partials.some(s=>Interview.survey(s).reason==="Fatiga" && I.days(I.sessionDate(s),db.today)<7);
    const time=new Set(partials.filter(s=>Interview.survey(s).reason==="Tiempo").map(s=>s.dayId));
    const {general,groups}=Readiness.review(db.history.slice().sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt)),state.wellness,db.now);
    const shared=dayById("3p1-d").exercises.flatMap(ex=>musclesFor(ex.id));
    const avoidD=tired || !!general.text || groups.some(g=>shared.includes(g.name) && (g.pain || g.dips.size || g.hard));
    return {prefer:prefer.map(m=>m==="cadena posterior"?"isquios":m),time,avoidD};
  }
  function propose(panel,today,slots,optional,now=Date.now()) {
    const db=Patterns.snapshot(now), prefs=preferences(db);
    const limit=Number(panel.querySelector("[data-limit]").value);
    const short=panel.querySelector("[data-short-week]").checked;
    const {intro}=recoveryPlan({exercises:[]},now);
    const {added,reasons}=I.week({today,next:cycleState().next.id,history:state.history,plans:state.plans,
      slots,optional,intro,well:todayWellness(today),now,prefs,limit,short});
    const note=[
      optional && prefs.avoidD?"D queda fuera de esta propuesta por las señales recientes de recuperación o rendimiento.":"",
      optional && !prefs.avoidD && !added.some(p=>p.dayId==="3p1-d")?"No he reservado D: prioridad al ciclo principal, tu límite y la separación respecto a A.":"",
      prefs.prefer.length?"Cuando hay alternativas, doy más separación a "+prefs.prefer.join(", ")+
        " por tus comparaciones a partir de 72 h.":"",
      prefs.time.size?"Si has cerrado por falta de tiempo, favorezco los huecos más amplios.":""
    ].filter(Boolean).join(" ");
    return {added,reasons,note};
  }
  return {options,controls,parse,clear,preferences,propose};
})();
