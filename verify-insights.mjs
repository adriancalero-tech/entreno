import assert from "node:assert/strict";

export function verifyInsights(api,check,saved) {
  const I=api.Insights, [a,b,c,d]=api.currentProgram.days, config=api.defaults().settings;
  const today="2026-04-05", plain=v=>JSON.parse(JSON.stringify(v));
  function entry(day,index,date,weight=60,reps=10,v="Barra",rir="2") {
    const s=api.createSession(day);
    s.startedAt=date+"T09:00:00Z";s.finishedAt=date+"T10:00:00Z";
    const ex=s.exercises[index];ex.variant=v;
    ex.workingSets.forEach(set=>Object.assign(set,{weight:String(weight),reps:String(reps),completed:true,variant:v,actualRir:rir,completedAt:s.finishedAt}));
    return s;
  }
  const base=[entry(a,0,"2026-03-26"),entry(a,0,"2026-04-02")], exercise=base[0].exercises[0];
  const rec=(hist=base,w,settings=config)=>I.suggest(exercise,hist,settings,w,today);
  const recent=(weights,reps=8)=>weights.map((w,i)=>entry(a,0,I.plus(today,(i-weights.length)*3),w,reps));
  const {Journal:J,Equipment:G}=api;
  const series=(reps,index=0,v="Barra")=>reps.map((r,i)=>entry(a,index,I.plus(today,(i-reps.length)*3),60,r,v));
  const trend=hist=>J.signals(hist,"2026-03-01",today)[0]?.kind;
  const D=api.Debrief;
  const review=(s,h=[],w=[])=>D.evaluate(s,h,w);
  const M=api.Mentor,R=api.Readiness;
  const goal={kind:"reps",weight:60,reps:9,rir:"2",variant:"Barra",copied:true};
  const guide=api.Direction, now81=Date.parse(today+"T14:00:00Z");
  const ask=(q,prior)=>api.Trainer.answer(q,prior,now81);
  const seed81=(history=[])=>{
    const data={...api.defaults(),history};
    api.setState(data);
    return data;
  };
  const learn=api.Adaptive, coach84=api.Review;
  const F=api.Forecast, V=api.Interview;
  const {Patterns:K,Strategy:S,WeekPlan:W}=api;
  const {Audit:audit,Live:live98}=api;
  check("9.6 · resultados observados, corrección, seguimiento, exclusiones y equipos",()=>{
    const h=series([8,9,10,9,9,9,9,9]), data=seed81(h);
    const sets=h.map(s=>s.exercises[0].workingSets[0]);
    for (const t of sets) t.coachGoal={...goal};
    sets[2].weight="70";sets[3].actualRir="";sets[4].variant="Máquina 10";
    sets[5].formGrade="Mejorable";sets[6].linked=true;sets[7].completed=false;
    const raw=JSON.stringify(data), rows=audit.records(h);
    assert.equal(rows.length,2);
    assert.match(audit.summary(rows),/1\/2/);
    const html=audit.report(now81,"3p1-inclinado","Barra");
    assert.match(html,/Faltaron reps.*Repetido el .*logrado/s);
    assert.equal(audit.records(h,"3p1-inclinado","Máquina 10").length,0);
    assert.equal(JSON.stringify(data),raw);
    sets[0].reps="9";assert.match(audit.summary(audit.records(h)),/2\/2/);
    data.history.shift();assert.match(audit.report(now81),/1\/1/);
  });
  check("9.6 · cinco métodos por posición, ventajas exigidas, sin imponer carga ni futuro",()=>{
    const h=series([6,7,8,9,10,11,12,13,14]);
    for(const s of h) s.exercises[0].workingSets[1].reps="8";
    const data=seed81(h), ex=api.createSession(a).exercises[0];ex.variant="Barra";
    const samples=learn.evidence(ex,h,today);
    const test=audit.replay(samples,today,0,60);
    assert.equal(test.n,5);assert.equal(test.errors.length,5);assert.ok(test.best>0);
    assert.equal(test.estimate,15);
    assert.equal(audit.replay(samples,today,1,60).best,0);
    assert.equal(audit.replay(samples.slice(2),today,0,60).best,0);
    assert.equal(audit.replay(samples,today,0,70).n,0);
    const plan={kind:"hold",targets:ex.workingSets.map(()=>({weight:60,reps:9}))};
    const raw=JSON.stringify(plan);
    data.history.push(entry(a,0,"2026-04-06",60,2));
    assert.equal(learn.confidence(ex,plan,now81).forecast,15);
    assert.equal(learn.confidence(ex,{...plan,kind:"reduce"},now81).forecast,null);
    assert.equal(JSON.stringify(plan),raw);
    h[8].finishedAt=today+"T10:00:00Z";
    assert.equal(audit.clean(samples,h).length,0);
  });
  check("9.6 · una última sesión parcial conserva el acierto de S1 sin simular S2 ni S3",()=>{
    const h=series([9,9,9,9,9,9]), data=seed81(h);
    const ex=h.at(-1).exercises[0];
    assert.match(audit.report(now81,ex.id,"Barra"),/Error medio en reps/);
    ex.workingSets[0].coachGoal={...goal};
    ex.workingSets[1].completed=ex.workingSets[2].completed=false;
    h.at(-1).result="partial";
    const before=JSON.stringify(data), panel=audit.report(now81,ex.id,"Barra");
    assert.match(panel,/Objetivos logrados: 1\/1/);
    assert.match(panel,/Faltan días completos comparables/);
    assert.doesNotMatch(panel,/undefined|NaN|Error medio en reps/);
    assert.equal(JSON.stringify(data),before);
  });
  check("9.7 · conversación, repreguntas, equipos, dolor y límites de datos",()=>{
    const h=series([8,8,8,9,10]);
    h.push(entry(a,0,"2026-03-29",40,8,"Máquina 10"));
    const data=seed81(h), raw=JSON.stringify(data);
    const q=ask("¿Cómo voy en press inclinado?");
    assert.match(q.message,/¿Qué equipo/);
    const next=ask("¿Y cuándo podré subir?",ask("Máquina 10",q));
    assert.match(next.message,/Máquina 10.*fecha/);
    assert.match(ask("¿Y si descanso 30 segundos más?",next).message,/Máquina 10.*30 s/);
    assert.doesNotMatch(ask("¿Y si me duele?",next).message,/\d+ kg/);
    assert.match(ask("¿Por qué no consigo subir de peso en press plano con barra?",next).message,/solo máquina/);
    assert.match(ask("¿En qué músculo estoy progresando menos?").message,/grupos/);
    assert.match(ask("¿Qué decisiones tuyas han funcionado mejor conmigo?").message,/evaluables/);
    assert.equal(ask("¿Qué ejercicio debería vigilar hoy?").intent,"watch");
    assert.equal(ask("¿Me compensa hacer la D esta semana?").intent,"optional");
    assert.equal(ask("¿Estoy entrenando demasiado fuerte?").intent,"effort");
    assert.equal(ask("¿Cuánto he mejorado desde que empecé la rutina 3+1?").intent,"strength");
    assert.equal(ask("¿Cuál es mi ejercicio más estancado?").intent,"plateau");
    assert.equal(JSON.stringify(data),raw);
  });
  check("9.7 · sueño, progreso a carga fija y 30 segundos adicionales con espera real",()=>{
    const h=series([8,8,8,8,8]), data=seed81(h);
    for(const [i,s] of h.entries()) {
      const ex=s.exercises[0], [t,u]=ex.workingSets;
      t.completedAt=s.startedAt;
      u.beganAt=new Date(Date.parse(s.startedAt)+(ex.restSeconds+(i>=3?30:0))*1000).toISOString();
      u.reps=i>=3?"9":"8";
      data.wellness.push({date:I.sessionDate(s),sleep:i>=3?"Bueno":"Malo"});
    }
    assert.match(ask("¿Qué pasa cuando duermo mal?").message,/malo 2\/2.*bueno 2\/2/);
    assert.match(ask("¿Estoy mejorando aunque no suba de peso?").message,/1\/4/);
    const q=ask("¿Cómo voy en press inclinado?");
    assert.match(ask("¿Y si descanso 30 segundos más?",q).message,/8 reps.*9 reps/);
    h.at(-1).pausedMs=500;
    assert.doesNotMatch(ask("¿Y si descanso 30 segundos más?",q).message,/8 reps.*9 reps/);
  });
  check("9.8 · voz opcional, avisos prioritarios, récord comparable y cierre parcial",()=>{
    const data=seed81(series([9,9,9])), s=entry(a,0,today,60,9), ex=s.exercises[0];
    const [t,u,v]=ex.workingSets;
    t.coachGoal={...goal};u.completed=v.completed=false;s.result="partial";
    assert.equal(live98.mode(),"off");
    data.settings.localVoice=true;assert.equal(live98.mode(),"rest");
    data.settings.voiceMode="alerts";assert.equal(live98.cue(ex,0,now81),"");
    t.actualRir="0";assert.match(live98.cue(ex,0,now81),/exigente/);
    t.actualRir="2";data.settings.voiceMode="full";assert.match(live98.cue(ex,0,now81),/conseguido/);
    t.weight="62.5";assert.match(live98.cue(ex,0,now81),/Récord/);
    t.variant="Máquina 10";assert.equal(live98.record(ex,0,now81),false);
    t.variant="Barra";t.formFlags=["Molestia"];assert.match(live98.cue(ex,0,now81),/recuperación/);
    data.history.unshift(s);
    assert.match(live98.summary(s,now81),/parcial.*efectivas: 1.*revisar: 1.*B/);
    t.completed=false;assert.equal(live98.summary(s,now81),"");
    data.settings.voiceMode="remote";
    assert.throws(()=>api.storage.import(JSON.stringify(data)),/voz/);
  });
  check("9.3 · curva por equipo, RIR inicial comparable y caída atípica; los datos no cambian",()=>{
    const h=series([10,10,10,10,10]), ex=h[0].exercises[0];
    h[3].exercises[0].workingSets[2].reps="7";
    h[4].exercises[0].workingSets.forEach(t=>t.variant="Multipower 8");
    const data=seed81(h), raw=JSON.stringify(data);
    const db=K.snapshot(now81),rows=K.points(ex,db);
    assert.equal(rows.length,4);
    assert.match(K.curve(rows),/estimación del margen/);
    rows[0].rows[0].rir=3;
    assert.doesNotMatch(K.curve(rows),/estimación del margen/);
    assert.match(K.detail(ex,db),/S1 10/);
    assert.match(K.detail(ex,db),/Otro equipo: 1/);
    assert.equal(JSON.stringify(data),raw);
    seed81();
  });
  check("9.3 · separación observada, varias ventanas, parciales, sin fechas futuras u omitidas",()=>{
    const h=[-17,-14,-12,-8,-6,-2,1].map(n=>entry(b,1,I.plus(today,n),60,11,"Máquina 5"));
    const ex=h[0].exercises[1];
    h.push(entry(b,1,today,60,11,"Máquina 5"));
    h.at(-1).exercises[1].status="skipped";
    const data=seed81(h);
    data.wellness=[{date:today,fatigue:"Alta"},{date:I.plus(today,1),fatigue:"Alta"}];
    const db=K.snapshot(now81), changes=K.comparisons(db);
    assert.equal(K.points(ex,db).length,6);
    assert.deepEqual(plain(K.recovery(changes).map(g=>g.length)),[2,3]);
    const spans=K.windows(db,changes);
    assert.deepEqual(plain(spans.map(s=>s.days)),[7,14,28,56]);
    assert.equal(spans[0].recent.sets,4);
    assert.equal(spans[0].recent.fatigue,1);
    assert.equal(spans[0].before.sets,4);
    assert.match(K.profile(db,changes),/cadena posterior.*12 series.*72–168 h/s);
    seed81();
  });
  check("9.4 · mejora oculta, técnica y diferencias por lado con un mínimo de tres días",()=>{
    const h=[-12,-9,-6,-3].map(n=>entry(c,2,I.plus(today,n),20,10,"Mancuernas"));
    for (const s of h) for (const t of s.exercises[2].workingSets) t.repsRight="12";
    h[0].exercises[2].workingSets[0].formGrade="Mejorable";
    for (const t of h[3].exercises[2].workingSets) {t.actualRir="3";t.formGrade="Limpia";}
    const ex=h[0].exercises[2],data=seed81(h);
    data.settings.measurements=[{date:I.plus(today,-6),kg:80},{date:I.plus(today,-3),kg:79}];
    const db=K.snapshot(now81), rows=K.points(ex,db);
    assert.equal(rows.length,3);assert.equal(K.sides(rows.slice(1)),"");
    const html=K.detail(ex,db);
    assert.match(html,/derecha en 3\/3/);
    assert.match(html,/Más RIR/);assert.match(html,/limpia/);assert.match(html,/menor peso corporal/);
    seed81();
  });
  check("9.4 · interferencia por orden real, bajo RIR, días separados y etiqueta escapada",()=>{
    const h=series([8,9,10,10],2,"Máquina 4"), ex=h[0].exercises[2];
    for (const [i,s] of h.entries()) {
      const earlier=s.exercises[0];
      earlier.name="<img>";
      for (const t of earlier.workingSets) Object.assign(t,{completed:true,weight:"50",reps:"9",actualRir:i<2?"1":"2",
        completedAt:I.sessionDate(s)+"T09:30:00Z",variant:"Barra"});
    }
    const data=seed81(h), report=()=>K.detail(ex,K.snapshot(now81));
    assert.match(report(),/bajo su RIR/);assert.doesNotMatch(report(),/<img>/);
    for(const s of h.slice(2)) for (const t of s.exercises[0].workingSets) t.completedAt=s.finishedAt;
    assert.doesNotMatch(report(),/bajo su RIR/);
    data.wellness=h.map((s,i)=>({date:I.sessionDate(s),sleep:i%2?"Bueno":"Malo"}));
    assert.match(report(),/Sueño bueno/);
    seed81();
  });
  check("9.5 · escenarios por serie, interpolación acotada, horizonte limitado y prudencia",()=>{
    const h=series([7,7,8,8,9,9]), data=seed81(h), ex=F.patterns(exercise.id,"Barra")[0];
    h.forEach(s=>s.exercises[0].workingSets[2].reps="6");
    const snap=JSON.stringify(data), ctx=F.context(ex,now81);
    const own=S.compare(ctx.data,60,today);
    assert.deepEqual(plain(own.reps),[8,8,6]);
    assert.equal(S.compare(ctx.data,61,today),null);
    const html=S.render(ex,ctx,now81);
    assert.match(html,/Si mantienes el margen/);
    assert.doesNotMatch(html,/65 kg/);
    assert.equal(S.render(ex,{warning:"Sin datos"},now81),"");
    assert.equal(JSON.stringify(data),snap);
    for(const s of h.slice(-3)) for (const t of s.exercises[0].workingSets) {t.weight="65";t.reps="6";}
    const points=K.points(ex,K.snapshot(now81));
    assert.equal(S.compare(points,62.5,today).interpolated,true);
    assert.equal(S.compare(points,67.5,today),null);
    data.wellness.push({date:today,pain:"Articular"});
    assert.equal(S.render(ex,F.context(ex,now81),now81),"");
    seed81();
  });
  check("9.5 · disponibilidad Madrid, sin duplicados, límites y parciales optativos",()=>{
    assert.deepEqual(plain(W.parse("Domingo 35 min, miércoles una hora y sábado",today)),
      {"2026-04-05":35,"2026-04-08":60,"2026-04-11":360});
    for (const bad of ["no lunes","lunes y lunes","jueves 0 min","lunes o martes","martes 99",""])
      assert.equal(W.parse(bad,today),null);
    const params={today,next:a.id,history:[],plans:[],intro:false,optional:false,now:now81,limit:2,
      slots:W.parse("domingo 35 min, miércoles 60 min y sábado 90 min",today)};
    assert.equal(I.week({...params,limit:1}).added.length,1);
    assert.equal(I.week({...params,short:true}).added.length,2);
    assert.ok(!I.week({...params,short:true}).added.some(p=>p.short));
    params.slots=W.parse("domingo 35 min y miércoles una hora",today);
    assert.equal(I.week(params).added.length,1);
    assert.match(I.week({...params,short:true}).added[0].short,/35 min/);
  });
  check("9.5 · D opcional respeta A cercana, fatiga de parciales y prioridades",()=>{
    const data=seed81([entry(a,0,I.plus(today,-4))]);
    data.history[0].exitSurvey={reason:"Fatiga"};
    const prefs=W.preferences(K.snapshot(now81));
    assert.equal(prefs.avoidD,true);
    const params={today,next:d.id,history:[],plans:[],intro:false,optional:true,now:now81,prefs,
      slots:W.parse("domingo y jueves",today)};
    assert.ok(!I.week(params).added.some(p=>p.dayId===d.id));
    prefs.avoidD=false;
    assert.equal(I.week({...params,slots:W.parse("domingo, jueves y sábado",today),
      plans:[{id:"fixed",date:I.plus(today,2),dayId:a.id}]}).added.some(p=>p.dayId===d.id),false);
    assert.equal(I.week({...params,slots:W.parse("domingo, miércoles, jueves y sábado",today),
      next:a.id,limit:1}).added[0].dayId,a.id);
    seed81();
  });
  const {Lab:L,Follow:U,Monthly:N}=api;
  check("9.0 · contraste temporal, regularización, empate, umbral y anomalía",()=>{
    assert.equal(L.model([6,7,8]),null);
    assert.equal(L.model([3,4,5,6,7,8,9]).best,0);
    const line=L.model([3,4,5,6,7,8,9,10]);
    assert.equal(line.best,2);
    assert.equal(line.errors[2],0);
    assert.equal(line.value,11);
    assert.ok(line.errors[3]<line.errors[0]);
    assert.equal(L.model(Array(30).fill(8)).best,0);
    assert.equal(L.model(Array(30).fill(8)).n,16);
    assert.equal(L.model([9,9,9,9,9,9,9,7]).unusual,true);
  });
  check("9.0 · descanso medido, S1 igual y separación observada, sin mezclar cargas ni pausas",()=>{
    const h=series([8,8,8,8,8,8]),ex=h[0].exercises[0];
    h.forEach((s,i)=>{
      const [t,u]=s.exercises[0].workingSets;
      t.completedAt=I.sessionDate(s)+"T09:50:00Z";
      u.beganAt=I.sessionDate(s)+(i%2?"T09:52:30Z":"T09:53:00Z");
    });
    h[0].pausedMs=500;
    h[1].exercises[0].workingSets[0].reps="9";
    const snap=JSON.stringify(seed81(h));
    const days=L.samples(ex,now81);
    assert.deepEqual(plain(L.contrast(days,"rest",150).map(g=>g.length)),[2,2]);
    assert.deepEqual(plain(L.contrast(days,"gap",150).map(g=>g.length)),[0,4]);
    assert.match(L.report(ex,now81),/Medias de S2/);
    assert.equal(JSON.stringify(api.getState()),snap);
    h[2].exercises[0].workingSets[1].beganAt=null;
    assert.doesNotMatch(L.report(ex,now81),/Medias de S2/);
    h[3].exercises[0].workingSets[0].formGrade="Mejorable";
    h[4].finishedAt="2026-04-04T10:00:00Z";
    h[5].finishedAt="2026-04-05T18:00:00Z";
    assert.equal(L.samples(ex,now81).length,3);
    seed81();
  });
  check("9.0 · consolidación por salto exacto con mínimo de dos intentos por condición",()=>{
    const h=recent([60,65,60,65,60,60,60,65,60,60,60,65]);
    const data=seed81(h),ex=h[0].exercises[0];
    const assessment=()=>L.consolidation(L.samples(ex,now81));
    assert.match(assessment(),/2\/2.*2\/2/);
    data.history.at(-1).exercises[0].workingSets.forEach(t=>t.weight="70");
    assert.match(assessment(),/Faltan/);
    seed81();
  });
  check("9.0 · aciertos solo sobre objetivos evaluables, sin reconstruir la confianza de los antiguos",()=>{
    const h=series([9,8,9,10,9,9,10]);
    for (const [i,s] of h.entries()) {
      s.exercises[0].workingSets[0].coachGoal=i?{...goal,confidence:"alta"}:{...goal};
    }
    const first=i=>h[i].exercises[0].workingSets[0];
    first(3).weight="70";first(4).variant="Máquina";first(5).formFlags=["Con ayuda"];first(6).actualRir="";
    const q=L.quality(h,exercise.id,"Barra");
    assert.equal(q.n,3);assert.equal(q.hits,2);
    assert.deepEqual(plain(q.groups.get("alta")),{n:2,hits:1});
    assert.match(L.qualityText(q),/alta 1\/2/);
  });
  check("9.1 · mantiene la bajada hasta recuperar reps y RIR al mismo peso y equipo, recalcula al corregir",()=>{
    const h=series([9,7,9,10,9,9]), data=seed81(h), ex=h[0].exercises[0];
    h[2].exercises[0].workingSets.forEach(t=>t.weight="65");
    h[3].exercises[0].workingSets.forEach(t=>t.variant="Mancuernas");
    h[4].exercises[0].workingSets.forEach(t=>t.actualRir="1");
    h[5].exercises[0].workingSets[0].completed=false;
    const trace=()=>U.trace(L.samples(ex,now81));
    assert.equal(trace().open,true);
    h[5].exercises[0].workingSets[0].completed=true;
    assert.equal(trace().open,false);
    data.history.splice(1,1);
    assert.equal(trace(),undefined);
    seed81();
  });
  check("9.1 · pregunta solo tras subida exigente sin valoración de recuperación, no cambia el ciclo",()=>{
    const h=series([8]),data=seed81(h);
    h[0].exercises[0].workingSets[0].coachGoal={...goal,kind:"raise"};
    const snap=JSON.stringify(data);
    assert.match(U.briefing(a,now81).question,/subida/);
    assert.equal(U.briefing(b,now81).question,"");
    assert.equal(JSON.stringify(data),snap);
    data.wellness.push({date:today,fatigue:"Media"});
    assert.equal(U.briefing(a,now81).question,"");
    seed81();
  });
  check("9.1 · seis semanas sin repetir la carga: información histórica sin prioridad, recuperable",()=>{
    const h=series([9,7]), data=seed81(h), ex=h[0].exercises[0];
    const points=L.samples(ex,now81), date=points.at(-1).date;
    assert.ok(!U.trace(points,I.plus(date,42)).dormant);
    assert.ok(U.trace(points,I.plus(date,43)).dormant);
    const later=now81+45*86400000;
    const brief=U.briefing(a,later);
    assert.match(brief.html,/Sin repetir en condiciones comparables/);
    assert.doesNotMatch(brief.html,/Revisar:|Pendiente:/);
    data.history.push(entry(a,0,I.plus(today,44),60,9));
    assert.equal(U.trace(L.samples(ex,later),I.plus(today,45)).open,false);
    seed81();
  });
  check("9.2 · solo pedir RIR si falta en una serie evaluable con margen prescrito",()=>{
    const h=[];
    const asks=()=>N.assess(h,[],today,today,J.summary(h,[],[],today,today)).priorities.some(p=>p.startsWith("Completa el RIR"));
    assert.equal(asks(),false);
    h.push(entry(b,4,today,20,12,"Máquina",""));
    assert.equal(asks(),false);
    h.push(entry(a,0,today,60,8,"Barra",""));
    const sets=h[1].exercises[0].workingSets;
    sets.forEach(t=>t.reps="");
    assert.equal(asks(),false);
    sets[0].reps="8";
    assert.equal(asks(),true);
    sets[0].actualRir="2";
    assert.equal(asks(),false);
  });
  check("9.2 · periodo equivalente, parciales, RIR, ejecución, prioridades y exportación sin mutar",()=>{
    const h=series([8,8,9]), data=seed81(h);
    h[2].exitSurvey={reason:"Tiempo"};
    const sets=h[2].exercises[0].workingSets;
    sets[0].coachGoal={...goal,confidence:"media"};
    sets[1].formGrade="Mejorable";
    sets[2].completed=false;
    const snap=JSON.stringify(data);
    const args=[h,[],"2026-04-01",today,J.summary(h,[],[],"2026-04-01",today)];
    const m=N.assess(...args);
    assert.equal(m.days,5);assert.equal(m.previous.sets,6);
    assert.equal(m.measured,2);assert.equal(m.rir,4);assert.equal(m.limited,1);
    assert.equal(m.time,1);assert.equal(m.priorities.length,3);
    assert.match(N.panel(...args),/media 1\/1/);
    assert.equal(JSON.stringify(data),snap);
    const round=api.storage.import(api.storage.export(data));
    assert.deepEqual(plain(round.history),plain(h));
    assert.equal(V.survey(round.history[2]).reason,"Tiempo");
    seed81();
  });
  check("8.5 · valoraciones válidas en V5, sin duplicados ni ejercicios pendientes u omitidos",()=>{
    const s=entry(a,0,today), ex=s.exercises[0];
    s.exitSurvey={difficulty:"Difícil",reserve:"Poca",accuracy:"Altos",hardest:ex.id};
    const data=seed81([s]), raw=api.storage.export(data);
    assert.deepEqual(plain(V.survey(api.storage.import(raw).history[0])),s.exitSurvey);
    assert.match(V.record(s),/Press inclinado/);
    s.exitSurvey.hardest=s.exercises[1].id;
    s.exitSurvey.accuracy="<script>";
    assert.doesNotMatch(V.record(s),/Más difícil|script/);
    ex.status="skipped";
    assert.equal(V.record(s),"");
    assert.equal(V.closing(s),"");
  });
  check("8.5 · informe: cruce de semana, cautela, parciales y sensaciones sin atribuir causas",()=>{
    const h=series([8,8,8,8]), from=I.plus(today,-14);
    h[3].finishedAt=I.plus(today,1)+"T10:00:00Z";
    h[3].exitSurvey={difficulty:"Difícil",hardest:h[3].exercises[0].id,accuracy:"Altos"};
    const w=h.map((s,i)=>({date:I.sessionDate(s),fatigue:"Baja",sleep:i<2?"Bueno":"Malo",energy:"Media",pain:"Ninguna"}));
    const r=J.summary(h,[],w,from,today), raw=JSON.stringify(h);
    const html=V.balance(h,w,from,today,r);
    assert.match(html,/12\/12.*Press inclinado.*altos: 1.*6\/6.*6\/6.*no implica causalidad/);
    assert.doesNotMatch(V.balance(h,w.slice(1),from,today,r),/causalidad/);
    assert.equal(V.balance(h,w,I.plus(today,1),I.plus(today,2),r),"");
    assert.equal(JSON.stringify(h),raw);
  });
  check("8.5 · cierres importados ilegibles con inicio válido cuentan una vez, sin borradores ni futuro",()=>{
    const h=series([8,8,8,8]);
    h[0].finishedAt="fecha antigua";h[1].finishedAt=null;h[2].finishedAt=I.plus(today,1)+"T10:00:00Z";
    h[0].exitSurvey={difficulty:"Difícil"};
    seed81(h);
    const past=J.reportHistory(now81), from=I.plus(today,-14);
    const r=J.summary(past,[],[],from,today);
    assert.equal(r.sessions,2);
    assert.equal(r.sets,6);
    assert.match(V.balance(past,[],from,today,r),/6\/6.*Sesiones difíciles.*: 1/);
  });
  check("8.6 · ambas pautas de sentadilla sin activar la alternativa ni mezclar muestras",()=>{
    const data=seed81(), id="3p1-sentadilla", gear="Barra libre";
    const two=entry(b,0,"2026-03-26",80,7,gear,"3");
    data.settings.thirdSquatSet=true;
    const three=entry(b,0,"2026-03-29",80,7,gear,"3");
    for (const enabled of [true,false]) {
      data.settings.thirdSquatSet=enabled;
      const plans=F.patterns(id,gear);
      assert.deepEqual(plain(plans.map(p=>p.workingSets.length)),enabled?[3,2]:[2,3]);
      assert.deepEqual(plain(plans.map(p=>p.alternative)),[false,true]);
      for (const p of plans) assert.equal(F.samples(p,[two,three],today).length,1);
      assert.equal(data.settings.thirdSquatSet,enabled);
      assert.equal(api.createSession(b).exercises[0].workingSets.length,enabled?3:2);
    }
    seed81();
  });
  check("8.6 · S1: dispersión, margen, tendencia y día excepcional sin inventar muestras",()=>{
    const h=series([7,8,7,8,10]), ex=h[0].exercises[0];
    h[0].exercises[0].workingSets[0].actualRir="0";
    const p=F.samples(ex,h,today), out=F.predict(p,60,today);
    assert.deepEqual(plain(out),{n:5,hits:4,min:7,max:10,center:8,deviation:Math.sqrt(1.2),delta:1.5,exceptional:true});
    assert.equal(F.predict(p.slice(2),60,today),null);
    assert.equal(F.predict(p,62.5,today),null);
    assert.equal(F.predict(p,60,I.plus(today,24)),null);
    assert.equal(F.predict(p,0,today),null);
  });
  check("8.6 · pesos intermedios solo con evidencia a ambos lados, nunca fuera del equipo",()=>{
    const h=recent([60,60,60,65,65,65]), data=seed81(h), ex=h[0].exercises[0];
    for(const s of h.slice(0,3)) s.exercises[0].workingSets[0].reps="10";
    const p=F.samples(ex,h,today);
    assert.equal(F.predict(p,62.5,today).center,9);
    assert.equal(F.predict(p,67.5,today),null);
    assert.equal(F.predict(p.slice(1),62.5,today),null);
    data.settings.gear={"3p1-inclinado|barra":{weights:[60,65]}};
    assert.match(F.describe(p,62.5,today,ex),/no figura/);
    assert.match(F.describe(p,NaN,today,ex),/válido/);
  });
  check("8.6 · selección por equipo, pauta y día: sin parciales, enlaces, incidencias ni futuro",()=>{
    const h=series([8,8,8,8,8,8,8,8,8,8]), ex=h[0].exercises[0];
    const set=i=>h[i].exercises[0].workingSets[0];
    set(1).completed=false;set(2).linked=true;set(3).actualRir="";set(4).weight="70";
    set(5).formFlags=["Molestia"];set(6).targetRir="3";set(7).variant="Máquina 10";
    h[8].finishedAt=I.plus(today,1)+"T10:00:00Z";
    h.push(entry(a,0,I.sessionDate(h[9]),60,9));
    seed81(h);
    assert.equal(F.samples(ex,h,today).length,2);
    assert.equal(F.patterns("3p1-plano","Barra").length,0);
    assert.deepEqual(plain(F.patterns("3p1-plano","Mancuernas").map(x=>x.workingSets.length)),[2,3]);
    assert.equal(F.patterns(ex.id,"Máquina").length,0);
  });
  check("8.6 · cinco métodos con los mismos días; ni el mismo día ni el futuro anticipan la respuesta",()=>{
    const h=series([8,8,8,8,8,8,8,8]), data=seed81(h), ex=F.patterns("3p1-inclinado","Barra")[0];
    h[3].exitSurvey={reserve:"Poca"};
    const snap=JSON.stringify(data), trials=F.replay(ex,h,today);
    assert.equal(trials.length,4);
    assert.equal(trials[0].targets.length,5);
    assert.equal(trials[0].targets[4],8);
    assert.equal(trials[0].targets[3],trials[0].targets[2]-1);
    assert.equal(JSON.stringify(data),snap);
    h[4].exercises[0].workingSets[0].reps="9";
    h[4].exitSurvey={difficulty:"Difícil"};
    h.at(-1).exercises[0].workingSets[0].weight="70";
    assert.deepEqual(F.replay(ex,h,today)[0].targets,trials[0].targets);
  });
  check("8.6 · simulaciones de solo lectura; agenda, D opcional, recuperación y sesión abierta",()=>{
    const h=series([8,8,8,8]), data=seed81(h), ex=F.patterns("3p1-inclinado","Barra")[0];
    data.plans=[{date:I.plus(today,1),dayId:"rest"},{date:I.plus(today,2),dayId:a.id}];
    const raw=JSON.stringify(data);
    assert.match(F.tomorrow(now81),/Descanso.*A cercana.*opcional/);
    assert.equal(F.context(ex,now81).data.length,4);
    assert.equal(JSON.stringify(data),raw);
    data.wellness=[{date:today,pain:"Articular"}];
    assert.match(F.context(ex,now81).warning,/articular/);
    data.wellness=[];
    h.at(-1).exercises[0].workingSets[0].actualRir="";
    assert.equal(F.context(ex,now81).data,undefined);
    data.activeSession=api.createSession(a);
    assert.match(F.context(ex,now81).warning,/abierta/);
    seed81();
  });
  const P=api.Personal, C=api.Companion, B=api.Roadmap;
  check("8.7 · preferencias locales confirmables, sin ambigüedad y limitadas a su equipo",()=>{
    const ex={id:"3p1-plano",variant:"Mancuernas"};
    assert.equal(P.parse("Las mancuernas suben de 2 en 2 kg",{},ex).step,2);
    assert.ok(P.parse("Las mancuernas suben de 2 en 3 kg",{},ex).error);
    assert.ok(P.parse("Esta máquina me resulta más difícil").error);
    assert.equal(P.parse("Prefiero progresar más despacio en sentadilla").id,"3p1-sentadilla");
    assert.ok(P.parse("Prefiero progresar despacio en sentadilla y peso muerto").error);
    assert.equal(P.parse("Recuerda que hay dolor de hombro"),undefined);
    assert.equal(P.parse("¿Qué peso uso?"),undefined);
    assert.equal(P.parse("Prefiero entrenar con mancuernas, ¿qué peso uso?"),undefined);
    assert.equal(P.parse("Cómo subir más despacio en sentadilla"),undefined);
    assert.equal(P.parse("Recuerda que tengo tensión alta"),undefined);
    assert.equal(P.parse("Normalmente entreno después de trabajar").kind,"note");
    const data=seed81(series([8,8,8]));
    data.settings.coachMemory=[P.parse("Recuerda que entreno <después> de trabajar"),P.parse("Esta máquina me resulta más difícil",{}, {id:ex.id,variant:"Máquina 10"})];
    data.settings.localVoice=true;
    const saved=api.storage.import(api.storage.export(data));
    assert.deepEqual(plain(saved.settings.coachMemory),plain(data.settings.coachMemory));
    assert.equal(saved.settings.localVoice,true);
    assert.match(P.memory(),/&lt;después&gt;/);
    assert.equal(P.reminder(ex),"");
    assert.match(P.reminder({id:ex.id,variant:"Máquina 10"}),/difícil/);
    assert.throws(()=>P.validate([{}]),/Preferencias/);
    assert.throws(()=>P.validate([],"true"),/Preferencias/);
  });
  check("8.7 · preferencia prudente sin aumentos extra ni cambios de peso registrado",()=>{
    const h=series([10,10]), data=seed81(h), ex=api.createSession(a).exercises[0];ex.variant="Barra";
    assert.equal(api.progression(ex,now81,false).kind,"raise");
    data.settings.coachMemory=[P.parse("Prefiero progresar más despacio en press inclinado")];
    const raw=JSON.stringify(data), plan=api.progression(ex,now81,false);
    assert.equal(plan.kind,"hold");assert.equal(plan.targets[0].weight,60);
    assert.equal(JSON.stringify(data),raw);
    data.history=series([10,10,10]);
    assert.equal(api.progression(ex,now81,false).kind,"raise");
    data.wellness=[{date:today,pain:"Articular"}];
    assert.equal(api.progression(ex,now81,false).targets,undefined);
  });
  check("8.7 · calibración: compara propuestas reales, exige evidencia y descarta otras cargas",()=>{
    const h=series([8,8,8,8,8]), data=seed81(h), ex=h[0].exercises[0];
    for (const s of h) s.exercises[0].workingSets[0].coachGoal={...goal};
    const samples=learn.evidence(ex,h,today);
    assert.equal(P.calibration(samples).attempts.length,5);
    assert.equal(P.calibration(samples).caution,true);
    assert.equal(P.calibration(samples.slice(0,3)).caution,false);
    const plan={kind:"reps",targets:ex.workingSets.map(()=>({weight:60,reps:9}))};
    const fresh=api.createSession(a).exercises[0];fresh.variant="Barra";
    assert.equal(P.moderate(fresh,plan,samples).targets[0].reps,8);
    h.at(-1).exercises[0].workingSets[0].coachGoal.weight=70;
    assert.equal(P.calibration(samples).caution,false);
    data.wellness=h.map((s,i)=>({date:I.sessionDate(s),energy:i<2?"Baja":"Alta"}));
    assert.match(P.profile(samples,data.wellness).join(" "),/Energía baja/);
    assert.doesNotMatch(P.profile(samples,data.wellness.slice(1)).join(" "),/Energía baja/);
  });
  check("8.8 · caída personalizada por posición sin confundir equipo, RIR y ejecución",()=>{
    const h=series([10,10,10,10]), data=seed81(h), session=entry(a,0,today,60,10);
    session.finishedAt=null;data.activeSession=session;
    const ex=session.exercises[0], [first,second,third]=ex.workingSets;
    first.completedAt=today+"T09:10:00Z";second.completedAt=today+"T09:13:00Z";
    second.reps="7";Object.assign(third,{completed:false,completedAt:null,reps:"",actualRir:"",weight:""});
    const samples=learn.evidence(ex,h,today), raw=JSON.stringify(data);
    assert.equal(C.loss(ex,samples,now81).drop,3);
    assert.equal(C.assess(ex,session,now81).extend,true);
    const plan=api.progression(ex,now81,true);
    assert.equal(plan.extraDrop,true);assert.equal(plan.targets[2].reps,third.minReps);
    assert.equal(JSON.stringify(data),raw);
    second.variant="Máquina 10";assert.equal(C.loss(ex,samples,now81),null);
    second.variant="Barra";second.actualRir="";assert.equal(C.loss(ex,samples,now81),null);
    second.actualRir="1";second.formFlags=["Molestia"];
    assert.equal(C.assess(ex,session,now81).extend,false);
    assert.equal(api.progression(ex,now81,true).targets,undefined);
    assert.equal(C.loss(ex,samples,now81),null);
    seed81();
  });
  check("8.9 · bloque móvil: D y parciales no sustituyen A/B/C; fatiga prioritaria",()=>{
    const data=seed81([fullDay(a,2),fullDay(b,4),fullDay(c,6),fullDay(d,8),entry(a,0,I.plus(today,-9))]);
    assert.deepEqual(plain(B.block(now81).count),[1,1,1]);
    assert.equal(B.block(now81).phase,"Adaptación");
    data.history.push(fullDay(a,12),fullDay(b,14),fullDay(c,16));
    // fullDay usa 10 reps incluso en ejercicios cuyo mínimo es 12.
    assert.equal(B.block(now81).phase,"Consolidación");
    for (const s of data.history) for (const e of s.exercises) for (const t of I.done(e))
      {t.reps=String(t.maxReps);if ("repsRight" in t)t.repsRight=t.reps;}
    const raw=JSON.stringify(data);
    assert.deepEqual(plain(B.block(now81).count),[2,2,2]);
    assert.equal(B.block(now81).phase,"Acumulación");
    assert.equal(JSON.stringify(data),raw);
    data.wellness=[{date:today,pain:"Articular"}];
    assert.equal(B.block(now81).phase,"Recuperación");
    seed81();
  });
  check("8.9 · progreso, estancamiento, margen y horizonte solo con ritmo sostenido",()=>{
    const h=series([6,7,7,8,9]), data=seed81(h), ex=h[0].exercises[0];
    const samples=()=>learn.evidence(ex,data.history,today);
    assert.match(B.status(ex,samples()),/Progreso/);
    assert.match(B.pace(samples(),30),/sesiones/);
    assert.equal(B.pace(samples().slice(1),30),"");
    data.history=series([8,8,8,8,8]);
    assert.match(B.status(ex,samples()),/estancamiento/);
    assert.equal(B.pace(samples(),30),"");
    data.history.at(-1).exercises[0].workingSets[0].actualRir="3";
    assert.match(B.status(ex,samples()),/Más RIR/);
    data.history.at(-1).exercises[0].workingSets.forEach(t=>t.weight="65");
    assert.match(B.status(ex,samples()),/Cambio de carga/);
    seed81();
  });
  check("8.2 · confianza y previsión por carga, equipo, series y RIR, sin cambios de datos",()=>{
    const history=series([8,8,9,9]);
    const data=seed81(history), ex=api.createSession(a).exercises[0];ex.variant="Barra";
    const snap=JSON.stringify(data);
    const plan=api.progression(ex,now81,false);
    const p=learn.confidence(ex,plan,now81);
    assert.equal(p.n,4);assert.equal(p.level,"alta");assert.equal(p.forecast,9);
    assert.equal(learn.confidence({...ex,variant:"Mancuernas"},plan,now81).level,"insuficiente");
    assert.equal(learn.confidence(ex,{targets:[{weight:65}]},now81).forecast,null);
    assert.equal(JSON.stringify(data),snap);
    history.at(-1).exercises[0].workingSets[0].actualRir="";
    assert.equal(learn.confidence(ex,plan,now81).n,0);
  });
  check("8.2 · resultados reales de S1, sesión posterior y confirmación adicional solo con evidencia",()=>{
    const h=series([8,8,8,8,10,10]);
    for(const s of h.slice(0,4)) {
      const t=s.exercises[0].workingSets[0];t.actualRir="1";
      t.coachGoal={...goal,kind:"raise",reps:8};
    }
    const data=seed81(h), ex=api.createSession(a).exercises[0];ex.variant="Barra";
    const samples=learn.evidence(ex,data.history,today);
    const {feedback,caution}=learn.learning(samples);
    assert.equal(feedback.length,4);assert.equal(feedback[0].follow,"met");assert.equal(caution,true);
    assert.match(learn.feedbackText(samples),/4 exigentes/);
    const plan=I.coach(ex,h,config,null,today).plan;
    assert.equal(plan.kind,"raise");
    const adjusted=api.progression(ex,now81,false);
    assert.equal(adjusted.kind,"hold");assert.equal(adjusted.targets[0].weight,60);
    assert.match(adjusted.text,/Confirma un día más/);
    h[0].exercises[0].workingSets[0].coachGoal.copied=false;
    h[0].exercises[0].workingSets[0].coachGoal.weight=65;
    assert.equal(api.progression(ex,now81,false).kind,"raise");
    assert.equal(learn.adapt(ex,{kind:"hold"},samples,false,now81).targets,undefined);
    assert.equal(learn.adapt(ex,{kind:"raise",targets:[{weight:62.5}]},[samples[0],...samples],false,now81).kind,"raise");
  });
  check("8.3 · aproximación difícil modera, fácil no aumenta y ningún aviso recupera un veto",()=>{
    const data=seed81(series([10,10]));
    data.activeSession=api.createSession(a);
    const ex=data.activeSession.exercises[0];ex.variant="Barra";
    const p=api.progression(ex,now81,true);
    assert.equal(p.kind,"raise");
    for(const w of ex.warmupSets) Object.assign(w,{completed:true,status:"completed",variant:"Barra",completedAt:new Date(now81-2000).toISOString()});
    const last=ex.warmupSets.at(-1);last.warmFeeling="Difícil";
    assert.equal(api.progression(ex,now81,true).targets,undefined);
    last.warmFeeling="Fácil";assert.deepEqual(api.progression(ex,now81,true),p);
    last.warmFeeling="Difícil";last.variant="Mancuernas";assert.deepEqual(api.progression(ex,now81,true),p);
    last.variant="Barra";last.completedAt=new Date(now81-86400000).toISOString();
    assert.deepEqual(api.progression(ex,now81,true),p);
    last.completedAt=new Date(now81-2000).toISOString();
    data.wellness=[{date:today,pain:"Articular"}];
    assert.match(api.progression(ex,now81,true).text,/articular/);
    const saved=api.storage.import(api.storage.export(data));
    assert.equal(saved.activeSession.exercises[0].warmupSets.at(-1).warmFeeling,"Difícil");
  });
  check("8.3 · espera marcada, equipo y límites temporales; no inventar inicio ni completar",()=>{
    const s=entry(a,0,today), ex=s.exercises[0], t=ex.workingSets[1];
    const end=Date.parse(s.finishedAt);
    ex.workingSets[0].completedAt=new Date(end-180000).toISOString();
    assert.equal(learn.rest(ex,1,now81),null);
    t.beganAt=new Date(end-30000).toISOString();
    assert.equal(learn.rest(ex,1,now81),150);
    t.variant="Mancuernas";assert.equal(learn.rest(ex,1,now81),null);
    t.variant="Barra";t.beganAt=new Date(end+1000).toISOString();assert.equal(learn.rest(ex,1,now81),null);
    t.completed=false;assert.equal(learn.rest(ex,1,end),null);
    t.beganAt=new Date(end+1000000).toISOString();assert.equal(learn.rest(ex,1,now81),null);
    assert.equal(t.completed,false);
  });
  check("8.3 · diferencia serie aislada, bajada local y varios grupos con datos comparables",()=>{
    const data=seed81([...series([10,10,10]),...series([10,10,10],1)]);
    const s=api.createSession(a);data.activeSession=s;
    const add=(j,i)=>{
      const ex=s.exercises[j];ex.variant="Barra";
      Object.assign(ex.workingSets[i],{weight:"60",reps:"8",actualRir:"2",completed:true,
        completedAt:new Date(now81-(3-i)*240000).toISOString()});
    };
    add(0,0);s.exercises[0].workingSets[0].actualRir="1";
    assert.match(coach84.live(s,now81),/Una serie/);
    add(0,1);assert.match(coach84.live(s,now81),/localizada/);
    add(1,0);add(1,1);assert.match(coach84.live(s,now81),/varios grupos/);
    s.exercises[1].status="skipped";assert.match(coach84.live(s,now81),/localizada/);
  });
  check("8.4 · fatiga requiere descensos en grupos diferentes y señales adicionales",()=>{
    const data=seed81([...series([10,9,8]),...series([10,9,8],1)]);
    const w=[{date:today,fatigue:"Alta"},{date:I.plus(today,-1),energy:"Baja"}];
    const review=()=>coach84.fatigue(guide.history(now81),data.wellness,now81);
    assert.equal(review().deload,false);
    data.wellness=w;assert.equal(review().deload,true);
    assert.match(ask("¿Necesito una descarga?").message,/Valora una descarga/);
    assert.match(coach84.barriers(guide.history(now81),today)[0].action,/recuperación/);
    data.history=data.history.slice(0,3);assert.equal(review().deload,false);
    data.history=[];assert.equal(review().deload,false);
  });
  check("8.4 · D frente a otra sesión, misma pauta, horas y equipo; descarga antes/después",()=>{
    const history=[1,5,9,13].flatMap((n,i)=>[entry(a,0,I.plus(today,-n),60,8+i),fullDay(i<2?d:c,n+1)]);
    const data=seed81(history), raw=JSON.stringify(data), rows=guide.history(now81);
    assert.match(coach84.compareD(rows),/tras D, 25,5 reps.*23 h.*otra sesión, 31,5 reps/);
    assert.match(coach84.followUp(rows,I.plus(today,-7)),/30 → 24 reps/);
    assert.ok(ask("¿Me conviene hacer D?").message.includes("tras D, 25,5 reps"));
    assert.equal(JSON.stringify(data),raw);
    history[0].exercises[0].workingSets[0].variant="Otra";
    assert.match(coach84.compareD(guide.history(now81)),/faltan dos días/);
    seed81();
  });
  check("8.0 · prioridades, medidas y objetivo libre no se pisan al exportar/importar V5",()=>{
    const data=seed81([entry(a,0,"2026-03-26")]);
    Object.assign(data.settings,{personalGoal:"Mi objetivo",coachFocus:{goal:"balance",group:"pectorales"},
      measurements:[{date:"2026-03-10",kg:75},{date:"2026-04-04",kg:74}]});
    assert.match(guide.report(now81).note,/pectorales · 3 series.*75 → 74/);
    assert.deepEqual(plain(api.storage.import(api.storage.export(data))),plain(data));
    assert.deepEqual(plain(guide.focus({goal:"__proto__",group:"<img>"})),{goal:"",group:""});
  });
  check("8.0 · periodo móvil de 30 días: parcial sí, omitido, futuro y anterior no",()=>{
    const partial=entry(a,0,I.plus(today,-29));
    partial.exercises[0].workingSets[0].completed=false;
    const skip=entry(a,0,today);skip.exercises[0].status="skipped";
    const data=seed81([partial,skip,entry(a,0,I.plus(today,-30)),entry(a,0,I.plus(today,1))]);
    const before=JSON.stringify(data), r=guide.report(now81);
    assert.equal(r.stats.sets,2);assert.equal(r.stats.sessions,1);assert.equal(r.stats.partial,1);
    assert.equal(r.gains.length,0);assert.equal(r.volumes.at(-1).sets,2);
    assert.equal(JSON.stringify(data),before);
  });
  check("8.0 · el tiempo respeta orden, tercera serie, descansos y transiciones",()=>{
    const data=seed81(), savedProgram=JSON.stringify(api.currentProgram);
    assert.equal(guide.estimate([a.exercises[0]]),Math.ceil((60+4*30+60+90+90+150+135+300)/60));
    const prior=guide.estimate(b.exercises);data.settings.thirdSquatSet=true;
    assert.ok(guide.estimate(b.exercises)>=prior+3);
    for(const day of [a,b,c,d]) for (const n of [1,15,30,35,60,120]) {
      const {chosen,pending}=guide.budget(day,n,{goal:"strength",group:"hombros"});
      assert.ok(guide.estimate(chosen)<=n);
      assert.deepEqual(plain(chosen),plain(day.exercises.filter(x=>!pending.includes(x))));
      if (n===120) assert.equal(pending.length,0);
      if (n===1) assert.equal(chosen.length,0);
    }
    assert.ok(guide.budget(a,15,{group:"hombros"}).chosen.includes(a.exercises[4]));
    assert.equal(JSON.stringify(api.currentProgram),savedProgram);
    data.settings.thirdSquatSet=false;
  });
  function fullDay(day,ago) {
    const s=entry(day,0,I.plus(today,-ago),60,8,"Equipo 5","3");
    for (const ex of s.exercises) for (const t of ex.workingSets) {
      Object.assign(t,{completed:true,weight:"60",reps:"10",actualRir:"3",variant:"Equipo 5",completedAt:s.finishedAt});
      if ("repsRight" in t)t.repsRight="10";
    }
    return s;
  }
  check("8.0 · D opcional: adaptación, secuencia, agenda, ABC completas y recuperación",()=>{
    seed81();assert.match(guide.optional(now81).advice,/Primeras 4/);
    const data=seed81([fullDay(c,3),fullDay(b,6),fullDay(a,9),fullDay(a,45)]);
    assert.match(guide.optional(now81).advice,/Valórala solo/);
    data.plans=[{date:I.plus(today,1),dayId:a.id}];
    assert.match(guide.optional(now81).advice,/A está prevista/);
    data.plans=[];data.wellness=[{date:today,fatigue:"Alta"}];
    assert.match(guide.optional(now81).advice,/recuperación registrada/);
    data.wellness=[];data.history[1].exercises[0].workingSets[0].completed=false;
    assert.match(guide.optional(now81).advice,/última D: B/);
    data.history[0]=fullDay(c,1);assert.match(guide.optional(now81).advice,/Menos de 48 h/);
    data.settings.optionalSkippedAfter=data.history[0].id;
    assert.match(guide.optional(now81).advice,/no es la siguiente/);
  });
  check("8.0–8.1 · la secuencia es la de Inicio aunque una sesión antigua esté vacía",()=>{
    const empty=api.createSession(c);empty.startedAt="2026-04-04T10:00:00Z";empty.finishedAt="2026-04-04T11:00:00Z";
    const data=seed81([empty,fullDay(a,8)]);
    assert.equal(api.cycleState().next,d);
    assert.doesNotMatch(guide.optional(now81).advice,/no es la siguiente/);
    assert.match(ask("¿Qué toca hoy?").message,/Dejaría D/);
    assert.match(ask("Tengo 35 min").message,/D · 35/);
    data.settings.optionalSkippedAfter=empty.id;
    assert.equal(api.cycleState().next,a);
    assert.match(ask("¿Qué toca hoy?").message,/A · Torso/);
    assert.equal(guide.report(now81).stats.sessions,1);
    assert.notEqual(ask("Qué peso uso con 10 m").intent,"time");
  });
  check("8.0 · D → A cuenta RIR observado sin atribuir causalidad ni crear sesiones",()=>{
    const data=seed81([entry(a,0,today,60,8,"Barra","0"),fullDay(d,4),fullDay(a,10),fullDay(d,13)]);
    const before=JSON.stringify(data);
    assert.match(guide.optional(now81).detail,/1 de 2 sesiones A.*No indica la causa/);
    assert.equal(JSON.stringify(data),before);
  });
  check("8.1 · reconoce preguntas y pide contexto en lugar de inventar kilos",()=>{
    seed81();
    const cases={
      "¿Por qué no estoy progresando en press inclinado?":"progress","¿Estoy entrenando demasiado cerca del fallo?":"effort",
      "¿Qué músculos estoy trabajando menos?":"volume","¿Me conviene entrenar hoy o descansar?":"today",
      "¿Cómo ha evolucionado mi fuerza desde que empecé?":"strength","¿Por qué me recomiendas mantener este peso?":"load",
      "¿Qué puedo mejorar del entrenamiento que acabo de terminar?":"last","¿Estoy aprovechando bien la cuarta sesión?":"optional",
      "¿Qué ejercicio lleva más tiempo estancado?":"plateau","¿Cómo me ha ido el último entrenamiento?":"last",
      "¿Qué tiempo hace hoy?":"","Tengo 35 minutos para la B":"time","balance de 30 días":"report"
    };
    for(const [q,kind] of Object.entries(cases)) assert.equal(ask(q).intent,kind,q);
    assert.match(ask("Tengo 35 minutos para la B").message,/B · 35 min/);
    const load=ask("¿Qué peso uso?");assert.match(load.message,/ejercicio/);
    assert.doesNotMatch(ask("Press inclinado",load).message,/\d+ kg/);
    assert.match(ask("Me duele el hombro ¿qué peso uso?").message,/síntomas/);
    assert.match(ask("¿peso en press plano y en press inclinado?").message,/un solo ejercicio/);
  });
  check("8.1 · equipo explícito, aclaración y seguimiento, sin mezclar máquinas ni barra en plano",()=>{
    const data=seed81([entry(a,0,"2026-03-30",60,8,"Máquina 10"),entry(a,0,"2026-03-27",40,8,"Máquina 1"),
      entry(a,2,"2026-03-25",90,8,"Barra")]);
    const raw=JSON.stringify(data), q=ask("¿Cómo voy en press inclinado?");
    assert.match(q.message,/¿Qué equipo/);
    const other=ask("Máquina 1",q);assert.match(other.message,/40 kg/);
    assert.doesNotMatch(ask("¿Y qué peso uso?",other).message,/60 kg/);
    assert.match(ask("¿Y con máquina 10?",other).message,/60 kg/);
    assert.match(ask("¿Y con máquina?",other).message,/¿Qué equipo/);
    assert.match(ask("¿Por qué me recomiendas mantener este peso?",other).message,/Máquina 1 · A/);
    assert.doesNotMatch(ask("máquina 11",other).message,/\d+ kg/);
    for (const q of ["qué peso uso en bíceps","qué peso uso en fondos","qué peso uso en jalón unilateral",
      "con qué peso hago la sentadilla hack","peso para pecho","qué peso uso en una máquina 99"]) {
      assert.doesNotMatch(ask(q,other).message,/\d+ kg/,q);
    }
    assert.match(ask("tengo 30 minutos para C").message,/C · 30 min/);
    assert.equal(ask("qué ejercicios hago hoy",other).intent,"today");
    assert.doesNotMatch(ask("¿Y en press plano?",other).message,/\d+ kg/);
    assert.match(ask("¿Subo carga en press plano con barra?").message,/solo máquina/);
    assert.equal(JSON.stringify(data),raw);
  });
  check("8.1 · estancamiento, fuerza y esfuerzo: equipo, RIR y series reales",()=>{
    const data=seed81(series([8,8,8,8,8]));
    assert.match(ask("¿Qué ejercicio lleva más tiempo estancado?").message,/5 entrenamientos durante 12 días/);
    const old=entry(a,0,"2025-11-04",50,8,"Barra","2");
    data.history.push(old,entry(a,0,"2025-10-04",20,8,"Barra","1"));
    assert.match(ask("¿He ganado fuerza?").message,/50 kg.*60 kg/);
    const ex=data.history[4].exercises[0];ex.workingSets[0].actualRir="0";
    ex.workingSets[1].actualRir="";ex.workingSets[2].completed=false;
    assert.match(ask("¿Cómo voy de RIR?").message,/1 de 13 series.*1 por debajo/);
    assert.match(ask("¿Qué ejercicio lleva más tiempo estancado?").message,/No detecto/);
    // Sin RIR la serie cuenta como realizada, pero no se infiere su esfuerzo.
    assert.match(ask("Mi última sesión").message,/2 series/);
  });
  check("8.1 · la propuesta coincide con la serie activa, sin escribir en la sesión ni en el timer",()=>{
    const data=seed81(series([8,8,8]));
    const active=api.createSession(a);data.activeSession=active;
    const ex=active.exercises[0];ex.variant="Barra";
    Object.assign(ex.workingSets[0],{weight:"60",reps:"9",actualRir:"2",variant:"Barra",completed:true,completedAt:new Date(now81-60000).toISOString()});
    const before=JSON.stringify(data), next=api.progression(ex,now81,true).targets[1];
    const answer=ask("¿Qué peso uso?").message;
    assert.ok(answer.includes("S2: "+String(next.weight).replace(".",",")+" kg × "+next.reps),answer);
    assert.equal(JSON.stringify(data),before);
    seed81();
  });
  const trial=(date,weight=60,reps=8,rir="2")=>{
    const session=entry(a,0,date,weight,reps,"Barra",rir);
    session.exercises[0].workingSets[0].coachGoal={...goal};
    return session;
  };
  check("7.7 · memoria de propuestas sin inventar objetivos antiguos, resultado recalculado",()=>{
    const s=trial(today),ex=s.exercises[0],t=ex.workingSets[0];
    const result=()=>M.outcome(ex,t);
    assert.equal(result(),"hard");
    t.reps="9";assert.equal(result(),"good");
    t.actualRir="4+";assert.equal(result(),"easy");
    t.weight="62.5";assert.equal(result(),"changed");
    t.weight="60";t.actualRir="";assert.equal(result(),"unknown");
    t.formFlags=["Con ayuda"];assert.equal(result(),"form");
    t.completed=false;assert.equal(result(),null);
    t.completed=true;ex.status="skipped";assert.equal(result(),null);
    ex.status="active";t.variant="Barra libre";assert.equal(result(),null);
    assert.equal(M.trials(base,ex.id,"Barra","2026-03-01",today).length,0);
  });
  check("7.7 · modera dos intentos exigentes en días distintos, sin subir ni confundir variantes",()=>{
    const h=[trial("2026-03-26"),trial("2026-04-02")], ex=h[0].exercises[0];
    const fresh=api.createSession(a).exercises[0];fresh.variant="Barra";
    const baseline=I.coach(fresh,h,config,null,today).plan;
    assert.equal(baseline.kind,"reps");
    const adjust=history=>M.adapt(fresh,baseline,history,today);
    assert.equal(adjust(h).targets[0].reps,8);assert.equal(baseline.targets[0].reps,9);
    assert.equal(adjust([h[0],h[0],trial(today)]),baseline);
    assert.equal(adjust([...h,trial("2026-04-04",60,9)]),baseline);
    assert.equal(adjust([h[0],trial("2026-04-04",65,8)]),baseline);
    assert.equal(adjust([h[0],trial("2025-01-01")]),baseline);
    const copy=plain(h);
    for(const change of [{formGrade:"Comprometida"},{variant:"Barra 2"},{actualRir:""},{linked:true},{completed:false},{minReps:7}]) {
      const altered=plain(copy);
      Object.assign(altered[0].exercises[0].workingSets[0],change);
      assert.equal(adjust(altered),baseline);
    }
    const before=api.getState();
    try {
      api.setState({...api.defaults(),history:h});
      const p=api.progression(fresh,Date.parse(today+"T16:00:00Z"),false);
      assert.match(p.text,/dos últimos intentos/);assert.equal(p.targets[0].reps,8);
      assert.deepEqual(plain(h),copy);
    } finally {api.setState(before);}
  });
  check("7.7 · contexto individual solo con grupos suficientes y sin imputar energía ni intervalos",()=>{
    const before=api.getState();
    const history=series([7,7,9,9]);
    const wellness=history.map((s,i)=>({date:I.sessionDate(s),energy:i<2?"Baja":"Alta"}));
    const html=()=>M.profile("3p1-inclinado","Barra","2026-03-01",today);
    try {
      api.setState({...api.defaults(),history,wellness:wellness.slice(0,3)});
      assert.doesNotMatch(html(),/<b>Energía|<b>Trabajo previo/);
      assert.match(html(),/sin semana previa completa/);
      history.push(entry(b,0,"2026-03-10"));
      assert.match(html(),/<b>Trabajo previo/);
      assert.doesNotMatch(html(),/<b>Energía/);
      api.setState({...api.defaults(),history,wellness});
      assert.match(html(),/Baja .*21 reps · RIR 2.*Alta .*27 reps · RIR 2/);
      assert.doesNotMatch(html(),/Intervalo registrado/);
      history[3].exercises[0].workingSets[0].formGrade="Mejorable";
      assert.doesNotMatch(html(),/Medias a igual carga/);
    } finally {api.setState(before);}
  });
  check("7.8 · técnica e incidencias mantienen las efectivas sin justificar subidas",()=>{
    const h=series([10,10]),ex=h[1].exercises[0],t=ex.workingSets[0];
    const result=()=>I.suggest(ex,h,config,null,today);
    assert.equal(result().kind,"raise");
    t.formGrade="Limpia";assert.equal(result().kind,"raise");
    for(const grade of ["Mejorable","Comprometida"]) {
      t.formGrade=grade;
      assert.equal(I.count(h[1]),3);assert.equal(result().kind,"hold");
      assert.equal(I.comparableDays(ex,I.exposures(h,ex.id,ex.variant,true),today).length,0);
    }
    delete t.formGrade;
    for(const f of ["Con ayuda","Otra máquina","Fallo de agarre","Recorrido incompleto","Molestia"]) {
      t.formFlags=[f];assert.equal(result().kind,"hold");
      assert.match(api.Debrief.body(review(h[1])),new RegExp(f));
    }
    assert.equal(api.suggestedWarmupWeight(ex,ex.warmupSets[0]),null);
  });
  check("7.8 · el ajuste en directo distingue músculos comunes y los avisos no se deshacen",()=>{
    const active=entry(a,0,today), [ex,back,press]=active.exercises;
    const plan={kind:"raise",targets:[{weight:65,reps:9}]};
    const checkPlan=target=>M.adapt(target,plan,[],today,active);
    ex.workingSets[1].formFlags=["Con ayuda"];
    assert.equal(checkPlan(press).targets,undefined);
    assert.equal(checkPlan(back),plan);
    const limited={kind:"hold",text:"Sin carga"};
    assert.equal(M.adapt(back,limited,[],today,active),limited);
    ex.status="skipped";assert.equal(checkPlan(press),plan);
    press.workingSets[0].formFlags=["Molestia"];
    assert.equal(checkPlan(press).targets,undefined);
  });
  check("7.8 · otra máquina nunca alimenta repetir peso, calentamiento ni récords",()=>{
    const before=api.getState();
    try {
      const old=entry(a,0,"2026-03-26"),s=entry(a,0,"2026-04-02",65);
      const fresh=api.createSession(a).exercises[0];fresh.variant="Barra";
      api.setState({...api.defaults(),history:[s,old]});
      assert.equal(api.priorWeight(fresh,0),65);
      for (const t of s.exercises[0].workingSets) t.formFlags=["Otra máquina"];
      assert.equal(api.priorWeight(fresh,0),null);
      assert.equal(api.suggestedWarmupWeight(fresh,fresh.warmupSets[0]),null);
      assert.equal(api.weeklyReport([s,old],[],"2026-04-01",today).highlights.length,0);
      assert.equal(I.count(s),3);
    } finally {api.setState(before);}
  });
  check("7.9 · mapa: trabajo principal, indirecto y parcial sin futuras ni omitidas",()=>{
    const s=trial(today),now=Date.parse(today+"T12:00:00Z");
    const ex=s.exercises[0];ex.workingSets[0].actualRir="0";
    ex.workingSets[1].completed=false;
    const prev=trial("2026-04-04");prev.exercises[0].status="skipped";
    const snapshot=JSON.stringify(s);
    const m=R.review([s,prev,trial("2026-04-06")],[],now);
    const g=name=>m.groups.find(x=>x.name===name);
    assert.deepEqual([g("pectorales").direct,g("pectorales").hard,g("pectorales").hours],[2,1,2]);
    assert.deepEqual([g("hombros").direct,g("hombros").indirect],[0,2]);
    assert.equal(g("espalda").status,"Sin datos recientes");
    assert.equal(JSON.stringify(s),snapshot);
    const optional=entry(d,5,today,20,10,"");
    assert.ok(R.review([optional],[],now).groups.every(x=>!x.direct&&!x.indirect));
    const multi=R.review([...series([10,9,8]),...series([10,9,8],1)],[],now);
    assert.match(multi.pattern,/grupos distintos/);
    assert.equal(multi.groups.find(x=>x.name==="hombros").dips.size,0);
  });
  check("7.9 · sueño, estrés, motivación y tiempo con V5, recuperación e historial intactos",()=>{
    const w={date:today,sleep:"Malo",stress:"Alto",motivation:"Baja",available:"35"};
    const h=trial(today);h.exercises[0].workingSets[0].formGrade="Limpia";
    const data={...api.defaults(),history:[h],wellness:[w]};
    const before=JSON.stringify(data);
    assert.deepEqual(plain(api.storage.import(api.storage.export(data))),plain(data));
    assert.equal(JSON.stringify(data),before);
    assert.match(I.caution(w,false),/estrés alto/);
    assert.equal(I.caution({available:"35",motivation:"Baja"},false),"");
    assert.match(I.caution({...w,pain:"Articular"},false),/articular/);
    assert.throws(()=>api.storage.validate({...data,wellness:[{...w,stress:"?"}]}),/inválido/);
  });
  check("Entrenador: solo efectivas, separa omitidas, aproximaciones y pendientes; no muta datos",()=>{
    const s=entry(a,0,today), [ex,skip]=s.exercises;
    ex.warmupSets[0].status="completed";
    skip.status="skipped";
    Object.assign(skip.workingSets[0],{completed:true,weight:"90",reps:"11"});
    ex.workingSets[0].actualRir="";
    ex.workingSets[1].completed=false;
    ex.workingSets[2].reps="5";
    const snapshot=JSON.stringify(s), r=review(s);
    assert.deepEqual([r.done,r.items.length,r.warmups,r.skipped,r.missing],[2,1,1,1,1]);
    assert.deepEqual(plain(r.reps),{within:1,known:2});
    assert.deepEqual(plain(r.effort),{within:1,known:1});
    assert.match(r.headline,/S3 · 5 de 6/);
    assert.doesNotMatch(D.body(r),/90 kg|<b>S2/);
    assert.equal(JSON.stringify(s),snapshot);
  });
  check("Entrenador: esfuerzo exacto, por rango, opcional y sin datos válidos",()=>{
    const s=entry(a,5,today,20,11,"Mancuernas","1"), ex=s.exercises[5];
    ex.workingSets[1].actualRir="2";
    assert.equal(review(s).effort.within,2);
    Object.assign(ex.workingSets[0],{actualRir:"4+",reps:"13"});
    ex.workingSets[1].actualRir="0";
    const r=review(s);
    assert.match(r.headline,/S2 · RIR 0 frente a 1-2/);
    assert.match(D.body(r),/Por encima del rango · Más margen/);
    assert.equal(r.effort.within,0);
    ex.workingSets[1].weight="";
    assert.equal(review(s).effort.known,1);
    for(const [day,i] of [[b,4],[d,5]]) {
      const optional=review(entry(day,i,today,0,10,"Abdominales",""));
      assert.deepEqual([optional.effort.known,optional.missing,optional.reps.within],[0,0,2]);
    }
  });
  check("Entrenador: lados, intervalos y prioridad de la recuperación anotada ese día",()=>{
    const s=entry(c,2,today,10,9,"Mancuernas"), [x,y]=s.exercises[2].workingSets;
    Object.assign(x,{repsRight:"13",completedAt:today+"T09:30:00Z"});
    Object.assign(y,{repsRight:"7",completedAt:today+"T09:31:30Z"});
    const r=review(s,[],[{date:today,pain:"Articular"}]);
    assert.match(r.headline,/molestia articular/);
    assert.deepEqual([r.unequal,r.reps.within,r.items[0].sets[1].short],[2,0,90]);
    assert.match(D.body(r),/90 s entre registros/);
    assert.match(review(s,[],[{date:I.plus(today,1),pain:"Articular"}]).headline,/S2 · 7 de 8/);
    y.completedAt=today+"T09:32:30Z";
    assert.equal(review(s).items[0].sets[1].short,null);
    delete x.repsRight;
    assert.equal(review(s).reps.known,1);
  });
  check("Entrenador: kilos, repeticiones, margen y mediana por serie solo con el pasado comparable",()=>{
    const past=series([8,8,9]);
    const now=entry(a,0,today,60,10);
    now.exercises[0].workingSets[2].actualRir="1";
    const mixed=[...past,now,entry(a,0,today,60,5),entry(a,0,I.plus(today,2),60,7)];
    const cmp=()=>review(now,mixed).items[0].comparison;
    assert.match(cmp(),/\+3 reps a 60 kg, con menos margen en S3/);
    assert.match(cmp(),/8 \/ 8 \/ 8 reps habituales/);
    assert.equal(cmp(),review(now,past).items[0].comparison);
    now.exercises[0].workingSets.forEach(t=>t.weight="62.5");
    assert.match(cmp(),/60 kg → 62,5 kg.*distinto peso/);
    now.exercises[0].workingSets[0].weight="60";
    assert.match(cmp(),/variable/);
  });
  check("Entrenador: distingue dos fallos en S3 y dos descensos sin ganar margen",()=>{
    const [old,prev,now]=series([10,9,8]);
    const headline=()=>review(now,[old,prev]).headline;
    assert.match(headline(),/30 → 27 → 24/);
    const t=now.exercises[0].workingSets[2];
    t.actualRir="3";
    assert.doesNotMatch(headline(),/descensos/);
    t.actualRir="0";
    assert.match(headline(),/S3 · RIR 0/);
    prev.exercises[0].workingSets[2].actualRir="1";
    assert.match(headline(),/S3 · Dos días.*RIR 1 → 0/);
    t.variant="Otra";
    assert.doesNotMatch(headline(),/Dos días/);
  });
  check("Entrenador: no mezcla prescripción, días distantes, variantes ni vínculos dudosos",()=>{
    const prior=entry(a,2,"2026-04-02",25,9,"Mancuernas");
    for (const [day,i,v] of [[a,2,"Barra"],[c,1,"Mancuernas"],[a,2,"Máquina"],[a,2,"Máquina 10"]]) {
      const current=entry(day,i,today,25,10,v);
      assert.doesNotMatch(review(current,[prior]).items[0].comparison,/Frente/);
    }
    const current=entry(a,2,today,25,10,"Mancuernas");
    assert.match(review(current,[prior]).items[0].comparison,/\+2 reps/);
    const old=entry(a,2,"2026-01-02",25,9,"Mancuernas");
    assert.doesNotMatch(review(current,[old]).items[0].comparison,/Frente/);
    prior.exercises[2].workingSets[1].linked=true;
    assert.doesNotMatch(review(current,[prior]).items[0].comparison,/Frente/);
    current.exercises[2].workingSets[0].variant="<img src=x>";
    assert.doesNotMatch(D.body(review(current)),/<img/);
  });
  check("Señales: caída aislada, repetida, pausa, avance de kilos, reps o RIR y estabilidad al techo",()=>{
    assert.equal(trend(series([10,9])),"dip");
    assert.equal(trend(series([10,9,8])),"decline");
    assert.equal(trend(series([8,8,8])),"steady");
    assert.equal(trend(series([8,8,8,8])),"flat");
    assert.equal(trend(series([10,10,10,10])),"steady");
    assert.equal(trend(series([8,9])),"reps");
    assert.equal(trend(recent([60,62.5])),"load");
    const h=series([8,8]);
    h[1].exercises[0].workingSets[0].actualRir="3";
    assert.equal(trend(h),"margin");
    assert.equal(trend([entry(a,0,"2026-02-20"),h[1]]),"reset");
    assert.equal(J.signals(h,"2026-04-01","2026-04-30")[0].kind,"margin");
  });
  check("La caída exige días distintos, equipo y prescripción iguales, RIR y efectivas completas",()=>{
    for (const change of [{completed:false},{actualRir:""},{linked:true},{variant:"Máquina 10"},{minReps:8}]) {
      const hist=series([10,9,8]);
      Object.assign(hist.at(-1).exercises[0].workingSets[0],change);
      assert.notEqual(trend(hist),"decline");
    }
    const hist=series([10,9,8]);hist[2].exercises[0].status="skipped";
    assert.equal(trend(hist),"dip");
    assert.equal(trend(series([10,9,8],0,"Máquina")),undefined);
    assert.equal(trend([entry(a,0,today),entry(a,0,today,60,8)]),undefined);
    assert.equal(trend(series([10,9,8],2,"Barra")),undefined);
  });
  check("Recuperación global requiere ejercicios distintos y evidencia reciente; prevalecen las molestias",()=>{
    const history=[...series([10,9,8]),...series([10,9,8],1,"Máquina 2")];
    const rows=J.signals(history,"2026-03-01",today);
    const logs=[{date:today,fatigue:"Alta"},{date:I.plus(today,-5),energy:"Baja"},{date:I.plus(today,-2),note:"nota"}];
    const r=J.recovery(rows,logs,today);
    assert.equal(r.dips,2);assert.equal(r.recorded,2);assert.match(r.text,/descarga/);
    assert.doesNotMatch(J.recovery(rows,[],today).text,/descarga/);
    assert.equal(J.recovery(rows,logs,I.plus(today,16)).text,"");
    assert.equal(J.recovery([rows[0],rows[0]],logs,today).dips,1);
    logs[0].pain="Articular";assert.match(J.recovery(rows,logs,today).text,/articular/);
  });
  check("Informes de Madrid: cambio de año, mes bisiesto, parciales, D, sin efectivas, inmutabilidad",()=>{
    assert.deepEqual(plain(J.period("2026-01-01","week-prev")),{from:"2025-12-22",to:"2025-12-28"});
    assert.deepEqual(plain(J.period("2024-03-08","month-prev")),{from:"2024-02-01",to:"2024-02-29"});
    const hist=[entry(a,0,"2026-04-01"),entry(d,1,"2026-04-02"),entry(b,0,"2026-04-03"),entry(c,1,"2026-04-07")];
    hist[2].exercises[0].status="skipped";
    const raw=JSON.stringify(hist);
    const r=J.summary(hist,[],[],"2026-04-01",today);
    assert.equal(r.sessions,2);assert.equal(r.partial,2);assert.equal(r.sets,5);
    assert.deepEqual(plain(r.coverage.map(x=>x.partial)),[1,0,0,1]);
    assert.equal(JSON.stringify(hist),raw);
  });
  check("Salto observado exige repetición, equipo exacto y sesiones completas sin vínculos",()=>{
    const h=recent([60,62.5,65,65]);
    assert.equal(G.observations(exercise,h,today).step,2.5);
    assert.equal(G.observations(exercise,h.slice(1),today).step,null);
    assert.equal(G.observations({...exercise,variant:"Máquina 2"},h,today).step,null);
    h[1].exercises[0].workingSets[0].linked=true;
    assert.equal(G.observations(exercise,h,today).step,null);
  });
  check("Ficha V5 y validación: guardar/importar, coma decimal, fotos por referencia, saltos y pesos atípicos",()=>{
    const before=api.getState(),data=api.defaults();
    const hist=recent([60,60],10);
    data.history=hist;
    const profile={label:"Barra",seat:"2",back:"vertical",notes:"<prueba>",weights:[60,65],photo:"foto-1"};
    data.settings.gear={[exercise.id+"|barra"]:profile};
    api.setState(data);
    const copy=api.storage.import(api.storage.export(data));
    assert.deepEqual(plain(copy),plain(data));
    assert.deepEqual(plain(G.parseWeights("12,5 10 15 10")),[10,12.5,15]);
    for(const text of ["0","-1","1.2.3","1,5,6","30 x 2","99999"])assert.equal(G.parseWeights(text),null);
    for(const change of [{weights:[60,60]},{photo:"../x"},{seat:1},{label:"Máquina"}]) {
      const invalid=structuredClone(data);
      Object.assign(invalid.settings.gear[exercise.id+"|barra"],change);
      assert.throws(()=>api.storage.validate(invalid),/equipo/);
    }
    assert.equal(G.profile({...exercise,variant:"Máquina 4"}),undefined);
    assert.match(G.panel(exercise,0),/&lt;prueba&gt;/);
    const pending=api.createSession(a).exercises[0];pending.variant="Barra";
    const plan=G.available(pending,rec(hist));
    assert.equal(plan.kind,"hold");assert.equal(plan.weight,60);
    assert.equal(G.available(exercise,rec(hist,{pain:"Articular"})).targets,undefined);
    profile.weights=[65,70];
    assert.equal(api.priorWeight(pending,0),null);
    assert.equal(api.suggestedWarmupWeight(pending,{targetLoadPercent:50}),null);
    assert.equal(G.available(pending,rec(hist)).targets,undefined);
    profile.weights=[60,65];
    assert.equal(api.priorWeight(pending,0),60);
    assert.equal(G.unusual(exercise,{weight:"60"},hist,today),"");
    assert.match(G.unusual(exercise,{weight:"61"},hist,today),/disponibles/);
    delete data.settings.gear;
    assert.match(G.unusual(exercise,{weight:"650"},hist,today),/60 kg/);
    assert.equal(G.unusual(exercise,{weight:"650",variant:"Máquina 4"},hist,today),"");
    api.setState(before);
  });
  check("Informe: cambio de prescripción no genera bajadas, ni una mejora de RIR equivale a estancamiento",()=>{
    const h=series([10,9],2,"Mancuernas");
    h.push(entry(c,1,today,60,8,"Mancuernas"));
    assert.equal(trend(h),undefined);
    const stable=series([9,9,9,9]);
    stable.at(-1).exercises[0].workingSets[2].actualRir="3";
    assert.equal(trend(stable),"margin");
    assert.equal(J.recovery([],[],today).text,"");
  });
  check("Personalización: modera solo con datos comparables y conserva exactamente la propuesta 6.3 si faltan",()=>{
    const hist=recent([60,60,60]),before=JSON.stringify(hist);
    const get=()=>I.coach(exercise,hist,config,null,today);
    assert.equal(get().base.kind,"reps");
    assert.equal(get().plan.kind,"hold");
    assert.deepEqual(plain(get().plan.personal.typical),[8,8,8]);
    assert.equal(JSON.stringify(hist),before);
    for (const change of [{actualRir:""},{variant:"Máquina 1"},{completed:false},{linked:true},{minReps:5}]) {
      const copy=structuredClone(hist);
      Object.assign(copy[0].exercises[0].workingSets[0],change);
      const r=I.coach(exercise,copy,config,null,today);
      assert.equal(r.plan.kind,"reps");assert.equal(r.plan.personal,null);
    }
    hist[0].finishedAt=hist[1].finishedAt;
    for (const t of hist[0].exercises[0].workingSets) t.completedAt=hist[0].finishedAt;
    assert.equal(get().plan.personal,null);
    assert.equal(I.coach(exercise,hist,config,{pain:"Articular"},today).plan.targets,undefined);
    assert.equal(I.coach(exercise,hist,config,null,I.plus(today,30)).plan.targets,undefined);
  });
  check("Dos intentos fallidos del mismo salto frenan una subida; otra carga o un logro no la frenan",()=>{
    const hist=recent([60,62.5,60,62.5,60,60],10);
    for (const i of [1,3]) hist[i].exercises[0].workingSets[2].actualRir="0";
    const get=()=>I.coach(exercise,hist,config,null,today);
    assert.equal(get().base.kind,"raise");assert.equal(get().plan.kind,"hold");
    assert.equal(get().plan.weight,60);assert.equal(get().plan.jump.met,0);
    assert.equal(I.coach(exercise,hist,{...config,upperIncrement:1},null,today).plan.weight,61);
    hist[3].exercises[0].workingSets[2].actualRir="2";
    assert.equal(get().plan.weight,62.5);
  });
  check("Simulación cronológica: solo información anterior; mismo peso y RIR, sin cambios al insertar datos futuros",()=>{
    const hist=recent([60,60,60,60,60]);
    const replay=h=>plain(I.replay(exercise,h,"2026-03-01",today));
    const trials=replay(hist);
    assert.equal(trials.length,4);assert.equal(trials[0].changed,false);
    assert.equal(trials[2].changed,true);assert.equal(trials[2].planMet,true);assert.equal(trials[2].baseMet,false);
    assert.deepEqual(replay([...hist].reverse().concat(entry(a,0,I.plus(today,1),90))),trials);
    hist.at(-1).exercises[0].workingSets[0].actualRir="0";
    assert.equal(replay(hist).at(-1).planMet,false);
    assert.deepEqual(replay(hist).slice(0,-1),trials.slice(0,-1));
  });
  check("En directo: caída propia, tiempos entre registros, fatiga en otros ejercicios y reversibilidad",()=>{
    const prev=api.getState();
    const hist=recent([60,60,60],10);
    for (const s of hist) {
      const ex=s.exercises[0];
      ex.workingSets[1].reps="9";ex.workingSets[2].reps="8";
      s.exercises[1]=entry(a,1,I.sessionDate(s),60,10,"Máquina 2").exercises[1];
    }
    const active=api.createSession(a), [first,other]=active.exercises;
    first.variant="Barra";other.variant="Máquina 2";
    const now=Date.parse(today+"T16:00:00Z");
    api.setState({...api.defaults(),activeSession:active,history:hist});
    const goal=ex=>api.progression(ex,now);
    const fill=(i,reps)=>Object.assign(first.workingSets[i],{completed:true,weight:"60",reps,actualRir:"2",completedAt:new Date(now-60000*(2-i)).toISOString()});
    fill(0,"9");assert.equal(goal(first).targets[1].reps,8);assert.equal(goal(other).kind,"raise");
    fill(1,"8");
    const saved=JSON.stringify(api.getState());
    assert.equal(goal(first).comparison.short,true);
    assert.equal(goal(first).targets[2].reps,6);assert.equal(goal(other).kind,"hold");
    assert.equal(goal(other).targets[0].weight,60);
    assert.equal(JSON.stringify(api.getState()),saved);
    first.workingSets[1].actualRir="";assert.equal(goal(other).kind,"raise");
    fill(1,"8");first.status="skipped";assert.equal(goal(other).kind,"raise");
    first.status="active";first.workingSets[1].completed=false;assert.equal(goal(other).kind,"raise");
    fill(1,"10");assert.equal(goal(first).comparison.low,false);
    first.workingSets[1].variant="Máquina 2";assert.equal(goal(first).targets,undefined);
    api.setState(prev);
  });
  const planWeek=(indexes,extra={})=>I.week({today,next:a.id,history:[],plans:[],intro:false,optional:false,
    now:Date.parse(today+"T14:00:00Z"),slots:Object.fromEntries(indexes.map(i=>[I.plus(today,i),60])),...extra}).added;
  const ids=list=>Array.from(list,p=>p.dayId);
  check("Siete días: A/B/C sin reset, D opcional fuera de introducción, plazas limitadas y planes fijos",()=>{
    const slots=[0,2,4,6],training=planWeek(slots);
    assert.deepEqual(ids(training),[a.id,b.id,c.id]);
    assert.deepEqual(ids(planWeek(slots,{optional:true})),[a.id,b.id,c.id,d.id]);
    assert.deepEqual(ids(planWeek(slots,{optional:true,intro:true})),[a.id,b.id,c.id]);
    assert.deepEqual(ids(planWeek([1,3],{next:b.id})),[b.id,c.id]);
    assert.deepEqual(ids(planWeek([0,1],{next:b.id})),[b.id]);
    assert.deepEqual(ids(planWeek([0,1],{next:d.id})),[a.id,b.id]);
    const fixed=[{id:"a",dayId:a.id,date:today},{id:"r",dayId:"rest",date:I.plus(today,2)}];
    const raw=JSON.stringify(fixed);
    assert.deepEqual(ids(planWeek(slots,{plans:fixed})),[b.id,c.id]);
    assert.deepEqual(ids(planWeek([0],{plans:[{id:"c",dayId:c.id,date:I.plus(today,1)}]})),[]);
    assert.equal(JSON.stringify(fixed),raw);
  });
  check("El plan revisa tiempo, fatiga, solapamiento real de una parcial, y descarta ejercicios omitidos",()=>{
    const yesterday=I.plus(today,-1),leg=entry(b,0,yesterday),upper=entry(d,0,yesterday);
    assert.deepEqual(ids(planWeek([0],{history:[leg],next:c.id})),[]);
    assert.deepEqual(ids(planWeek([0],{history:[upper]})),[]);
    leg.exercises[0].status="skipped";
    assert.deepEqual(ids(planWeek([0],{history:[leg],next:c.id})),[c.id]);
    assert.deepEqual(ids(planWeek([0],{well:{fatigue:"Alta"}})),[]);
    assert.deepEqual(ids(planWeek([],{slots:{[today]:45}})),[]);
    const full=entry(a,0,I.plus(today,-7));
    for (const ex of full.exercises) for (const t of ex.workingSets) t.completed=true;
    full.pausedMs=20*60000;
    const fit=planWeek([],{history:[full],slots:{[today]:45}});
    assert.equal(fit[0].minutes,40);
    assert.equal(planWeek([0],{history:[entry(a,0,today)]}).length,0);
  });
  check("Press plano: A y C solo ofrecen máquina y mancuernas, conservan historial antiguo de barra y sus demás presses",()=>{
    const old=api.getState();
    const hist=[entry(a,2,"2026-04-02",90,12,"Barra"),entry(c,1,"2026-04-01",90,12,"Barra libre"),
      entry(a,2,"2026-03-26",40,12,"Máquina 4"),entry(c,1,"2026-03-24",25,12,"Mancuernas"),
      entry(a,0,"2026-03-20",60,10,"Barra")];
    api.setState({...api.defaults(),history:hist});
    const snapshot=JSON.stringify(hist);
    for (const [day,index] of [[a,2],[c,1]]) {
      const session=api.createSession(day), ex=session.exercises[index];
      api.getState().activeSession=session;
      assert.deepEqual(plain(api.recentEquipment(ex.id)),["Máquina 4","Mancuernas"]);
      const html=api.renderExercise(ex,index,day);
      assert.match(html,/data-equipment="Máquina"/);
      assert.match(html,/data-equipment="Mancuernas"/);
      assert.doesNotMatch(html,/data-equipment="Barra|<option value="Barra/);
      assert.doesNotMatch(html,/90 kg/);
      assert.equal(ex.variant,"");assert.equal(ex.workingSets[0].weight,"");
      ex.variant="Máquina 4";
      assert.match(api.renderExercise(ex,index,day),/40 kg × 12/);
      assert.doesNotMatch(api.renderExercise(ex,index,day),/90 kg × 12/);
    }
    assert.deepEqual(plain(api.recentEquipment(a.exercises[0].id)),["Barra"]);
    assert.equal(I.exposures(api.referenceHistory("3p1-plano"),"3p1-plano","Barra").length,1);
    assert.equal(JSON.stringify(hist),snapshot);
    api.setState(old);
  });
  check("Reconoce automáticamente los pesos legacy, distintas prescripciones y RIR sin alterar el original",()=>{
    const savedState=api.getState();
    const push=api.workoutProgram.days[0];
    const hist=[entry(push,0,"2026-03-26"),entry(push,0,"2026-04-02")];
    const data={...api.defaults(),history:hist};
    api.setState(data);
    const original=JSON.stringify(data);
    const plan=()=>rec(api.referenceHistory(exercise.id));
    assert.equal(plan().kind,"hold");
    assert.deepEqual(plain(plan().targets),Array(3).fill({weight:60,reps:6}));
    assert.deepEqual(plain(api.recentEquipment(exercise.id)),["Barra"]);
    assert.equal(api.linkOptions().length,0);
    assert.equal(JSON.stringify(data),original);
    // Crédito de progresión solo si las prescripciones realmente coincidían.
    for (const s of hist) s.exercises[0].workingSets.forEach(t=>t.targetRir="2");
    assert.equal(plan().kind,"raise");assert.equal(plan().weight,62.5);
    hist[1].exercises[0].workingSets[0].actualRir="";
    assert.equal(plan().kind,"hold");
    assert.equal(rec(api.referenceHistory(exercise.id),{pain:"Articular"}).targets,undefined);
    hist[1].exercises[0].workingSets[0].actualRir="0";
    assert.equal(plan().targets,undefined);
    assert.equal(rec(api.referenceHistory(exercise.id),{fatigue:"Alta"}).targets,undefined);
    // Un último registro no comparable, aun a otro peso, no borra el aviso de esfuerzo actual.
    const native=entry(a,0,"2026-03-30",65,6,"Barra","0");
    const newer=entry(push,0,"2026-04-04",60,10);
    data.history=[native,newer];
    assert.equal(plan().targets,undefined);
    api.setState(savedState);
  });
  check("Grupos sin equipo: todos los kilos visibles, confirma varias sesiones una sola vez, respetando vínculos previos",()=>{
    const old=api.getState(), data=api.defaults(), push=api.workoutProgram.days[0];
    data.history=[entry(push,0,"2026-04-01",50,10,"",""),entry(push,0,"2026-04-02",55,10,"",""),entry(push,0,"2026-04-03",60,10,"","")];
    api.setState(data);
    const before=JSON.stringify(data.history);
    const options=api.linkOptions();assert.equal(options.length,1);assert.equal(options[0].items.length,3);
    assert.equal(api.uncertainReferences(exercise.id)[0].sets[0],"60 kg × 10");
    assert.equal(rec(api.referenceHistory(exercise.id)).kind,"none");
    const one={...options[0].items[0].link,label:"Máquina 10"};
    data.settings.loadLinks=[one];
    const newLinks=api.groupLinks(api.linkOptions()[0],"Barra",false);
    assert.equal(newLinks.length,3);assert.equal(newLinks[0].label,"Máquina 10");
    data.settings.loadLinks=newLinks;
    assert.equal(I.exposures(api.referenceHistory(exercise.id),exercise.id,"Máquina 10").length,1);
    assert.equal(I.exposures(api.referenceHistory(exercise.id),exercise.id,"Barra").length,2);
    assert.equal(rec(api.referenceHistory(exercise.id)).kind,"hold");
    const remaining=api.groupLinks(api.linkOptions()[0],"Barra",true);
    assert.deepEqual(plain(remaining),[plain(one)]);
    assert.equal(JSON.stringify(data.history),before);
    assert.equal(JSON.stringify(api.storage.import(api.storage.export(data)).history),before);
    api.setState(old);
  });
  check("No atribuir hack, dominadas, curl sentado, rumano ni máquinas genéricas a otra variante",()=>{
    const old=api.getState(), legacy=api.workoutProgram.days;
    const incompatible=[
      [entry(legacy[2],0,"2026-04-01",100,8,"Hack squat"),b.exercises[0],"Barra libre"],
      [entry(legacy[1],0,"2026-04-01",50,8,"Dominadas"),a.exercises[1],"Máquina 2"],
      [entry(legacy[2],3,"2026-04-01",50,12,"Curl sentado máquina 1"),b.exercises[1],"Curl tumbado máquina 1"],
      [entry(legacy[4],0,"2026-04-01",100,8,"Barra"),c.exercises[0],"Barra desde el suelo"],
      [entry(legacy[0],0,"2026-04-01",90,10,"Máquina"),a.exercises[0],"Máquina 1"]
    ];
    for (const [s,target,v] of incompatible) {
      api.setState({...api.defaults(),history:[s]});
      const pr=I.suggest({...target,variant:v},api.referenceHistory(target.id),config,{},today);
      assert.equal(pr.kind,"none");
      if(s.exercises[0].id!=="peso-muerto-rumano")assert.ok(api.uncertainReferences(target.id).length>0);
    }
    api.setState(old);
  });
  check("Identifica equipo habitual por días, muestra el fijo inferido sin permitir subida y respeta máquinas separadas",()=>{
    const old=api.getState();
    const hist=[entry(a,0,"2026-04-03",80,10,"Máquina 77"),entry(a,0,"2026-04-01",45,10,"Máquina 2"),
      entry(a,0,"2026-03-29",45,10,"Máquina 2"),entry(b,0,"2026-04-02",100,8,"","3"),
      entry(b,0,"2026-03-26",100,8,"","3")];
    api.setState({...api.defaults(),history:hist});
    assert.deepEqual(plain(api.recentEquipment(exercise.id)),["Máquina 2","Máquina 77"]);
    const squat={...hist[3].exercises[0],variant:"Barra libre"};
    const p=I.suggest(squat,api.referenceHistory(squat.id),config,{},today);
    assert.equal(p.kind,"hold");assert.equal(p.weight,100);
    assert.equal(I.exposures(api.referenceHistory(exercise.id),exercise.id,"Máquina 77").length,1);
    api.setState(old);
  });
  check("Ni vínculos completos ni mezclas vinculadas permiten +kg o +reps; se conserva la referencia",()=>{
    const old=api.getState(), data=api.defaults();
    data.history=structuredClone(base);
    data.settings.loadLinks=data.history.map(s=>{
      const e=s.exercises[0];e.variant="";e.workingSets.forEach(t=>t.variant="");
      return {session:s.id,source:e.id,equipment:"",target:e.id,label:"Barra"};
    });
    api.setState(data);
    const query=()=>rec(api.referenceHistory());
    assert.equal(query().kind,"hold");assert.equal(query().targets[0].weight,60);
    data.history[1]=base[1];
    assert.equal(query().kind,"hold");
    data.history[1]=entry(a,0,"2026-04-02",60,8);
    assert.equal(query().kind,"hold");assert.equal(query().targets[0].reps,8);
    api.setState(old);
  });
  check("C intermedia parcial, incompleta, omitida con datos, distinta o exigente frena A sin perder su referencia",()=>{
    for (const edit of [e=>e.workingSets[0].completed=false,e=>e.workingSets[0].reps="",
      e=>e.status="skipped",e=>e.workingSets[0].weight="50",e=>e.workingSets[0].actualRir="0"]) {
      const other=entry(c,1,"2026-03-29",60,12);
      edit(other.exercises[1]);
      const hist=[entry(a,2,"2026-03-22",60,12),other,entry(a,2,"2026-04-02",60,12)];
      const goal=I.suggest(hist[0].exercises[2],hist,config,{},today);
      assert.equal(goal.kind,"hold");assert.equal(goal.targets[0].weight,60);assert.ok(goal.summary);
    }
  });
  check("Referencia vinculada reversible, RIR ausente, papelera, enlaces huérfanos y copia sin mutaciones",()=>{
    const old=api.getState(), data=api.defaults(), session=entry(a,0,"2026-03-31",42,8,"",""), ex=session.exercises[0];
    ex.id="press-inclinado";
    data.history=[session];
    const original=JSON.stringify(session);
    data.settings.loadLinks=[{source:ex.id,session:session.id,equipment:"",target:exercise.id,label:"Barra"}];
    api.setState(data);
    assert.equal(rec(api.referenceHistory()).targets[0].weight,42);
    assert.equal(rec(api.referenceHistory()).kind,"hold");
    assert.equal(I.exposures(api.referenceHistory(),exercise.id,"Máquina 7").length,0);
    assert.equal(JSON.stringify(session),original);
    data.history=[];data.settings.recycle=[session];assert.equal(api.storage.validate(data).settings.recycle.length,1);
    assert.equal(api.referenceHistory().length,0);
    data.settings.recycle=[];assert.equal(api.storage.import(api.storage.export(data)).history.length,0);
    data.history=[session];data.settings.loadLinks=[];
    assert.equal(rec(api.referenceHistory()).targets,undefined);
    api.setState(old);
  });
  check("Tendencias por días, descarga con fatiga, informe y récord semanal",()=>{
    const sessions=Array.from({length:9},(_,i)=>entry(a,0,"2026-03-"+(20+i),60,10));
    const t=rec(sessions).trend;
    assert.equal(t.n,8);assert.equal(t.status,"Estable");assert.equal(t.confidence,"alta");
    sessions.at(-2).exercises[0].workingSets[0].reps="9";
    sessions.at(-1).exercises[0].workingSets[0].reps="8";
    assert.match(rec(sessions,{fatigue:"Alta"}).text,/descarga/);
    sessions.push(entry(a,0,"2026-04-04",62.5,8));
    const report=api.weeklyReport(sessions,[],"2026-03-30",today);
    assert.equal(report.sessions,1);assert.equal(report.sets,3);
    assert.match(report.highlights[0],/Récord/);
  });
  check("Press plano: tres A a 60×12, C intermedia no suplanta A, protección 48 h y RIR",()=>{
    const savedState=api.getState();
    const hist=["2026-03-19","2026-03-23","2026-03-27"].map(date=>entry(a,2,date,60,12));
    const other=entry(c,1,"2026-04-01",60,12);
    api.setState({...api.defaults(),history:[other,...hist]});
    const query=date=>api.progression(hist[0].exercises[2],Date.parse(date+"T10:00:00Z"));
    const next=query(today);
    assert.equal(next.kind,"raise");assert.equal(next.trend.n,3);
    assert.deepEqual(plain(next.targets),Array(2).fill({weight:62.5,reps:8}));
    assert.equal(query("2026-04-02").kind,"hold");
    assert.deepEqual(plain(query("2026-04-02").targets),Array(2).fill({weight:60,reps:8}));
    other.exercises[1].workingSets[0].actualRir="";
    assert.equal(query(today).targets,undefined);
    api.setState(savedState);
  });
  check("Madrid: medianoche, DST de marzo/octubre, lunes ISO, febrero bisiesto y cambio de año",()=>{
    assert.equal(I.dateKey("2026-03-29T22:01:00Z"),"2026-03-30");
    assert.equal(I.dateKey("2026-10-25T22:30:00Z"),"2026-10-25");
    assert.equal(I.dateKey("2026-10-25T23:30:00Z"),"2026-10-26");
    assert.equal(I.days("2026-03-28","2026-03-30"),2);
    assert.equal(I.monday("2026-01-01"),"2025-12-29");
    assert.equal(I.month("2025-12-31",1),"2026-01-01");
    assert.equal(I.plus("2024-02-28",1),"2024-02-29");
    assert.equal(I.validDay("2026-02-29"),false);
  });
  const plans=[{id:"qa-a",date:"2026-04-06",dayId:a.id},{id:"qa-b",date:"2026-04-08",dayId:b.id},{id:"qa-c",date:"2026-04-10",dayId:c.id}];
  check("Previsión A/B/C/D opcional: ignora planes vencidos o realizados, sin mover el ciclo",()=>{
    assert.deepEqual(plain(I.forecast(a.id,plans,[],"2026-04-09",today)),[c.id]);
    assert.deepEqual(plain(I.forecast(a.id,plans,[],"2026-04-12",today)),[a.id,d.id]);
    assert.deepEqual(plain(I.forecast(b.id,plans,[],"2026-04-15","2026-04-14")),[b.id]);
    const past=entry(a,0,plans[0].date);
    assert.deepEqual(plain(I.forecast(b.id,plans,[past],"2026-04-07",today)),[b.id]);
  });
  check("Avisos entre planes y efectivas B/C, D/A; descanso sin exposición",()=>{
    const near={id:"check",date:"2026-04-09",dayId:c.id};
    assert.match(I.conflicts(near,plans,[]).join(" "),/plan B/);
    assert.match(I.conflicts(near,[],[entry(b,0,"2026-04-08")]).join(" "),/Pierna/);
    assert.equal(I.conflicts(near,[],[entry(b,5,"2026-04-08")]).length,0);
    assert.match(I.conflicts({...near,dayId:a.id},[{id:"d",dayId:d.id,date:near.date}],[]).join(" "),/plan D/);
  });
  check("ICS: días completos sin desplazamiento UTC, identificador estable, fin exclusivo y sin datos privados",()=>{
    const text=I.ics([...plans,{id:"r",date:today,dayId:"rest"}],new Date("2026-04-05T09:00:00Z"));
    assert.equal(text.match(/BEGIN:VEVENT/g).length,3);
    assert.match(text,/UID:qa-a@entreno.local\r\n/);assert.match(text,/DTSTART;VALUE=DATE:20260406\r\nDTEND;VALUE=DATE:20260407/);
    assert.doesNotMatch(text,/fatigue|OBSERVACIONES|Europe\/Madrid/);
    const long=I.ics([{...plans[0],id:"a".repeat(90)}]);
    assert.ok(long.split("\r\n").every(line=>Buffer.byteLength(line)<=75));
  });
  check("Dos exposiciones con RIR, mismo equipo y carga → subida editable, sin mutar ninguna serie",()=>{
    const before=JSON.stringify(base);
    assert.equal(rec().weight,62.5);assert.equal(rec().kind,"raise");assert.equal(rec().ago,3);
    assert.equal(rec(base,{}, {...config,variantSteps:{[exercise.id+"|barra"]:1}}).weight,61);
    assert.equal(JSON.stringify(base),before);
    assert.equal(rec([base[1]]).kind,"hold");
  });
  check("No se mezclan variantes, máquinas genéricas, ejercicios con igual nombre ni series de una exposición mixta",()=>{
    for(const v of ["","Máquina","Polea","Máquina 7"]) assert.equal(I.suggest({...exercise,variant:v},base,config,{},today).kind,"none");
    assert.equal(I.exposures(base,"id-distinto","Barra").length,0);
    const mixed=structuredClone(base);
    mixed[1].exercises[0].workingSets[0].variant="Máquina 2";
    assert.equal(rec(mixed).weight,undefined);
    assert.equal(I.exposures(mixed,exercise.id,"Máquina 2")[0].rows.length,1);
  });
  check("RIR ausente, parcial, carga heterogénea, pausa larga o técnica no confirmada no justifican una subida automática",()=>{
    const history=structuredClone(base);
    history[1].exercises[0].workingSets[0].actualRir="";
    assert.equal(rec(history).kind,"hold");
    history[1].exercises[0].workingSets[0].completed=false;
    assert.equal(rec(history).weight,undefined);
    history[1].exercises[0].workingSets[1].weight="50";
    assert.equal(rec(history).kind,"hold");
    assert.match(I.suggest(exercise,base,config,{},"2026-06-01").text,/3 semanas/);
    assert.match(rec().text,/técnica/);
    const incomplete=entry(a,0,"2026-04-04");
    incomplete.exercises[0].workingSets.forEach(set=>set.reps="");
    assert.equal(rec([...base,incomplete]).kind,"none");
  });
  check("Fatiga + bajada, precaución articular y percepción izquierda; ninguna señal inventada",()=>{
    const history=structuredClone(base);
    history[1].exercises[0].workingSets[1].reps="8";
    assert.match(rec(history,{fatigue:"Alta"}).text,/bajado.*no subir/);
    assert.equal(rec(base,{pain:"Articular"}).weight,undefined);
    assert.equal(rec(base,{left:"Fatiga alta"}).kind,"raise");
    const leg=entry(b,0,"2026-04-03",100,8,"Barra libre","3");
    assert.match(I.suggest(leg.exercises[0],[leg],config,{left:"Fatiga alta"},today).text,/no subir/);
    assert.match(rec(history).text,/bajaron/);
  });
  check("Salto por equipamiento y ejercicio, límite del 5 %, prioridad a repeticiones y estancamiento",()=>{
    const curl1=entry(a,5,"2026-03-26",30,12,"Banco 2","2"), curl2=entry(a,5,"2026-04-02",30,12,"Banco 2","2");
    assert.equal(I.suggest(curl2.exercises[5],[curl1,curl2],config,{},today).weight,31);
    assert.match(rec(base,{}, {...config,variantSteps:{[exercise.id+"|barra"]:5}}).text,/5 %/);
    const hist=structuredClone(base);for(const s of hist) s.exercises[0].workingSets[0].reps="8";
    assert.match(rec(hist).text,/estable.*9 reps/);
  });
  check("Objetivos por serie: +1 total dentro del rango, una referencia por cada carga, sin redondear microdiscos",()=>{
    const hist=structuredClone(base);
    for (const s of hist) s.exercises[0].workingSets[1].reps="8";
    const next=rec(hist);
    assert.equal(next.kind,"reps");
    assert.deepEqual(plain(next.targets.map(t=>t.reps)),[10,9,10]);
    hist[1].exercises[0].workingSets[1].weight="57.5";
    assert.deepEqual(plain(rec(hist).targets.map(t=>t.weight)),[60,57.5,60]);
    assert.equal(rec(hist).kind,"hold");
    const micro=rec(base,{}, {...config,variantSteps:{[exercise.id+"|barra"]:1.25}});
    assert.equal(micro.weight,61.25);
    assert.deepEqual(plain(micro.targets),Array(3).fill({weight:61.25,reps:6}));
  });
  check("Dos esfuerzos excesivos sugieren bajar solo un salto disponible y nunca más del 5 %",()=>{
    const hist=structuredClone(base);
    for (const s of hist) s.exercises[0].workingSets[1].actualRir="0";
    const next=rec(hist);
    assert.equal(next.kind,"reduce");assert.equal(next.weight,57.5);
    assert.equal(rec(hist,{}, {...config,variantSteps:{[exercise.id+"|barra"]:5}}).targets,undefined);
    assert.equal(rec(hist,{pain:"Articular"}).targets,undefined);
    hist[1].exercises[0].workingSets[1].actualRir="";
    assert.equal(rec(hist).kind,"hold");
    assert.equal(rec(hist).targets[0].weight,60);
  });
  check("D → A: el trabajo coincidente reciente frena la subida, no el inicio; unilateral usa el lado limitante",()=>{
    const savedState=api.getState();
    const lastD=entry(d,0,"2026-04-04",30,12,"Mancuernas"), copy=structuredClone(exercise);
    api.setState({...api.defaults(),history:[lastD,...base]});
    assert.match(api.progression(copy,Date.parse("2026-04-05T10:00:00Z")).text,/48 h/);
    assert.equal(api.progression(copy,Date.parse("2026-04-06T10:00:00Z")).kind,"raise");
    const leg=entry(c,2,"2026-04-02",40,12,"Mancuernas","3");
    const bulgarian=leg.exercises[2];
    bulgarian.workingSets.forEach(set=>set.repsRight="9");
    const goals=I.suggest(bulgarian,[leg],config,{},today);
    assert.deepEqual(plain(goals.targets.map(t=>t.reps)),[10,9]);
    assert.equal(I.suggest(bulgarian,[leg],config,{left:"Fatiga alta"},today).targets,undefined);
    api.setState(savedState);
  });
  check("Sesión activa: reajusta tras una serie difícil. Ni un borrador, ni una aproximación ni otra máquina cambian la propuesta",()=>{
    const savedState=api.getState();
    const s=api.createSession(a), ex=s.exercises[0], set=ex.workingSets[0];
    const now=Date.parse(today+"T16:00:00Z");
    ex.variant="Barra";
    api.setState({...api.defaults(),activeSession:s,history:base});
    const get=()=>api.progression(ex,now);
    Object.assign(ex.warmupSets[0],{weight:"12",reps:"2",completed:true});
    Object.assign(set,{weight:"62.5",reps:"5",actualRir:"0",variant:"Barra",completedAt:new Date(now).toISOString()});
    assert.equal(get().kind,"raise");
    set.completed=true;
    const before=JSON.stringify(api.getState());
    assert.equal(get().kind,"reduce");
    assert.deepEqual(plain(get().targets[1]),{weight:60,reps:6});
    assert.equal(JSON.stringify(api.getState()),before);
    set.weight="85";
    assert.equal(get().targets,undefined); // No saltar de 85 a 62,5 con un incremento de 2,5.
    set.weight="62.5";
    set.variant="Máquina 10";
    assert.equal(get().targets,undefined); // Tampoco se hereda una subida de barra a mitad de ejercicio.
    set.variant="Barra";
    ex.variant="Máquina 33";assert.equal(get().targets,undefined);
    ex.variant="Barra";api.getState().history=[];
    set.actualRir="2";set.reps="7";set.weight="55";
    assert.equal(get().kind,"live");assert.equal(get().targets[1].weight,55);
    api.getState().wellness=[{date:today,pain:"Articular"}];
    assert.equal(get().targets,undefined);
    api.setState(savedState);
  });
  check("Métricas: Epley solo cuando procede, kilos×reps bilaterales y por pierna, faltantes nunca son cero",()=>{
    const set=exercise.workingSets[0];
    assert.equal(I.row(set,exercise).volume,600);
    assert.equal(I.row(set,exercise).estimate,80);
    assert.equal(I.row({...set,variant:"Máquina 34"},exercise).estimate,null);
    assert.equal(I.row({...set,actualRir:""},exercise).estimate,null);
    assert.equal(I.row({...set,weight:""},exercise),null);
    const leg={id:"3p1-bulgara"};assert.equal(I.row(set,leg),null);
    const uni=I.row({...set,reps:"8",repsRight:"10",weight:"20"},leg);
    assert.equal(uni.volume,360);assert.equal(uni.reps,8);assert.equal(uni.estimate,null);
    assert.equal(I.best([uni,I.row(set,exercise)]).weight,60);
  });
  check("Frecuencia, grupos, duración y cumplimiento se basan en hechos; nada pendiente, futuro u omitido cuenta",()=>{
    const partial=entry(a,0,"2026-04-02"), full=entry(b,0,"2026-04-03"), empty=entry(c,0,"2026-04-04");
    empty.exercises[0].status="skipped"; partial.pausedMs=20*60000;
    for (const ex of full.exercises) for (const set of ex.workingSets) set.completed=true;
    const past=[partial,full,empty], schedule=past.map((s,i)=>({id:"p"+i,date:I.sessionDate(s),dayId:s.dayId}));
    const snapshot=JSON.stringify(past);
    const stats=I.aggregate(past,[...schedule,...plans,{id:"rest",date:"2026-04-01",dayId:"rest"}],"2026-04-01",today,today);
    assert.equal(stats.sessions,2);assert.equal(stats.partial,1);assert.equal(stats.sets,15);
    assert.deepEqual(plain(stats.minutes),[40,60]);assert.equal(stats.due,3);assert.equal(stats.met,1);
    assert.equal(stats.weeks.get("2026-03-30"),2);assert.equal(stats.months.get("2026-04"),2);
    assert.equal(stats.muscles.get("pectorales"),3);assert.equal([...stats.muscles.values()].reduce((a,b)=>a+b),15);
    assert.equal(JSON.stringify(past),snapshot);
  });
  check("V4→V5: historial y sesión pausada idénticos; copia literal previa independiente y exportación V5 reversible",()=>{
    const old={schemaVersion:4,settings:config,activeSession:{...entry(b,0,today),finishedAt:null,pausedAt:Date.now()},history:base};
    const raw=JSON.stringify(old,null,1);saved.set("entreno.data",raw);
    const before=new Map([...saved].filter(([key])=>key.startsWith("entreno.backup.")));
    const loaded=api.storage.load();assert.deepEqual(plain(loaded.history),plain(old.history));assert.deepEqual(plain(loaded.activeSession),plain(old.activeSession));
    assert.deepEqual(plain(loaded.plans),[]);assert.deepEqual(plain(loaded.wellness),[]);
    assert.equal(saved.get("entreno.data"),raw);assert.equal(api.storage.save(loaded),true);
    assert.ok([...saved].some(([k,v])=>k.startsWith("entreno.backup.before-adaptive")&&v===raw));
    for(const [key,value] of before) assert.equal(saved.get(key),value);
    loaded.plans=plans;loaded.wellness=[{date:today,pain:"Muscular",note:"observación local"}];
    assert.deepEqual(plain(api.storage.import(api.storage.export(loaded))),plain(loaded));
    assert.throws(()=>api.storage.validate({...loaded,plans:[...plans,plans[0]]}),/duplicada/);
    assert.throws(()=>api.storage.validate({...loaded,wellness:[{date:today,pain:"?"}]}),/inválido/);
    assert.throws(()=>api.storage.validate({...loaded,plans:null}),/agenda/);
  });
}
