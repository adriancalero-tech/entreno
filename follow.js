"use strict";

const Follow=(()=>{
  const I=Insights, {total,kg,met}=Personal;
  const margin=p=>p.rows.reduce((n,r)=>n+r.rir,0);
  // No se persiste un segundo historial. Cada carga tiene su referencia:
  // una serie omitida o un cambio de máquina nunca cierra un seguimiento.
  function trace(points,today=I.dateKey()) {
    const byWeight=new Map();
    for (const p of points) {
      const row=byWeight.get(kg(p))||{}, prior=row.last;
      if (row.open) {
        if (total(p)>=total(row.base) && met(p) && margin(p)>=margin(row.base)) {
          row.open=false;row.resolved=p;
        }
      } else if (prior && I.days(prior.date,p.date)<=21 && met(prior) &&
          total(prior)-total(p)>=Math.max(2,p.rows.length) && margin(p)<=margin(prior)) {
        row.open=true;row.base=prior;row.dip=p;row.resolved=null;
      }
      row.last=p;
      byWeight.set(kg(p),row);
    }
    const rows=[...byWeight.values()];
    const open=rows.filter(r=>r.open).sort((a,b)=>b.last.at-a.last.at);
    if (open.length && I.days(open[0].last.date,today)<=42) return open[0];
    const resolved=rows.find(r=>r.resolved && r.resolved===points.at(-1));
    return resolved || (open.length?{...open[0],dormant:true}:undefined);
  }
  function note(row) {
    const {open,base,dip,resolved}=row;
    return kgText(kg(base))+" · "+total(base)+" → "+total(dip)+" reps totales ("+fmtDay(dip.date)+"). "+
      (row.dormant?"Sin repetir en condiciones comparables desde "+fmtDay(row.last.date)+". No es una alerta actual.":
        open?"Pendiente: pudo influir la fatiga. Compara cuando repitas en las mismas condiciones.":
        "Recuperado: "+total(resolved)+" reps con margen comparable el "+fmtDay(resolved.date)+".");
  }
  function track(ex,now) {
    if (!I.identified(ex.variant) || !offeredEquipment(ex.id,ex.variant) || !ex.id.startsWith("3p1-")) return;
    return trace(Lab.samples(ex,now),I.dateKey(now));
  }
  function live(ex) {
    const row=track(ex,Date.now());
    return row && !row.dormant?`<p class="small">${escapeHtml(note(row))}</p>`:"";
  }

  function briefing(day,now=Date.now()) {
    const {overlap,intro}=recoveryPlan(day,now);
    const latest=state.history.reduce((time,s)=>{
      const end=Date.parse(s.finishedAt);
      return end>time && end<=now && I.count(s)?end:time;
    },0);
    const w=todayWellness(I.dateKey(now));
    const caution=I.caution(w,day.exercises.some(ex=>(ex.group||day.group)==="lower"));
    const warning=caution || (day.optional && intro?"D es opcional; prioriza A, B y C.":
      overlap && now-overlap.at<48*HOUR?"Revisa la recuperación antes de progresar.":"");
    const groups={review:[],advance:[],hold:[]}, notes=[];
    let sleep=false,hard=false;
    for (const ex of day.exercises) {
      const preview=previewFor(ex,day);
      const variant=preview?.label||recentEquipment(ex.id)[0];
      if (!variant) continue;
      const sets=prescribedSets(ex);
      const row=track({...ex,variant,workingSets:sets},now);
      if (row) {
        notes.push(ex.name+" · "+variant+" · "+note(row));
        if (row.open && I.days(row.dip.date,I.dateKey(now))<=7) sleep=true;
      }
      const kind=preview?.plan.kind;
      if (row?.open && !row.dormant || kind==="reduce") groups.review.push(ex.name);
      else if (preview) groups[!warning && ["raise","reps"].includes(kind)?"advance":"hold"].push(ex.name);
      if (!w?.fatigue) hard ||= state.history.some(s=>Date.parse(s.finishedAt)<=now &&
        now-Date.parse(s.finishedAt)<=7*24*HOUR && s.exercises.some(e=>e.id===ex.id &&
          I.done(e).some(t=>t.coachGoal?.kind==="raise" && I.variant(t.variant??e.variant)===I.variant(variant) &&
            Mentor.outcome(e,t)==="hard")));
    }
    const priority=warning || (groups.review.length?"Revisa el margen en "+groups.review[0]+".":
      groups.advance.length?"Prioriza "+groups.advance[0]+" sin perder el RIR.":"Consolida la técnica y registra el RIR.");
    const question=sleep && !w?.sleep?"Tras la bajada, ¿cómo has dormido hoy?":
      hard?"Tras una subida exigente, ¿cómo te encuentras hoy?":"";
    const text=[["review","Revisar"],["advance","Progresar"],["hold","Consolidar"]]
      .filter(([k])=>groups[k].length).map(([k,label])=>`<p><b>${label}:</b> ${escapeHtml(groups[k].join(", "))}</p>`).join("");
    const html=`<div class="session-plan small"><strong>${escapeHtml(priority)}</strong>
      <details><summary>Plan ${day.letter} · ≈${Direction.estimate(day.exercises)} min${notes.length?" · Seguimiento":""}</summary>
      <p>${latest?Math.floor((now-latest)/HOUR)+" h desde el último cierre. ":""}${escapeHtml(caution||(w?"Hay registro de hoy.":"Sin registro de recuperación hoy."))}</p>
      ${text||"Sin objetivos comparables aún."}
      ${notes.map(n=>`<p>${escapeHtml(n)}</p>`).join("")}</details></div>`;
    return {html,question};
  }
  return {trace,briefing,live};
})();
