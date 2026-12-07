document.addEventListener("DOMContentLoaded",async()=>{
    const e=document.getElementById("rn-view-lista"),
          t=document.getElementById("rn-view-form"),
          n=document.getElementById("rn-tbody"),
          o=document.getElementById("rn-search-input"),
          a=document.getElementById("rn-filter-estado"),
          fh=document.getElementById("rn-filter-hosp"),
          r=document.getElementById("rn-new-btn"),
          i=document.getElementById("rn-import-btn"),
          s=document.getElementById("rn-btn-cancelar"),
          d=document.getElementById("rn-registro-form"),
          l=document.getElementById("rn-edit-id"),
          c=document.getElementById("rn-loading"),
          m=document.getElementById("rn-pagination"),
          p=document.getElementById("rn-guardar-text"),
          u=document.getElementById("rn-guardar-spinner"),
          cmdBar=document.querySelector(".rn-commands");

    let g=[],y=null,_=null,E=!1,f=!1,v=1,h=0,isFetching=!1,autoTimer=null;

    // Verificar sesión activa
    const {data:{session:authSession}}=await supabaseClient.auth.getSession();
    if(!authSession){window.location.replace("../../index.html");return;}

    let userRole=sessionStorage.getItem("userRole")||"";
    if(!userRole){
        const {data:perf}=await supabaseClient.from("perfiles").select("roles(nombre)").eq("id_usuario",authSession.user.id).single();
        userRole=perf?.roles?.nombre||"Usuario General";
        sessionStorage.setItem("userRole",userRole);
    }
    const isConsultaTemporales="Consulta Temporales"===userRole;

    (function(){var gv=document.getElementById("global-volver-btn");gv&&(gv.style.display="none")})();
    (function(){
        var inp=document.getElementById("rn-search-input"),clr=document.getElementById("rn-search-clear");
        if(!inp||!clr)return;
        function toggleClr(){clr.style.display=inp.value.trim()?"":"none"}
        inp.addEventListener("input",toggleClr);
        clr.addEventListener("click",function(){
            inp.value="";clr.style.display="none";inp.focus();
            var fEst=document.getElementById("rn-filter-estado");
            if(!(fEst&&fEst.value)){fEst&&(fEst.value="");w();}
            x();
        });
        toggleClr();
    })();

    const esc=str=>String(str??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    const I=val=>{if(!val)return"—";const dt=new Date(val+"T00:00:00");return isNaN(dt)?val:dt.toLocaleDateString("es-PE",{day:"2-digit",month:"2-digit",year:"numeric"})};
    const fmtDateTime=val=>{if(!val)return"—";const dt=new Date(val);return isNaN(dt)?val:dt.toLocaleString("es-PE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})};
    const $=val=>{if(!val)return"";const parts=val.split("T")[0].split("-");return 3!==parts.length?val:`${parts[2]}/${parts[1]}/${parts[0]}`};
    const w=()=>{y=null;_=null;E=!1;f=!1;v=1};
    const getHospVal=()=>{const val=(fh?.value||"").toUpperCase();if("HOSPITALIZADO"===val||"SI"===val)return"SI";if("NO HOSPITALIZADO"===val||"NO"===val)return"NO";return"";};

    const B=(query,search,est,hosp)=>{
        if(est)query=query.eq("estado_temporal",est.toUpperCase());
        if("SI"===hosp)query=query.eq("hospitalizado",true);
        else if("NO"===hosp)query=query.eq("hospitalizado",false);
        if(search){
            const t=search,digits=t.replace(/[^0-9]/g,""),sinE=t.replace(/^E-\s*/i,""),ors=[];
            ors.push(`cod_temporal.ilike.%${t}%`);
            sinE!==t&&ors.push(`cod_temporal.ilike.%${sinE}%`);
            digits&&digits!==t&&digits!==sinE&&ors.push(`cod_temporal.ilike.%${digits}%`);
            /^\d+$/.test(t)&&ors.push(`cod_temporal.ilike.%E-${t}%`);
            ors.push(`nombre_rn.ilike.%${t}%`);
            ors.push(`nombre_mama.ilike.%${t}%`);
            ors.push(`establecimiento.ilike.%${t}%`);
            digits&&(ors.push(`num_doc_mama.ilike.%${digits}%`),ors.push(`num_doc_papa.ilike.%${digits}%`));
            query=query.or(ors.join(","));
        }
        return query;
    };

    const x=async(dir="first",silent=!1)=>{
        if(isFetching)return;
        isFetching=!0;
        try{
            if(!silent){
                c.style.display="block";
                document.getElementById("rn-table").style.display="none";
            }
            const search=(o.value||"").trim(),est=a.value,hosp=getHospVal();
            let q=supabaseClient.from("recien_nacidos_temporales").select("*").limit(21);
            "next"===dir&&y?(q=q.lt("creado_en",y).order("creado_en",{ascending:!1}),v++):
            "prev"===dir&&_?(q=q.gt("creado_en",_).order("creado_en",{ascending:!0}),v--):
            "refresh"===dir&&v>1&&_?(q=q.lte("creado_en",_).order("creado_en",{ascending:!1})):
            q=q.order("creado_en",{ascending:!1});
            q=B(q,search,est,hosp);

            const {data:rows,error:err}=await q;
            if(!silent){
                c.style.display="none";
                document.getElementById("rn-table").style.display="";
            }
            if(err){
                console.error("[RN] Error al cargar:",err.message);
                silent||(n.innerHTML='<tr><td colspan="10" style="text-align:center; padding:30px; color:#ef4444;">Error al cargar registros</td></tr>');
                return;
            }
            let list=rows||[];
            "prev"===dir&&list.reverse();
            const pageRows=list.length>20?list.slice(0,20):list;
            g=pageRows;
            if(pageRows.length>0){
                y=pageRows[pageRows.length-1].creado_en;
                _=pageRows[0].creado_en;
                let qPrev=supabaseClient.from("recien_nacidos_temporales").select("*",{count:"exact",head:!0}).gt("creado_en",_);
                qPrev=B(qPrev,search,est,hosp);
                const {count:cPrev}=await qPrev;f=(cPrev||0)>0;
                let qNext=supabaseClient.from("recien_nacidos_temporales").select("*",{count:"exact",head:!0}).lt("creado_en",y);
                qNext=B(qNext,search,est,hosp);
                const {count:cNext}=await qNext;E=(cNext||0)>0;
            }else{E=!1;f=!1;}

            let qCount=supabaseClient.from("recien_nacidos_temporales").select("*",{count:"exact",head:!0});
            qCount=B(qCount,search,est,hosp);
            const {count:totalCount,error:cntErr}=await qCount;
            cntErr||(h=totalCount||0);
            T();
        }finally{
            isFetching=!1;
        }
    };

    const startAutoRefresh=()=>{
        if(autoTimer)clearInterval(autoTimer);
        autoTimer=setInterval(()=>{
            if(document.hidden||isFetching)return;
            if("none"!==t.style.display||"none"===e.style.display)return;
            const detOv=document.getElementById("rn-detalle-overlay");
            if(detOv&&"none"!==detOv.style.display)return;
            if(document.querySelector(".import-overlay"))return;
            const revOv=document.getElementById("rn-revisor-overlay");
            if(revOv&&"none"!==revOv.style.display)return;
            x("refresh",!0);
        },12000);
    };

    const renderHospBadge=row=>{
        if(!row.hospitalizado)return'<span style="color:#94a3b8; font-size:12px;">No</span>';
        const detalle=[row.servicio_hosp,row.cama_hosp?`Cama ${row.cama_hosp}`:""].filter(Boolean).join(" · ");
        return`<div style="display:flex; flex-direction:column; gap:2px;"><span style="display:inline-block; width:fit-content; padding:3px 9px; border-radius:4px; font-size:11px; font-weight:700; background:#dbeafe; color:#1d4ed8;">HOSPITALIZADO</span>${detalle?`<span style="font-size:11px; color:#475569;">${esc(detalle)}</span>`:""}</div>`;
    };

    const T=()=>{
        if(0===g.length){
            n.innerHTML='<tr><td colspan="10" style="text-align:center; padding:30px; color:#94a3b8;"><i class="fa-solid fa-inbox" style="font-size:2rem; margin-bottom:10px; display:block;"></i>No se encontraron registros</td></tr>';
        }else{
            n.innerHTML=g.map(row=>{
                const est=(row.estado_temporal||"ACTIVO").toUpperCase();
                let badgeClass="estado-activo";
                if("INACTIVO"===est||"CANCELADO"===est)badgeClass="estado-inactivo";
                else if("TRANSFERIDO"===est)badgeClass="estado-transferido";
                else if("FALLECIDO"===est)badgeClass="estado-fallecido";
                const editBtn=isConsultaTemporales?"":`<button class="action-btn-edit rn-edit-btn" data-id="${row.id}" title="Editar"><i class="fa-solid fa-pen-to-square"></i></button>`;
                return`
                <tr data-id="${row.id}">
                    <td style="font-weight:600; color:#0f172a;">${esc(row.cod_temporal)||"—"}</td>
                    <td>${I(row.fecha_registro)}</td>
                    <td>${esc(row.nombre_rn)||"—"}</td>
                    <td>${I(row.fecha_nacimiento)}</td>
                    <td>${row.num_doc_mama?`<span style="font-size:11px; color:#64748b;">${esc(row.tipo_doc_mama||"DOC")}</span> ${esc(row.num_doc_mama)}`:"—"}</td>
                    <td>${esc(row.nombre_mama)||"—"}</td>
                    <td>${esc(row.establecimiento)||"—"}</td>
                    <td>${renderHospBadge(row)}</td>
                    <td><span class="estado-badge ${badgeClass}">${esc(est)}</span></td>
                    <td style="text-align:center; white-space:nowrap;">
                        <button class="action-btn-edit rn-detail-btn" data-id="${row.id}" title="Ver detalle" style="color:#2563eb;"><i class="fa-solid fa-eye"></i></button>
                        ${editBtn}
                    </td>
                </tr>`;
            }).join("");
        }
        L();
    };

    const L=()=>{
        renderPaginacion({contenedor:m,pagina:v,totalPaginas:Math.max(1,Math.ceil(h/20)),habilitarAnterior:f,habilitarSiguiente:E,alAnterior:()=>x("prev"),alSiguiente:()=>x("next")});
    };

    // Modal de Detalle Completo
    const detOverlay=document.getElementById("rn-detalle-overlay"),
          detCodigo=document.getElementById("rn-det-codigo"),
          detBody=document.getElementById("rn-det-body"),
          detClose=document.getElementById("rn-det-close");
    const openDetalle=row=>{
        detCodigo.textContent=row.cod_temporal||"";
        const cell=(label,val)=>`<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;"><div style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:3px;">${label}</div><div style="font-size:13.5px; font-weight:600; color:#0f172a; word-break:break-word;">${esc(val)||"—"}</div></div>`;
        const hospBlock=row.hospitalizado
            ?`<div style="margin-top:16px; border:1px solid #bfdbfe; background:#eff6ff; border-radius:10px; padding:14px;">
                <div style="font-size:12.5px; font-weight:700; color:#1d4ed8; margin-bottom:10px;"><i class="fa-solid fa-bed-pulse" style="margin-right:6px;"></i>Datos de Hospitalización</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px;">
                    ${cell("Servicio",row.servicio_hosp)}
                    ${cell("Cama",row.cama_hosp)}
                    ${cell("Fecha Ingreso",fmtDateTime(row.fecha_ingreso_hosp))}
                    ${cell("Fecha Alta",fmtDateTime(row.fecha_alta_hosp))}
                </div>
                <div style="display:grid; grid-template-columns:1fr; gap:10px; margin-top:10px;">
                    ${cell("Motivo Hospitalización",row.motivo_hosp)}
                    ${cell("Observaciones",row.observaciones)}
                </div>
            </div>`
            :`<div style="margin-top:16px; border:1px solid #e2e8f0; background:#f8fafc; border-radius:10px; padding:12px 14px; color:#64748b; font-size:13px;"><i class="fa-solid fa-circle-info" style="margin-right:6px;"></i>Sin registro de hospitalización activo.${row.observaciones?` <strong style="color:#334155;">Obs:</strong> ${esc(row.observaciones)}`:""}</div>`;

        detBody.innerHTML=`
            <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px;">
                ${cell("Recién Nacido",row.nombre_rn)}
                ${cell("Fecha de Nacimiento",I(row.fecha_nacimiento))}
                ${cell("Fecha de Registro",I(row.fecha_registro))}
                ${cell("Estado Temporal",(row.estado_temporal||"ACTIVO").toUpperCase())}
                ${cell("Mamá",row.nombre_mama)}
                ${cell("Documento Mamá",row.num_doc_mama?`${row.tipo_doc_mama||"DNI"} ${row.num_doc_mama}`:"—")}
                ${cell("Establecimiento",row.establecimiento)}
                ${cell("Establecimiento Origen",row.establecimiento_origen)}
                ${cell("Documento Papá",row.num_doc_papa?`${row.tipo_doc_papa||"DNI"} ${row.num_doc_papa}`:"—")}
                ${cell("Tipo Seguro Papá",row.tipo_seguro_papa)}
            </div>
            ${hospBlock}`;
        detOverlay.style.display="flex";
    };
    detClose&&detClose.addEventListener("click",()=>detOverlay.style.display="none");
    detOverlay&&detOverlay.addEventListener("click",ev=>{ev.target===detOverlay&&(detOverlay.style.display="none")});

    o.addEventListener("keydown",ev=>{"Enter"===ev.key&&(w(),x())});
    a.addEventListener("change",()=>{w();x()});
    fh&&fh.addEventListener("change",()=>{w();x()});

    const D=()=>{
        e.style.display="";t.style.display="none";cmdBar.style.display="";
        window.adjustWelcomeTextVisibility&&window.adjustWelcomeTextVisibility();
        var gv=document.getElementById("global-volver-btn");gv&&(gv.style.display="none");
    };
    const C=(row=null)=>{
        if(isConsultaTemporales)return;
        e.style.display="none";t.style.display="";cmdBar.style.display="none";
        var gv=document.getElementById("global-volver-btn");gv&&(gv.style.display="");
        d.reset();l.value="";p.textContent="Guardar";
        const now=new Date,dd=String(now.getDate()).padStart(2,"0"),mm=String(now.getMonth()+1).padStart(2,"0"),yyyy=now.getFullYear(),fReg=document.getElementById("rn-fecha-registro");
        fReg.value=`${dd}/${mm}/${yyyy}`;fReg.dataset.calDateValue=`${yyyy}-${mm}-${dd}`;
        ["rn-tipo-doc-mama","rn-tipo-doc-papa","rn-tipo-seguro-papa","rn-estado-temporal"].forEach(id=>{const el=document.getElementById(id);el&&el.customDropdownUpdate&&el.customDropdownUpdate()});
        if(row){
            l.value=row.id;p.textContent="Actualizar";
            let cod=row.cod_temporal||"";cod.startsWith("E-")&&(cod=cod.substring(2));
            document.getElementById("rn-cod-temporal").value=cod;
            const fr=row.fecha_registro||"",fRegEl=document.getElementById("rn-fecha-registro");
            fRegEl.value=$(fr);fRegEl.dataset.calDateValue=fr;
            document.getElementById("rn-nombre-rn").value=row.nombre_rn||"";
            const fn=row.fecha_nacimiento||"",fNacEl=document.getElementById("rn-fecha-nacimiento");
            fNacEl.value=$(fn);fNacEl.dataset.calDateValue=fn;
            const normDoc=v=>{if(!v)return"";const u=v.toUpperCase().trim();return u.includes("EXTRANJER")?"CARNET_EXT":u.includes("CEDULA")||u.includes("IDENTI")?"CEDULA_IDEN":u};
            document.getElementById("rn-tipo-doc-mama").value=normDoc(row.tipo_doc_mama)||"DNI";
            document.getElementById("rn-num-doc-mama").value=row.num_doc_mama?String(row.num_doc_mama):"";
            document.getElementById("rn-nombre-mama").value=row.nombre_mama||"";
            document.getElementById("rn-establecimiento").value=row.establecimiento||"";
            document.getElementById("rn-tipo-doc-papa").value=normDoc(row.tipo_doc_papa)||"";
            document.getElementById("rn-num-doc-papa").value=row.num_doc_papa?String(row.num_doc_papa):"";
            document.getElementById("rn-tipo-seguro-papa").value=row.tipo_seguro_papa||"";
            let est=(row.estado_temporal||"ACTIVO").toUpperCase();"ACTIVO"!==est&&"CANCELADO"!==est&&(est="ACTIVO");
            document.getElementById("rn-estado-temporal").value=est;
            ["rn-tipo-doc-mama","rn-tipo-doc-papa","rn-tipo-seguro-papa","rn-estado-temporal"].forEach(id=>{const el=document.getElementById(id);el&&el.customDropdownUpdate&&el.customDropdownUpdate()});
        }
        window.adjustWelcomeTextVisibility&&window.adjustWelcomeTextVisibility();
    };

    r.addEventListener("click",()=>C());
    s.addEventListener("click",D);
    n.addEventListener("click",ev=>{
        const btnDet=ev.target.closest(".rn-detail-btn");
        if(btnDet){const row=g.find(item=>item.id===btnDet.dataset.id);row&&openDetalle(row);return;}
        const btnEdit=ev.target.closest(".rn-edit-btn");
        if(btnEdit&&!isConsultaTemporales){const row=g.find(item=>item.id===btnEdit.dataset.id);row&&C(row);}
    });

    d.addEventListener("submit",async ev=>{
        ev.preventDefault();
        if(isConsultaTemporales)return;
        const ok=(()=>{
            const errs=[];
            const f1=document.getElementById("rn-cod-temporal");f1.value.trim()||errs.push({el:f1,msg:"El Código Temporal es obligatorio"});
            const f2=document.getElementById("rn-fecha-registro");f2.value.trim()||errs.push({el:f2,msg:"La Fecha de Registro es obligatoria"});
            const f3=document.getElementById("rn-nombre-rn");f3.value.trim()||errs.push({el:f3,msg:"El nombre del Recién Nacido es obligatorio"});
            const f4=document.getElementById("rn-fecha-nacimiento");f4.value.trim()||errs.push({el:f4,msg:"La Fecha de Nacimiento es obligatoria"});
            const f5=document.getElementById("rn-num-doc-mama");f5.value.trim()||errs.push({el:f5,msg:"El documento de la madre es obligatorio"});
            const f6=document.getElementById("rn-nombre-mama");f6.value.trim()||errs.push({el:f6,msg:"El nombre de la madre es obligatorio"});
            if(0===errs.length)return!0;
            const first=errs[0];
            window.showSystemTooltip&&window.showSystemTooltip(first.msg,!0);
            first.el&&first.el.focus&&(first.el.focus(),first.el.scrollIntoView?.({behavior:"smooth",block:"center"}));
            return!1;
        })();
        if(!ok)return;

        const rawCod=document.getElementById("rn-cod-temporal").value.trim().toUpperCase(),
              cod=rawCod.startsWith("E-")?rawCod:"E-"+rawCod,
              nomRn=document.getElementById("rn-nombre-rn").value.trim();
        u.style.display="";p.style.visibility="hidden";
        const getIsoDate=id=>{const el=document.getElementById(id);return el.dataset.calDateValue||(val=>{if(!val)return"";const pts=val.split("/");return 3!==pts.length?val:`${pts[2]}-${pts[1].padStart(2,"0")}-${pts[0].padStart(2,"0")}`})(el.value)||null};
        const payload={
            cod_temporal:cod,
            fecha_registro:getIsoDate("rn-fecha-registro")||(new Date).toISOString().split("T")[0],
            nombre_rn:nomRn,
            fecha_nacimiento:getIsoDate("rn-fecha-nacimiento"),
            tipo_doc_mama:document.getElementById("rn-tipo-doc-mama").value||null,
            num_doc_mama:document.getElementById("rn-num-doc-mama").value.trim()||null,
            nombre_mama:document.getElementById("rn-nombre-mama").value.trim()||null,
            establecimiento:document.getElementById("rn-establecimiento").value.trim()||null,
            tipo_doc_papa:document.getElementById("rn-tipo-doc-papa").value||null,
            num_doc_papa:document.getElementById("rn-num-doc-papa").value.trim()||null,
            tipo_seguro_papa:document.getElementById("rn-tipo-seguro-papa").value||null,
            estado_temporal:document.getElementById("rn-estado-temporal").value||"ACTIVO"
        };
        const editId=l.value;
        let res;
        if(editId)res=await supabaseClient.from("recien_nacidos_temporales").update(payload).eq("id",editId);
        else{const {data:{session:sess}}=await supabaseClient.auth.getSession();payload.creado_por=sess?.user?.id||null;res=await supabaseClient.from("recien_nacidos_temporales").insert(payload);}
        u.style.display="none";p.style.visibility="";
        if(res.error){
            const msg=res.error.message.includes("duplicate")?`El código temporal "${cod}" ya existe.`:`Error: ${res.error.message}`;
            window.showSystemTooltip&&window.showSystemTooltip(msg,!0);return;
        }
        window.showSystemTooltip&&window.showSystemTooltip(editId?"Registro actualizado correctamente.":"Registro creado correctamente.");
        D();x();
    });

    // Importador Excel (solo roles 1, 2 y 3)
    const S=()=>{
        const ov=document.createElement("div");
        ov.className="import-overlay";
        ov.innerHTML='\n            <div class="import-modal">\n                <div class="import-modal-header">\n                    <h3><i class="fa-solid fa-file-excel" style="color:#15803d; margin-right:8px;"></i>Importar desde Excel</h3>\n                    <button class="import-modal-close" id="import-close"><i class="fa-solid fa-xmark"></i></button>\n                </div>\n                <div class="import-modal-body" id="import-body">\n                    <div class="drop-zone" id="import-dropzone">\n                        <div class="drop-zone-icon"><i class="fa-solid fa-cloud-arrow-up"></i></div>\n                        <div class="drop-zone-text">Arrastra tu archivo Excel aquí</div>\n                        <div class="drop-zone-hint">o haz clic para seleccionar (.xlsx, .xls)</div>\n                        <input type="file" id="import-file-input" accept=".xlsx,.xls" style="display:none;">\n                    </div>\n                </div>\n                <div class="import-modal-footer" id="import-footer" style="display:none;">\n                    <div id="import-stats-container"></div>\n                    <div style="display:flex; gap:10px;">\n                        <button class="btn-module" id="import-cancel-btn" style="padding:10px 20px;">Cancelar</button>\n                        <button class="btn-module primary" id="import-confirm-btn" style="padding:10px 20px;" disabled>\n                            <span id="import-confirm-text">Importar</span>\n                            <i id="import-confirm-spinner" class="fa-solid fa-circle-notch fa-spin" style="display:none; margin-left:6px;"></i>\n                        </button>\n                    </div>\n                </div>\n            </div>\n        ';
        document.body.appendChild(ov);
        const dz=document.getElementById("import-dropzone"),fi=document.getElementById("import-file-input"),cl=document.getElementById("import-close");
        const closeModal=()=>{ov.style.opacity="0";setTimeout(()=>ov.remove(),300)};
        cl.addEventListener("click",closeModal);
        ov.addEventListener("click",ev=>{ev.target===ov&&closeModal()});
        dz.addEventListener("click",()=>fi.click());
        dz.addEventListener("dragover",ev=>{ev.preventDefault();dz.classList.add("drag-over")});
        dz.addEventListener("dragleave",()=>dz.classList.remove("drag-over"));
        dz.addEventListener("drop",ev=>{ev.preventDefault();dz.classList.remove("drag-over");ev.dataTransfer.files[0]&&readFile(ev.dataTransfer.files[0])});
        fi.addEventListener("change",ev=>{ev.target.files[0]&&readFile(ev.target.files[0])});
        document.getElementById("import-cancel-btn")?.addEventListener("click",closeModal);

        let parsed=[];
        const readFile=async file=>{
            dz.innerHTML=`<div class="drop-zone-icon"><i class="fa-solid fa-circle-notch fa-spin" style="color:#3b82f6;"></i></div><div class="drop-zone-text">Procesando ${file.name}...</div>`;
            try{
                const buf=await file.arrayBuffer(),wb=XLSX.read(buf,{type:"array",cellDates:!0}),ws=wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(ws,{defval:""});
                if(0===rows.length)return void(dz.innerHTML='<div class="drop-zone-icon"><i class="fa-solid fa-triangle-exclamation" style="color:#d97706;"></i></div><div class="drop-zone-text" style="color:#d97706;">El archivo no contiene datos</div>');
                const colMap={"COD.TEMPORAL":"cod_temporal","COD. TEMPORAL":"cod_temporal",CODTEMPORAL:"cod_temporal","FECHA DE REGISTRO":"fecha_registro","APELLIDOS Y NOMBRES RN":"nombre_rn","FECHA DE NACIMIENTO":"fecha_nacimiento","TIPO DE DOCUMENTO MAMA":"tipo_doc_mama","NÚMERO DE DOCUMENTO MAMA":"num_doc_mama","NUMERO DE DOCUMENTO MAMA":"num_doc_mama","APELLIDOS Y NOMBRES MAMA":"nombre_mama","ESTABLECIMIENTO DE SALUD":"establecimiento","TIPO DE DOCUMENTO PAPA":"tipo_doc_papa","NÚMERO DE DOCUMENTO PAPA":"num_doc_papa","NUMERO DE DOCUMENTO PAPA":"num_doc_papa","TIPO SEGURO DEL PAPA":"tipo_seguro_papa","ESTADO TEMPORAL":"estado_temporal"};
                const norm=s=>(s||"").toString().trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),mapped={};
                Object.keys(rows[0]).forEach(k=>{const nk=norm(k);for(const[mKey,mCol]of Object.entries(colMap))if(nk===norm(mKey)){mapped[k]=mCol;break}});
                const {data:existing}=await supabaseClient.from("recien_nacidos_temporales").select("cod_temporal"),existSet=new Set((existing||[]).map(r=>(r.cod_temporal||"").toUpperCase()));
                parsed=rows.map((r,idx)=>{
                    const obj={_rowNum:idx+2,_status:"ok"};
                    for(const[k,col]of Object.entries(mapped)){
                        let val=r[k];
                        if("fecha_registro"===col||"fecha_nacimiento"===col){
                            if(val instanceof Date&&!isNaN(val))val=val.toISOString().split("T")[0];
                            else if("string"==typeof val&&val.includes("/")){const pts=val.split("/");3===pts.length&&(val=`${pts[2]}-${pts[1].padStart(2,"0")}-${pts[0].padStart(2,"0")}`)}
                            else if("number"==typeof val){const d=new Date(86400*(val-25569)*1e3);isNaN(d)||(val=d.toISOString().split("T")[0])}
                        }
                        if("num_doc_mama"===col||"num_doc_papa"===col)val=val?String(val).replace(/\D/g,"")||null:null;
                        "string"==typeof val&&(val=val.trim());
                        obj[col]=val||null;
                    }
                    obj.cod_temporal?existSet.has((obj.cod_temporal||"").toUpperCase())&&(obj._status="dup",obj._msg="Ya existe"):(obj._status="error",obj._msg="Sin código temporal");
                    obj.nombre_rn||(obj._status="error",obj._msg="Sin nombre RN");
                    return obj;
                });
                showPreview(parsed,file.name);
            }catch(err){
                console.error("[RN Import]",err);
                dz.innerHTML=`<div class="drop-zone-icon"><i class="fa-solid fa-circle-xmark" style="color:#ef4444;"></i></div><div class="drop-zone-text" style="color:#ef4444;">Error al leer el archivo</div><div class="drop-zone-hint">${err.message}</div>`;
            }
        };
        const showPreview=(list,fname)=>{
            const body=document.getElementById("import-body"),foot=document.getElementById("import-footer"),btn=document.getElementById("import-confirm-btn"),tot=list.length,okCount=list.filter(r=>"ok"===r._status).length,dupCount=list.filter(r=>"dup"===r._status).length,errCount=list.filter(r=>"error"===r._status).length;
            body.innerHTML=`<div style="margin-bottom:15px;"><span style="font-size:14px; font-weight:600; color:#0f172a;"><i class="fa-solid fa-file-excel" style="color:#15803d; margin-right:6px;"></i>${esc(fname)}</span></div><div class="import-stats"><div class="import-stat total"><i class="fa-solid fa-list"></i> ${tot} filas</div><div class="import-stat nuevos"><i class="fa-solid fa-circle-plus"></i> ${okCount} nuevos</div>${dupCount?`<div class="import-stat duplicados"><i class="fa-solid fa-copy"></i> ${dupCount} duplicados</div>`:""}${errCount?`<div class="import-stat errores"><i class="fa-solid fa-triangle-exclamation"></i> ${errCount} con errores</div>`:""}</div><div class="import-preview-wrapper"><table class="import-preview-table"><thead><tr><th>#</th><th>Cód. Temporal</th><th>Nombre RN</th><th>F. Nacimiento</th><th>Doc. Mamá</th><th>Nombre Mamá</th><th>Establecimiento</th><th>Estado</th><th>Resultado</th></tr></thead><tbody>${list.slice(0,100).map(r=>`<tr class="${"error"===r._status?"row-error":"dup"===r._status?"row-dup":""}"><td>${r._rowNum}</td><td style="font-weight:600;">${esc(r.cod_temporal)||"—"}</td><td>${esc(r.nombre_rn)||"—"}</td><td>${I(r.fecha_nacimiento)}</td><td>${esc(r.num_doc_mama)||"—"}</td><td>${esc(r.nombre_mama)||"—"}</td><td>${esc(r.establecimiento)||"—"}</td><td>${esc(r.estado_temporal)||"—"}</td><td>${"ok"===r._status?'<span style="color:#15803d;">✓ Listo</span>':"dup"===r._status?'<span style="color:#d97706;">⚠ Duplicado</span>':'<span style="color:#dc2626;">✕ '+esc(r._msg||"Error")+"</span>"}</td></tr>`).join("")}${list.length>100?`<tr><td colspan="9" style="text-align:center; color:#94a3b8; padding:10px;">... y ${list.length-100} filas más</td></tr>`:""}</tbody></table></div>`;
            foot.style.display="flex";btn.disabled=0===okCount;btn.onclick=()=>doImport(list.filter(r=>"ok"===r._status),ov);
        };
        const doImport=async(rows,modal)=>{
            const btn=document.getElementById("import-confirm-btn"),txt=document.getElementById("import-confirm-text"),sp=document.getElementById("import-confirm-spinner");
            btn.disabled=!0;sp.style.display="";txt.textContent="Importando...";
            const {data:{session:sess}}=await supabaseClient.auth.getSession(),uid=sess?.user?.id||null;
            let ins=0,fail=0;
            for(let idx=0;idx<rows.length;idx+=50){
                const batch=rows.slice(idx,idx+50).map(r=>({cod_temporal:r.cod_temporal,fecha_registro:r.fecha_registro||(new Date).toISOString().split("T")[0],nombre_rn:r.nombre_rn,fecha_nacimiento:r.fecha_nacimiento||null,tipo_doc_mama:r.tipo_doc_mama||null,num_doc_mama:r.num_doc_mama||null,nombre_mama:r.nombre_mama||null,establecimiento:r.establecimiento||null,tipo_doc_papa:r.tipo_doc_papa||null,num_doc_papa:r.num_doc_papa||null,tipo_seguro_papa:r.tipo_seguro_papa||null,estado_temporal:r.estado_temporal||"ACTIVO",creado_por:uid}));
                const {error:err}=await supabaseClient.from("recien_nacidos_temporales").insert(batch);
                err?(console.error("[RN Import batch]",err.message),fail+=batch.length):ins+=batch.length;
                txt.textContent=`Importando... ${ins+fail}/${rows.length}`;
            }
            sp.style.display="none";
            fail>0?window.showSystemTooltip&&window.showSystemTooltip(`Importación parcial: ${ins} insertados, ${fail} con error.`,!0):window.showSystemTooltip&&window.showSystemTooltip(`✓ ${ins} registros importados correctamente.`);
            modal.style.opacity="0";setTimeout(()=>modal.remove(),300);x();
        };
    };

    i.addEventListener("click",()=>{if(!isConsultaTemporales)S()});

    document.getElementById("rn-fecha-nacimiento").addEventListener("input",function(ev){
        if(ev.inputType&&ev.inputType.startsWith("delete"))return;
        let digits=this.value.replace(/\D/g,"").slice(0,8),out=digits;
        digits.length>2&&(out=digits.slice(0,2)+"/"+digits.slice(2));
        digits.length>4&&(out=digits.slice(0,2)+"/"+digits.slice(2,4)+"/"+digits.slice(4,8));
        this.value=out;
        8===digits.length&&(this.dataset.calDateValue=`${digits.slice(4,8)}-${digits.slice(2,4)}-${digits.slice(0,2)}`);
    });

    (()=>{
        const cfg={inputId:"rn-fecha-nacimiento",triggerId:"rn-fnac-trigger",popoverId:"rn-fnac-popover",monthId:"rn-fnac-month",yearId:"rn-fnac-year",prevId:"rn-fnac-prev",nextId:"rn-fnac-next",titleId:"rn-fnac-title",todayId:"rn-fnac-today",daysGridId:"rn-fnac-days-grid"},
              inp=document.getElementById(cfg.inputId),trig=document.getElementById(cfg.triggerId),pop=document.getElementById(cfg.popoverId);
        let open=!1;
        const showPop=()=>{if(inp.disabled)return;if(open)return void hidePop();const rect=inp.getBoundingClientRect(),space=window.innerHeight-rect.bottom-8;pop.style.top=space>=350?rect.bottom+6+"px":Math.max(8,rect.top-350)+"px";pop.style.left=Math.min(rect.left,window.innerWidth-330)+"px";pop.style.display="";open=!0};
        const hidePop=()=>{pop.style.display="none";open=!1};
        window.crearCalendario({mode:"single",grid:document.getElementById(cfg.daysGridId),title:document.getElementById(cfg.titleId),month:document.getElementById(cfg.monthId),year:document.getElementById(cfg.yearId),prev:document.getElementById(cfg.prevId),next:document.getElementById(cfg.nextId),today:document.getElementById(cfg.todayId),onDayClick:dt=>{const dd=String(dt.getDate()).padStart(2,"0"),mm=String(dt.getMonth()+1).padStart(2,"0"),yy=dt.getFullYear();inp.value=`${dd}/${mm}/${yy}`;inp.dataset.calDateValue=`${yy}-${mm}-${dd}`;hidePop()}});
        trig.addEventListener("click",ev=>{ev.stopPropagation();showPop()});
        inp.addEventListener("focus",()=>{open||showPop()});
        inp.addEventListener("click",()=>{open||showPop()});
        document.addEventListener("click",ev=>{inp.parentElement.contains(ev.target)||ev.target.closest(`#${cfg.popoverId}`)||open&&hidePop()});
    })();

    (function(){var gv=document.getElementById("global-volver-btn");gv&&gv.addEventListener("click",D)})();
    document.getElementById("rn-clear-filtro").addEventListener("click",function(){
        o.value="";
        var clr=document.getElementById("rn-search-clear");clr&&(clr.style.display="none");
        a.value="";a.customDropdownUpdate&&a.customDropdownUpdate();
        fh&&(fh.value="",fh.customDropdownUpdate&&fh.customDropdownUpdate());
        w();x();
    });

    // Compuerta de Revisor para "Consulta Temporales"
    if(isConsultaTemporales){
        i.style.display="none";
        r.style.display="none";
        t.style.display="none";

        const revBanner=document.getElementById("rn-revisor-banner"),
              revBannerNom=document.getElementById("rn-revisor-banner-nombre"),
              revBannerDni=document.getElementById("rn-revisor-banner-dni"),
              revSwitchBtn=document.getElementById("rn-cambiar-revisor-btn"),
              revOverlay=document.getElementById("rn-revisor-overlay"),
              revForm=document.getElementById("rn-revisor-form"),
              revDni=document.getElementById("rev-dni"),
              revDv=document.getElementById("rev-dv"),
              revStatus=document.getElementById("rev-status-box"),
              revExtra=document.getElementById("rev-registro-extra"),
              revNombre=document.getElementById("rev-nombre"),
              revFnac=document.getElementById("rev-fnac"),
              revError=document.getElementById("rev-error"),
              revBtn=document.getElementById("rev-submit-btn"),
              revBtnTxt=document.getElementById("rev-submit-text"),
              revBtnSp=document.getElementById("rev-submit-spinner"),
              revLogout=document.getElementById("rev-logout-btn");

        let revisorExiste=null,revisorActivo=!0;

        const showRevError=msg=>{if(!msg){revError.style.display="none";revError.textContent="";return;}revError.textContent=msg;revError.style.display="block";};
        const openRevisorGate=()=>{
            cmdBar.style.display="none";e.style.display="none";revBanner.style.display="none";
            revForm.reset();revisorExiste=null;revisorActivo=!0;
            revStatus.style.display="none";revExtra.style.display="none";showRevError("");
            revOverlay.style.display="flex";
            setTimeout(()=>revDni.focus(),50);
        };
        const unlockTable=rev=>{
            sessionStorage.setItem("revisorTemporal",JSON.stringify(rev));
            window.actualizarSelloRevisorHeader&&window.actualizarSelloRevisorHeader();
            revOverlay.style.display="none";
            cmdBar.style.display="";e.style.display="";
            revBannerNom.textContent=rev.apellidos_nombres;
            revBannerDni.textContent=`DNI ${rev.dni}`;
            revBanner.style.display="flex";
            x();
            startAutoRefresh();
        };

        const checkDni=async dni=>{
            revStatus.style.display="block";
            revStatus.style.background="#f8fafc";revStatus.style.color="#475569";revStatus.style.border="1px solid #e2e8f0";
            revStatus.innerHTML='<i class="fa-solid fa-circle-notch fa-spin" style="margin-right:6px;"></i>Verificando DNI...';
            const {data,error}=await supabaseClient.rpc("consultar_revisor_temporal",{p_dni:dni});
            if(revDni.value!==dni)return;
            if(error||!data||!data.ok){
                revStatus.style.display="none";
                showRevError(error?.message||data?.error||"No se pudo verificar el DNI.");
                return;
            }
            if(data.existe){
                revisorExiste=!0;revisorActivo=data.activo!==!1;
                revExtra.style.display="none";
                if(!revisorActivo){
                    revStatus.style.background="#fef2f2";revStatus.style.color="#b91c1c";revStatus.style.border="1px solid #fecaca";
                    revStatus.innerHTML='<i class="fa-solid fa-ban" style="margin-right:6px;"></i>Este DNI está desactivado. Contacta al administrador.';
                }else{
                    revStatus.style.background="#f0fdf4";revStatus.style.color="#166534";revStatus.style.border="1px solid #bbf7d0";
                    revStatus.innerHTML=`<i class="fa-solid fa-circle-check" style="margin-right:6px;"></i>Bienvenido(a), <strong>${esc(data.apellidos_nombres)}</strong>. Ingresa tu Código de Verificación (DV) para acceder.`;
                    revDv.focus();
                }
            }else{
                revisorExiste=!1;revisorActivo=!0;
                revStatus.style.background="#eff6ff";revStatus.style.color="#1e40af";revStatus.style.border="1px solid #bfdbfe";
                revStatus.innerHTML='<i class="fa-solid fa-user-plus" style="margin-right:6px;"></i>Primer ingreso detectado. Completa tus datos por única vez.';
                revExtra.style.display="flex";
            }
        };

        revDni.addEventListener("input",()=>{
            revDni.value=revDni.value.replace(/\D/g,"").slice(0,8);
            showRevError("");
            if(8===revDni.value.length)checkDni(revDni.value);
            else{revisorExiste=null;revisorActivo=!0;revStatus.style.display="none";revExtra.style.display="none";}
        });
        revDv.addEventListener("input",()=>{revDv.value=revDv.value.replace(/\D/g,"").slice(0,1);showRevError("");});
        revNombre.addEventListener("input",()=>{revNombre.value=revNombre.value.replace(/[^A-Za-zñÑáéíóúÁÉÍÓÚ\s]/g,"").toUpperCase();showRevError("");});
        revFnac.addEventListener("input",ev=>{
            showRevError("");
            if(ev.inputType&&ev.inputType.startsWith("delete"))return;
            let digits=revFnac.value.replace(/\D/g,"").slice(0,8),out=digits;
            digits.length>2&&(out=digits.slice(0,2)+"/"+digits.slice(2));
            digits.length>4&&(out=digits.slice(0,2)+"/"+digits.slice(2,4)+"/"+digits.slice(4,8));
            revFnac.value=out;
        });

        revLogout.addEventListener("click",async()=>{
            await supabaseClient.auth.signOut();
            sessionStorage.clear();
            window.location.replace("../../index.html");
        });
        revSwitchBtn.addEventListener("click",()=>{
            sessionStorage.removeItem("revisorTemporal");
            window.actualizarSelloRevisorHeader&&window.actualizarSelloRevisorHeader();
            openRevisorGate();
        });

        revForm.addEventListener("submit",async ev=>{
            ev.preventDefault();showRevError("");
            const dni=revDni.value.trim(),dv=revDv.value.trim();
            if(8!==dni.length)return showRevError("Ingresa un DNI válido de 8 dígitos.");
            if(1!==dv.length)return showRevError("Ingresa el Código de Verificación (1 dígito).");
            if(null===revisorExiste)await checkDni(dni);
            if(!revisorActivo)return showRevError("Este DNI está desactivado. Contacta al administrador.");

            let isoFnac=null,nom=null;
            if(!revisorExiste){
                nom=revNombre.value.trim();
                const pts=revFnac.value.trim().split("/");
                if(nom.length<4)return showRevError("Ingresa tus apellidos y nombres completos.");
                if(3!==pts.length||2!==pts[0].length||2!==pts[1].length||4!==pts[2].length)return showRevError("Ingresa tu fecha de nacimiento en formato dd/mm/aaaa.");
                isoFnac=`${pts[2]}-${pts[1]}-${pts[0]}`;
            }

            revBtn.disabled=!0;revBtnSp.style.display="";revBtnTxt.textContent="Validando...";
            const {data,error}=await supabaseClient.rpc("validar_o_registrar_revisor_temporal",{
                p_dni:dni,
                p_dv:dv,
                p_apellidos_nombres:nom,
                p_fecha_nacimiento:isoFnac
            });
            revBtn.disabled=!1;revBtnSp.style.display="none";revBtnTxt.textContent="Validar e Ingresar";

            if(error||!data||!data.ok)return showRevError(error?.message||data?.error||"No se pudo validar el acceso.");
            window.showSystemTooltip&&window.showSystemTooltip("registrado"===data.modo?"Registro completado. Bienvenido(a).":`Bienvenido(a), ${data.apellidos_nombres}`);
            unlockTable({dni:data.dni,apellidos_nombres:data.apellidos_nombres});
        });

        let savedRev=null;
        try{savedRev=JSON.parse(sessionStorage.getItem("revisorTemporal")||"null")}catch{}
        if(savedRev&&savedRev.dni)unlockTable(savedRev);
        else openRevisorGate();
    }else{
        x();
        startAutoRefresh();
    }
});