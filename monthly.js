"use strict";

const Monthly=(()=>{
  const I=Insights;
  function assess(history,wellness,from,to,r) {
    const days=I.days(from,to)+1;
    const previous=I.aggregate(history,[],I.plus(from,-days),I.plus(from,-1),to);
    const sessions=history.filter(s=>s.finishedAt && I.sessionDate(s)>=from && I.sessionDate(s)<=to && I.count(s));
    const quality=Lab.quality(sessions);
    let reps=0, measured=0, rir=0, withRir=0, reviewed=0, limited=0, time=0, fatigue=0;
    let missingRir=false;
    for (const s of sessions) {
      const reason=Interview.survey(s).reason;
      if (reason==="Tiempo") time++;
      if (reason==="Fatiga") fatigue++;
      for (const ex of s.exercises) for (const t of I.done(ex)) {
        if (Mentor.limited(t)) limited++;
        if (Mentor.limited(t) || t.formGrade==="Limpia") reviewed++;
        const row=I.row(t,ex);
        if (!row) continue;
        reps+=row.reps;measured++;
        if (row.rir!==null) {rir+=row.rir;withRir++;}
        else if (/^\d/.test(t.targetRir)) missingRir=true;
      }
    }
    const logs=wellness.filter(w=>w.date>=from && w.date<=to && w.fatigue);
    const high=logs.filter(w=>w.fatigue==="Alta").length;
    const groups=[...r.muscles].sort((a,b)=>b[1]-a[1]);
    const priorities=[];
    if (r.recovery.text) priorities.push(r.recovery.text);
    else if (fatigue || high>=2) priorities.push("Revisa la recuperación antes de añadir D o buscar subidas.");
    if (limited) priorities.push("Revisa las series con incidencias antes de comparar pesos.");
    if (r.concerns.length) priorities.push("Contrasta "+r.concerns[0].name+" con el mismo equipo y RIR.");
    if (time) priorities.push("Prueba «¿Cuánto tiempo tienes?» para organizar la próxima sesión.");
    if (quality.n>=4 && quality.hits*2<quality.n) priorities.push("Revisa los objetivos exigentes y la carga real de la máquina.");
    if (r.gains.length) priorities.push("Consolida la mejora en "+r.gains[0].name+" respetando el margen.");
    if (r.due>r.met) priorities.push("Ajusta las próximas fechas de la agenda a tu disponibilidad.");
    if (missingRir) priorities.push("Completa el RIR cuando proceda y confirma el equipo.");
    if (!logs.length) priorities.push("Anota cómo llegas antes de entrenar.");
    priorities.push("Prioriza la continuidad de A, B y C; D es opcional.",
      "Contrasta el margen al repetir la misma carga.","Marca el inicio de S2 para medir el descanso.");
    return {days,previous,quality,groups,reps,measured,rir,withRir,reviewed,limited,time,fatigue,recorded:logs.length,high,
      priorities:priorities.slice(0,3)};
  }
  function panel(history,wellness,from,to,r) {
    const m=assess(history,wellness,from,to,r);
    const avg=(n,d)=>(n/d).toFixed(1).replace(".",",");
    return `<section class="month-review"><h3>Balance del mes</h3>
      <p>${m.previous.sets?r.sets+" series frente a "+m.previous.sets+" en los "+m.days+" días anteriores.":
        "Sin series registradas en los "+m.days+" días anteriores."}
      ${r.gains.length?"Avances comparables: "+r.gains.length+".":"Sin avances comparables registrados."}</p>
      <p>${m.measured?avg(m.reps,m.measured)+" reps de media ("+m.measured+" series; lado menor en unilaterales).":"Sin repeticiones evaluables."}
      ${m.withRir?"RIR medio "+avg(m.rir,m.withRir)+" en "+m.withRir+" series.":"Sin RIR evaluable."}</p>
      <details><summary>Estímulo, ejecución y recuperación</summary>
      <p>${escapeHtml(m.groups.map(([g,n])=>g+": "+n).join(" · ")||"Sin series por grupo.")}</p>
      <small>Series por grupo principal y esfuerzo: indicadores indirectos del estímulo, no una medida de hipertrofia.</small>
      <p>${m.reviewed?m.limited+" con incidencias de "+m.reviewed+" series valoradas.":"Sin valoraciones de ejecución."}
      ${m.recorded?"Fatiga alta: "+m.high+"/"+m.recorded+" días con registro.":"Fatiga sin registrar."}</p>
      ${r.partial?`<p>Motivos de parciales · Tiempo: ${m.time} · Fatiga: ${m.fatigue} · Otros o sin indicar: ${r.partial-m.time-m.fatigue}</p>`:""}
      <p>${Lab.qualityText(m.quality)}</p></details>
      <h3>Tres prioridades</h3><ol>${m.priorities.map(p=>`<li>${escapeHtml(p)}</li>`).join("")}</ol></section>`;
  }
  return {assess,panel};
})();
