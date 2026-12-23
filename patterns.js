"use strict";

// Índice efímero: conserva el orden observado de las series, nunca el de
// la plantilla. Los análisis se reconstruyen al abrirlos tras una corrección.
const Patterns=(()=>{
  const I=Insights, {kg,total,met}=Personal;
  const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const margin=p=>avg(p.rows.map(r=>r.rir));
  const drop=p=>p.rows[0].reps-p.rows.at(-1).reps;
  function snapshot(now=Date.now()) {
    const history=referenceHistory(undefined,true).filter(s=>Date.parse(s.finishedAt)<=now && I.count(s));
    const today=I.dateKey(now), events=[], sessions=new Map(), types=new Map();
    for (const s of history) for (const ex of s.exercises) {
      sessions.set(ex,s);
      for (const set of I.done(ex)) {
        const label=set.variant??ex.variant, group=I.primary(ex,set);
        const t=Date.parse(set.completedAt), end=Date.parse(s.finishedAt);
        const timed=Number.isFinite(t) && t<=end && t>=Date.parse(s.startedAt);
        const at=timed?t:end;
        const row=I.row(set,ex);
        events.push({s,ex,set,group,at,timed,date:I.dateKey(at),row,limited:Mentor.limited(set),
          hard:row?.rir!=null && row.rir<parseInt(set.targetRir,10),
          muscles:musclesFor(ex.id,label)});
        if (ex.id.startsWith("3p1-") && I.identified(label) && offeredEquipment(ex.id,label)) {
          types.set(JSON.stringify([ex.id,I.variant(label)]),[ex.id,label]);
        }
      }
    }
    events.sort((a,b)=>a.at-b.at);
    return {now,today,events,history,sessions,types};
  }
  function context(p,db) {
    const s=db.sessions.get(p.ex), first=Date.parse(p.ex.workingSets[0].completedAt);
    const group=I.primary(p.ex,p.ex.workingSets[0]);
    const valid=first>=Date.parse(s.startedAt) && first<=p.at;
    const end=Date.parse(s.finishedAt);
    const prior=[], between=[], muscles=musclesFor(p.ex.id,p.ex.variant);
    const main=group==="cadena posterior"?"isquios":group;
    let volume=0, gap=null, observed=valid;
    for (const e of db.events) {
      if (e.at>end) break;
      if (e.ex===p.ex) continue;
      if (e.s===s) {
        if (!e.muscles.some(m=>muscles.includes(m))) continue;
        if (!e.timed || e.at===first) observed=false;
        if (valid && e.timed && e.at<first) prior.push(e);
        continue;
      }
      if (!valid || e.at>=first) continue;
      if (e.group===group && first-e.at<=168*HOUR) volume++;
      if (e.muscles.includes(main)) gap=e.timed?(first-e.at)/HOUR:null;
      if (e.timed && first-e.at<=72*HOUR &&
          e.muscles.some(m=>muscles.includes(m))) between.push(e);
    }
    const w=state.wellness.find(x=>x.date===p.date);
    const rest=p.paused?null:Adaptive.rest(p.ex,1,p.at);
    return {...p,observed,group,gap,volume:valid?volume:null,prior,between,rest,sleep:w?.sleep,fatigue:w?.fatigue};
  }
  function points(ex,db) {
    return Lab.samples(ex,db.now,db.history).filter(p=>I.days(p.date,db.today)<112)
      .map(p=>context(p,db));
  }
  function result(a,b) {
    if (!a || !b || kg(a)!==kg(b) || I.days(a.date,b.date)>28) return "";
    const delta=total(b)-total(a), effort=margin(b)-margin(a);
    if (!met(b)) return "hard";
    if (delta>0 && effort>=0 || !delta && effort>0) return "better";
    if (delta<0 && effort<=0 || !delta && effort<0) return "lower";
    return !delta && !effort?"same":"mixed";
  }
  function comparisons(db) {
    const results=[];
    for (const [id,label] of db.types.values()) for (const ex of Forecast.patterns(id,label)) {
      const ps=points(ex,db);
      for (let i=1;i<ps.length;i++) {
        const p=ps[i], change=result(ps[i-1],p);
        if (change) results.push({...p,change});
      }
    }
    return results;
  }
  const maintained=p=>p.change==="better" || p.change==="same";
  function split(rows,test) {
    const a=rows.filter(p=>test(p)===false), b=rows.filter(p=>test(p)===true);
    return a.length>=2 && b.length>=2?[a,b]:null;
  }
  function recovery(rows) {
    return split(rows,p=>p.gap>=48 && p.gap<=168?p.gap>=72:null);
  }
  function ratio(xs) {
    return xs.filter(maintained).length+"/"+xs.length;
  }
  function profile(db,changes) {
    const groups=new Map();
    for (const e of db.events) if (I.days(e.date,db.today)<56) {
      groups.set(e.group,(groups.get(e.group)||0)+1);
    }
    const list=[...groups].sort((a,b)=>b[1]-a[1]).map(([name,n])=>{
      const rows=changes.filter(p=>p.group===name && I.days(p.date,db.today)<56);
      const gap=recovery(rows);
      const volumes=rows.map(p=>p.volume).filter(x=>x!=null).sort((a,b)=>a-b);
      const mid=volumes[Math.floor((volumes.length-1)/2)];
      const load=split(rows,p=>p.volume==null?null:p.volume>mid);
      const detail=[
        rows.length?"Mejoras: "+rows.filter(p=>p.change==="better").length+"/"+rows.length+" comparaciones.":"Faltan días comparables.",
        gap?"Tras 48–<72 h: "+ratio(gap[0])+" · 72–168 h: "+ratio(gap[1])+".":"",
        load?"Con hasta "+mid+" series previas: "+ratio(load[0])+" · con más: "+ratio(load[1])+".":""
      ];
      return `<li><strong>${escapeHtml(name)} · ${n} series</strong><br>${detail.filter(Boolean).join("<br>")}</li>`;
    });
    return `<h3>Tu respuesta por grupo · 56 días</h3>
      <small>Series directas. Se compara cada ejercicio consigo mismo, al mismo peso y con margen registrado.
      Por separación y volumen: veces que igualaste o mejoraste reps y margen cumpliendo los mínimos, sobre comparaciones.
      Horas desde el último trabajo coincidente con hora conocida; volumen directo en los 7 días previos.
      Se necesitan dos casos por condición. No mide la recuperación de tu cuerpo.</small>
      <ul class="pattern-list">${list.join("")||"<li>Sin trabajo registrado todavía.</li>"}</ul>`;
  }
  function windows(db,changes) {
    return [7,14,28,56].map(days=>{
      function span(offset) {
        const inside=p=>{
          const age=I.days(p.date,db.today);
          return age>=offset && age<offset+days;
        };
        const sets=db.events.filter(inside), pairs=changes.filter(inside);
        const logs=state.wellness.filter(w=>inside(w) && w.fatigue);
        const effort=sets.filter(e=>e.row?.rir!=null && /^\d/.test(e.set.targetRir));
        return {sets:sets.length,dips:pairs.filter(p=>["hard","lower"].includes(p.change)).length,n:pairs.length,
          hard:effort.filter(e=>e.hard).length,rir:effort.length,
          fatigue:logs.filter(w=>w.fatigue==="Alta").length,days:logs.length};
      }
      return {days,recent:span(0),before:span(days)};
    });
  }
  function loadPanel(db,changes) {
    const spans=windows(db,changes);
    const flag=spans.find(({recent:r,before:b})=>b.sets && r.sets>b.sets && r.n>=3 && b.n>=3 &&
      r.dips>=2 && r.dips/r.n>b.dips/b.n && (r.fatigue>=2 || r.rir && b.rir && r.hard/r.rir>b.hard/b.rir));
    const format=r=>r.sets+" series · "+(r.n?r.dips+"/"+r.n+" en revisión":"sin comparaciones")+
      (r.rir?" · "+r.hard+"/"+r.rir+" bajo el RIR":"")+(r.days?" · fatiga alta "+r.fatigue+"/"+r.days+" días":"");
    return `<h3>Carga y fatiga</h3><p class="personal">${flag?"En "+flag.days+" días coinciden más series, más dificultades relativas y señales de esfuerzo o fatiga. Revisa la recuperación antes de progresar.":"Revisa las tendencias junto con tus sensaciones. Los días sin registro no indican descanso."}</p>
      <small>En revisión: comparaciones con menos rendimiento o por debajo de los mínimos. RIR y fatiga solo si constan.</small>
      <ul class="pattern-list">${spans.map(w=>`<li><b>${w.days} días</b> · ${format(w.recent)}<br><small>Anteriores: ${format(w.before)}</small></li>`).join("")}</ul>`;
  }
  function curve(rows) {
    if (rows.length<3) return "";
    const middle=rows[0].rows.map((_,i)=>"S"+(i+1)+" "+fmtN(avg(rows.map(p=>p.rows[i].reps))));
    const last=rows.at(-1), baseline=rows.slice(0,-1).filter(p=>
      p.rows[0].reps===last.rows[0].reps && p.rows[0].rir===last.rows[0].rir);
    const alert=baseline.length>=3 && drop(last)>=2 && drop(last)-avg(baseline.map(drop))>=2;
    return "Medias en "+rows.length+" días · "+middle.join(" → ")+". "+
      (alert?"Con las mismas reps y RIR iniciales, la última caída supera la media de "+baseline.length+
        " días por al menos 2 reps. Revisa descanso y estimación del margen; no demuestra un error de RIR.":"");
  }
  function sides(rows) {
    const bilateral=rows.filter(p=>p.rows.every(r=>r.right!==null));
    if (bilateral.length<3) return "";
    const recent=bilateral.slice(-6);
    const diffs=recent.map(p=>avg(p.rows.map(r=>r.left-r.right)));
    const n=diffs.length, left=diffs.filter(d=>d>0).length, right=diffs.filter(d=>d<0).length;
    return "Diferencia entre lados: más reps de media a la izquierda en "+left+"/"+n+
      " días y a la derecha en "+right+"/"+n+". "+
      (Math.max(left,right)>=.75*n?"Comprueba el orden de inicio y la ejecución antes de interpretarlo.":"");
  }
  function contrast(rows,fn,a,b) {
    const groups=split(rows,fn);
    if (!groups) return "";
    const format=g=>fmtN(avg(g.map(total)))+" reps, RIR "+fmtN(avg(g.map(margin)))+" ("+g.length+" días)";
    return a+": "+format(groups[0])+" · "+b+": "+format(groups[1])+".";
  }
  function interference(rows) {
    const evidence=[];
    for (const key of ["prior","between"]) {
      const ids=new Map();
      for (const p of rows) for (const e of p[key]) if (e.ex.id!==p.ex.id) ids.set(e.ex.id,e.ex.name);
      for (const [id,name] of ids) {
        const label=key==="prior"?" antes en la sesión":" en las 72 h anteriores";
        const text=contrast(rows,p=>{
          if (!p.observed && key==="prior" || p.volume==null) return null;
          return p[key].some(e=>e.ex.id===id);
        },"Sin registro previo de "+name,"Con "+name+label);
        if (text) evidence.push(text);
        const effort=contrast(rows,p=>{
          if (!p.observed && key==="prior" || p.volume==null) return null;
          const sets=p[key].filter(e=>e.ex.id===id);
          if (!sets.length || !sets.every(e=>e.row?.rir!=null && /^\d/.test(e.set.targetRir))) return null;
          return sets.some(e=>e.hard);
        },name+label+" con margen",name+" bajo su RIR");
        if (effort) evidence.push(effort);
      }
    }
    return evidence;
  }
  function response(data) {
    const {jumps,reps}=Adaptive.learning([...data].reverse());
    const lines=[];
    if (reps.length>=3) lines.push("Más reps con margen a igual peso: "+reps.filter(Boolean).length+"/"+reps.length+".");
    if (jumps.length>=3) {
      const hit=g=>g.filter(x=>x.met).length+"/"+g.length;
      lines.push("Subidas con mínimos cumplidos: "+hit(jumps)+".");
      const size=split(jumps,j=>(j.to-j.from)/j.from>.025+1e-8);
      const streak=split(jumps,j=>j.n>=3);
      if (size) lines.push("Hasta un 2,5 %: "+hit(size[0])+" · saltos mayores: "+hit(size[1])+".");
      if (streak) lines.push("Tras 1–2 días al peso anterior: "+hit(streak[0])+" · tras 3 o más: "+hit(streak[1])+".");
    }
    return lines.join(" ");
  }
  function signals(ex,rows,db) {
    const report=[], p=rows.at(-1), before=rows.at(-2);
    const other=new Set(), unknown=new Set();
    for (const e of db.events) {
      if (e.ex.id!==ex.id || I.days(e.date,db.today)>=112) continue;
      const label=e.set.variant??e.ex.variant;
      if (!I.identified(label)) unknown.add(e.date);
      else if (I.variant(label)!==I.variant(ex.variant)) other.add(e.date);
    }
    if (other.size || unknown.size) report.push("Días con registros excluidos · Otro equipo: "+other.size+
      " · Sin identificar: "+unknown.size+".");
    if (rows.some(r=>!r.observed)) report.push("Hay días sin horas distintas y fiables para comparar el orden.");
    if (!before) return report;
    const steady=total(p)===total(before) && margin(p)>=margin(before);
    if (steady && drop(p)<drop(before)) report.push("Mismas reps totales, menor caída entre primera y última serie.");
    if (steady && p.fatigue==="Baja" && before.fatigue==="Alta") report.push("Mismas reps con menor fatiga declarada.");
    const body=day=>state.settings.measurements?.find(m=>m.date===day)?.kg;
    if (steady && body(p.date)>0 && body(p.date)<body(before.date))
      report.push("Rendimiento mantenido con menor peso corporal registrado ambos días.");
    const grades=p.ex.workingSets.every(t=>t.formGrade==="Limpia");
    const incidents=db.events.filter(e=>e.ex.id===ex.id && e.group===p.group && e.limited &&
      I.variant(e.set.variant??e.ex.variant)===I.variant(ex.variant) && e.row?.weight===kg(p) &&
      e.at<p.at && I.days(e.date,p.date)<=28);
    if (incidents.length) report.push(incidents.length+" series previas con incidencias excluidas en los 28 días anteriores."+
      (grades?" Última ejecución registrada como limpia.":""));
    if (p.gap!=null && before.gap!=null && p.gap<before.gap && steady)
      report.push("Mismo total con menos separación observada: "+Math.round(before.gap)+" → "+Math.round(p.gap)+" h.");
    const weights=Equipment.profile(ex)?.weights;
    const next=weights?.length?weights.find(n=>n>kg(p)):kg(p)+I.loadStep(ex,state.settings);
    if (!next || next>kg(p)*1.05+1e-8) report.push("Revisa el salto disponible: no consta un incremento dentro del límite del 5 %.");
    return report;
  }
  function detail(ex,db) {
    const data=points(ex,db), last=data.at(-1);
    const title=`<h3>${ex.workingSets.length} series · ${escapeHtml(ex.variant)}</h3>`;
    if (!last) return title+"<p>Sin días completos comparables con equipo y RIR en los últimos 112 días.</p>";
    const rows=data.filter(p=>kg(p)===kg(last)).slice(-20);
    const status=Roadmap.status(ex,[...data].reverse());
    const contrasts=[
      contrast(rows,p=>p.rest==null?null:p.rest>=ex.restSeconds,"Espera menor a "+ex.restSeconds+" s","Espera igual o mayor"),
      contrast(rows,p=>p.sleep?p.sleep==="Bueno":null,"Sueño regular o malo","Sueño bueno"),
      contrast(rows,p=>p.fatigue?p.fatigue==="Alta":null,"Fatiga baja o media","Fatiga alta"),
      contrast(rows,p=>p.volume==null?null:p.volume>=6,"Menos de 6 series directas previas en 7 días","6 o más"),
      ...interference(rows)
    ].filter(Boolean);
    const lines=[curve(rows),sides(rows),response(data),...signals(ex,rows,db)].filter(Boolean);
    return title+`<p><b>${kgText(kg(last))} · ${fmtDay(last.date)}</b> · ${rows.length} días a esa carga</p>
      <p class="personal">${escapeHtml(status)}</p>
      ${lines.map(t=>`<p>${escapeHtml(t)}</p>`).join("")}
      <details><summary>Qué pudo influir · ${contrasts.length} ${contrasts.length===1?"contraste":"contrastes"}</summary>
      <small>Reps totales y RIR medio a la misma carga. Mínimo dos días por condición. La espera es la medida antes de S2. Solo se usa el orden con hora registrada. Son asociaciones, no causas.</small>
      ${contrasts.map(t=>`<p>${escapeHtml(t)}</p>`).join("")||"<p>Faltan datos para comparar condiciones. Anota el RIR y marca el inicio de S2 cuando puedas.</p>"}</details>`;
  }
  function general() {
    return `<details class="panel guidance" data-response><summary>Mi respuesta · grupos y fatiga</summary>
      <div data-patterns></div></details>`;
  }
  function panel(id,variant) {
    return Forecast.patterns(id,variant).length?`<details class="guidance" data-checkup>
      <summary>¿Qué explica mi progreso?</summary><div data-observations></div></details>`:"";
  }
  document.addEventListener("toggle",({target})=>{
    if (!target.open || storage.readError) return;
    if (target.matches?.("[data-response]")) {
      const db=snapshot(), changes=comparisons(db);
      target.querySelector("[data-patterns]").innerHTML=loadPanel(db,changes)+profile(db,changes);
    }
    if (target.matches?.("[data-checkup]")) {
      const db=snapshot();
      target.querySelector("[data-observations]").innerHTML=Forecast.patterns(uiStats.id,uiStats.variant)
        .map(ex=>detail(ex,db)).join("")+"<small>Hasta 112 días por pauta; curvas y contrastes con hasta 20 días al último peso. Las subidas se evalúan entre cargas.</small>";
    }
  },true);
  return {snapshot,points,comparisons,profile,windows,curve,sides,contrast,response,interference,detail,signals,recovery,maintained,general,panel};
})();
