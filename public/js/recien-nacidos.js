document.addEventListener("DOMContentLoaded",async()=>{
    const e=document.getElementById("rn-view-lista"),
          t=document.getElementById("rn-view-form"),
          n=document.getElementById("rn-tbody"),
          o=document.getElementById("rn-search-input"),
          searchIcon=document.getElementById("rn-search-icon"),
          a=document.getElementById("rn-filter-estado"),
          fh=document.getElementById("rn-filter-hosp"),
          fnacFilter=document.getElementById("rn-filter-fnac"),
          fnacClear=document.getElementById("rn-fnac-clear"),
          resCountEl=document.getElementById("rn-results-count"),
          r=document.getElementById("rn-new-btn"),
          i=document.getElementById("rn-import-btn"),
          s=document.getElementById("rn-btn-cancelar"),
          d=document.getElementById("rn-registro-form"),
          l=document.getElementById("rn-edit-id"),
          c=document.getElementById("rn-loading"),
          m=document.getElementById("rn-pagination"),
          cmdBar=document.querySelector(".rn-commands");

    let g=[],y=null,_=null,E=!1,f=!1,v=1,h=0,isFetching=!1,queuedReload=!1,autoTimer=null,searchDebounce=null;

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

    const mostrarAvisoAplicativoLocal=()=>{
        let ov=document.getElementById("rn-aviso-local-overlay");
        if(!ov){
            ov=document.createElement("div");
            ov.id="rn-aviso-local-overlay";
            ov.style.cssText="position:fixed;inset:0;background:rgba(15,23,42,0.55);backdrop-filter:blur(4px);z-index:26000;display:flex;align-items:center;justify-content:center;padding:16px;";
            ov.innerHTML=`
                <div style="background:#ffffff;border-radius:14px;max-width:430px;width:100%;box-shadow:0 20px 45px rgba(0,0,0,0.22);overflow:hidden;">
                    <div style="background:#eff6ff;padding:16px 20px;border-bottom:1px solid #bfdbfe;display:flex;align-items:center;gap:10px;">
                        <i class="fa-solid fa-circle-info" style="color:#2563eb;font-size:20px;"></i>
                        <h3 style="margin:0;font-size:16px;font-weight:700;color:#1e3a8a;">Registro únicamente en aplicativo local</h3>
                    </div>
                    <div style="padding:18px 20px;color:#334155;font-size:13.5px;line-height:1.55;">
                        Para evitar duplicados o desfases, <strong>se debe agregar o modificar cualquier recién nacido temporal desde el aplicativo local (FormularioSIS)</strong>.<br><br>
                        La información se sincroniza automáticamente con esta tabla web.
                    </div>
                    <div style="padding:12px 20px 18px;text-align:right;">
                        <button type="button" id="rn-aviso-local-ok" style="padding:9px 20px;border:none;border-radius:8px;background:#2563eb;color:#ffffff;font-size:13.5px;font-weight:600;cursor:pointer;">Entendido</button>
                    </div>
                </div>`;
            document.body.appendChild(ov);
            ov.addEventListener("click",ev=>{if(ev.target===ov||ev.target.id==="rn-aviso-local-ok")ov.style.display="none";});
        }else{
            ov.style.display="flex";
        }
        window.showSystemTooltip&&window.showSystemTooltip("Se debe agregar un nuevo registro desde el aplicativo local.",!0,4000);
    };

    // Bloquear creación/edición manual desde la web para todos los roles
    if(isConsultaTemporales){
        r&&(r.style.display="none");
        i&&(i.style.display="none");
    }else{
        i&&(i.style.display="none");
        if(r){
            r.style.opacity="0.65";
            r.style.cursor="not-allowed";
            r.title="Se debe agregar un nuevo registro desde el aplicativo local";
            r.addEventListener("click",ev=>{ev.preventDefault();mostrarAvisoAplicativoLocal();});
        }
    }
    t&&(t.style.display="none");

    const esc=str=>String(str??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    const I=val=>{if(!val)return"—";const dt=new Date(val+"T00:00:00");return isNaN(dt)?val:dt.toLocaleDateString("es-PE",{day:"2-digit",month:"2-digit",year:"numeric"})};
    const fmtDateTime=val=>{if(!val)return"—";const dt=new Date(val);return isNaN(dt)?val:dt.toLocaleString("es-PE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})};
    const w=()=>{y=null;_=null;E=!1;f=!1;v=1};

    const getHospVal=()=>{const val=(fh?.value||"").toUpperCase();if("HOSPITALIZADO"===val||"SI"===val)return"SI";if("NO HOSPITALIZADO"===val||"NO"===val)return"NO";return"";};

    const parseFnacRange=val=>{
        const raw=(val||"").trim();
        if(!raw)return null;
        const pts=raw.split("/");
        if(3===pts.length&&4===pts[2].length){
            const dd=Number(pts[0]),mm=Number(pts[1]),yy=Number(pts[2]);
            if(dd>=1&&dd<=31&&mm>=1&&mm<=12&&yy>=1990&&yy<=2100){
                const iso=`${yy}-${String(mm).padStart(2,"0")}-${String(dd).padStart(2,"0")}`;
                return{from:iso,to:iso};
            }
        }else if(2===pts.length&&4===pts[1].length){
            const mm=Number(pts[0]),yy=Number(pts[1]);
            if(mm>=1&&mm<=12&&yy>=1990&&yy<=2100){
                const lastDay=new Date(yy,mm,0).getDate();
                return{from:`${yy}-${String(mm).padStart(2,"0")}-01`,to:`${yy}-${String(mm).padStart(2,"0")}-${String(lastDay).padStart(2,"0")}`};
            }
        }else if(1===pts.length&&4===raw.length){
            const yy=Number(raw);
            if(yy>=1990&&yy<=2100)return{from:`${yy}-01-01`,to:`${yy}-12-31`};
        }
        return null;
    };

    const highlightText=(rawVal,searchStr)=>{
        const text=String(rawVal??"");
        if(!text)return"—";
        const tokens=(searchStr||"").replace(/[(),]/g," ").trim().split(/\s+/).filter(tok=>tok.length>=2);
        if(0===tokens.length)return esc(text);
        const escapedTokens=tokens.map(tok=>tok.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
        const regex=new RegExp(`(${escapedTokens.join("|")})`,"gi");
        return text.split(regex).map((part,idx)=>idx%2===1?`<mark style="background:#fef08a; color:#0f172a; padding:0 2px; border-radius:3px;">${esc(part)}</mark>`:esc(part)).join("");
    };

    const setSearchSpin=spinning=>{
        if(!searchIcon)return;
        searchIcon.className=spinning?"fa-solid fa-circle-notch fa-spin":"fa-solid fa-magnifying-glass";
        searchIcon.style.color=spinning?"#2563eb":"#64748b";
    };

    const B=(query,search,est,hosp,fnacRange)=>{
        if(est)query=query.eq("estado_temporal",est.toUpperCase());
        if("SI"===hosp)query=query.eq("hospitalizado",true);
        else if("NO"===hosp)query=query.eq("hospitalizado",false);
        if(fnacRange){
            if(fnacRange.from===fnacRange.to)query=query.eq("fecha_nacimiento",fnacRange.from);
            else query=query.gte("fecha_nacimiento",fnacRange.from).lte("fecha_nacimiento",fnacRange.to);
        }
        if(search){
            const cleaned=search.replace(/[(),]/g," ").trim();
            if(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/.test(cleaned)){
                const mDate=cleaned.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
                const iso=`${mDate[3]}-${mDate[2]}-${mDate[1]}`;
                return query.or(`fecha_nacimiento.eq.${iso},fecha_registro.eq.${iso}`);
            }
            const tokens=cleaned.split(/\s+/).filter(Boolean).slice(0,5);
            for(const tok of tokens){
                const digits=tok.replace(/[^0-9]/g,""),sinE=tok.replace(/^E-\s*/i,""),ors=[];
                ors.push(`cod_temporal.ilike.%${tok}%`);
                sinE&&sinE!==tok&&ors.push(`cod_temporal.ilike.%${sinE}%`);
                /^\d+$/.test(tok)&&ors.push(`cod_temporal.ilike.%E-${tok}%`);
                ors.push(`nombre_rn.ilike.%${tok}%`);
                ors.push(`nombre_mama.ilike.%${tok}%`);
                ors.push(`establecimiento.ilike.%${tok}%`);
                ors.push(`establecimiento_origen.ilike.%${tok}%`);
                ors.push(`servicio_hosp.ilike.%${tok}%`);
                digits&&(ors.push(`num_doc_mama.ilike.%${digits}%`),ors.push(`num_doc_papa.ilike.%${digits}%`));
                query=query.or(ors.join(","));
            }
        }
        return query;
    };

    const x=async(dir="first",silent=!1)=>{
        if(isFetching){"refresh"!==dir&&(queuedReload=!0);return;}
        isFetching=!0;
        try{
            if(!silent){
                setSearchSpin(!0);
                if(0===g.length){c.style.display="block";document.getElementById("rn-table").style.display="none";}
            }
            const search=(o.value||"").trim(),est=a.value,hosp=getHospVal(),fnacRange=parseFnacRange(fnacFilter?.value);
            let q=supabaseClient.from("recien_nacidos_temporales").select("*").limit(21);
            "next"===dir&&y?(q=q.lt("creado_en",y).order("creado_en",{ascending:!1}),v++):
            "prev"===dir&&_?(q=q.gt("creado_en",_).order("creado_en",{ascending:!0}),v--):
            "refresh"===dir&&v>1&&_?(q=q.lte("creado_en",_).order("creado_en",{ascending:!1})):
            q=q.order("creado_en",{ascending:!1});
            q=B(q,search,est,hosp,fnacRange);

            const {data:rows,error:err}=await q;
            c.style.display="none";
            document.getElementById("rn-table").style.display="";
            setSearchSpin(!1);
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
                qPrev=B(qPrev,search,est,hosp,fnacRange);
                const {count:cPrev}=await qPrev;f=(cPrev||0)>0;
                let qNext=supabaseClient.from("recien_nacidos_temporales").select("*",{count:"exact",head:!0}).lt("creado_en",y);
                qNext=B(qNext,search,est,hosp,fnacRange);
                const {count:cNext}=await qNext;E=(cNext||0)>0;
            }else{E=!1;f=!1;}

            let qCount=supabaseClient.from("recien_nacidos_temporales").select("*",{count:"exact",head:!0});
            qCount=B(qCount,search,est,hosp,fnacRange);
            const {count:totalCount,error:cntErr}=await qCount;
            cntErr||(h=totalCount||0);
            T();
        }finally{
            isFetching=!1;
            setSearchSpin(!1);
            if(queuedReload){queuedReload=!1;w();x("first",!0);}
        }
    };

    const startAutoRefresh=()=>{
        if(autoTimer)clearInterval(autoTimer);
        autoTimer=setInterval(()=>{
            if(document.hidden||isFetching)return;
            if("none"===e.style.display)return;
            const detOv=document.getElementById("rn-detalle-overlay");
            if(detOv&&"none"!==detOv.style.display)return;
            const revOv=document.getElementById("rn-revisor-overlay");
            if(revOv&&"none"!==revOv.style.display)return;
            x("refresh",!0);
        },300000);
    };

    const renderHospBadge=(row,search)=>{
        if(!row.hospitalizado)return'<span style="color:#94a3b8; font-size:12px;">No</span>';
        const detalle=[row.servicio_hosp,row.cama_hosp?`Cama ${row.cama_hosp}`:""].filter(Boolean).join(" · ");
        return`<div style="display:flex; flex-direction:column; gap:2px;"><span style="display:inline-block; width:fit-content; padding:3px 9px; border-radius:4px; font-size:11px; font-weight:700; background:#dbeafe; color:#1d4ed8;">HOSPITALIZADO</span>${detalle?`<span style="font-size:11px; color:#475569;">${highlightText(detalle,search)}</span>`:""}</div>`;
    };

    const T=()=>{
        const search=(o.value||"").trim();
        if(resCountEl){
            const inicio=0===h?0:(v-1)*20+1,fin=Math.min(v*20,h);
            resCountEl.textContent=0===h?"0 registros encontrados":`${h.toLocaleString("es-PE")} registro${1===h?"":"s"} (mostrando ${inicio}–${fin})`;
        }
        if(0===g.length){
            n.innerHTML='<tr><td colspan="10" style="text-align:center; padding:30px; color:#94a3b8;"><i class="fa-solid fa-inbox" style="font-size:2rem; margin-bottom:10px; display:block;"></i>No se encontraron registros con esos criterios</td></tr>';
        }else{
            n.innerHTML=g.map(row=>{
                const est=(row.estado_temporal||"ACTIVO").toUpperCase();
                let badgeClass="estado-activo";
                if("INACTIVO"===est||"CANCELADO"===est)badgeClass="estado-inactivo";
                else if("TRANSFERIDO"===est)badgeClass="estado-transferido";
                else if("FALLECIDO"===est)badgeClass="estado-fallecido";
                return`
                <tr data-id="${row.id}">
                    <td style="font-weight:600; color:#0f172a; white-space:nowrap;"><span class="rn-copy-cell" data-copy="${esc(row.cod_temporal||"")}" title="Clic para copiar" style="cursor:pointer;">${highlightText(row.cod_temporal,search)}</span></td>
                    <td style="white-space:nowrap;">${I(row.fecha_registro)}</td>
                    <td>${highlightText(row.nombre_rn,search)}</td>
                    <td style="white-space:nowrap;">${I(row.fecha_nacimiento)}</td>
                    <td style="white-space:nowrap;">${row.num_doc_mama?`<span class="rn-copy-cell" data-copy="${esc(row.num_doc_mama)}" title="Clic para copiar" style="cursor:pointer;"><span style="font-size:11px; color:#64748b;">${esc(row.tipo_doc_mama||"DOC")}</span> ${highlightText(row.num_doc_mama,search)}</span>`:"—"}</td>
                    <td>${highlightText(row.nombre_mama,search)}</td>
                    <td>${highlightText(row.establecimiento,search)}</td>
                    <td>${renderHospBadge(row,search)}</td>
                    <td><span class="estado-badge ${badgeClass}">${esc(est)}</span></td>
                    <td style="text-align:center; white-space:nowrap;">
                        <button class="action-btn-edit rn-detail-btn" data-id="${row.id}" title="Ver detalle" style="color:#2563eb;"><i class="fa-solid fa-eye"></i></button>
                    </td>
                </tr>`;
            }).join("");
        }
        L();
    };

    const L=()=>{
        renderPaginacion({contenedor:m,pagina:v,totalPaginas:Math.max(1,Math.ceil(h/20)),habilitarAnterior:f,habilitarSiguiente:E,alAnterior:()=>x("prev"),alSiguiente:()=>x("next")});
    };

    // Buscador en tiempo real + botón limpiar
    (function(){
        var clr=document.getElementById("rn-search-clear");
        if(!o)return;
        function toggleClr(){clr&&(clr.style.display=o.value.trim()?"":"none")}
        o.addEventListener("input",function(){
            toggleClr();
            clearTimeout(searchDebounce);
            searchDebounce=setTimeout(()=>{w();x("first",!0);},350);
        });
        o.addEventListener("keydown",function(ev){
            if("Enter"===ev.key){clearTimeout(searchDebounce);w();x("first",!1);}
        });
        clr&&clr.addEventListener("click",function(){
            clearTimeout(searchDebounce);
            o.value="";clr.style.display="none";o.focus();w();x("first",!0);
        });
        toggleClr();
    })();

    // Filtro F. Nacimiento (dd/mm/aaaa, mm/aaaa o aaaa)
    if(fnacFilter){
        const toggleFnacClr=()=>{fnacClear&&(fnacClear.style.display=fnacFilter.value.trim()?"":"none")};
        fnacFilter.addEventListener("input",function(ev){
            if(!(ev.inputType&&ev.inputType.startsWith("delete"))){
                let raw=this.value.replace(/[^\d\/]/g,"");
                if(!raw.includes("/")){
                    const dig=raw.replace(/\D/g,"").slice(0,8);
                    if(dig.length>4&&dig.length<=6&&!raw.endsWith("/"))raw=dig;
                }
                const parts=raw.split("/");
                if(1===parts.length&&raw.length>4&&raw.length<=8){
                    const d=raw.replace(/\D/g,"");
                    raw=d.length>4?`${d.slice(0,2)}/${d.slice(2,4)}/${d.slice(4,8)}`:d;
                }
                this.value=raw.slice(0,10);
            }
            toggleFnacClr();
            const val=this.value.trim();
            if(""===val||parseFnacRange(val)){
                clearTimeout(searchDebounce);
                searchDebounce=setTimeout(()=>{w();x("first",!0);},300);
            }
        });
        fnacFilter.addEventListener("keydown",ev=>{"Enter"===ev.key&&(w(),x("first",!1))});
        fnacClear&&fnacClear.addEventListener("click",()=>{fnacFilter.value="";toggleFnacClr();w();x("first",!0);});
        toggleFnacClr();
    }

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

    a.addEventListener("change",()=>{w();x()});
    fh&&fh.addEventListener("change",()=>{w();x()});

    n.addEventListener("click",ev=>{
        const copyEl=ev.target.closest(".rn-copy-cell");
        if(copyEl&&copyEl.dataset.copy){
            navigator.clipboard?.writeText(copyEl.dataset.copy).then(()=>{
                window.showSystemTooltip&&window.showSystemTooltip(`Copiado: ${copyEl.dataset.copy}`);
            }).catch(()=>{});
            return;
        }
        const btnDet=ev.target.closest(".rn-detail-btn");
        if(btnDet){const row=g.find(item=>item.id===btnDet.dataset.id);row&&openDetalle(row);}
    });

    s&&s.addEventListener("click",()=>{e.style.display="";t&&(t.style.display="none");cmdBar.style.display="";});
    d&&d.addEventListener("submit",ev=>{ev.preventDefault();mostrarAvisoAplicativoLocal();});
    l&&(l.value="");

    document.getElementById("rn-clear-filtro").addEventListener("click",function(){
        clearTimeout(searchDebounce);
        o.value="";
        var clr=document.getElementById("rn-search-clear");clr&&(clr.style.display="none");
        a.value="";a.customDropdownUpdate&&a.customDropdownUpdate();
        fh&&(fh.value="",fh.customDropdownUpdate&&fh.customDropdownUpdate());
        fnacFilter&&(fnacFilter.value="");
        fnacClear&&(fnacClear.style.display="none");
        w();x();
    });

    // Compuerta de Revisor para "Consulta Temporales"
    if(isConsultaTemporales){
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