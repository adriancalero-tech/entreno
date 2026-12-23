"use strict";

// Dos lecturas distintas: el objetivo vigente viene del motor de progresión;
// las alternativas son contrafactuales descriptivos, no generan series.
const Strategy=(()=>{
  const I=Insights, {kg,met}=Personal;
  function compare(data,weight,day) {
    if (!data.length) return null;
    const series=data[0].rows.map((_,i)=>Forecast.predict(data.map(p=>({
      ...p,rows:[p.rows[i]],ex:{workingSets:[p.ex.workingSets[i]]}
    })),weight,day));
    if (series.some(x=>!x)) return null;
    const pool=data.filter(p=>p.date<=day && I.days(p.date,day)<=84).slice(-12);
    const same=pool.filter(p=>kg(p)===weight);
    return {reps:series.map(a=>a.center),n:series[0].n,interpolated:!!series[0].lo,
      hits:same.length?same.filter(met).length:null};
  }
  function comparison(ex,ctx,extra) {
    const {last,day,data}=ctx;
    const current=kg(last), step=I.loadStep(ex,state.settings);
    const weights=Equipment.profile(ex)?.weights;
    const next=weights?.length?weights.filter(w=>w>current).slice(0,2):
      [1,2].map(n=>Number((current+step*n).toFixed(4)));
    const loads=[...new Set([current,...next,extra])].filter(w=>Number.isFinite(w) && w>0 && w<=2000 &&
      Math.abs(w-current)<=current*.05+1e-8 && (!weights?.length || weights.includes(w)));
    const rows=loads.map(w=>{
      const r=compare(data,w,day);
      const note=!r?"Sin referencias suficientes":r.interpolated?"Entre cargas observadas · "+r.n+" días":
        "Mínimos de reps y RIR: "+r.hits+"/"+r.n+" días";
      return `<li><strong>${kgText(w)}</strong> ${r?"· "+r.reps.map((v,i)=>"S"+(i+1)+" ≈"+fmtN(v)).join(" / "):""}
        <small>${note}</small></li>`;
    });
    return `<h3>Comparar todas las series</h3><ul class="pattern-list">${rows.join("")}</ul>
      <small>Medias por serie, no objetivos. Hasta 12 días recientes; se omiten saltos superiores al 5 % y cargas fuera de la ficha. Sin extrapolar. En búlgaras, lado con menos reps.</small>`;
  }
  function horizon(ex,ctx) {
    const {plan,last,data,day}=ctx;
    const weight=plan.targets[0].weight;
    const goals=plan.targets.map(t=>t.reps);
    const same=data.filter(p=>kg(p)===weight && I.days(p.date,day)<=84).slice(-6);
    const changes=same.slice(1).map((p,i)=>Personal.total(p)-Personal.total(same[i]));
    const stable=kg(last)===weight && same.length>=4 && same.every(met) &&
      changes.every(d=>d>=0 && d<=3) && changes.filter(d=>d>0).length>=2;
    const path=["Próxima · "+kgText(weight)+" × "+goals.join(" / ")];
    if (stable && plan.kind==="reps") {
      const rate=Math.min(1,changes.reduce((n,x)=>n+x,0)/changes.length);
      for (let i=1;i<=3;i++) {
        const candidates=goals.map((v,j)=>j).filter(j=>goals[j]<ex.workingSets[j].maxReps);
        if (!candidates.length) break;
        if (Math.floor(i*rate)>Math.floor((i-1)*rate)) {
          const index=candidates.sort((a,b)=>goals[a]-goals[b])[0];
          goals[index]++;
        }
        path.push("Si mantienes el margen · "+kgText(weight)+" × "+goals.join(" / "));
      }
    }
    const maxed=goals.every((v,i)=>v===ex.workingSets[i].maxReps);
    path.push(maxed?"Confirma el máximo y el RIR antes de valorar una subida.":
      "Consolida y vuelve a evaluar el margen. Sin asumir otra subida.");
    return `<h3>Próximas sesiones · si cumples la anterior</h3>
      <ol class="path-list">${path.map(t=>`<li>${t}</li>`).join("")}</ol>
      <small>Solo la primera es la propuesta actual. ${path.length>2?"Escenario a tu ritmo reciente, limitado a una repetición total extra por día.":"Sin base para extender el objetivo numérico."}
      Se recalcula al registrar el resultado.</small>`;
  }
  function render(ex,ctx,now,extra) {
    if (ctx.warning || !ctx.plan?.targets?.length || ctx.plan.kind==="reduce" ||
        ctx.plan.automatic || ex.alternative || !met(ctx.last) ||
        ctx.plan.targets.some(t=>t.weight!==ctx.plan.targets[0].weight)) return "";
    const {overlap}=recoveryPlan({exercises:[ex]},now);
    if (overlap && now-overlap.at<48*HOUR) return "<small>Solapamiento reciente: sin proyección de varias sesiones.</small>";
    return `<details class="guidance" data-strategies><summary>Comparar cargas y próximas sesiones</summary>
      ${horizon(ex,ctx)}${comparison(ex,ctx,extra)}</details>`;
  }
  return {compare,comparison,horizon,render};
})();
