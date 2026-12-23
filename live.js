"use strict";

const Live=(()=>{
  const I=Insights, M=Mentor;
  // Los usuarios que ya tenían voz mantienen solo el aviso de siguiente serie.
  const mode=()=>state.settings.localVoice===true?(state.settings.voiceMode||"rest"):"off";
  function change(el) {
    if (!checkedSettings({voiceMode:el.value})) {
      el.value=state.settings.voiceMode||"rest";
      return;
    }
    Companion.stop();
  }
  function options() {
    return `<label>Cuando actives la voz<select data-voice-mode>
      ${[["rest","Solo siguiente serie"],["alerts","Solo avisos importantes"],["full","Completo · series y resumen"]].map(([key,title])=>
        `<option value="${key}" ${(state.settings.voiceMode||"rest")===key?"selected":""}>${title}</option>`).join("")}
    </select></label>`;
  }
  function record(ex,i,now) {
    const t=ex.workingSets[i], row=I.row(t,ex);
    if (!row?.weight || row.rir==null || row.rir<parseInt(t.targetRir,10) || row.reps<t.minReps ||
        !I.identified(ex.variant) || !offeredEquipment(ex.id,ex.variant) ||
        I.done(ex).some(a=>M.limited(a) || I.variant(a.variant??ex.variant)!==I.variant(ex.variant))) return false;
    const evidence=I.exposures(Direction.history(now),ex.id,ex.variant,true);
    const earlier=evidence.filter(p=>I.samePlan(p,ex) && !p.linked && p.date<I.dateKey(now));
    return earlier.some(p=>p.rows[i].weight>0 && p.rows[i].reps===row.reps && p.rows[i].rir!=null && p.rows[i].rir<=row.rir) &&
      evidence.every(p=>!p.ex.workingSets[i]?.completed || I.variant(p.ex.workingSets[i].variant??p.ex.variant)!==I.variant(ex.variant) ||
        I.row(p.ex.workingSets[i],p.ex)?.weight<row.weight);
  }
  function cue(ex,i,now) {
    const t=ex.workingSets[i], row=I.row(t,ex);
    if (!t.completed || !row || !ex.id.startsWith("3p1-")) return "";
    if (M.discomfort(ex) || I.caution(todayWellness(I.dateKey(now)),ex.group==="lower"))
      return "Revisa las indicaciones de recuperación. No fuerces una subida.";
    if (I.done(ex).some(M.limited)) return "Revisa la ejecución antes de continuar.";
    const samples=Adaptive.evidence(ex,Direction.history(now),I.dateKey(now));
    if (Companion.loss(ex,samples,now)?.unusual) return "Caída mayor de lo habitual. Revisa la carga y conserva el margen.";
    const outcome=M.outcome(ex,t);
    if (outcome==="hard" || row.reps<t.minReps || row.rir!=null && row.rir<parseInt(t.targetRir,10))
      return "Serie exigente. Revisa la carga y el margen.";
    if (mode()!=="full" || row.rir==null) return "";
    if (record(ex,i,now)) return "Récord de carga registrado en esta posición de serie.";
    if (outcome==="good" || outcome==="easy") return "Objetivo conseguido.";
    if (ex.workingSets[i+1] && !ex.workingSets[i+1].completed && state.activeSession?.exercises.includes(ex)) {
      const next=progression(ex,now).targets?.[i+1];
      if (next?.weight===row.weight && untouched(ex.workingSets[i+1])) return "Mantén la carga si conservas el margen.";
    }
    return "";
  }

  function previous(ex,i) {
    const t=ex.workingSets[i], row=I.row(t,ex);
    if (!row || !t.completed || I.variant(t.variant??ex.variant)!==I.variant(ex.variant)) return "";
    const result=M.outcome(ex,t);
    const note=result==="hard"?" · revisa el esfuerzo":result==="easy" || result==="good"?" · objetivo logrado":"";
    return `<small>S${i+1} hecha · ${escapeHtml(kgText(row.weight))} × ${escapeHtml(repText(t))} · RIR ${escapeHtml(t.actualRir||"—")}${note}</small>`;
  }
  function completed(s,ex,i) {
    if (!["alerts","full"].includes(mode()) || s!==state.activeSession || s.pausedAt || route!=="session" || document.hidden) return;
    Companion.speak(cue(ex,i,Date.now()));
  }
  function summary(s,now) {
    if (!dayById(s.dayId) || !s.finishedAt || !I.count(s)) return "";
    const prior=Direction.history(now).filter(h=>h.id!==s.id);
    let gains=0, review=0;
    for (const ex of s.exercises) {
      const sets=I.done(ex);
      if (!sets.length) continue;
      if (sets.some(t=>{
        const row=I.row(t,ex);
        return M.limited(t) || !row || row.reps<t.minReps || row.rir!=null && row.rir<parseInt(t.targetRir,10);
      })) {review++;continue;}
      if (!I.identified(ex.variant) || !offeredEquipment(ex.id,ex.variant)) continue;
      const evidence=I.exposures([...prior,s],ex.id,ex.variant,true);
      if (evidence.at(-1)?.ex!==ex) continue;
      const kind=Journal.signal(ex,evidence,I.dateKey(now))?.kind;
      if (["load","margin","reps"].includes(kind)) gains++;
      if (["dip","decline","effort","flat"].includes(kind)) review++;
    }
    const next=cycleState().next;
    return "Sesión "+(s.result==="complete"?"completa":"parcial")+" guardada. Series efectivas: "+I.count(s)+
      ". Ejercicios con avances: "+gains+". Para revisar: "+review+
      ". Siguiente en la secuencia: "+(next.optional?"D opcional, o A si la omites":next.letter)+".";
  }
  function finish(s) {
    if (mode()==="full" && !document.hidden && !state.activeSession) Companion.speak(summary(s,Date.now()));
  }
  return {mode,change,options,record,cue,previous,completed,summary,finish};
})();
