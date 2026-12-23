"use strict";

// Analítica de solo lectura. Las fechas de agenda son días civiles, nunca medianoches locales.
const Insights = (() => {
  const madrid = new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit"});
  const msDay = 86400000;
  const dateCache=new Map();
  function dateKey(value = Date.now()) {
    if (value == null || value === "") return "";
    if (typeof value==="string" && dateCache.has(value)) return dateCache.get(value);
    const d = new Date(value);
    if (!Number.isFinite(+d)) return "";
    const parts = Object.fromEntries(madrid.formatToParts(d).map(p=>[p.type,p.value]));
    const key=[parts.year,parts.month,parts.day].join("-");
    if (typeof value==="string") {
      if (dateCache.size>=4096) dateCache.clear();
      dateCache.set(value,key);
    }
    return key;
  }
  const utc = key => Date.parse(key+"T12:00:00Z");
  const iso = stamp => new Date(stamp).toISOString().slice(0,10);
  const validDay = key => typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(utc(key)) && iso(utc(key)) === key;
  const plus = (key,n) => iso(utc(key)+n*msDay);
  const days = (from,to) => (utc(to)-utc(from))/msDay;
  const monday = key => plus(key,-((new Date(utc(key)).getUTCDay()+6)%7));
  function month(key,n) {
    const d = new Date(utc(key.slice(0,7)+"-01"));
    d.setUTCMonth(d.getUTCMonth()+n);
    return iso(+d);
  }
  const fields = {energy:["Baja","Media","Alta"],fatigue:["Baja","Media","Alta"],soreness:["Leves","Moderadas","Intensas"],pain:["Ninguna","Muscular","Articular"],left:["Sin molestias","Fatiga muscular","Fatiga alta","Molestia articular"]};
  Object.assign(fields,{sleep:["Malo","Regular","Bueno"],stress:["Bajo","Medio","Alto"],motivation:["Baja","Media","Alta"],available:["15","30","35","45","60","75","90","120"]});
  function validateExtras(data) {
    const {plans,wellness} = data;
    if (!Array.isArray(plans) || !Array.isArray(wellness)) throw Error("Faltan agenda o registros de recuperación.");
    const unique = (list,field) => new Set(list.map(x=>x[field])).size === list.length;
    if (!plans.every(p=>p && typeof p.id==="string" && /^[A-Za-z0-9-]{1,100}$/.test(p.id) && validDay(p.date) && ["rest","3p1-a","3p1-b","3p1-c","3p1-d"].includes(p.dayId)) || !unique(plans,"id") || !unique(plans,"date")) throw Error("Planificación inválida o duplicada.");
    if (!wellness.every(w=>w && validDay(w.date) && Object.entries(fields).every(([k,opts])=>w[k]==null || opts.includes(w[k])) && (w.note==null || typeof w.note==="string" && w.note.length<=300)) || !unique(wellness,"date")) throw Error("Registro de recuperación inválido o duplicado.");
    const steps = data.settings.variantSteps;
    if (steps !== undefined && (!steps || typeof steps!=="object" || Array.isArray(steps) || !Object.entries(steps).every(([k,v])=>k.startsWith("3p1-") && Number.isFinite(v) && v>0 && v<=50))) throw Error("Incrementos de carga inválidos.");
  }
  const sessionDate = s => dateKey(s.startedAt) || dateKey(s.finishedAt);
  const done = ex => ex.status === "skipped" ? [] : ex.workingSets.filter(s=>s.completed === true);
  const count = s => s.exercises.reduce((n,ex)=>n+done(ex).length,0);
  function planMatch(plan,history) {
    return history.find(s=>s.finishedAt && s.dayId===plan.dayId && sessionDate(s)===plan.date && sessionResult(s)==="complete") ||
      history.find(s=>s.finishedAt && s.dayId===plan.dayId && sessionDate(s)===plan.date);
  }
  function forecast(next, plans, history, date, today) {
    const order = ["3p1-a","3p1-b","3p1-c","3p1-d"];
    for (const p of [...plans].sort((a,b)=>a.date.localeCompare(b.date))) {
      if (p.date<today || p.date>=date || p.dayId==="rest" || planMatch(p,history)) continue;
      if (p.dayId===next || (next==="3p1-d" && p.dayId==="3p1-a")) next = order[(order.indexOf(p.dayId)+1)%4];
    }
    return next==="3p1-d" ? ["3p1-a","3p1-d"] : [next];
  }
  function conflicts(plan, plans, history) {
    const day=dayById(plan.dayId);
    if (!day) return [];
    const targets=new Set(day.exercises.flatMap(ex=>musclesFor(ex.id)));
    const hits=[];
    const own=planMatch(plan,history);
    for (const s of history) {
      const end=dateKey(s.finishedAt);
      if (!end || days(end,plan.date)>2 || s===own) continue;
      const matched=s.exercises.some(ex=>done(ex).some(set=>{
        const key=dateKey(set.completedAt) || dateKey(s.finishedAt);
        return key && days(key,plan.date)>=0 && days(key,plan.date)<=2 && musclesFor(ex.id,set.variant ?? ex.variant).some(m=>targets.has(m));
      }));
      if (matched) hits.push("sesión realizada "+s.dayName);
    }
    for (const p of plans) {
      const other=dayById(p.dayId);
      if (!other || p.id===plan.id || Math.abs(days(p.date,plan.date))>2 || planMatch(p,history)) continue;
      if (other.exercises.some(ex=>musclesFor(ex.id).some(m=>targets.has(m)))) hits.push("plan "+other.letter+" ("+p.date+")");
    }
    return [...new Set(hits)];
  }
  function durationHint(id,history) {
    const times=history.filter(s=>s.dayId===id && s.finishedAt && sessionResult(s)==="complete" && count(s))
      .sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt))
      .map(s=>(Date.parse(s.finishedAt)-Date.parse(s.startedAt)-(s.pausedMs||0))/60000)
      .filter(n=>n>0 && n<=360).slice(0,6);
    return {minutes:times.length?Math.ceil(median(times)):60,estimated:!times.length};
  }
  // Explora solo siete fechas. Los planes previos son citas fijas, no trabajo realizado.
  function week({today,next,history,plans,slots,optional,intro,well,now,limit=4,short=false,prefs}) {
    const order=workoutProgram.days.map(d=>d.id);
    const dates=Array.from({length:7},(_,i)=>plus(today,i));
    const trained=new Set(history.filter(s=>s.finishedAt).map(sessionDate));
    const fixed=plans.filter(p=>p.date>=today && !trained.has(p.date));
    const booked=new Set([...plans.map(p=>p.date),...trained]);
    const used=new Set(fixed.filter(p=>dates.includes(p.date)).map(p=>p.dayId));
    const previous=history.filter(s=>Date.parse(s.finishedAt)<=now);
    const hints=new Map(order.map(id=>[id,durationHint(id,previous)]));
    const budgets=new Map();
    const muscles=id=>new Set(dayById(id)?.exercises.flatMap(ex=>musclesFor(ex.id))||[]);
    const groups=new Map(order.map(id=>[id,muscles(id)]));
    const recent=[];
    for (const s of history) {
      const end=Date.parse(s.finishedAt);
      if (!Number.isFinite(end) || end>now || now-end>=72*3600000) continue;
      for (const ex of s.exercises) for (const set of done(ex)) {
        const time=Date.parse(set.completedAt);
        const at=Number.isFinite(time)&&time<=end?time:end;
        recent.push({date:dateKey(at),at,groups:new Set(musclesFor(ex.id,set.variant??ex.variant))});
      }
    }
    function separation(dayId,date,added) {
      const group=groups.get(dayId);
      const overlaps=other=>other && [...group].some(m=>other.has(m));
      let gap=3;
      for (const r of recent) if (overlaps(r.groups)) {
        if (date===today && now-r.at<48*3600000) return 0;
        gap=Math.min(gap,days(r.date,date));
      }
      for (const p of [...fixed,...added]) if (overlaps(groups.get(p.dayId)))
        gap=Math.min(gap,Math.abs(days(p.date,date)));
      return gap;
    }
    let best=[],score=-1;
    const reasons=new Set();
    function visit(i,cursor,added,value) {
      if (i===dates.length || added.length>=limit) {
        if (value>score) { best=added;score=value; }
        return;
      }
      const date=dates[i], pinned=fixed.find(p=>p.date===date && p.dayId!=="rest");
      if (booked.has(date) || !slots[date]) {
        visit(i+1,pinned?(order.indexOf(pinned.dayId)+1)%4:cursor,added,value);
        return;
      }
      for (const index of cursor===3?(optional&&!intro&&!prefs?.avoidD?[3,0]:[0]):[cursor]) {
        const dayId=order[index],hint=hints.get(dayId);
        if (used.has(dayId) || added.some(p=>p.dayId===dayId)) continue;
        const key=dayId+":"+slots[date], day=dayById(dayId);
        const compact=hint.minutes>slots[date];
        if (compact) {
          if (!short || index===3) { reasons.add("tiempo disponible");continue; }
          if (!budgets.has(key)) budgets.set(key,Direction.budget(day,slots[date]));
          if (!budgets.get(key).chosen.length) { reasons.add("tiempo disponible");continue; }
        }
        if (date===today && caution(well,dayById(dayId).exercises.some(e=>(e.group||dayById(dayId).group)==="lower"))) {
          reasons.add("recuperación de hoy");continue;
        }
        const gap=separation(dayId,date,added);
        if (gap<2) { reasons.add("solapamiento muscular");continue; }
        // D nunca desplaza A. Con fechas sin hora, reservar margen adicional.
        if (prefs && index===3 && fixed.some(p=>p.dayId===order[0] && p.date>date && days(date,p.date)<3)) continue;
        if (prefs && index===0 && added.some(p=>p.dayId===order[3] && days(p.date,date)<3)) continue;
        const proposal={date,dayId,...hint,close:gap===2};
        if (compact) proposal.short=budgets.get(key).text;
        const extra=prefs?.prefer.some(m=>groups.get(dayId).has(m)) && gap===3?20:0;
        const time=prefs?.time.has(dayId)?Math.min(16,Math.floor(slots[date]/5)):0;
        const points=(index===3?100:1000)-(compact?180:0)+(gap===3?10:0)+extra+time-i;
        visit(i+1,(index+1)%4,[...added,proposal],value+points);
      }
      visit(i+1,cursor,added,value);
    }
    visit(0,order.indexOf(next),[],0);
    return {added:best,reasons:[...reasons]};
  }
  function ics(plans,now=new Date()) {
    const compact=s=>s.replaceAll("-","");
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Entreno//Agenda 3+1//ES","CALSCALE:GREGORIAN"];
    for (const p of plans) {
      const d=dayById(p.dayId); if (!d) continue;
      lines.push("BEGIN:VEVENT","UID:"+p.id+"@entreno.local","DTSTAMP:"+now.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,""),"DTSTART;VALUE=DATE:"+compact(p.date),"DTEND;VALUE=DATE:"+compact(plus(p.date,1)),"SUMMARY:Entreno "+d.letter+" - "+d.name+(d.optional?" (opcional)":""),"END:VEVENT");
    }
    // Los únicos valores variables largos son UIDs validados como ASCII.
    return [...lines,"END:VCALENDAR",""].map(line=>line.length<=75?line:line.match(/.{1,74}/g).join("\r\n ")).join("\r\n");
  }

  const variant = v => String(v??"").trim().replace(/\s+/g," ").toLowerCase();
  const identified = v => Boolean(variant(v)) && !/^(máquina|maquina|polea|cable|multipower|smith|sin identificar|desconocid[ao])$/.test(variant(v));
  const number = v => (typeof v==="string" && v.trim()!=="" || typeof v==="number") && Number.isFinite(Number(v)) ? Number(v) : null;
  const rir = v => /^[0-4]\+?$/.test(String(v??"")) ? parseInt(v,10) : null;
  function row(set,ex) {
    const weight=number(set.weight), left=number(set.reps), right=number(set.repsRight);
    const unilateral="repsRight" in set || ["3p1-bulgara","sentadilla-bulgara","remo-unilateral","jalon-unilateral"].includes(ex.id);
    if (weight==null || weight<0 || !Number.isSafeInteger(left) || left<=0 || (unilateral && (!Number.isSafeInteger(right)||right<=0))) return null;
    const reps=unilateral?Math.min(left,right):left;
    const equip=variant(set.variant ?? ex.variant);
    const r=rir(set.actualRir);
    const estimate=weight>0 && !unilateral && /^barra(?: |$)/.test(equip) && !/máquina|multipower|guiada|smith/.test(equip) && ["3p1-sentadilla","3p1-peso-muerto","3p1-plano","3p1-inclinado","3p1-press-hombro"].includes(ex.id) && reps>=2 && reps<=10 && r!==null && r<=2 ? weight*(1+reps/30) : null;
    return {weight,reps,left,right:unilateral?right:null,volume:weight*(unilateral?left+right:left),estimate,rir:r};
  }
  function exposures(history,id,equip,includeIncomplete=false) {
    const key=variant(equip);
    if (!identified(key)) return [];
    const out=[];
    for (const s of history) {
      if (!s.finishedAt) continue;
      for (const ex of s.exercises) {
        if (ex.id!==id) continue;
        const sets=done(ex).filter(set=>variant(set.variant ?? ex.variant)===key);
        const rows=sets.map(set=>row(set,ex)).filter(Boolean);
        const end=Date.parse(s.finishedAt);
        if ((rows.length || includeIncomplete && sets.length) && Number.isFinite(end)) {
          const at=sets.reduce((latest,set)=>{const t=Date.parse(set.completedAt);return Math.max(latest,Number.isFinite(t)&&t<=end?t:end);},-Infinity);
          out.push({date:dateKey(at),at,rows,ex,linked:sets.some(t=>t.linked===true),
            automatic:sets.some(t=>typeof t.autoSource==="string"),limited:sets.some(Mentor.limited),
            full:rows.length===ex.workingSets.length && !sets.some(Mentor.limited)});
        }
      }
    }
    return out.sort((a,b)=>a.at-b.at);
  }
  const best = rows => rows.reduce((a,b)=>!a || b.weight>a.weight || b.weight===a.weight && b.reps>a.reps?b:a,null);
  const jointWarning=w=>w?.pain==="Articular" || w?.left==="Molestia articular";
  function caution(w,lower) {
    if (jointWarning(w)) return "Has registrado molestia articular. Evita forzar la progresión; no se propone una carga.";
    if (w?.sleep==="Malo" && w?.stress==="Alto") return "Sueño malo y estrés alto registrados. Revisa tus sensaciones antes de buscar una subida.";
    if (w?.energy==="Baja" || w?.fatigue==="Alta" || w?.soreness==="Intensas" || w?.pain==="Muscular" || (lower && ["Fatiga alta","Fatiga muscular"].includes(w?.left))) return "La recuperación registrada hoy aconseja no subir la carga.";
    return "";
  }
  function loadStep(ex,settings) {
    const compound=/^3p1-(sentadilla|peso-muerto|prensa|plano|inclinado|press-hombro|remo-.+|jalon.*|bulgara)$/.test(ex.id);
    const groupStep=ex.group==="lower"?settings.lowerIncrement:settings.upperIncrement;
    const defaultStep=compound?(/barra/.test(variant(ex.variant)) && ex.group==="lower"?5:2.5):1;
    return settings.variantSteps?.[ex.id+"|"+variant(ex.variant)] ?? Math.min(groupStep,defaultStep);
  }
  function shifted(weight,step,sign) {
    if (!Number.isFinite(step) || step<=0 || step>weight*.05+1e-8) return null;
    const next=+(weight+sign*step).toFixed(4);
    return next>0 && Math.abs(next-weight-sign*step)<1e-8 ? next : null;
  }
  function samePlan(p,ex) {
    return p?.full && p.rows.length===ex.workingSets.length && p.ex.workingSets.every((set,i)=>
      ["minReps","maxReps","targetRir"].every(k=>String(set[k])===String(ex.workingSets[i][k])));
  }
  const effortMiss=(r,set)=>r.rir!==null && r.rir<parseInt(set.targetRir,10);
  const tooHard=(r,set)=>r.reps<set.minReps || effortMiss(r,set);
  const withinRange=(reps,set)=>Math.min(set.maxReps,Math.max(set.minReps,reps));
  const flatTargets=(ex,weight)=>ex.workingSets.map(set=>({weight,reps:set.minReps}));
  function trend(ex,evidence) {
    const last=evidence.at(-1), weight=last?.rows[0]?.weight;
    const series=[],dates=new Set();
    for (const p of evidence.slice().reverse()) {
      if (p.linked || !samePlan(p,ex) || !weight || !p.rows.every(r=>r.weight===weight) || dates.has(p.date)) continue;
      if (series.length && days(p.date,series[0].date)>21) break;
      series.unshift(p);dates.add(p.date);
      if (series.length===8) break;
    }
    const totals=series.map(p=>p.rows.reduce((n,r)=>n+r.reps,0));
    const n=totals.length, delta=n?totals.at(-1)-totals[0]:0;
    const recent=totals.slice(-3);
    const status=n<2?"Sin tendencia":n>=3 && recent.every(v=>v===recent[0])?"Estable":
      n>=3 && recent[0]>recent[1] && recent[1]>recent[2] || delta<0?"En descenso":delta>0?"Progresando":"Variable";
    const known=series.filter(p=>p.rows.every(r=>r.rir!==null)).length;
    const confidence=known!==n||n<2?"baja":n>=4?"alta":"media";
    const asymmetry=last?.rows.reduce((max,r)=>r.right==null?max:Math.max(max,Math.abs(r.left-r.right)),0);
    return {n,status,confidence,delta,asymmetry,weight};
  }
  function suggest(ex,history,settings,well,today=dateKey(),overlap=null) {
    const evidence=exposures(history,ex.id,ex.variant,true).filter(p=>p.date<=today);
    const matching=evidence.filter(p=>samePlan(p,ex));
    const last=matching.at(-1), previous=matching.at(-2);
    const stats=trend(ex,matching);
    const from=previous||last;
    const bridge=from && evidence.slice(evidence.indexOf(from)+1).filter(p=>!samePlan(p,ex));
    const compatible=p=>p.full && p.rows.every((r,i)=>{
      const set=p.ex.workingSets[i], goal=parseInt(set.targetRir,10);
      return r.weight===last.rows[0].weight && r.rir!==null && r.rir>=goal && r.reps>=set.minReps && r.reps<=set.maxReps;
    });
    // Los borradores omitidos nunca cuentan como trabajo, pero no dan luz verde a una subida.
    const skipped=from && history.some(s=>Date.parse(s.finishedAt)>from.at && dateKey(s.finishedAt)<=today &&
      s.exercises.some(e=>e.id===ex.id && e.status==="skipped" && e.workingSets.some(t=>
        variant(t.variant??e.variant)===variant(ex.variant) &&
        (t.completed || [t.weight,t.reps,t.repsRight,t.actualRir].some(v=>v!=null && v!=="")))));
    const linked=from && evidence.slice(evidence.indexOf(from)).some(p=>p.linked);
    const blocked=skipped || linked || bridge?.some(p=>p.limited || !compatible(p));
    const plan=decide(ex,blocked || !last ? evidence : matching,settings,well,today,overlap);
    const latest=evidence.at(-1);
    // Las referencias heredadas válidas que no tienen la misma prescripción
    // pueden orientar la primera carga, nunca autorizar una subida.
    if ((!last||blocked) && (!last||last.rows.every((r,i)=>!tooHard(r,ex.workingSets[i]))) &&
        !plan.targets && latest?.rows.length && !latest.limited && (latest.automatic||latest.linked) &&
        !samePlan(latest,ex) && !caution(well,ex.group==="lower") && days(latest.date,today)<=21 &&
        latest.rows.every(r=>r.weight>0 && r.weight===latest.rows[0].weight &&
          ex.workingSets.every(t=>r.reps>=t.minReps && !effortMiss(r,t)))) {
      // Si cambia el número de series no inferir resultados para posiciones que faltan:
      // una carga uniforme y el extremo inferior del rango son solo una referencia.
      const targets=flatTargets(ex,latest.rows[0].weight);
      return {...plan,kind:"hold",weight:targets[0].weight,targets,
        text:"Referencia recuperada del "+latest.date+". Otra prescripción o trabajo parcial; conserva la carga si se ajusta al RIR de hoy, sin aumentar. "+(overlap?"Hay menos de 48 h de recuperación. ":"")};
    }
    if (blocked && (plan.kind==="raise"||plan.kind==="reps")) {
      const targets=last.rows.map((r,i)=>({weight:r.weight,reps:withinRange(r.reps,ex.workingSets[i])}));
      return {...plan,kind:"hold",weight:targets[0].weight,targets,
        text:linked?"Peso vinculado: úsalo como referencia sin aumentar kilos ni repeticiones.":
          "Hay trabajo intermedio no comparable. Conserva la última referencia sin subir."};
    }
    if (stats.n && !blocked) {
      if (days(last.date,today)>21) stats.confidence="baja";
      plan.trend=stats;
      if (stats.status==="En descenso" && well?.fatigue==="Alta" && !jointWarning(well))
        plan.text+=" Valora una descarga temporal si la fatiga persiste.";
    }
    return plan;
  }
  function decide(ex,evidence,settings,well,today,overlap) {
    const last=evidence.at(-1), previous=evidence.at(-2);
    const warn=caution(well,ex.group==="lower");
    const hold=(text,extra={})=>({kind:"hold",text,...extra});
    if (!last?.rows.length) return {kind:"none",text:warn || (identified(ex.variant)
      ?"Necesito una serie efectiva con peso y repeticiones en este equipo para darte una referencia."
      :"Confirma el equipo para obtener una propuesta. Si es una máquina, indica cuál (por ejemplo, Máquina 2).")};
    const recent=last.rows, weight=recent[0].weight, ago=days(last.date,today);
    const summary=last.date+" · "+recent.map(r=>r.weight+" kg × "+(r.right===null?r.reps:r.left+"/"+r.right)).join(" · ");
    const bits={summary,ago};
    if (jointWarning(well)) return hold(warn,bits);
    const target=ex.workingSets[0];
    const comparable=p=>samePlan(p,ex) && p.rows.every(r=>r.weight===weight);
    const top=p=>comparable(p) && p.rows.every((r,i)=>r.reps>=ex.workingSets[i].maxReps && r.rir!==null && /^\d/.test(ex.workingSets[i].targetRir) && r.rir>=parseInt(ex.workingSets[i].targetRir,10));
    const repsTotal=p=>p.rows.reduce((n,r)=>n+r.reps,0);
    const consecutive=previous && days(previous.date,last.date)>0 && days(previous.date,last.date)<=21;
    const paired=consecutive && !previous.linked && !last.linked && comparable(last) && comparable(previous);
    const falling=paired && repsTotal(last)<repsTotal(previous);
    if (paired) bits.delta=repsTotal(last)-repsTotal(previous);
    if (warn) return hold((falling?"Han bajado las repeticiones a igual carga. ":"")+warn+" Mantén o reduce el esfuerzo según te encuentres.",bits);
    if (last.limited) return hold("La última referencia tiene una incidencia de ejecución o equipo. Revisa antes de repetir la carga.",bits);
    if (ago>21 || !samePlan(last,ex)) return hold(ago>21?"Han pasado más de 3 semanas. Revalora la carga antes de retomarla.":"Última referencia parcial o con otra prescripción. No hay base para subir.",bits);
    if (recent.some(r=>r.weight<=0)) return hold("Hay series sin lastre. Mantén una ejecución cómoda; no se calcula un aumento en kg.",bits);
    const hard=p=>p.rows.some((r,i)=>tooHard(r,ex.workingSets[i]));
    const step=loadStep(ex,settings);
    const targets=recent.map((r,i)=>({weight:r.weight,reps:withinRange(r.reps,ex.workingSets[i])}));
    if (!comparable(last)) {
      if (hard(last)) return hold("Usaste pesos distintos y alguna serie fue demasiado exigente. Revisa las cargas una a una.",bits);
      return hold("Usaste distintos pesos. Repite la referencia de cada serie sin subir.",{...bits,targets});
    }
    const base={...bits,weight,targets};
    if (last.automatic) base.automatic=true;
    if (last.linked && !hard(last)) return hold("Peso vinculado: solo referencia. Registra el equipo en las próximas sesiones para progresar.",base);
    if (hard(last) && paired && hard(previous)) {
      const lower=shifted(weight,step,-1);
      return lower===null ? hold("Dos sesiones por debajo del rango o del RIR. Revisa la carga sin forzar; el salto disponible supera el 5 %.",bits)
        : {kind:"reduce",text:"Valora bajar un salto a "+lower+" kg. En las dos últimas sesiones faltaron repeticiones o margen de RIR.",...bits,weight:lower,targets:flatTargets(ex,lower)};
    }
    if (hard(last)) {
      const low=recent.some((r,i)=>effortMiss(r,ex.workingSets[i]));
      return hold((low?"El esfuerzo superó el RIR previsto.":"No llegaste al mínimo de repeticiones.")+" Ajusta el peso si lo necesitas y recupera margen antes de subir.",bits);
    }
    if (falling) return hold("Mantén "+weight+" kg: las repeticiones bajaron a igual carga. No fuerces una repetición extra.",{...base,targets:flatTargets(ex,weight)});
    if (overlap) return hold("Hace menos de 48 h trabajaste "+overlap.muscles.join(", ")+". Mantén margen y ajusta según tu recuperación.",{...base,targets:flatTargets(ex,weight)});
    if (paired && top(last) && top(previous)) {
      const next=shifted(weight,step,1);
      if (next!==null) return {kind:"raise",text:"Dos sesiones completas en el máximo con RIR compatible. Si la técnica fue estable, prueba "+next+" kg × "+target.minReps+".",...bits,weight:next,targets:flatTargets(ex,next)};
      return hold("Mantén "+weight+" kg: el incremento disponible supera el 5 %. Si tienes microcargas, ajusta el salto del equipo.",base);
    }
    if (recent.some(r=>r.rir===null)) return hold("Mantén "+weight+" kg. Falta el RIR de alguna serie: anótalo para valorar una subida.",base);
    if (!/^\d/.test(target.targetRir)) return hold("Repite la referencia sin subir. El ejercicio no tiene un objetivo de RIR obligatorio.",base);
    const candidates=recent.map((r,i)=>({i,r})).filter(({r,i})=>r.reps<ex.workingSets[i].maxReps);
    if (candidates.length) {
      const {i}=candidates.sort((a,b)=>a.r.reps-b.r.reps || b.r.rir-a.r.rir)[0];
      targets[i].reps++;
      return {kind:"reps",...base,text:(bits.delta===0?"Rendimiento estable. ":"")+"Mantén "+weight+" kg y busca "+targets[i].reps+" reps en S"+(i+1)+" si respetas el RIR. Una más en total."};
    }
    return hold("Mantén "+weight+" kg. Confirma el máximo y el RIR en dos exposiciones comparables antes de subir.",base);
  }
  // La simulación y el asesor usan el mismo filtro; una sesión parcial puede
  // aportar un ejercicio completo, nunca una serie pendiente ni inferida.
  function comparableDays(ex,evidence,today) {
    const samples=[];
    let until=today;
    for (const p of evidence.slice().reverse()) {
      if (p.date>=until) continue;
      if (days(p.date,until)>21 || samples.length===12) break;
      if (!p.full || p.linked) break;
      if (!samePlan(p,ex)) continue;
      if (!p.rows.every((r,i)=>r.weight>0 && r.weight===p.rows[0].weight &&
          r.rir!==null && /^\d/.test(ex.workingSets[i].targetRir))) break;
      samples.push(p);
      until=p.date;
    }
    return samples;
  }
  const median=values=>{
    const sorted=[...values].sort((a,b)=>a-b);
    return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
  };
  const totalReps=p=>p.rows.reduce((n,r)=>n+r.reps,0);
  function profile(ex,samples,weight) {
    const streak=[];
    for (const p of samples) {
      if (p.rows[0].weight!==weight || streak.length===6) break;
      streak.push(p);
    }
    if (streak.length<3) return null;
    const typical=ex.workingSets.map((_,i)=>Math.round(median(streak.map(p=>p.rows[i].reps))));
    const pace=(totalReps(streak[0])-totalReps(streak.at(-1)))/(streak.length-1);
    return {weight,n:streak.length,typical,pace};
  }
  function personalPlan(ex,base,samples) {
    const last=samples[0];
    if (!last || !base.targets || base.ago===0 || base.trend?.weight!==last.rows[0].weight) return base;
    const weight=last.rows[0].weight;
    const personal=profile(ex,samples,weight);
    const result={...base,personal};
    if (base.kind==="raise") {
      // Solo cuentan intentos reales de este mismo salto desde la misma carga.
      const attempts=samples.filter((p,i)=>p.rows[0].weight===base.weight &&
        samples[i+1]?.rows[0].weight===weight);
      if (attempts.length) {
        const misses=attempts.filter(p=>p.rows.some((r,i)=>tooHard(r,ex.workingSets[i])));
        result.jump={tried:attempts.length,met:attempts.length-misses.length,weight:base.weight};
        const consolidated=samples[2]?.rows.every((r,i)=>r.weight===weight &&
          r.reps>=ex.workingSets[i].maxReps && !effortMiss(r,ex.workingSets[i]));
        if (!consolidated && misses.includes(attempts[0]) && misses.includes(attempts[1])) {
          return {...result,kind:"hold",weight,targets:last.rows.map((r,i)=>({weight,reps:withinRange(r.reps,ex.workingSets[i])})),
            text:"Los dos últimos intentos de este salto quedaron cortos en reps o RIR. Consolida una sesión más antes de repetirlo."};
        }
      }
    }
    if (base.kind!=="reps" || !personal) return result;
    const i=base.targets.findIndex((t,j)=>t.reps>last.rows[j].reps);
    if (i<0) return result;
    // No insistir en la serie más débil si ya supera su referencia o no queda margen.
    const margin=last.rows[i].rir-parseInt(ex.workingSets[i].targetRir,10);
    if (margin===0 && (personal.pace<=0 || last.rows[i].reps>personal.typical[i])) {
      return {...result,kind:"hold",targets:last.rows.map((r,j)=>({weight,reps:withinRange(r.reps,ex.workingSets[j])})),
        text:"En S"+(i+1)+" ya estás en el RIR previsto. Repite el objetivo y busca más margen antes de sumar otra repetición."};
    }
    return result;
  }
  function coach(ex,history,settings,well,today,overlap) {
    const base=suggest(ex,history,settings,well,today,overlap);
    const samples=comparableDays(ex,exposures(history,ex.id,ex.variant,true),today);
    return {base,samples,plan:personalPlan(ex,base,samples)};
  }

  // Solo las efectivas confirmadas de hoy modifican la referencia histórica.
  // Un objetivo para una serie ya editada nunca autoriza sobrescribirla.
  function forSession(ex,plan,settings,well,now=Date.now()) {
    const safe=text=>({kind:"hold",text});
    const warning=caution(well,ex.group==="lower");
    if (warning) return safe(warning);
    if (!identified(ex.variant) || ex.status==="skipped") return plan;
    const completed=done(ex);
    const different=set=>variant(set.variant ?? ex.variant)!==variant(ex.variant);
    if (ex.workingSets.some(set=>different(set) && (set.completed || set.weight || set.reps || set.repsRight || set.actualRir)))
      return safe("Has cambiado de equipo. Conserva los registros de cada variante por separado; no se propone una carga para esta combinación.");
    if (!completed.length) return plan;
    if (completed.some(Mentor.limited)) return safe(completed.some(Mentor.pain)?"Has indicado una molestia. No se propone carga para este ejercicio.":"Revisa la ejecución y el equipo. La serie se guarda sin justificar una subida.");
    const latest=completed.sort((a,b)=>Date.parse(a.completedAt)-Date.parse(b.completedAt)).at(-1), r=row(latest,ex);
    if (!r || r.weight<=0 || dateKey(latest.completedAt)!==dateKey(now))
      return safe("Revisa tu referencia de hoy. No hay una serie reciente con carga y repeticiones válidas.");
    const step=loadStep(ex,settings);
    if (tooHard(r,latest)) {
      const lower=shifted(r.weight,step,-1);
      if (lower===null) return safe("Esta serie quedó fuera del rango o del RIR. Reduce el esfuerzo antes de seguir; revisa el salto de tu equipo.");
      if (plan.targets?.some((t,i)=>!ex.workingSets[i].completed && t.weight<lower))
        return safe("La última serie fue demasiado exigente y un salto no basta para volver a la referencia. Revisa la carga antes de continuar.");
      return {kind:"reduce",text:"La última serie quedó por debajo del rango o del RIR. Valora bajar un salto y recuperar margen.",targets:flatTargets(ex,lower)};
    }
    if (plan.kind==="reduce" && r.weight>plan.weight) return plan;
    // No insistir en subir después de una serie difícil o sin RIR.
    const protect=completed.some(set=>{
      const sample=row(set,ex);
      return !sample || sample.rir===null || tooHard(sample,set);
    });
    const targets=ex.workingSets.map((set,i)=>{
      const prior=plan.targets?.[i];
      const weight=Math.min(r.weight,prior?.weight??r.weight);
      const reps=protect ? set.minReps : Math.min(withinRange(r.reps,set),prior?.reps??set.maxReps);
      return {weight,reps};
    });
    return {kind:"live",targets,text:protect
      ?"Mantén margen. Hay una serie exigente o sin RIR; no subas el peso durante este ejercicio."
      :"Referencia de hoy: "+r.weight+" kg × "+r.reps+". Conserva el RIR objetivo en la siguiente serie."};
  }
  function performance(ex,samples,now) {
    const sets=done(ex);
    if (!sets.length || sets.some((s,i)=>s!==ex.workingSets[i] ||
        variant(s.variant??ex.variant)!==variant(ex.variant) || dateKey(s.completedAt)!==dateKey(now) ||
        Date.parse(s.completedAt)>now || i && Date.parse(s.completedAt)<=Date.parse(sets[i-1].completedAt))) return null;
    const rows=sets.map(s=>row(s,ex));
    if (rows.some(r=>!r || r.rir===null || r.weight!==rows[0].weight)) return null;
    const personal=profile(ex,samples,rows[0].weight);
    if (!personal) return null;
    const delta=rows.reduce((n,r,i)=>n+r.reps-personal.typical[i],0);
    const low=rows.length>=2 && delta<=-2;
    const gap=Date.parse(sets.at(-1).completedAt)-Date.parse(sets.at(-2)?.completedAt);
    const short=low && gap>0 && gap<ex.restSeconds*1000;
    return {personal,delta,low,short,count:rows.length};
  }
  function liveCoach(ex,model,settings,well,now,slow) {
    const {plan,samples}=model;
    const view=forSession(ex,plan,settings,well,now);
    if (caution(well,ex.group==="lower") || ex.status==="skipped") return view;
    if (!done(ex).length && slow && ["raise","reps"].includes(view.kind)) {
      const weight=view.trend?.weight;
      if (!weight) return {kind:"hold",text:"Rendimiento por debajo de lo habitual. Evita aumentar el esfuerzo."};
      return {...view,kind:"hold",weight,targets:flatTargets(ex,weight),
        text:"Has perdido más repeticiones de lo habitual en otro ejercicio. Hoy prioriza el RIR sin buscar una subida."};
    }
    if (view.kind!=="live" && view.kind!=="reduce") return view;
    const comparison=performance(ex,samples,now);
    if (!comparison) return view;
    const {personal,delta,low,short,count}=comparison;
    const note=(delta>0?"+":"")+delta+" reps frente a tu referencia en "+(count===1?"S1":count+" series")+". "+
      (short?"El intervalo entre registros fue menor que el descanso previsto. Revisa si recuperaste lo suficiente. ":"");
    if (view.kind==="reduce") return {...view,comparison,text:note+view.text};
    const targets=view.targets.map((t,i)=>{
      if (i<count) return t;
      const drop=Math.max(0,personal.typical[count-1]-personal.typical[i]);
      const latest=row(ex.workingSets[count-1],ex);
      return {...t,reps:low||slow ? ex.workingSets[i].minReps :
        withinRange(Math.min(t.reps,latest.reps-drop),ex.workingSets[i])};
    });
    return {...view,targets,personal,comparison,text:note+(low||slow
      ?"Busca el mínimo del rango sin forzar el RIR.":"Objetivo ajustado a tu caída habitual entre series. Respeta el RIR.")};
  }

  // Prueba cronológica con el equipo y la prescripción conocidos al empezar.
  // Ningún resultado, vínculo manual ni ajuste actual se usa como predictor.
  function replay(ex,history,from,to) {
    const evidence=exposures(history,ex.id,ex.variant,true);
    const trials=[];
    for (const p of evidence.filter(p=>p.date>=from && p.date<=to).slice(-40)) {
      if (p.linked || !samePlan(p,ex) || !p.rows.every((r,i)=>r.rir!==null && r.weight>0 &&
          r.weight===p.rows[0].weight && /^\d/.test(ex.workingSets[i].targetRir))) continue;
      const prior=history.filter(s=>s.finishedAt && dateKey(s.finishedAt)<p.date);
      const {base,plan}=coach(ex,prior,defaults().settings,null,p.date,null);
      if (!base.targets || !plan.targets) continue;
      const matches=goal=>goal.targets.every((t,i)=>t.weight===p.rows[i].weight);
      const met=goal=>goal.targets.every((t,i)=>p.rows[i].reps>=t.reps && !effortMiss(p.rows[i],ex.workingSets[i]));
      const sameWeight=matches(plan)&&matches(base);
      trials.push({date:p.date,sameWeight,baseWeight:matches(base),planWeight:matches(plan),
        baseMet:sameWeight && met(base),planMet:sameWeight && met(plan),
        changed:plan.kind!==base.kind});
    }
    return trials;
  }

  // Una serie = un grupo principal. El mapa de recuperación sí incluye secundarios.
  function primary(ex,set) {
    const id=ex.id.replace(/^3p1-/,"");
    if (id==="gemelos-abdominales") return ["gemelos","abdominales"].includes(variant(set.variant ?? ex.variant))?variant(set.variant ?? ex.variant):"sin clasificar";
    if (/curl-tumbado|curl-femoral|peso-muerto/.test(id)) return "cadena posterior";
    if (/sentadilla|hack-squat|prensa|bulgara|extension-cuadriceps/.test(id)) return "cuádriceps";
    if (/jalon-triceps|triceps/.test(id)) return "tríceps";
    if (/remo|jalon|dominadas/.test(id)) return "espalda";
    if (/hombro|lateral|reverse|pajaros/.test(id)) return "hombros";
    if (/inclinado|plano|aperturas|fondos/.test(id) && !id.startsWith("curl")) return "pectorales";
    if (/curl|predicador/.test(id)) return "bíceps";
    if (/gemel/.test(id)) return "gemelos";
    if (/abdominal/.test(id)) return "abdominales";
    return id==="aductor"?"aductores":"sin clasificar";
  }
  function aggregate(history,plans,from,to,today=dateKey()) {
    const stats={sessions:0,partial:0,sets:0,minutes:[],muscles:new Map(),weeks:new Map(),months:new Map(),due:0,met:0,planPartial:0};
    for (const s of history) {
      const date=sessionDate(s);
      if (!s.finishedAt || !date || date<from || date>to) continue;
      const n=count(s); if (!n) continue;
      stats.sessions++; stats.sets+=n;
      if (sessionResult(s)==="partial") stats.partial++;
      const minutes=(Date.parse(s.finishedAt)-Date.parse(s.startedAt)-(s.pausedMs??0))/60000;
      if (Number.isFinite(minutes) && minutes>0 && minutes<=360) stats.minutes.push(minutes);
      for (const [map,key] of [[stats.weeks,monday(date)],[stats.months,date.slice(0,7)]]) map.set(key,(map.get(key)||0)+1);
      for (const ex of s.exercises) for (const set of done(ex)) {
        const group=primary(ex,set);
        stats.muscles.set(group,(stats.muscles.get(group)||0)+1);
      }
    }
    for (const p of plans) {
      if (p.dayId==="rest" || p.date<from || p.date>to || p.date>today) continue;
      const match=planMatch(p,history);
      if (!match && p.date===today) continue;
      stats.due++; if (!match) continue;
      if (sessionResult(match)==="complete") stats.met++; else stats.planPartial++;
    }
    return stats;
  }
  return {dateKey,validDay,plus,days,monday,month,fields,validateExtras,sessionDate,done,count,planMatch,forecast,conflicts,ics,variant,identified,row,exposures,best,caution,jointWarning,suggest,forSession,loadStep,primary,aggregate,trend,
    coach,samePlan,comparableDays,profile,performance,liveCoach,replay,week,durationHint};
})();
