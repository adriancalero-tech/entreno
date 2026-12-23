// Pruebas de interfaz en perfiles efímeros. Requiere playwright-core y un navegador instalado.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const entry = process.env.PLAYWRIGHT_ENTRY;
const { chromium } = await import(entry ? pathToFileURL(entry).href : "playwright-core");
const files = new Map([["/", ["index.html","text/html"]], ["/app.js", ["app.js","text/javascript"]], ["/styles.css", ["styles.css","text/css"]]]);
files.set("/index.html",files.get("/"));
for (const file of ["insights.js","journal.js","debrief.js","mentor.js","readiness.js","direction.js","trainer.js","adaptive.js","review.js","interview.js","forecast.js","personal.js","companion.js","roadmap.js","lab.js","follow.js","monthly.js","patterns.js","strategy.js","weekplan.js","audit.js","dialog.js","live.js","equipment.js","views.js","progress.js","album.js","sw.js"]) files.set("/"+file,[file,"text/javascript"]);
files.set("/manifest.webmanifest",["manifest.webmanifest","application/manifest+json"]);
for (const icon of ["icon-192","icon-512","maskable-192","maskable-512","apple-touch-icon"]) files.set(`/icons/${icon}.png`,[`icons/${icon}.png`,"image/png"]);
let revision="9.8", previousRelease=false;
const server = createServer(async (req, res) => {
  if(req.url==="/probe"){res.writeHead(200,{"Content-Type":"text/html"});res.end("probe");return;}
  const file = req.url.startsWith("/entreno/") && files.get(req.url.split("?")[0].slice(8));
  if (!file) { res.writeHead(req.url === "/favicon.ico" ? 204 : 404); res.end(); return; }
  try {
    let bytes = previousRelease && !["manifest.webmanifest"].includes(file[0]) && !file[0].startsWith("icons/")
      ?execFileSync("git",["show","8043ae4:"+file[0]],{maxBuffer:2_000_000})
      :await readFile(new URL(file[0], import.meta.url));
    if(revision!=="9.8" && ["index.html","sw.js"].includes(file[0]))bytes=bytes.toString().replaceAll("9.8",revision);
    res.writeHead(200, {"Content-Type":file[1]+"; charset=utf-8"}); res.end(bytes);
  } catch { res.writeHead(500); res.end(); }
});
await new Promise((resolve,reject) => server.once("error",reject).listen(0,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:" + server.address().port+"/entreno/";

async function scenario(browser, width, height) {
  const mobile = width < 600;
  const context = await browser.newContext({viewport:{width,height}, isMobile:mobile, hasTouch:mobile, deviceScaleFactor:mobile ? 3 : 1});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => { if (["error","warning"].includes(msg.type())) errors.push(msg.text()); });
    // Observa Web Audio real; el vibrador físico no es medible en emulación.
    await page.addInitScript(() => {
      window.signals = {tones:0, vibrations:0};
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        window.signals.tones++;
        return start.apply(this,args);
      };
      Object.defineProperty(navigator,"vibrate",{value:()=>{window.signals.vibrations++;return true;}});
    });
    await page.goto(origin);
    const state = () => page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const press = async label => {
      const control = page.getByRole("button",{name:label,exact:true});
      if (mobile) await control.tap(); else await control.click();
    };
    const noOverflow = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await noOverflow();
    await press("Ajustes");
    await page.locator('[data-setting="sound"]').check();
    await press("Entreno");
    await press("VER ENTRENAMIENTO A");
    await press("COMENZAR ENTRENAMIENTO");
    const ex = page.locator(".exercise-card").first();
    await ex.locator(".exercise-options > summary").click();
    await ex.locator('[data-option="variant"]').fill("Máquina QA");
    await press("APLICAR A ESTA SESIÓN");
    const warmup = ex.locator(".warmup-set").first();
    await warmup.locator('[data-field="weight"]').fill("20");
    await warmup.locator('[data-field="reps"]').fill("8");
    await warmup.locator('[data-action="toggle-warmup"]').click();
    assert.equal((await state()).activeSession.timer.kind,"warmup");
    const id = (await state()).activeSession.id;
    await noOverflow();
    await press("PAUSAR ENTRENAMIENTO");
    const paused = (await state()).activeSession;
    await page.reload();
    assert.equal((await state()).activeSession.timer.remainingMs,paused.timer.remainingMs);
    await press("REANUDAR SESIÓN");
    assert.equal((await state()).activeSession.id,id);
    assert.equal((await state()).activeSession.timer.status,"running");
    await press("PAUSAR");
    await press("REANUDAR");
    await press("OMITIR");
    await ex.locator(".exercise-options > summary").click();
    await ex.locator('[data-option="restSeconds"]').fill("2");
    await press("APLICAR A ESTA SESIÓN");
    const working = ex.locator(".set-card").first();
    await working.locator('[data-field="weight"]').fill("42.5");
    await working.locator('[data-field="reps"]').fill("9");
    await working.locator('[data-action="set-rir"][data-value="2"]').click();
    await working.locator('[data-action="toggle-set"]').click();
    await press("Historial");
    await page.waitForFunction(()=>window.signals.tones === 3 && window.signals.vibrations === 1);
    assert.equal((await state()).activeSession.timer.status,"finished");
    await press("Entreno"); await press("REANUDAR SESIÓN"); await press("OMITIR");
    await press("FINALIZAR ENTRENAMIENTO"); await press("GUARDAR PARCIAL");
    assert.ok(await page.getByRole("button",{name:"VER ENTRENAMIENTO B"}).isVisible());
    await press("Historial");
    await page.locator(".history-item > summary").click();
    assert.ok(await page.getByText(/PARCIAL ·/).isVisible());
    assert.match(await page.locator(".history-exercise").first().innerText(),/42.5 kg × 9.*Máquina QA.*real 2/);
    await press("Ajustes");
    const download = page.waitForEvent("download");
    await press("EXPORTAR DATOS");
    const bytes = await readFile(await (await download).path());
    const exported = JSON.parse(bytes);
    assert.deepEqual(exported,await state());
    await page.locator("#import-input").setInputFiles({name:"copia.json",mimeType:"application/json",buffer:bytes});
    await press("IMPORTAR");
    assert.deepEqual(await state(),exported);
    await press("Entreno"); await press("VER ENTRENAMIENTO B");
    await page.locator('[data-setting="thirdSquatSet"]').check();
    await press("COMENZAR ENTRENAMIENTO");
    assert.equal((await state()).activeSession.exercises[0].workingSets.length,3);
    await press("CANCELAR ENTRENAMIENTO");
    await page.locator("#modal").getByRole("button",{name:"CANCELAR ENTRENAMIENTO"}).click();
    await page.getByRole("button",{name:"VER ENTRENAMIENTO B"}).waitFor();
    assert.equal((await state()).history.length,1);
    assert.equal((await state()).activeSession,null);
    // A real registrada arriba. Completar el recorrido sin sembrar el historial a mano.
    for (const letter of ["B","C"]) {
      await press("VER ENTRENAMIENTO "+letter);
      await press("COMENZAR ENTRENAMIENTO");
      await press("FINALIZAR ENTRENAMIENTO"); await press("GUARDAR PARCIAL");
    }
    await press("OMITIR D Y PASAR A A");
    await page.reload();
    const historyBefore=(await state()).history;
    await press("VER ENTRENAMIENTO A");
    await press("COMENZAR ENTRENAMIENTO");
    const reference=ex.locator(".last-session");
    assert.ok(await reference.isVisible());
    assert.match(await reference.innerText(),/42\.5 kg × 9.*Máquina QA/);
    assert.equal(await working.locator('[data-field="weight"]').inputValue(),"");
    assert.equal(await ex.locator('[data-action="accept-load"]').count(),0);
    await noOverflow();
    await ex.locator(".exercise-options > summary").click();
    await ex.locator('[data-option="variant"]').fill("Máquina diferente");
    await press("APLICAR A ESTA SESIÓN");
    assert.doesNotMatch(await reference.innerText(),/42\.5 kg/);
    assert.deepEqual((await state()).history,historyBefore);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}

async function planningScenario(browser, width, height) {
  const mobile = width < 600;
  const context = await browser.newContext({viewport:{width,height}, isMobile:mobile, hasTouch:mobile, timezoneId:"Europe/Madrid"});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (["warning","error"].includes(m.type())) errors.push(m.text()); });
    const press = async name => {
      const button = page.getByRole("button",{name,exact:true});
      if (mobile) await button.tap(); else await button.click();
    };
    const open = async letter => { await press("VER ENTRENAMIENTO "+letter); await press("COMENZAR ENTRENAMIENTO"); };
    const logSet = async index => {
      const set = page.locator(".exercise-card").nth(index).locator(".set-card").first();
      const card = page.locator(".exercise-card").nth(index);
      if (!(await card.evaluate(el=>el.open))) await card.locator(".exercise-summary").click();
      await set.locator('[data-field="weight"]').fill("40");
      await set.locator('[data-field="reps"]').fill("8");
      await set.locator('[data-action="toggle-set"]').click();
      await press("OMITIR");
    };
    const finish = async () => { await press("FINALIZAR ENTRENAMIENTO"); await press("GUARDAR PARCIAL"); };
    const plan = page.locator("[data-plan-for]");
    const when = async iso => page.clock.setFixedTime(new Date(iso+"T18:00:00Z"));
    await when("2026-01-05"); await page.goto(origin);
    assert.match(await plan.innerText(),/Primeras 4 semanas/);
    await open("A"); await logSet(0); await finish();
    await when("2026-01-07"); await open("B"); await logSet(0); await finish();
    assert.match(await plan.innerText(),/Poco tiempo/);
    assert.match(await plan.innerText(),/Sentadilla libre con barra.*Peso muerto convencional/s);
    await when("2026-01-09"); await page.reload();
    assert.match(await plan.innerText(),/En la ventana orientativa/);
    await open("C"); await logSet(1); await finish();
    const afterC = await page.evaluate(()=>localStorage.getItem("entreno.data"));
    await press("OMITIR D Y PASAR A A"); await page.reload();
    assert.equal(await plan.getAttribute("data-plan-for"),"3p1-a");
    assert.match(await plan.innerText(),/C — Full Body.*Press plano/s);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")).history),JSON.parse(afterC).history);
    // Segunda elección tras C sobre una copia del mismo escenario efímero.
    await page.evaluate(raw=>localStorage.setItem("entreno.data",raw),afterC);
    await when("2026-01-11"); await page.reload();
    await open("D"); await logSet(0); await finish();
    await when("2026-01-12"); await page.reload();
    assert.match(await page.locator(".cycle h2").innerText(),/Siguiente en la secuencia · A/);
    assert.match(await plan.innerText(),/Poco tiempo.*D — Complementario.*Press de hombro.*13 ene.*19:00.*14 ene.*19:00/s);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    await press("VER ENTRENAMIENTO A");
    assert.match(await plan.innerText(),/Poco tiempo/);
    await press("COMENZAR ENTRENAMIENTO");
    const state = await page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    assert.equal(state.activeSession.dayId,"3p1-a");
    assert.equal(state.history.length,4);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}

async function adaptiveScenario(browser,width,height) {
  const mobile=width<600, context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,timezoneId:"America/New_York"});
  try {
    const page=await context.newPage(); page.setDefaultTimeout(6000);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if (["error","warning"].includes(m.type())) errors.push(m.text());});
    await page.clock.setFixedTime(new Date("2026-10-23T22:30:00Z")); // Ya es sábado 24 en Madrid.
    const press=async name=>{const btn=page.getByRole("button",{name,exact:true});if(mobile) await btn.tap();else await btn.click();};
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const history=["22","20","15"].map((d,i)=>({id:"seed-"+d,dayId:i?"3p1-a":"3p1-d",dayName:i?"A — Torso completo":"D — Complementario",startedAt:"2026-10-"+d+"T09:00:00Z",finishedAt:"2026-10-"+d+"T10:00:00Z",exercises:i?[{id:"3p1-inclinado",name:"Press inclinado",variant:"Barra",status:"completed",warmupSets:[],workingSets:Array.from({length:3},(_,j)=>({number:j+1,minReps:6,maxReps:10,targetRir:"2",actualRir:"2",completed:true,weight:"60",reps:"10",variant:"Barra"}))}]:[]}));
    const seed=JSON.stringify({schemaVersion:4,settings:{sound:false,vibration:false,upperIncrement:2.5,lowerIncrement:5},activeSession:null,history});
    await page.goto(origin);await press("Evolución");await noOverflow();
    assert.match(await page.locator("main").innerText(),/No hay series comparables/);
    assert.equal(await page.locator("[data-feature=variant]").inputValue(),"");
    await page.evaluate(s=>localStorage.setItem("entreno.data",s),seed);await page.reload();
    await press("Agenda");await noOverflow();
    await page.locator('[data-feature="cal-view"]').selectOption("week");
    assert.match(await page.locator(".cal-day.selected").getAttribute("aria-label"),/^2026-10-24/);
    await page.locator("[data-agenda-date]").fill("2026-10-26");await press("Planificar");
    assert.deepEqual((await state()).history,history);
    assert.equal(await page.evaluate(()=>localStorage.getItem("entreno.backup.before-adaptive")),seed);
    assert.equal((await state()).plans[0].date,"2026-10-26");
    await page.locator("[data-agenda-date]").fill("2026-10-27");await press("Guardar cambios del plan");
    const download=page.waitForEvent("download");await press("Exportar próximos entrenamientos (.ics)");
    assert.match(await readFile(await (await download).path(),"utf8"),/DTSTART;VALUE=DATE:20261027/);
    await page.locator('[data-action="pick-date"][data-date="2026-10-28"]').click();
    await page.locator("[data-agenda-kind]").selectOption("3p1-b");await press("Planificar");
    await page.locator('[data-action="pick-date"][data-date="2026-10-29"]').click();
    await page.locator("[data-agenda-kind]").selectOption("3p1-c");assert.match(await page.locator("[data-agenda-advice]").innerText(),/plan B/);
    await press("Planificar");await press("Eliminar solo el plan");await press("ELIMINAR PLAN");
    assert.equal((await state()).plans.length,2);assert.deepEqual((await state()).history,history);
    await press("Evolución");await noOverflow();
    await page.locator('[data-feature="weeks"]').selectOption("all");
    await page.locator('[data-feature="metric"]').selectOption("estimate");
    assert.match(await page.locator("main").innerText(),/Récord de carga.*60 kg/);
    assert.equal(await page.locator("svg").last().locator("circle").count(),2);
    await press("Entreno");await press("VER ENTRENAMIENTO A");
    assert.match(await page.locator(".day-goal").first().innerText(),/62,5 kg × 6.*Barra/);
    await press("COMENZAR ENTRENAMIENTO");
    const ex=page.locator(".exercise-card").first();
    assert.equal(await ex.locator('[data-action="accept-load"]').count(),0);
    await ex.locator('[data-action="pick-equipment"][data-equipment="Barra"]').click();
    assert.equal((await state()).activeSession.exercises[0].variant,"Barra");
    assert.equal(await ex.locator(".goal-set").count(),3);
    assert.equal((await state()).activeSession.exercises[0].workingSets[0].weight,"");
    await page.locator(".compact > summary").click();await page.locator('[data-well="pain"]').selectOption("Articular");
    await page.locator('[data-well="left"]').selectOption("Fatiga alta");await page.locator('[data-well="note"]').fill("Registro de prueba");
    await press("Guardar recuperación");
    assert.match(await ex.locator(".progress-note").innerText(),/molestia articular/);
    assert.equal(await ex.locator('[data-action="accept-load"]').count(),0);
    assert.equal(await ex.locator(".load-suggestion").count(),0);
    assert.equal(await ex.locator(".repeat").count(),0);
    await page.locator(".compact > summary").click();await page.locator('[data-well="pain"]').selectOption("Ninguna");await press("Guardar recuperación");
    const working=ex.locator(".set-card").first();
    await working.locator('[data-field="weight"]').fill("58");
    assert.equal(await ex.locator('[data-action="accept-load"]').count(),0);
    await working.locator('[data-field="weight"]').fill("");
    await ex.locator(".coach .coach-step summary").click();
    await ex.locator("[data-step]").fill("1.25");
    await press("Guardar incremento");
    assert.match(await ex.locator('[data-action="accept-load"]').innerText(),/61,25 kg en S1/);
    await ex.locator('[data-action="accept-load"]').click();
    assert.equal(await working.locator('[data-field="weight"]').inputValue(),"61.25");
    assert.ok(await working.locator('[data-field="weight"]').evaluate(el=>el.checkValidity()));
    await working.locator('[data-field="weight"]').fill("");
    await ex.locator(".coach .coach-step summary").click();
    await ex.locator("[data-step]").fill("");
    await press("Guardar incremento");
    await ex.locator('[data-action="accept-load"]').click();
    assert.equal(await working.locator('[data-field="weight"]').inputValue(),"62.5");
    assert.equal((await state()).activeSession.exercises[0].workingSets[0].completed,false);
    assert.equal((await state()).activeSession.exercises[0].workingSets[0].reps,"");
    await working.locator('[data-field="reps"]').fill("5");
    await working.locator('[data-action="set-rir"][data-value="0"]').click();
    await working.locator('[data-action="toggle-set"]').click();
    await press("OMITIR");
    assert.match(await ex.locator('[data-action="accept-load"]').innerText(),/60 kg en S2/);
    await ex.locator('[data-action="accept-load"]').click();
    const actual=(await state()).activeSession.exercises[0].workingSets;
    assert.deepEqual(actual.map(s=>s.weight),["62.5","60",""]);
    assert.deepEqual(actual.map(s=>s.completed),[true,false,false]);
    assert.deepEqual((await state()).history,history);
    await noOverflow();
    await working.locator('[data-field="weight"]').fill("61");await press("PAUSAR ENTRENAMIENTO");await page.reload();
    const persisted=await state();assert.deepEqual(persisted.history,history);assert.equal(persisted.wellness[0].date,"2026-10-24");
    assert.equal(persisted.activeSession.exercises[0].workingSets[0].weight,"61");
    await press("REANUDAR SESIÓN");await press("CANCELAR ENTRENAMIENTO");
    await page.locator("#modal").getByRole("button",{name:"CANCELAR ENTRENAMIENTO"}).click();
    assert.deepEqual((await state()).history,history);
    await press("Ajustes");
    const exportEvent=page.waitForEvent("download"); await press("EXPORTAR DATOS");
    const bytes=await readFile(await (await exportEvent).path()), exported=JSON.parse(bytes);
    assert.equal(exported.schemaVersion,5);assert.equal(exported.plans.length,2);assert.deepEqual(exported.wellness,persisted.wellness);
    await page.locator("#import-input").setInputFiles({name:"local-v5.json",mimeType:"application/json",buffer:bytes});
    await press("IMPORTAR");assert.deepEqual(await state(),exported);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function flexibleScenario(browser,width,height){
  const mobile=width<600, context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.setDefaultTimeout(7500);
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
  const tap=async loc=>mobile?loc.tap():loc.click();
  const press=name=>tap(page.getByRole("button",{name,exact:true}));
  const card=letter=>page.locator('.day-card[data-day="3p1-'+letter+'"]');
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  try {
    await page.goto(origin);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.equal(await page.locator(".day-card").count(),4);
    await fit();
    if (process.env.ENTRENO_SHOTS && [1280,390].includes(width))
      await page.screenshot({path:process.env.ENTRENO_SHOTS+"/inicio"+width+".png"});
    await tap(card("c"));
    await press("COMENZAR ENTRENAMIENTO");
    assert.equal((await state()).activeSession.dayId,"3p1-c");
    await press("CANCELAR ENTRENAMIENTO");
    await page.locator("#modal").getByRole("button",{name:"CANCELAR ENTRENAMIENTO"}).click();
    assert.equal((await state()).history.length,0);
    await tap(card("b"));await press("COMENZAR ENTRENAMIENTO");
    await context.setOffline(true);
    await page.reload();
    await page.locator(".pace summary").click();
    await page.locator("[data-plate]").fill("62.5");
    assert.match(await page.locator(".pace output").innerText(),/20 kg.*1,25 kg/);
    const first=page.locator(".set-card").first();
    await first.locator('[data-field="weight"]').fill("80");
    await tap(first.locator('[data-action="step-up"][data-input="weight"]'));
    await tap(first.locator('[data-action="step-up"][data-input="reps"]'));
    await tap(first.locator('[data-action="toggle-set"]'));
    await press("OMITIR");
    const second=page.locator(".set-card").nth(1);
    await tap(second.locator(".repeat"));
    const suggested=(await state()).activeSession.exercises[0].workingSets[1].coachGoal;
    assert.equal(suggested.weight,85);assert.equal(suggested.copied,false);
    assert.deepEqual((await state()).activeSession.exercises[0].workingSets.map(t=>[t.weight,t.reps,t.completed]),[["85","5",true],["85","",false]]);
    await fit();
    await press("PAUSAR ENTRENAMIENTO");await page.reload();
    await tap(card("d"));
    assert.equal(await page.locator('[data-action="start-session"]').count(),0);
    await tap(page.locator('[data-action="resume-session"]'));
    await press("FINALIZAR ENTRENAMIENTO");await press("GUARDAR PARCIAL");
    assert.deepEqual((await state()).history.map(s=>s.dayId),["3p1-b"]);
    await page.getByRole("button",{name:"VER ENTRENAMIENTO C"}).waitFor();
    await context.setOffline(false);
    await press("Historial");
    await page.locator(".history-item summary").first().click();
    await press("ELIMINAR SESIÓN");await press("MOVER A PAPELERA");
    assert.equal((await state()).history.length,0);
    await page.locator(".archive summary").click();await press("Restaurar sesión");await press("RESTAURAR");
    assert.equal((await state()).history.length,1);
    await press("Evolución");
    await page.locator(".body-log summary").click();
    await page.locator("[data-metric=kg]").fill("75.5");await press("Guardar seguimiento");
    assert.equal((await state()).settings.measurements[0].kg,75.5);
    await fit();
    if(width===390)await albumAndUpdate(page,context,press);
    assert.deepEqual(errors,[]);
  } finally {revision="9.8";await context.close();}
}

async function albumAndUpdate(page,context,press) {
  await page.locator(".album summary").click();
  const jpg=await page.evaluate(()=>document.createElement("canvas").toDataURL("image/jpeg").split(",")[1]);
  await page.locator("[data-photo]").setInputFiles({name:"sample.jpg",mimeType:"image/jpeg",buffer:Buffer.from(jpg,"base64")});
  await page.locator(".photos img").waitFor();
  const download=page.waitForEvent("download");
  await press("Exportar álbum");
  const album=JSON.parse(await readFile(await (await download).path()));
  const photo=album.photos[0];
  const send=async photos=>page.locator("[data-album]").setInputFiles({name:"album.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...album,photos}))});
  await send([{...photo,id:"valid"}, {...photo,id:"bad",data:"invalid"}]);
  await page.locator("#toast").filter({hasText:"no válidos"}).waitFor();
  await send([{...photo,id:"valid"},photo]);
  await page.locator("#toast").filter({hasText:"ya existen"}).waitFor();
  await send([{...photo,id:"valid"}]);
  await page.locator(".photos img").nth(1).waitFor();
  assert.equal(await page.locator(".photos img").count(),2);
  const old=await page.evaluate(()=>localStorage.getItem("entreno.data"));
  const legacy=JSON.parse(old);
  const squat=legacy.history[0].exercises[0];
  squat.variant="";
  for(const set of squat.workingSets)delete set.variant;
  const second=structuredClone(legacy.history[0]);
  second.id="second-unknown";
  second.startedAt="2026-03-01T10:00:00Z";second.finishedAt="2026-03-01T11:00:00Z";
  legacy.history.push(second);
  await page.evaluate(data=>localStorage.setItem("entreno.data",JSON.stringify(data)),legacy);
  await page.reload();await press("Evolución");
  await page.locator(".mappings summary").click();
  await page.locator("[data-label]").fill("Barra libre");
  await press("Confirmar grupo completo");await press("CONFIRMAR");
  const linked=await page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
  assert.deepEqual(linked.history,legacy.history);
  assert.equal(linked.settings.loadLinks.length,2);
  assert.equal(await page.locator("[data-feature=variant]").inputValue(),"barra libre");
  await press("Desvincular grupo");await press("CONFIRMAR");
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")).settings.loadLinks),[]);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")).history),legacy.history);
  await page.evaluate(raw=>localStorage.setItem("entreno.data",raw),old);
  await page.reload();
  revision="9.9";
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update();});
  await page.evaluate(async()=>{
    const r=await navigator.serviceWorker.ready;
    for(let i=0;i<100 && !r.waiting;i++) await new Promise(resolve=>setTimeout(resolve,100));
    if(!r.waiting)throw Error("La actualización no quedó en espera");
  });
  assert.match(await page.locator("script").first().getAttribute("src"),/9.8/);
  await page.close();
  const waitPage=await context.newPage();
  await waitPage.goto(new URL("/probe",origin).href);
  await waitPage.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration("/entreno/");
    for(let i=0;i<100;i++) {
      if(reg.active?.state==="activated" && !reg.waiting && !(await caches.has("entreno-3p1-static-9.8")) && await caches.has("entreno-3p1-static-9.9"))return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    throw Error("No hubo relevo de caché: "+await caches.keys());
  });
  const response=await waitPage.goto(origin);
  assert.ok(response.fromServiceWorker());
  assert.match(await waitPage.locator("script").first().getAttribute("src"),/9.9/);
  assert.equal(await waitPage.evaluate(()=>localStorage.getItem("entreno.data")),old);
}

async function inheritedScenario(browser,width,height) {
  const context=await browser.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
  try {
    const page=await context.newPage();page.setDefaultTimeout(7500);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date("2026-10-24T11:00:00Z"));
    const history=["20","15"].map((day,i)=>({id:"old-"+i,dayId:"push",dayName:"Push",
      startedAt:"2026-10-"+day+"T09:00:00Z",finishedAt:"2026-10-"+day+"T10:00:00Z",exercises:[
      {id:"press-inclinado",name:"Press inclinado en multipower o barra",variant:"Barra",status:"completed",warmupSets:[],
        workingSets:Array.from({length:3},(_,j)=>({number:j+1,minReps:6,maxReps:10,targetRir:j?"1":"2",
          actualRir:"2",completed:true,weight:"60",reps:"10",variant:"Barra"}))},
      {id:"press-plano-mancuernas",name:"Press plano con mancuernas o máquina",status:"completed",warmupSets:[],
        workingSets:[{number:1,minReps:8,maxReps:12,targetRir:"2",actualRir:"",completed:true,weight:"27.5",reps:"10"}]},
      {id:"press-plano-barra",name:"Press plano con barra o máquina",variant:"Barra",status:"completed",warmupSets:[],
        workingSets:[{number:1,minReps:8,maxReps:12,targetRir:"2",actualRir:"2",completed:true,weight:"90",reps:"10",variant:"Barra"}]}
    ]}));
    const seed=JSON.stringify({schemaVersion:5,settings:{sound:false,vibration:false,upperIncrement:2.5,lowerIncrement:5},history,activeSession:null,plans:[],wellness:[]});
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const press=label=>page.getByRole("button",{name:label,exact:true}).click();
    await page.goto(origin);
    await page.evaluate(raw=>localStorage.setItem("entreno.data",raw),seed);
    await page.reload();
    assert.equal(await page.evaluate(()=>localStorage.getItem("entreno.data")),seed);
    await press("VER ENTRENAMIENTO A");
    assert.match(await page.locator(".day-goal").first().innerText(),/60 kg × 6.*Barra/);
    assert.match(await page.locator(".uncertain summary").first().innerText(),/27\.5 kg/);
    await press("COMENZAR ENTRENAMIENTO");
    const ex=page.locator(".exercise-card").first();
    assert.match(await ex.locator(".coach").innerText(),/Si repites Barra:.*60 kg/);
    await ex.locator('[data-action="pick-equipment"][data-equipment="Barra"]').click();
    assert.match(await ex.locator(".last-session").first().innerText(),/60 kg × 10.*recuperada automáticamente/);
    const set=ex.locator(".set-card").first();
    assert.equal(await set.locator('[data-field=weight]').inputValue(),"");
    await ex.locator('[data-action=accept-load]').click();
    assert.equal(await set.locator('[data-field=weight]').inputValue(),"60");
    const flat=page.locator('.exercise-card[data-exercise="2"]');
    await flat.locator(".exercise-summary").click();
    assert.equal(await flat.locator('[data-action="pick-equipment"][data-equipment="Barra"]').count(),0);
    await flat.locator('[data-action="pick-equipment"][data-equipment="Máquina"]').click();
    const option=flat.locator('[data-option="variant"]');
    assert.equal(await option.inputValue(),"Máquina");
    await option.fill("Máquina 2");
    await flat.getByRole("button",{name:"APLICAR A ESTA SESIÓN"}).click();
    assert.equal((await state()).activeSession.exercises[2].variant,"Máquina 2");
    await flat.locator(".exercise-options summary").click();
    await option.fill("Barra");
    await flat.getByRole("button",{name:"APLICAR A ESTA SESIÓN"}).click();
    assert.equal((await state()).activeSession.exercises[2].variant,"Máquina 2");
    await option.fill("Mancuernas");
    await flat.getByRole("button",{name:"APLICAR A ESTA SESIÓN"}).click();
    assert.equal((await state()).activeSession.exercises[2].variant,"Mancuernas");
    await press("PAUSAR ENTRENAMIENTO");await page.reload();await press("REANUDAR SESIÓN");
    assert.equal(await set.locator('[data-field=weight]').inputValue(),"60");
    const current=await state();
    assert.deepEqual(current.history,history);assert.equal(current.settings.loadLinks,undefined);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

// APIs controladas: verificamos el ciclo de vida y errores sin alterar el bloqueo
// físico del equipo ni las preferencias del navegador del usuario.
async function pwaScenario(browser,width,height) {
  const context=await browser.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
  try {
    const page=await context.newPage();page.setDefaultTimeout(7500);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const q=window.pwaQA={requests:0,releases:0,held:false,deny:false,storageRequests:0,allowStorage:true,delayStorage:true};
      Object.defineProperty(navigator,"wakeLock",{configurable:true,value:{request:async type=>{
        q.requests++;if(q.deny)throw Error("Denied");
        if(q.delayWake) await new Promise(resolve=>{q.finishWake=resolve;});
        const lock=new EventTarget();lock.released=false;q.held=true;
        lock.release=async()=>{if(!lock.released){lock.released=true;q.held=false;q.releases++;lock.dispatchEvent(new Event("release"));}};
        return lock;
      }}});
      Object.defineProperty(navigator,"storage",{configurable:true,value:{
        persisted:async()=>false,
        persist:async()=>{q.storageRequests++;if(q.delayStorage)await new Promise(resolve=>{q.finishStorage=resolve;});return q.allowStorage;}
      }});
    });
    const press=label=>page.getByRole("button",{name:label,exact:true}).click();
    const state=()=>page.evaluate(()=>localStorage.getItem("entreno.data"));
    await page.goto(origin);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const assets=await page.evaluate(async()=>{
      const manifest=await (await fetch("./manifest.webmanifest")).json();
      const cache=await caches.open("entreno-3p1-static-9.8");
      return {display:manifest.display,scope:manifest.scope,cached:await Promise.all(["manifest.webmanifest",...manifest.icons.map(i=>i.src),"icons/apple-touch-icon.png"].map(async f=>!!await cache.match(new URL(f,location.href))))};
    });
    assert.equal(assets.display,"standalone");assert.equal(assets.scope,"./");assert.ok(assets.cached.every(Boolean));
    await press("Ajustes");
    const draft=page.locator('[data-setting="upperIncrement"]');
    await draft.fill("1.5");
    await page.evaluate(()=>pwaQA.finishStorage());
    await page.getByText(/Almacenamiento persistente concedido/).waitFor();
    assert.equal(await draft.inputValue(),"1.5");
    await press("Entreno");await press("VER ENTRENAMIENTO A");await press("COMENZAR ENTRENAMIENTO");
    await page.waitForFunction(()=>pwaQA.held);
    await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    await page.waitForFunction(()=>!pwaQA.held);
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    await page.waitForFunction(()=>pwaQA.held);
    const releasedBefore=await page.evaluate(()=>pwaQA.releases);
    const before=await state();
    await page.locator('[data-action="jump-set"]').click();
    assert.equal(await state(),before);
    const warm=page.locator(".exercise-card").first().locator(".warmup-set").first();
    assert.ok(await warm.isVisible());
    await press("PAUSAR ENTRENAMIENTO");
    await page.waitForFunction(n=>!pwaQA.held && pwaQA.releases===n+1,releasedBefore);
    await press("REANUDAR SESIÓN");await page.waitForFunction(()=>pwaQA.held);
    await press("Ajustes");await page.waitForFunction(()=>!pwaQA.held);
    await page.locator('[data-setting="keepAwake"]').uncheck();
    await press("Entreno");await press("REANUDAR SESIÓN");
    assert.equal(await page.evaluate(()=>pwaQA.held),false);
    await press("Ajustes");await page.locator('[data-setting="keepAwake"]').check();
    await page.evaluate(()=>{pwaQA.delayWake=true;pwaQA.deny=false;});
    await press("Entreno");await press("REANUDAR SESIÓN");
    await page.waitForFunction(()=>!!pwaQA.finishWake);
    await press("PAUSAR ENTRENAMIENTO");
    await page.evaluate(()=>pwaQA.finishWake());
    await page.waitForFunction(n=>!pwaQA.held && pwaQA.releases>=n+3,releasedBefore);
    const paused=await state();
    await context.setOffline(true);await page.reload();
    await page.waitForFunction(()=>!!pwaQA.finishStorage);
    await page.evaluate(()=>{pwaQA.allowStorage=false;pwaQA.finishStorage();pwaQA.deny=true;});
    await press("Ajustes");await page.getByText(/Almacenamiento persistente no concedido/).waitFor();
    assert.equal(await state(),paused);
    await press("Entreno");await press("REANUDAR SESIÓN");
    await page.waitForFunction(()=>pwaQA.requests>0);
    assert.equal(await page.evaluate(()=>pwaQA.held),false);
    // Sin la API, el entrenamiento sigue funcionando.
    await page.evaluate(()=>Object.defineProperty(navigator,"wakeLock",{value:undefined}));
    await press("PAUSAR ENTRENAMIENTO");
    assert.equal(JSON.parse(await state()).history.length,0);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function coachScenario(browser,width,height) {
  const mobile=width<600, context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,timezoneId:"America/New_York"});
  try {
    const page=await context.newPage();page.setDefaultTimeout(7500);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(["error","warning"].includes(m.type()))errors.push(m.text());});
    const action=async btn=>mobile?btn.tap():btn.click();
    const press=name=>action(page.getByRole("button",{name,exact:true}));
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const shot=async label=>{
      if(width===390 && process.env.ENTRENO_SHOTS)await page.screenshot({path:process.env.ENTRENO_SHOTS+"/"+label+".png"});
    };
    await page.clock.setFixedTime(new Date("2026-10-24T11:00:00Z"));
    await page.goto(origin);await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const seed=await page.evaluate(()=>{
      const data=defaults();
      data.history=["20","16","12","08"].map(d=>{
        const s=createSession(workoutProgram.days[0]);
        s.startedAt="2026-10-"+d+"T09:00:00Z";s.finishedAt="2026-10-"+d+"T10:00:00Z";
        const e=s.exercises[0];e.status="completed";e.variant="Barra";
        e.workingSets.forEach((t,i)=>Object.assign(t,{weight:"60",reps:String(10-i),actualRir:"2",completed:true,completedAt:s.finishedAt,variant:"Barra"}));
        return s;
      });
      data.plans=[{date:"2026-10-25",dayId:"rest",id:"fixed"}];
      const raw=JSON.stringify(data);
      localStorage.setItem("entreno.data",raw);return JSON.parse(raw);
    });
    await page.reload();await context.setOffline(true);
    await press("Agenda");await action(page.locator(".smart-week > summary"));
    await press("Proponer semana");assert.match(await page.locator("[data-preview]").innerText(),/al menos/);
    const slot=date=>page.locator('[data-slot="2026-10-'+date+'"]');
    await slot(24).selectOption("60");await slot(27).selectOption("75");
    await press("Proponer semana");await fits();
    assert.deepEqual(await read(),seed);
    assert.deepEqual(await page.locator(".week-pick b").allTextContents(),["B · Pierna","C · Full Body"]);
    await shot("semana");
    await slot(27).selectOption("30");
    assert.equal(await page.locator("[data-action=add-week]").count(),0);
    await press("Proponer semana");await press("Añadir a mi agenda (1)");
    await page.reload();const after=await read();
    assert.deepEqual(after.history,seed.history);assert.deepEqual(after.plans[0],seed.plans[0]);
    assert.equal(after.plans.length,2);assert.equal(after.plans[1].dayId,"3p1-b");
    await press("Evolución");await action(page.locator(".replay summary"));
    assert.match(await page.locator(".replay").innerText(),/3 simulaciones/);await fits();
    await press("Entreno");await action(page.locator('[data-action="open-day"][data-day="3p1-a"]').first());
    await press("COMENZAR ENTRENAMIENTO");
    const ex=page.locator(".exercise-card").first();
    await action(ex.locator('[data-action=pick-equipment][data-equipment=Barra]'));
    assert.match(await ex.locator(".brief").innerText(),/Confianza alta · 4 días/);
    assert.match(await ex.locator(".brief").innerText(),/Estimación S1: ≈10 reps/);
    const warmups=ex.locator(".warmup-set");
    for (let j=0;j<3;j++) await action(warmups.nth(j).locator("[data-action=skip-warmup]"));
    await warmups.last().locator("[data-field=weight]").fill("45");
    await warmups.last().locator("[data-field=reps]").fill("1");
    await action(warmups.last().locator("[data-action=toggle-warmup]"));
    const timer=(await read()).activeSession.timer;
    await action(ex.locator('[data-adapt=warm][data-value="Difícil"]'));
    assert.equal(await ex.locator("[data-action=accept-load]").count(),0);
    assert.match(await ex.locator(".coach").innerText(),/más difícil/);
    assert.deepEqual((await read()).activeSession.timer,timer);
    await press("OMITIR");await page.reload();
    assert.equal(await ex.locator('[data-adapt=warm][data-value="Difícil"]').getAttribute("aria-pressed"),"true");
    await action(ex.locator('[data-adapt=warm][data-value="Normal"]'));
    await press("Guía de serie · vista rápida");
    assert.equal(await ex.locator(".set-card:visible").count(),1);
    const gap=await ex.evaluate(el=>el.querySelector(".working-block").getBoundingClientRect().top-el.querySelector(".coach").getBoundingClientRect().bottom);
    assert.ok(gap>=0 && gap<40,"La efectiva debe seguir a la propuesta en modo guía");
    await ex.locator(".coach").evaluate(el=>el.scrollIntoView({block:"start"}));
    await shot("guia84");await fits();
    await action(ex.locator(".quick-why > summary"));
    await action(ex.locator(".coach-why summary"));
    assert.match(await ex.locator(".personal").innerText(),/10 \/ 9 \/ 8/);
    for (let i=0;i<2;i++) {
      if(i) {
        await page.clock.setFixedTime(new Date("2026-10-24T11:01:00Z"));
        await action(ex.locator("[data-adapt=start]"));
        assert.match(await ex.locator(".brief").innerText(),/Espera marcada: 60 s/);
        assert.equal((await read()).activeSession.exercises[0].workingSets[1].completed,false);
        await press("Ver todas las series");
      }
      await action(ex.locator("[data-action=accept-load]"));
      const set=ex.locator(".set-card").nth(i);
      assert.equal(await set.locator("[data-field=weight]").inputValue(),"60");
      const goal=(await read()).activeSession.exercises[0].workingSets[i].coachGoal;
      assert.equal(goal.weight,60);assert.equal(goal.copied,true);
      assert.match(await ex.locator(".brief").innerText(),new RegExp("Confianza "+goal.confidence));
      assert.equal(goal.variant,"Barra");assert.equal(goal.rir,"2");
      await set.locator("[data-field=reps]").fill(String(9-i));
      await action(set.locator('[data-action=set-rir][data-value="2"]'));
      await action(set.locator('[data-action=toggle-set]'));await press("OMITIR");
    }
    assert.match(await ex.locator(".coach").innerText(),/-2 reps frente/);
    assert.match(await ex.locator(".goal-set.next").innerText(),/60 kg × 6/);
    await ex.locator(".coach").evaluate(el=>el.scrollIntoView({block:"center"}));await shot("entrenador");await fits();
    await press("PAUSAR ENTRENAMIENTO");await page.reload();await press("REANUDAR SESIÓN");
    assert.match(await ex.locator(".coach").innerText(),/intervalo entre registros/);
    assert.deepEqual((await read()).history,seed.history);
    assert.deepEqual((await read()).activeSession.exercises[0].workingSets.map(t=>t.completed),[true,true,false]);
    const first=ex.locator(".set-card").first();
    await action(first.locator('[data-value="Comprometida"]'));
    assert.match(await ex.locator(".coach").innerText(),/ejecución/);
    await action(first.locator(".form-check summary"));
    await action(first.locator('[data-value="Molestia"]'));
    assert.match(await ex.locator(".coach").innerText(),/molestia/i);
    assert.equal(await ex.locator(".repeat,.load-suggestion,[data-action=accept-load]").count(),0);
    await page.reload();
    assert.equal(await first.locator('[data-value="Comprometida"]').getAttribute("aria-pressed"),"true");
    const done=(await read()).activeSession.exercises[0].workingSets[0];
    assert.deepEqual(done.formFlags,["Molestia"]);assert.equal(done.coachGoal.weight,60);
    await press("Guía de serie · vista rápida");
    assert.equal((await read()).activeSession.guided,true);
    await press("FINALIZAR ENTRENAMIENTO");await press("GUARDAR PARCIAL");
    const closed84=(await read()).history[0];
    assert.equal(Object.hasOwn(closed84,"guided"),false);
    assert.equal(closed84.exercises[0].warmupSets.at(-1).warmFeeling,"Normal");
    assert.ok(closed84.exercises[0].workingSets[1].beganAt);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function training95(browser,width,height) {
  const mobile=width<600, context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,timezoneId:"Europe/Madrid"});
  try {
    const page=await context.newPage(), errors=[];
    page.setDefaultTimeout(9000);
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",m=>{if(["error","warning"].includes(m.type()))errors.push(m.text());});
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const tap=el=>mobile?el.tap():el.click();
    const press=label=>tap(page.getByRole("button",{name:label,exact:true}));
    const view=async(selector,label)=>{
      await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:"center"}));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===390 && process.env.ENTRENO_SHOTS)await page.screenshot({path:process.env.ENTRENO_SHOTS+"/"+label+".png"});
    };
    await page.clock.setFixedTime(new Date("2026-10-24T11:01:00Z"));
    await page.goto(origin);await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const seed=await page.evaluate(()=>{
      const data=defaults();
      for (let i=0;i<9;i++) {
        const s=createSession(workoutProgram.days[0]), ex=s.exercises[0];
        const stamp=Date.now()-86400000*(i+1)*3;
        s.startedAt=new Date(stamp-3600000).toISOString();s.finishedAt=new Date(stamp).toISOString();
        ex.variant="Barra";ex.status="completed";
        ex.workingSets.forEach((t,j)=>Object.assign(t,{weight:"60",reps:String(i>4?7:i>2?8:9),actualRir:"2",variant:"Barra",
          completed:true,completedAt:new Date(stamp-240000*(2-j)).toISOString()}));
        ex.workingSets[1].beganAt=new Date(stamp-480000+(i%2?150000:180000)).toISOString();
        data.history.push(s);
      }
      localStorage.setItem("entreno.data",JSON.stringify(data));return JSON.parse(JSON.stringify(data));
    });
    await page.reload();await context.setOffline(true);
    await press("Evolución");
    await tap(page.locator("[data-response] > summary"));
    await page.locator("[data-patterns] h3").first().waitFor();
    assert.match(await page.locator("[data-patterns]").innerText(),/56 días.*pectorales/is);
    await view("[data-patterns]","respuesta");
    await tap(page.locator("[data-checkup] > summary"));
    await page.locator("[data-observations] h3").first().waitFor();
    assert.match(await page.locator("[data-observations]").innerText(),/S1 .*S2 .*S3/);
    await tap(page.locator("[data-observations] summary").first());
    await view("[data-observations]","factores");
    await tap(page.locator("[data-simulator] > summary"));
    await tap(page.locator("[data-strategies] > summary").first());
    assert.match(await page.locator("[data-strategies]").first().innerText(),/S1 ≈.*S2 ≈.*S3 ≈/);
    await view("[data-strategies]","horizonte");
    await tap(page.locator("[data-try=extra]").first());
    assert.ok(await page.locator("[data-strategies]").first().evaluate(x=>x.open));
    assert.deepEqual(await read(),seed);
    await press("Agenda");
    await tap(page.locator(".smart-week > summary"));
    await tap(page.locator(".smart-week .guidance summary"));
    const copy=async value=>{
      await page.locator("[data-when]").fill(value);
      await tap(page.locator("[data-copy-days]"));
    };
    await copy("lunes y lunes");
    assert.match(await page.locator("[data-copied]").innerText(),/sin repetir/);
    await copy("sábado 35 min, lunes una hora y miércoles 90 min");
    await page.locator("[data-limit]").selectOption("2");
    await press("Proponer semana");
    assert.equal(await page.locator(".week-pick").count(),2);
    assert.deepEqual(await read(),seed);
    await copy("sábado 35 min y martes una hora");
    assert.equal(await page.locator("[data-action=add-week]").count(),0);
    await tap(page.locator("[data-short-week]"));
    await press("Proponer semana");
    assert.match(await page.locator("[data-preview]").innerText(),/Hueco corto: 35 min/);
    await view("[data-preview]","agenda");
    assert.deepEqual(await read(),seed);
    await press("Añadir a mi agenda (2)");
    await page.reload();
    const after=await read();
    assert.deepEqual(after.history,seed.history);
    assert.deepEqual(after.plans.map(p=>[p.dayId,p.date]),[["3p1-b","2026-10-24"],["3p1-c","2026-10-27"]]);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function labScenario(browser,width,height) {
  const mobile=width<600, context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,timezoneId:"Europe/Madrid"});
  try {
    const page=await context.newPage(), errors=[];
    page.setDefaultTimeout(9000);
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",m=>{if(["error","warning"].includes(m.type()))errors.push(m.text());});
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const tap=el=>mobile?el.tap():el.click();
    const press=label=>tap(page.getByRole("button",{name:label,exact:true}));
    const view=async(selector,label)=>{
      await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:"center"}));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===390 && process.env.ENTRENO_SHOTS)await page.screenshot({path:process.env.ENTRENO_SHOTS+"/"+label+".png"});
    };
    await page.clock.setFixedTime(new Date("2026-10-24T11:01:00Z"));
    await page.goto(origin);await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const seed=await page.evaluate(()=>{
      const data=defaults();
      for (let i=0;i<9;i++) {
        const s=createSession(workoutProgram.days[0]), ex=s.exercises[0];
        const stamp=Date.now()-86400000*i*3;
        s.startedAt=new Date(stamp-3600000).toISOString();s.finishedAt=new Date(stamp).toISOString();
        ex.variant="Barra";ex.status="completed";
        ex.workingSets.forEach((t,j)=>Object.assign(t,{weight:"60",reps:i?"9":"7",actualRir:"2",variant:"Barra",
          completed:true,completedAt:new Date(stamp-240000*(2-j)).toISOString()}));
        ex.workingSets[1].beganAt=new Date(stamp-480000+(i%2?150000:180000)).toISOString();
        data.history.push(s);
      }
      localStorage.setItem("entreno.data",JSON.stringify(data));return JSON.parse(JSON.stringify(data));
    });
    await page.reload();await context.setOffline(true);
    await tap(page.locator("[data-survey] summary"));
    await tap(page.locator("[data-pulse=reason][data-answer=Tiempo]"));
    await page.reload();
    seed.history[0].exitSurvey={reason:"Tiempo"};
    assert.deepEqual((await read()).history,seed.history);
    await tap(page.locator(".report > summary"));
    await page.locator("[data-report]").selectOption("month");
    await tap(page.locator(".month-review summary"));
    assert.equal(await page.locator(".month-review li").count(),3);
    assert.match(await page.locator(".month-review").innerText(),/Tiempo: 1/);
    await view(".month-review","balance");
    await page.locator("[data-report]").selectOption("month-prev");
    assert.equal(await page.locator(".month-review li").count(),3);
    await press("Evolución");await tap(page.locator("[data-lab] > summary"));
    await tap(page.locator("[data-study] summary").filter({hasText:"30 s más"}));
    assert.match(await page.locator("[data-study]").innerText(),/5 días de contraste/);
    assert.match(await page.locator("[data-study]").innerText(),/Medias de S2/);
    await view("[data-study]","laboratorio");
    await tap(page.locator("[data-observation=rest]"));await press("CANCELAR");
    assert.deepEqual(await read(),seed);
    await tap(page.locator("[data-observation=rest]"));await press("GUARDAR PREFERENCIA");
    await page.reload();
    const [memo]=(await read()).settings.coachMemory;
    assert.equal(memo.kind,"note");assert.equal(memo.id,"3p1-inclinado");
    assert.equal(memo.equipment.toLowerCase(),"barra");
    await press("Entreno");await tap(page.locator('.day-card[data-day="3p1-a"]'));
    await tap(page.locator(".session-plan summary"));
    assert.match(await page.locator(".session-plan").innerText(),/Pendiente/);
    await view(".session-plan","plan");
    assert.match(await page.locator("[data-before] summary").innerText(),/dormido/);
    await tap(page.locator("[data-before] summary"));
    await tap(page.locator("[data-pulse=sleep][data-answer=Bueno]"));
    assert.doesNotMatch(await page.locator("[data-before] summary").innerText(),/dormido/);
    await page.reload();
    assert.equal((await read()).wellness[0].sleep,"Bueno");
    assert.deepEqual((await read()).history,seed.history);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function voiceFixture(browser,width,height) {
  const mobile=width<600, context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,timezoneId:"Europe/Madrid"});
  const page=await context.newPage(), errors=[];
  page.setDefaultTimeout(8500);
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",m=>{if(["error","warning"].includes(m.type()))errors.push(m.text());});
  // Doble local: observar solicitudes de síntesis sin producir audio ni usar micrófono.
  await page.addInitScript(()=>{
    window.voiceQA={said:[],local:false};
    Object.defineProperty(window,"speechSynthesis",{value:{
      getVoices:()=>[{lang:"es-ES",localService:false},...(voiceQA.local?[{lang:"es-ES",localService:true}]:[])],
      cancel(){},speak(t){voiceQA.said.push([t.voice.localService,t.text]);}
    }});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{value:class {constructor(text){this.text=text;}}});
  });
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
  const tap=el=>mobile?el.tap():el.click();
  const press=label=>tap(page.getByRole("button",{name:label,exact:true}));
  const view=async(selector,label)=>{
    await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:"center"}));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===390 && process.env.ENTRENO_SHOTS)await page.screenshot({path:process.env.ENTRENO_SHOTS+"/"+label+".png"});
  };
  await page.goto(origin);await page.waitForFunction(()=>navigator.serviceWorker.controller);
  return {context,page,errors,read,tap,press,view};
}

async function training98(browser,width,height) {
  const {context,page,errors,read,tap,press,view}=await voiceFixture(browser,width,height);
  try {
    const seed=await page.evaluate(()=>{
      const data=defaults();
      for (let i=0;i<9;i++) {
        const s=createSession(workoutProgram.days[0]), ex=s.exercises[0];
        const stamp=Date.now()-86400000*(i+1)*3;
        s.startedAt=new Date(stamp-3600000).toISOString();s.finishedAt=new Date(stamp).toISOString();
        ex.variant="Barra";ex.status="completed";
        ex.workingSets.forEach(t=>Object.assign(t,{weight:"60",reps:"8",actualRir:"2",variant:"Barra",
          completed:true,completedAt:s.finishedAt,coachGoal:{kind:"reps",weight:60,reps:8,rir:String(t.targetRir),variant:"Barra",copied:false}}));
        data.history.push(s);
      }
      localStorage.setItem("entreno.data",JSON.stringify(data));return JSON.parse(JSON.stringify(data));
    });
    await page.reload();await context.setOffline(true);
    const trainer=page.locator("[data-trainer]");
    await tap(trainer.locator("summary"));
    await trainer.locator("input").fill("¿Cómo voy en press inclinado?");await press("Preguntar");
    await press("¿Y cuándo podré subir?");
    assert.match(await trainer.locator(".dialogue p").last().innerText(),/Barra.*fecha/);
    await press("¿Y si descanso 30 segundos más?");
    assert.match(await trainer.locator(".dialogue p").last().innerText(),/Barra.*30 s/);
    await press("¿Y tus aciertos?");
    assert.match(await trainer.locator(".dialogue p").last().innerText(),/27\/27/);
    await view(".dialogue","conversacion");
    await press("Limpiar");assert.equal(await page.locator("[data-followup] button").count(),0);
    await press("Evolución");
    const audit=page.locator("[data-audit=one]");
    await tap(audit.locator("> summary"));
    await audit.getByText(/Error medio en reps/).waitFor();
    assert.match(await audit.innerText(),/27\/27/);
    await view("[data-audit=one] h3","modelos");
    assert.deepEqual((await read()).history,seed.history);
    await press("Ajustes");
    const mode=page.locator("[data-voice-mode]");
    await mode.selectOption("alerts");
    await page.evaluate(()=>{voiceQA.local=true;});
    assert.equal(await page.evaluate(()=>voiceQA.said.length),0);
    await page.locator("[data-voice]").check();
    await mode.selectOption("full");
    await view("[data-voice-mode]","voz");
    await page.reload();
    assert.equal((await read()).settings.voiceMode,"full");
    await page.evaluate(()=>{voiceQA.local=true;});
    await press("Entreno");await tap(page.locator('.day-card[data-day="3p1-a"]'));await press("COMENZAR ENTRENAMIENTO");
    const card=page.locator(".exercise-card").first();
    await tap(card.locator('[data-action="pick-equipment"][data-equipment="Barra"]'));
    while (await card.locator("[data-action=skip-warmup]").count()) await tap(card.locator("[data-action=skip-warmup]").first());
    await press("Guía de serie · vista rápida");
    assert.equal(await card.locator(".goal-set").count(),1);
    await view("[data-focus98]","directo");
    const g=await card.locator(".coach").evaluate(el=>JSON.parse(el.dataset.proposal));
    await tap(card.locator("[data-action=accept-load]"));
    const set=card.locator(".set-card").first();
    await set.locator("[data-field=reps]").fill(String(g.reps));
    await tap(set.locator('[data-action=set-rir][data-value="2"]'));
    await tap(set.locator("[data-action=toggle-set]"));
    assert.deepEqual(await page.evaluate(()=>voiceQA.said),[[true,"Objetivo conseguido."]]);
    assert.match(await card.locator(".coach").innerText(),/S1 hecha.*objetivo logrado/);
    await view("[data-focus98]","serie2");
    await page.evaluate(()=>{state.activeSession.timer.endTimestamp=Date.now()-1;tickTimer();tickTimer();});
    assert.match(await page.evaluate(()=>voiceQA.said.at(-1)[1]),/Descanso terminado.*Serie 2.*Margen/);
    await page.evaluate(()=>stopTimer(true));
    await press("FINALIZAR ENTRENAMIENTO");await press("GUARDAR PARCIAL");
    assert.match(await page.evaluate(()=>voiceQA.said.at(-1)[1]),/parcial.*efectivas: 1\..*secuencia: B/);
    assert.deepEqual((await read()).history.slice(1),seed.history);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function personalScenario(browser,width,height) {
  const {context,page,errors,read,tap,press,view}=await voiceFixture(browser,width,height);
  try {
    const seed=await page.evaluate(()=>{
      const data=defaults();
      for (let i=0;i<5;i++) {
        const s=createSession(workoutProgram.days[0]), ex=s.exercises[0];
        const stamp=Date.now()-86400000*(i+1)*3;
        s.startedAt=new Date(stamp-3600000).toISOString();s.finishedAt=new Date(stamp).toISOString();
        ex.variant="Barra";ex.status="completed";
        ex.workingSets.forEach((t,j)=>Object.assign(t,{weight:"60",reps:"10",actualRir:"2",variant:"Barra",
          completed:true,completedAt:new Date(stamp-180000*(2-j)).toISOString()}));
        data.history.push(s);
      }
      localStorage.setItem("entreno.data",JSON.stringify(data));return JSON.parse(JSON.stringify(data));
    });
    await page.reload();await context.setOffline(true);
    await tap(page.locator("[data-block] > summary"));
    await page.locator("[data-stage] h3").first().waitFor();
    await view("[data-stage]","bloque");
    const trainer=page.locator("[data-trainer]");
    const ask=async text=>{
      await tap(trainer.locator("summary"));
      await trainer.locator("input").fill(text);await press("Preguntar");
    };
    await ask("Prefiero progresar más despacio en press inclinado");
    await press("CANCELAR");
    assert.deepEqual(await read(),seed);
    await page.evaluate(()=>{
      checkedSettings({coachMemory:Array.from({length:60},(_,i)=>Personal.parse("Recuerda que entreno "+i))});
    });
    await press("Preguntar");
    await page.getByText(/Límite de 60 preferencias/).waitFor();
    assert.equal((await read()).settings.coachMemory.length,60);
    assert.equal(await page.locator("#modal").isVisible(),false);
    await page.evaluate(()=>checkedSettings({coachMemory:[]}));
    await press("Preguntar");await press("GUARDAR PREFERENCIA");await page.reload();
    assert.equal((await read()).settings.coachMemory[0].id,"3p1-inclinado");
    await press("Evolución");await tap(page.locator("[data-roadmap] summary"));
    await page.locator("[data-path] h3").first().waitFor();
    assert.match(await page.locator("[data-path]").innerText(),/Próximo objetivo.*62,5 kg/s);
    await view("[data-path]","ruta");
    await press("Ajustes");
    await page.locator("[data-voice]").check();
    assert.deepEqual(await page.evaluate(()=>voiceQA.said),[]);
    await page.evaluate(()=>{voiceQA.local=true;});
    await press("Probar voz local");
    assert.deepEqual(await page.evaluate(()=>voiceQA.said),[[true,"Guía de entrenamiento activada."]]);
    await tap(page.locator("[data-memory] summary"));
    await press("Olvidar");await press("OLVIDAR");
    assert.equal((await read()).settings.coachMemory.length,0);
    await press("Entreno");await tap(page.locator('.day-card[data-day="3p1-a"]'));await press("COMENZAR ENTRENAMIENTO");
    const card=page.locator(".exercise-card").first();
    await tap(card.locator('[data-action="pick-equipment"][data-equipment="Barra"]'));
    const record=async(i,reps,rir)=>{
      const set=card.locator(".set-card").nth(i);
      await set.locator("[data-field=weight]").fill("60");
      await set.locator("[data-field=reps]").fill(reps);
      await tap(set.locator(`[data-action=set-rir][data-value="${rir}"]`));
      await tap(set.locator("[data-action=toggle-set]"));
    };
    await record(0,"10","2");await press("OMITIR");
    await record(1,"7","1");
    const hint=page.locator("[data-live-hint]");
    assert.match(await hint.innerText(),/Has perdido 3 reps/);
    await view("[data-live-hint]","espera");
    const before=(await read()).activeSession;
    await tap(hint.locator('[data-extra="60"]'));
    const updated=(await read()).activeSession;
    assert.ok(Math.abs(updated.timer.endTimestamp-before.timer.endTimestamp-60000)<250);
    assert.deepEqual(updated.exercises,before.exercises);
    assert.equal(updated.timer.durationMs,150000);
    assert.equal(updated.timer.extraChoice,60);
    await page.reload();
    assert.equal(await page.locator("[data-extra]").count(),0);
    assert.equal((await read()).activeSession.timer.endTimestamp,updated.timer.endTimestamp);
    await page.evaluate(()=>{voiceQA.local=true;});
    await press("Escuchar siguiente serie");
    await page.evaluate(()=>{state.activeSession.timer.endTimestamp=Date.now()-1;tickTimer();tickTimer();});
    assert.equal(await page.evaluate(()=>voiceQA.said.length),2);
    assert.match(await page.evaluate(()=>voiceQA.said[1][1]),/Descanso terminado.*Última serie/);
    assert.deepEqual((await read()).history,seed.history);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function journalScenario(browser,width,height) {
  const mobile=width<600,context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,timezoneId:"Europe/Madrid"});
  try {
    const page=await context.newPage();page.setDefaultTimeout(7500);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(["error","warning"].includes(m.type()))errors.push(m.text());});
    const click=el=>mobile?el.tap():el.click();
    const press=name=>click(page.getByRole("button",{name,exact:true}));
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")));
    const view=async(selector,name)=>{
      await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:"center"}));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===390 && process.env.ENTRENO_SHOTS)await page.screenshot({path:process.env.ENTRENO_SHOTS+"/"+name+".png"});
    };
    await page.clock.setFixedTime(new Date("2026-12-18T13:00:00Z"));
    await page.goto(origin);await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const seed=await page.evaluate(()=>{
      const data=defaults();
      data.history=["16","13","10","07","04"].map((d,i)=>{
        const s=createSession(workoutProgram.days[0]);
        s.startedAt="2026-12-"+d+"T09:00:00Z";s.finishedAt="2026-12-"+d+"T10:00:00Z";
        for(const [j,ex] of s.exercises.slice(0,3).entries()){
          ex.status="completed";ex.variant=j===0?"Máquina 10":j===1?"Polea 2":"Mancuernas";
          ex.workingSets.forEach(t=>Object.assign(t,{weight:j===2?"25":i===4?"60":i===3?"62.5":"65",reps:String(j===2?12-i:Math.min(10,8+i)),
            actualRir:"2",completed:true,completedAt:s.finishedAt,variant:ex.variant}));
        }
        return s;
      });
      data.wellness=[{date:"2026-12-13",energy:"Baja"},{date:"2026-12-14",fatigue:"Alta"}];
      const raw=JSON.stringify(data);localStorage.setItem("entreno.data",raw);return JSON.parse(raw);
    });
    await page.reload();await context.setOffline(true);
    await click(page.locator("[data-what-if] summary"));
    await page.locator("[data-short-plan]").selectOption("3p1-b");
    assert.match(await page.locator("[data-short-result]").innerText(),/B · 40 min/);
    await press("Evolución");
    await page.locator("[data-feature=exercise]").selectOption("3p1-plano");
    await click(page.locator("[data-simulator] > summary"));
    const sim=page.locator("[data-forecast]").first();
    assert.match(await sim.locator("[data-estimate]").innerText(),/5 días.*5\/5/);
    await view("[data-estimate]","simulador");
    await click(sim.locator("[data-try=extra]"));
    assert.match(await sim.locator("[data-estimate]").innerText(),/Sin estimación a 27,5/);
    await sim.locator("[data-sim-kg]").fill("25");
    await click(sim.locator("[data-try=custom]"));
    assert.match(await sim.locator("[data-estimate]").innerText(),/S1: ≈10/);
    assert.deepEqual(await read(),seed);
    await press("Entreno");
    const trainer=page.locator("[data-trainer]");
    await click(trainer.locator("summary"));
    const input=trainer.locator("input"), log=trainer.locator(".dialogue");
    await input.fill("¿Por qué no estoy progresando en press inclinado?");
    await input.press("Enter");
    assert.match(await log.innerText(),/Descenso repetido.*30 → 27 → 24 reps/);
    await click(trainer.getByText("¿Qué peso uso?",{exact:true}));
    assert.match(await log.locator("p").last().innerText(),/Máquina 10.*65 kg/);
    await view(".dialogue","preguntar");
    await input.fill('<img src=x onerror=alert(1)>');
    await press("Preguntar");
    assert.equal(await log.locator("img").count(),0);
    await press("Limpiar");
    assert.equal(await log.innerText(),"");
    await click(trainer.locator("summary"));
    await click(page.locator("[data-direction] > summary"));
    await page.locator("[data-balance]").getByText("Progresos",{exact:true}).waitFor();
    assert.match(await page.locator("[data-balance]").innerText(),/5 sesiones · 40 series/);
    await view("[data-direction] select","direccion");
    await click(page.locator("[data-direction] > summary"));
    assert.match(await page.locator(".recovery-flag").innerText(),/2 ejercicios.*descarga/);
    const home=page.locator('[data-review="home"]');
    assert.match(await home.innerText(),/30 → 27 → 24 reps a 65 kg/);
    await click(home.locator(":scope > summary"));
    const incline=home.locator(".review-item").first();
    await click(incline.locator("summary"));
    assert.match(await incline.innerText(),/-3 reps a 65 kg, con el mismo RIR/);
    assert.equal(await incline.locator("li").count(),3);
    assert.equal(await home.locator(".review-item").count(),3);
    await view('[data-review="home"] .review-item',"analisis");
    await click(home.locator(":scope > summary"));
    await click(page.locator(".report > summary"));
    const report=page.locator("[data-report-body]");
    await report.getByText("Tus avances").waitFor();
    assert.match(await report.innerText(),/Prioridades para la próxima semana/);
    assert.match(await report.innerText(),/Descenso repetido/);
    assert.match(await report.innerText(),/Más repeticiones/);
    await page.locator("[data-report]").selectOption("month-prev");
    assert.match(await report.innerText(),/No hay series efectivas/);
    await page.locator("[data-report]").selectOption("month");
    assert.equal(await report.locator(".stat strong").first().innerText(),"5");
    await view(".report .coverage","informe");
    assert.deepEqual(await read(),seed);
    await click(page.locator(".readiness summary"));
    await click(page.locator("[data-review84] summary"));
    await page.locator("[data-observe] h3").first().waitFor();
    assert.match(await page.locator("[data-observe]").innerText(),/Valora una descarga/);
    await view("[data-observe] h3","fatiga84");
    await press("Marcar inicio hoy");
    await page.reload();
    assert.equal((await read()).settings.deloadDate,"2026-12-18");
    await click(page.locator("[data-review84] summary"));
    await press("Deshacer marca de hoy");
    assert.deepEqual((await read()).history,seed.history);
    await click(page.locator(".readiness summary"));
    assert.match(await page.locator(".readiness").innerText(),/Descenso en grupos distintos/);
    await view(".readiness .muscle","recuperacion");
    await click(page.locator('[data-well="sleep"]').locator("xpath=ancestor::details").locator("summary"));
    for (const [k,v] of Object.entries({sleep:"Regular",stress:"Medio",motivation:"Alta",available:"35"}))
      await page.locator(`[data-well="${k}"]`).selectOption(v);
    await press("Guardar recuperación");
    assert.match(await page.locator(".readiness").innerText(),/Dispones de 35 min/);
    assert.equal((await read()).wellness.at(-1).sleep,"Regular");
    await click(page.locator("[data-direction] > summary"));
    await page.locator("[data-focus=goal]").selectOption("strength");
    await page.locator("[data-focus=group]").selectOption("hombros");
    await click(page.locator("[data-what-if] summary"));
    await page.locator("[data-short-plan]").selectOption("3p1-a");
    assert.match(await page.locator("[data-short-result]").innerText(),/Elevaciones laterales.*Si queda/);
    await page.locator("[data-focus=group]").selectOption("tríceps");
    assert.match(await page.locator("[data-short-result]").innerText(),/Extensión de tríceps.*Si queda/);
    await page.locator("[data-focus=group]").selectOption("hombros");
    await page.reload();
    assert.deepEqual((await read()).settings.coachFocus,{goal:"strength",group:"hombros"});
    assert.deepEqual((await read()).history,seed.history);
    assert.equal(await trainer.locator(".dialogue > div").count(),0);
    await press("Evolución");await click(page.locator(".album > summary"));
    const jpg=await page.evaluate(()=>document.createElement("canvas").toDataURL("image/jpeg").split(",")[1]);
    await page.locator("[data-photo]").setInputFiles({name:"machine.jpg",mimeType:"image/jpeg",buffer:Buffer.from(jpg,"base64")});
    await page.locator(".photos img").waitFor();
    await press("Entreno");await click(page.locator('.day-card[data-day="3p1-a"]'));
    await click(page.locator("[data-before] summary"));
    for (const [k,v] of Object.entries({sleep:"Bueno",energy:"Alta",pain:"Ninguna",fatigue:"Baja"}))
      await click(page.locator(`[data-pulse="${k}"][data-answer="${v}"]`));
    await view("[data-before]","entrevista");
    assert.deepEqual((await read()).wellness.filter(w=>w.date==="2026-12-18"),[
      {date:"2026-12-18",sleep:"Bueno",stress:"Medio",motivation:"Alta",available:"35",energy:"Alta",pain:"Ninguna",fatigue:"Baja"}
    ]);
    await click(page.locator("[data-time-day] summary"));
    assert.match(await page.locator("[data-duration]").innerText(),/35 min.*Elevaciones laterales.*Si queda/);
    await view("[data-duration]","tiempo");
    await page.locator("[data-minutes]").selectOption("120");
    assert.match(await page.locator("[data-duration]").innerText(),/plantilla completa/);
    await press("COMENZAR ENTRENAMIENTO");
    assert.equal((await read()).activeSession.exercises.length,7);
    const card=page.locator(".exercise-card").first(),set=card.locator(".set-card").first();
    await click(card.locator('[data-action="pick-equipment"][data-equipment="Máquina 10"]'));
    await click(card.locator(".coach .coach-step summary"));
    await click(card.locator("[data-action=fill-step]"));
    assert.equal(await card.locator("[data-step]").inputValue(),"2.5");
    assert.equal((await read()).settings.variantSteps,undefined);
    await press("Guardar incremento");
    assert.equal((await read()).settings.variantSteps["3p1-inclinado|máquina 10"],2.5);
    const weight=set.locator("[data-field=weight]");
    await weight.fill("650");await set.locator("[data-field=reps]").fill("8");
    const goal=(await read()).activeSession.exercises[0].workingSets[0].coachGoal;
    assert.equal(goal.weight,65);assert.equal(goal.copied,false);
    await click(set.locator('[data-value="Limpia"]'));
    await view(".form-check","tecnica");
    await click(set.locator("[data-action=toggle-set]"));
    assert.match(await page.locator("#modal").innerText(),/65 kg/);
    await press("REVISAR");
    assert.equal((await read()).activeSession.timer.status,"idle");
    assert.equal((await read()).activeSession.exercises[0].workingSets[0].completed,false);
    await weight.fill("65");
    await click(card.locator(".gear summary"));
    await card.locator("[data-gear-field=seat]").fill("4");
    await card.locator("[data-gear-field=back]").fill("B");
    await card.locator("[data-gear-field=notes]").fill("Agarre <neutro>");
    await card.locator("[data-weights]").fill("60 62,5 65 70");
    await press("Elegir foto del álbum");
    await click(card.locator(".gear-gallery button"));
    await card.locator(".gear-photo img").waitFor();
    await press("Guardar ficha de equipo");
    const saved=await read();
    assert.deepEqual(saved.history,seed.history);
    assert.deepEqual(saved.settings.gear["3p1-inclinado|máquina 10"].weights,[60,62.5,65,70]);
    await page.reload();
    await click(card.locator(".gear summary"));
    await card.locator(".gear-photo img").waitFor();
    assert.equal(await card.locator("[data-gear-field=seat]").inputValue(),"4");
    assert.match(await card.locator(".gear summary").innerText(),/Agarre <neutro>/);
    await view(".gear .feature-fields","ficha");
    await click(card.locator(".gear summary"));
    await click(set.locator('[data-action=step-up][data-input=weight]'));
    assert.equal(await weight.inputValue(),"70");
    await click(set.locator('[data-action=step-down][data-input=weight]'));
    assert.equal(await weight.inputValue(),"65");
    await click(set.locator("[data-action=toggle-set]"));await press("OMITIR");
    const live=page.locator('[data-review="live"]');
    assert.match(await live.innerText(),/sin RIR registrado/);
    await click(set.locator('[data-action="set-rir"][data-value="0"]'));
    assert.match(await live.innerText(),/RIR 0 frente a 2/);
    await click(live.locator(":scope > summary"));
    await click(live.locator(".review-item summary"));
    await set.locator("[data-field=reps]").fill("5");
    assert.match(await live.innerText(),/65 kg × 5.*RIR 0/);
    await set.locator("[data-field=reps]").fill("8");
    await click(live.locator(":scope > summary"));
    await click(page.locator("[data-survey] summary"));
    await click(page.locator("[data-pulse=difficulty][data-answer='Difícil']"));
    await click(page.locator("[data-pulse=reserve][data-answer=Poca]"));
    await page.locator("[data-hardest]").selectOption("3p1-inclinado");
    assert.equal(await page.locator("[data-hardest] option").count(),2);
    await view("[data-survey]","valoracion");
    await page.reload();
    assert.equal((await read()).activeSession.exitSurvey.reserve,"Poca");
    await weight.fill("650");await press("FINALIZAR ENTRENAMIENTO");await press("GUARDAR PARCIAL");
    await press("REVISAR");assert.deepEqual((await read()).history,seed.history);
    await weight.fill("65");
    await press("FINALIZAR ENTRENAMIENTO");await press("GUARDAR PARCIAL");
    await click(page.locator("[data-survey] summary"));
    await click(page.locator("[data-pulse=accuracy][data-answer=Altos]"));
    await click(page.locator(".report > summary"));
    assert.match(await page.locator("[data-coach-week]").innerText(),/Press inclinado.*altos: 1/s);
    const closed=await read();
    assert.deepEqual(closed.history[0].exitSurvey,{difficulty:"Difícil",reserve:"Poca",hardest:"3p1-inclinado",accuracy:"Altos"});
    assert.deepEqual(closed.history.slice(1),seed.history);assert.equal(closed.history[0].exercises[0].workingSets[0].weight,"65");
    assert.match(await home.innerText(),/RIR 0 frente a 2/);
    await press("Historial");
    const last=page.locator(".history-item").first();
    await click(last.locator("summary").first());
    await click(last.locator('[data-review="history"] > summary'));
    await click(last.locator(".review-item summary"));
    assert.equal(await last.locator(".review-item li").count(),1);
    assert.match(await last.locator(".review-item").innerText(),/Propuesta: 65 kg.*Exigente · Limpia/);
    assert.match(await last.locator(".review-item").innerText(),/65 kg × 8.*RIR 0/);
    assert.deepEqual(await read(),closed);
    await click(last.locator("[data-action=edit-history]"));
    await click(last.locator('[data-value="Mejorable"]').first());
    await last.locator("[data-history-field=weight][data-series=working]").first().fill("650");
    await press("GUARDAR CAMBIOS");await press("REVISAR");await press("CANCELAR EDICIÓN");
    assert.deepEqual(await read(),closed);
    await press("Evolución");
    await click(page.locator(".trainer-profile summary"));
    assert.match(await page.locator(".trainer-profile").innerText(),/Exigente: 1/);
    assert.match(await page.locator(".trainer-profile").innerText(),/Tu patrón a 65 kg/);
    await view(".trainer-profile","memoria");
    await press("Ajustes");
    const file=page.waitForEvent("download");await press("EXPORTAR DATOS");
    const bytes=await readFile(await (await file).path());
    assert.deepEqual(JSON.parse(bytes).settings.gear,saved.settings.gear);
    assert.doesNotMatch(bytes.toString(),/data:image/);
    await page.locator("#import-input").setInputFiles({name:"v5.json",mimeType:"application/json",buffer:bytes});
    await press("IMPORTAR");assert.deepEqual(await read(),closed);
    await press("Evolución");await click(page.locator(".album > summary"));await page.locator(".photos img").waitFor();
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

// Migración real de interfaz: servimos los archivos del commit publicado 9.5,
// no solo un número de versión cambiado. Mismo origen, datos sintéticos.
async function releaseUpgradeScenario(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    previousRelease=true;
    const page=await context.newPage();page.setDefaultTimeout(7500);
    const press=label=>page.getByRole("button",{name:label,exact:true}).click();
    const raw=()=>page.evaluate(()=>localStorage.getItem("entreno.data"));
    await page.goto(origin);await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.match(await page.locator("script").first().getAttribute("src"),/9\.5/);
    await press("VER ENTRENAMIENTO A");await press("COMENZAR ENTRENAMIENTO");
    const set=page.locator(".set-card").first();
    await set.locator('[data-field=weight]').fill("42.5");
    await set.locator('[data-field=reps]').fill("8");
    await set.locator('[data-action=toggle-set]').click();await press("OMITIR");
    await press("FINALIZAR ENTRENAMIENTO");await press("GUARDAR PARCIAL");
    await press("VER ENTRENAMIENTO B");await press("COMENZAR ENTRENAMIENTO");
    await page.locator(".set-card").first().locator('[data-field=weight]').fill("70");
    await press("PAUSAR ENTRENAMIENTO");
    const saved=await raw();
    const key="entreno.backup.before-import";
    await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,saved]);
    previousRelease=false;
    await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update();});
    await page.evaluate(async()=>{
      const r=await navigator.serviceWorker.ready;
      for(let i=0;i<100&&!r.waiting;i++)await new Promise(resolve=>setTimeout(resolve,100));
      if(!r.waiting)throw Error("Falta worker 9.8");
    });
    await page.close();
    const next=await context.newPage();await next.goto(new URL("/probe",origin).href);
    await next.evaluate(async()=>{
      const reg=await navigator.serviceWorker.getRegistration("/entreno/");
      for(let i=0;i<100;i++){
        if(reg.active?.state==="activated"&&!reg.waiting&&!(await caches.has("entreno-3p1-static-9.5"))&&await caches.has("entreno-3p1-static-9.8"))return;
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      throw Error("Falta relevo 9.8");
    });
    await context.setOffline(true);
    assert.ok((await next.goto(origin)).fromServiceWorker());
    assert.match(await next.locator("script").first().getAttribute("src"),/9\.8/);
    assert.equal(await next.evaluate(()=>localStorage.getItem("entreno.data")),saved);
    assert.equal(await next.evaluate(k=>localStorage.getItem(k),key),saved);
    await next.getByRole("button",{name:"REANUDAR SESIÓN",exact:true}).click();
    assert.equal(await next.locator(".set-card").first().locator('[data-field=weight]').inputValue(),"70");
    assert.equal(await next.evaluate(()=>JSON.parse(localStorage.getItem("entreno.data")).history[0].exercises[0].workingSets[0].weight),"42.5");
    console.log("✓ Actualización real 9.5 → 9.8, historial, copia y sesión pausada intactos sin red");
  } finally {previousRelease=false;await context.close();}
}

try {
  const onlyPlanning = process.argv.includes("--planning-only");
  const onlyUpgrade = process.argv.includes("--upgrade-only");
  const onlyPwa=process.argv.includes("--pwa-only");
  const onlyCoach=process.argv.includes("--coach-only");
  const only98=process.argv.includes("--98-only");
  const only95=process.argv.includes("--95-only");
  const onlyLab=process.argv.includes("--lab-only");
  const onlyPersonal=process.argv.includes("--personal-only");
  const onlyJournal=process.argv.includes("--journal-only");
  const channels = process.argv.slice(2).filter(arg => !["--98-only","--95-only","--lab-only","--planning-only","--upgrade-only","--pwa-only","--coach-only","--personal-only","--journal-only"].includes(arg));
  for (const channel of channels.length ? channels : ["chrome","msedge"]) {
    const browser = await chromium.launch({ channel, headless:true, chromiumSandbox:true });
    try {
      for (const [width,height] of onlyUpgrade?[]:[[390,844],[1280,800],[375,812],[430,932]]) {
        if(onlyPwa){await pwaScenario(browser,width,height);console.log(`✓ ${channel} ${width}×${height} · PWA, foco y permisos`);continue;}
        if(!onlyPlanning && !onlyCoach && !onlyJournal && !onlyPersonal && !onlyLab && !only95)await training98(browser,width,height);
        if(only98){console.log("✓",channel,width,height,"9.6–9.8");continue;}
        if(!onlyPlanning && !onlyCoach && !onlyJournal && !onlyPersonal && !onlyLab)await training95(browser,width,height);
        if(only95){console.log("✓",channel,width,height,"9.3–9.5");continue;}
        if(!onlyPlanning && !onlyCoach && !onlyJournal && !onlyPersonal)await labScenario(browser,width,height);
        if(onlyLab){console.log("✓",channel,width,height,"9.0–9.2");continue;}
        if(!onlyPlanning && !onlyCoach && !onlyJournal)await personalScenario(browser,width,height);
        if(onlyPersonal){console.log(`✓ ${channel} ${width}×${height} · 8.7 a 8.9`);continue;}
        if(!onlyPlanning && !onlyCoach)await journalScenario(browser,width,height);
        if(onlyJournal){console.log(`✓ ${channel} ${width}×${height} · informes y equipo`);continue;}
        if(!onlyPlanning)await coachScenario(browser,width,height);
        if(onlyCoach){console.log(`✓ ${channel} ${width}×${height} · entrenador y semana`);continue;}
        if (!onlyPlanning) await flexibleScenario(browser,width,height);
        if (!onlyPlanning) await scenario(browser,width,height);
        await planningScenario(browser,width,height);
        if (!onlyPlanning) await adaptiveScenario(browser,width,height);
        if (!onlyPlanning) await inheritedScenario(browser,width,height);
        if (!onlyPlanning) await pwaScenario(browser,width,height);
        console.log(`✓ ${channel} ${browser.version()}, ${width}×${height} · ${onlyPlanning ? "planificación" : "sesión, ciclo y experiencia adaptativa"}`);
      }
      if(!onlyPlanning && !onlyPwa && !onlyCoach && !onlyJournal && !onlyPersonal && !onlyLab && !only95 && !only98)await releaseUpgradeScenario(browser);
    } finally { await browser.close(); }
  }
} finally { server.close(); }
