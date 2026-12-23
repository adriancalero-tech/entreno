"use strict";

// Preguntas locales. Primero se resuelve el ejercicio y el equipo en Trainer;
// los contrastes describen observaciones y nunca generan una carga nueva.
const CoachDialog=(()=>{
  function intent(q) {
    if (/\b(decisiones|recomendaciones|aciertas|aciertos|acertado|objetivos logrados)\b/.test(q)) return "decisions";
    if (/duermo mal|dormi mal|mal sueno|sueno malo|dormir mal/.test(q)) return "sleep";
    if (/(musculo|grupo).*(menos progreso|progres.*menos|menos.*mejor|peor|mejor.*menos|estancado)/.test(q)) return "muscle";
    if (/ejercicio.*(vigilar|revisar|cuidado)/.test(q)) return "watch";
    if (/mejor.*(sin subir|aunque no sub)|progres.*(sin subir|aunque no sub)/.test(q)) return "same";
    if (/descans\w* (?:unos )?30 *(?:s|seg|segundos) mas\b/.test(q)) return "extra";
    if (/ejercicio mas estancado/.test(q)) return "plateau";
    if (/demasiado (?:fuerte|duro)/.test(q)) return "effort";
    if (/compensa.*(?:la d\b|complementari)/.test(q)) return "optional";
    if (/mejorado desde que empece/.test(q)) return "strength";
    if (/^(?:y )?(?:cuando (?:podre|puedo|deberia)|por que no (?:consigo|logro|puedo)) subir(?: de)?(?: peso| carga| kilos)?(?: en| el| con| de| la)*$/.test(q)) return "raise";
    return "";
  }
  function watch(day,data,today) {
    const active=state.activeSession;
    if (!active && state.plans.some(p=>p.date===today && p.dayId==="rest")) return "Hoy figura descanso en la agenda.";
    const selected=active || dayById(state.plans.find(p=>p.date===today)?.dayId) || day;
    const pending=selected.exercises.filter(ex=>!active || !["completed","skipped"].includes(exerciseStatus(ex)));
    const hits=[];
    for (const ex of pending) {
      const last=data.flatMap(s=>s.exercises).find(e=>e.id===ex.id && Insights.done(e).length);
      const current=active && Insights.done(ex).length?ex:last;
      if (!current) continue;
      for (const t of Insights.done(current)) {
        const label=t.variant??current.variant, row=Insights.row(t,current);
        if (!Insights.identified(label) || !offeredEquipment(ex.id,label) ||
            active && Insights.identified(ex.variant) && Insights.variant(label)!==Insights.variant(ex.variant)) continue;
        const priority=Mentor.limited(t)?2:row && (row.reps<t.minReps || row.rir!=null && row.rir<parseInt(t.targetRir,10))?1:0;
        if (priority) hits.push({priority,name:ex.name+" · "+label});
      }
    }
    const first=hits.sort((a,b)=>b.priority-a.priority)[0];
    return first?first.name+": en el último registro "+(first.priority===2?"marcaste una incidencia de ejecución.":"faltaron repeticiones o margen.")+
      " Revisa esa serie antes de repetir.":"No veo alertas concretas en el último registro de los ejercicios pendientes. No implica que estés recuperado.";
  }

  function answer(kind,now,data,id,equipment) {
    if (kind==="decisions") return Audit.summary(Audit.records(data,id,equipment));
    const db=Patterns.snapshot(now);
    if (kind==="extra") {
      const results=[];
      for (const ex of Forecast.patterns(id,equipment)) {
        const seconds=ex.restSeconds;
        const pair=Lab.contrast(Patterns.points(ex,db),"rest",seconds);
        if (!pair.every(g=>g.length>=2)) continue;
        const avg=(g,k)=>fmtN(g.reduce((n,r)=>n+r[k],0)/g.length);
        results.push(ex.workingSets.length+" series · S2 media, misma S1: "+pair.map((g,i)=>
          (seconds+30*i)+" s → "+avg(g,"reps")+" reps, RIR "+avg(g,"rir")+" ("+g.length+" días)").join(" · "));
      }
      return (results.join("\n")||"Para comparar +30 s necesito dos días por descanso con la misma primera serie y la espera marcada.")+
        " Referencia: descanso de plantilla ±10 s. No predice el efecto ni cambia el temporizador.";
    }
    const rows=Patterns.comparisons(db).filter(p=>!id || p.ex.id===id &&
      Insights.variant(p.ex.workingSets[0].variant??p.ex.variant)===Insights.variant(equipment));
    const note=" Últimos 112 días; cada ejercicio se compara a igual carga, equipo y pauta.";
    if (kind==="sleep") {
      const counts=["Malo","Bueno"].map(x=>rows.filter(p=>p.sleep===x));
      return counts.every(g=>g.length>=2)?"Igualaste o mejoraste con margen: "+counts.map((g,i)=>
        (i?"sueño bueno ":"sueño malo ")+g.filter(Patterns.maintained).length+"/"+g.length).join(" · ")+". Asociación, no causa."+note:
        "Faltan comparaciones: al menos dos con sueño malo y dos con sueño bueno."+note;
    }
    const gains=g=>g.filter(p=>p.change==="better").length;
    if (kind==="muscle") {
      const sorted=Audit.groups(rows,p=>p.group).filter(g=>g.length>=3).sort((a,b)=>gains(a)/a.length-gains(b)/b.length);
      return sorted.length<2?"Necesito al menos dos grupos con tres comparaciones por grupo."+note:
        "De menor a mayor proporción de mejoras: "+sorted.map(g=>g[0].group+" "+gains(g)+"/"+g.length).join(" · ")+". No mide el crecimiento muscular."+note;
    }
    return (rows.length?"Más reps sin perder margen o más margen a iguales reps: "+gains(rows)+"/"+rows.length+" comparaciones.":"Faltan días comparables con RIR.")+note;
  }
  return {intent,watch,answer};
})();
