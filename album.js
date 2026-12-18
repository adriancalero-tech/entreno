"use strict";

const Album=(()=>{
  const maxBytes=48*1024*1024, maxPhotos=100;
  const fail=()=>{throw Error("Álbum o imagen no válidos. No se ha importado nada.");};
  function open(){
    return new Promise((resolve,reject)=>{
      if (!window.indexedDB) return reject(Error("Álbum no disponible en este navegador."));
      const req=indexedDB.open("entreno-3p1-album",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("photos",{keyPath:"id"});
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  async function transact(additions=[],remove=null) {
    const db=await open();
    try {
      return await new Promise((resolve,reject)=>{
        const writing=additions.length||remove!==null;
        const tx=db.transaction("photos",writing?"readwrite":"readonly");
        const store=tx.objectStore("photos");
        let reason;
        tx.oncomplete=()=>resolve(all.result);
        tx.onabort=()=>reject(Error(reason||"No se pudo guardar el álbum. Revisa el espacio disponible."));
        const all=store.getAll();
        all.onsuccess=()=>{
          if (!writing) return;
          const rows=all.result;
          if (storage.readError) reason="Datos en recuperación.";
          else if (additions.some(p=>rows.some(r=>r.id===p.id))) reason="Hay fotos que ya existen. No se importó ninguna.";
          else if (additions.length && (rows.length+additions.length>maxPhotos ||
            JSON.stringify([...rows,...additions]).length>maxBytes-1024)) reason="El álbum supera el límite local de 100 fotos o 48 MB.";
          if (reason) {tx.abort();return;}
          if (remove!==null) store.delete(remove);
          for (const p of additions) store.add(p);
        };
      });
    } finally {db.close();}
  }
  async function jpeg(file) {
    if (!file.size || file.size>16*1024*1024 || !/^image\/(jpeg|png|webp)$/.test(file.type)) fail();
    const url=URL.createObjectURL(file), img=new Image();
    try {
      img.src=url;await img.decode();
      const f=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(img.naturalWidth*f));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*f));
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL("image/jpeg",.8);
      if (!data.startsWith("data:image/jpeg;base64,/9j/") || data.length>2_000_000) fail();
      return data;
    } finally { URL.revokeObjectURL(url); }
  }
  async function importFile(file) {
    if (file.size>maxBytes) fail();
    const album=JSON.parse(await file.text());
    if (album?.format!=="entreno-album-1" || !Array.isArray(album.photos) ||
        !album.photos.length || album.photos.length>maxPhotos) fail();
    const rows=[], ids=new Set();
    for (const entry of album.photos) {
      if (!entry || typeof entry!=="object") fail();
      const {id,date,data}=entry;
      if (typeof id!=="string" || !/^[a-z0-9-]{1,80}$/.test(id) || ids.has(id) || !Insights.validDay(date) ||
          typeof data!=="string" || data.length>2_000_000 || !data.startsWith("data:image/jpeg;base64,/9j/")) fail();
      ids.add(id);
      try {
        const bytes=Uint8Array.from(atob(data.slice(23)),v=>v.charCodeAt(0));
        rows.push({id,date,data:await jpeg(new Blob([bytes],{type:"image/jpeg"}))});
      } catch {fail();}
    }
    await transact(rows);
  }
  function panel(){
    return `<details class="panel album"><summary>Fotos de evolución · privadas</summary>
      <p class="small muted">Solo en este navegador. Copias reducidas a 900 px. El JSON de entrenos no incluye las fotos. El álbum se exporta sin cifrar.</p>
      <label>Fecha de la foto<input type="date" data-photo-day value="${Insights.dateKey()}" max="${Insights.dateKey()}"></label>
      <label>Añadir foto (JPG, PNG o WebP)<input type="file" data-photo accept="image/jpeg,image/png,image/webp"></label>
      <button class="button secondary" data-action="export-photos">Exportar álbum</button>
      <label>Importar álbum sin reemplazar fotos<input data-album type="file" accept=".json"></label>
      <div class="photos"></div></details>`;
  }

async function show(panel) {
    const grid=panel.querySelector(".photos");
    grid.replaceChildren();
    if (!panel.open || storage.readError) return;
    try {
      const photos=await transact();
      if (!panel.open || !panel.isConnected) return;
      grid.innerHTML=photos.sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<figure>
        <img loading="lazy" alt="Evolución" src="${escapeHtml(p.data)}"><figcaption>${escapeHtml(p.date)}</figcaption>
        <button class="button secondary" data-action="remove-photo" data-photo-id="${escapeHtml(p.id)}">Eliminar foto</button></figure>`).join("")||"Sin fotos.";
    } catch {grid.textContent="No se pudo abrir el álbum local.";}
  }
  async function handle(el){
    const panel=el.closest(".album");
    try {
      if (el.dataset.action==="export-photos") {
        const photos=await transact();
        if (!photos.length) return notify("No hay fotos que exportar.");
        return downloadJson(JSON.stringify({format:"entreno-album-1",photos}),"entreno-album");
      }
      if (el.dataset.action==="remove-photo") {
        await transact([],el.dataset.photoId);
      } else {
        const file=el.files[0];el.value="";
        if (!file) return;
        if (el.hasAttribute("data-album")) await importFile(file);
        else {
          const date=panel.querySelector("[data-photo-day]").value;
          if (!Insights.validDay(date)||date>Insights.dateKey()) return notify("Revisa la fecha.");
          await transact([{id:uid(),date,data:await jpeg(file)}]);
        }
      }
      await show(panel);notify("Álbum actualizado");
    } catch(e) { notify(e instanceof SyntaxError?"Archivo no válido":e.message); }
  }
  document.addEventListener("toggle",e=>{if(e.target.matches?.(".album"))void show(e.target);},true);
  return {panel,handle,read:()=>transact()};
})();
