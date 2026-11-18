document.addEventListener("DOMContentLoaded", async () => {
  window.showGuideTooltip &&
    window.showGuideTooltip(
      "detalle_pacs",
      "Elija una fecha en el calendario para iniciar",
      5e3,
      !0,
      { oncePerSession: !1 }
    );
  const e = "undefined" != typeof supabaseClient ? supabaseClient : supabase,
    {
      data: { session: t },
    } = await e.auth.getSession();
  if (!t) return void (window.location.href = "../../index.html");
  const n = t.user.id,
    o = new Date(),
    a = new Date(o.toLocaleString("en-US", { timeZone: "America/Lima" }));
  let i = a.getMonth(),
    l = a.getFullYear(),
    d = null;
  const s = () =>
      new Date().toLocaleTimeString("en-GB", {
        timeZone: "America/Lima",
        hour: "2-digit",
        minute: "2-digit",
        hour12: !1,
      }),
    r = [
      "Enero",
      "Febrero",
      "Marzo",
      "Abril",
      "Mayo",
      "Junio",
      "Julio",
      "Agosto",
      "Setiembre",
      "Octubre",
      "Noviembre",
      "Diciembre",
    ],
    c = document.getElementById("cal-title");
  let m = document.getElementById("cal-days-grid");
  const u = document.getElementById("cal-prev"),
    g = document.getElementById("cal-next"),
    p = document.getElementById("filter-month"),
    y = document.getElementById("filter-year"),
    v = document.getElementById("ingreso-popover"),
    f = document.getElementById("events-card");
  let h = null,
    E = [],
    w = null,
    I = [],
    b = {},
    B = null;
  const _ = new URLSearchParams(window.location.search).get("id");
  if (!_)
    return void (document.getElementById("p-nombre-completo").textContent =
      "Paciente no especificado");
  const C = (e) => {
      if (!e) return "—";
      const t = e.split("-");
      return `${t[2]}/${t[1]}/${t[0]}`;
    },
    L = (e, t, n) =>
      `${e}-${String(t + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`,
    S = (e) => {
      const t = e.split("-");
      return new Date(+t[0], +t[1] - 1, +t[2]);
    },
    x = (e, t) =>
      e.getFullYear() === t.getFullYear() &&
      e.getMonth() === t.getMonth() &&
      e.getDate() === t.getDate(),
    T = (e, t, n, o) => {
      const a = new Date(`${e}T${t || "08:00"}`);
      let i;
      if ("string" == typeof n) i = new Date(`${n}T${o || "08:00"}`);
      else if (o) {
        const e = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(
          2,
          "0"
        )}-${String(n.getDate()).padStart(2, "0")}`;
        i = new Date(`${e}T${o}`);
      } else i = n;
      const l = (i - a) / 36e5;
      return Math.max(1, Math.floor(l / 24) + 1);
    };

  async function A(t) {
    const { data: n, error: o } = await e
      .from("historial_eventos")
      .select("*")
      .eq("hospitalizacion_id", t)
      .order("fecha_evento", { ascending: !0 })
      .order("creado_en", { ascending: !0 });
    return o
      ? (console.error("Error cargando eventos:", o), [])
      : n || [];
  }

  // =========================================================================
  // MODAL MODERNO INTEGRADO PARA EDITAR FECHA Y SERVICIO
  // =========================================================================
  function mostrarModalEditarIngreso(ev) {
    let modal = document.getElementById("modal-custom-editar-ingreso");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-custom-editar-ingreso";
      modal.style.cssText =
        "position: fixed; inset: 0; z-index: 99999; background: rgba(15, 23, 42, 0.65); display: flex; align-items: center; justify-content: center; padding: 16px; backdrop-filter: blur(2px);";
      document.body.appendChild(modal);
    }

    const isIngreso = ev.tipo_evento === "Hospitalizado";
    const listaServicios =
      typeof SERVICIOS !== "undefined" && Array.isArray(SERVICIOS) && SERVICIOS.length > 0
        ? SERVICIOS
        : [
            "UVI",
            "Emergencia",
            "UCI Adultos",
            "Medicina Interna",
            "Cirugía General",
            "Traumatología",
            "Pediatría",
            "Ginecología y Obstetricia",
            "Observación",
          ];

    let servicioActual = w ? w.servicio || "UVI" : "UVI";
    if (ev.detalle && ev.detalle.includes("Ingreso al servicio de ")) {
      servicioActual = ev.detalle.replace("Ingreso al servicio de ", "").trim();
    } else if (ev.tipo_evento === "Cambio de Servicio" && ev.detalle) {
      servicioActual = ev.detalle.trim();
    }

    modal.innerHTML = `
      <div style="background: #ffffff; border-radius: 16px; width: 100%; max-width: 440px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25); overflow: hidden; font-family: inherit; animation: fadeIn 0.15s ease-out;">
        <div style="padding: 16px 20px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="width: 32px; height: 32px; border-radius: 8px; background: #eff6ff; color: #2563eb; display: flex; align-items: center; justify-content: center; font-size: 14px;">
              <i class="fa-solid fa-pen-to-square"></i>
            </div>
            <div>
              <h4 style="margin: 0; font-size: 15px; font-weight: 700; color: #0f172a;">
                ${isIngreso ? "Editar Ingreso Hospitalario" : "Editar Cambio de Servicio"}
              </h4>
              <p style="margin: 2px 0 0 0; font-size: 11px; color: #64748b;">
                Actualiza la fecha y el servicio por donde ingresó
              </p>
            </div>
          </div>
          <button type="button" id="btn-close-modal-editar" style="background: none; border: none; color: #94a3b8; font-size: 18px; cursor: pointer; padding: 4px;">✕</button>
        </div>

        <form id="form-editar-ingreso" style="padding: 20px; display: flex; flex-direction: column; gap: 16px;">
          <div>
            <label style="display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 6px;">
              <i class="fa-regular fa-calendar" style="color: #2563eb; margin-right: 4px;"></i> Fecha de Ingreso
            </label>
            <input type="date" id="input-edit-fecha" value="${ev.fecha_evento || ""}" required
              style="width: 100%; box-sizing: border-box; padding: 9px 12px; font-size: 13px; font-weight: 600; border: 1px solid #cbd5e1; border-radius: 8px; color: #0f172a; outline: none;" />
          </div>

          <div>
            <label style="display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 6px;">
              <i class="fa-solid fa-hospital" style="color: #2563eb; margin-right: 4px;"></i> Servicio de Ingreso
            </label>
            <select id="select-edit-servicio" required
              style="width: 100%; box-sizing: border-box; padding: 9px 12px; font-size: 13px; font-weight: 600; border: 1px solid #cbd5e1; border-radius: 8px; color: #0f172a; outline: none; background: #fff;">
              ${listaServicios
                .map(
                  (srv) =>
                    `<option value="${srv}" ${
                      srv.toUpperCase() === servicioActual.toUpperCase() ? "selected" : ""
                    }>${srv}</option>`
                )
                .join("")}
            </select>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; padding-top: 14px; border-top: 1px solid #f1f5f9;">
            <button type="button" id="btn-cancelar-modal-editar"
              style="padding: 8px 14px; font-size: 12px; font-weight: 600; color: #64748b; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 8px; cursor: pointer;">
              Cancelar
            </button>
            <button type="submit" id="btn-guardar-modal-editar"
              style="padding: 8px 16px; font-size: 12px; font-weight: 600; color: #ffffff; background: #2563eb; border: none; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-check"></i> Guardar Cambios
            </button>
          </div>
        </form>
      </div>
    `;

    modal.style.display = "flex";

    const cerrarModal = () => {
      modal.style.display = "none";
    };

    document.getElementById("btn-close-modal-editar").onclick = cerrarModal;
    document.getElementById("btn-cancelar-modal-editar").onclick = cerrarModal;

    document.getElementById("form-editar-ingreso").onsubmit = async (eForm) => {
      eForm.preventDefault();
      const nuevaFecha = document.getElementById("input-edit-fecha").value;
      const nuevoServicio = document.getElementById("select-edit-servicio").value;
      const btnGuardar = document.getElementById("btn-guardar-modal-editar");

      if (!nuevaFecha) return;

      try {
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Guardando...';

        if (isIngreso) {
          const { error: errHosp } = await e
            .from("hospitalizaciones")
            .update({
              fecha_ingreso: nuevaFecha,
              servicio: nuevoServicio,
            })
            .eq("id", ev.hospitalizacion_id);

          if (errHosp) throw errHosp;

          const { error: errEv } = await e
            .from("historial_eventos")
            .update({
              fecha_evento: nuevaFecha,
              detalle: `Ingreso al servicio de ${nuevoServicio}`,
            })
            .eq("id", ev.id);

          if (errEv) throw errEv;

          const eventosPosteriores = (await A(ev.hospitalizacion_id)) || [];
          const tienePasesPosteriores = eventosPosteriores.some(
            (item) => item.id !== ev.id && item.tipo_evento === "Cambio de Servicio"
          );

          if (!tienePasesPosteriores) {
            await e.from("pacientes").update({ servicio: nuevoServicio }).eq("id", _);
          }
        } else {
          const { error: errEv } = await e
            .from("historial_eventos")
            .update({
              fecha_evento: nuevaFecha,
              detalle: nuevoServicio,
            })
            .eq("id", ev.id);

          if (errEv) throw errEv;
        }

        cerrarModal();
        window.showSystemTooltip &&
          window.showSystemTooltip("Registro actualizado correctamente");

        await J();
      } catch (err) {
        console.error("Error al actualizar:", err);
        window.showSystemTooltip &&
          window.showSystemTooltip("Error: " + err.message, true);
        btnGuardar.disabled = false;
        btnGuardar.innerHTML = '<i class="fa-solid fa-check"></i> Guardar Cambios';
      }
    };
  }

  // =========================================================================
  // FUNCIÓN TIMELINE: Dibuja los eventos con botones bonitos
  // =========================================================================
  function $(eList, containerId, isClosed) {
    const cont = document.getElementById(containerId);
    if (((cont.innerHTML = ""), !eList || 0 === eList.length))
      return void (cont.innerHTML =
        '<p style="color:#94a3b8; font-size:13px; text-align:center; padding:20px;">Sin eventos registrados</p>');

    const timelineDiv = document.createElement("div");
    timelineDiv.className = "timeline";

    eList.forEach((ev, idx) => {
      const item = document.createElement("div");
      let dotClass;
      item.className = "timeline-item";
      item.style.animationDelay = 80 * idx + "ms";

      const isIngreso = ev.tipo_evento === "Hospitalizado";
      const canManage = !isClosed;

      item.innerHTML = `
        <div class="timeline-dot ${
          (dotClass = ev.tipo_evento,
          {
            Hospitalizado: "dot-hospitalizado",
            "Cambio Cobertura": "dot-cambio-cobertura",
            "Cambio de Servicio": "dot-cambio-servicio",
            Alta: "dot-alta",
            Fallecido: "dot-fallecido",
            REFERIDO: "dot-referido",
          }[dotClass] || "dot-hospitalizado")
        }">
          <i class="${
            ((t) =>
              ({
                Hospitalizado: "fa-solid fa-right-to-bracket",
                "Cambio Cobertura": "fa-solid fa-shield-halved",
                "Cambio de Servicio": "fa-solid fa-arrows-rotate",
                Alta: "fa-solid fa-door-open",
                Fallecido: "fa-solid fa-cross",
                REFERIDO: "fa-solid fa-arrow-right",
              }[t] || "fa-solid fa-circle"))(ev.tipo_evento)
          }"></i>
        </div>
        <div class="timeline-content ${
          ((t) =>
            ({
              Hospitalizado: "tl-hospitalizado",
              "Cambio Cobertura": "tl-cambio-cobertura",
              "Cambio de Servicio": "tl-cambio-servicio",
              Alta: "tl-alta",
              Fallecido: "tl-fallecido",
              REFERIDO: "tl-referido",
            }[t] || "tl-hospitalizado"))(ev.tipo_evento)
        }" style="position: relative;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            <div>
              <p class="timeline-event-name" style="margin: 0; font-weight: bold;">${ev.tipo_evento}</p>
              <p class="timeline-event-detail" style="margin: 2px 0 4px 0;">${ev.detalle || ""}</p>
              <span class="timeline-event-date">${C(ev.fecha_evento)}</span>
            </div>

            ${
              canManage
                ? `
              <div class="event-actions" style="display: flex; gap: 4px; align-items: center;">
                <button type="button" class="btn-action-edit-fecha" title="Editar fecha y servicio" style="cursor: pointer; background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; border-radius: 6px; padding: 4px 8px; font-size: 11px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">
                  <i class="fa-solid fa-pen-to-square"></i> Editar
                </button>
                <button type="button" class="btn-action-delete-event" title="Eliminar este evento" style="cursor: pointer; background: #fef2f2; border: 1px solid #fecaca; color: #dc2626; border-radius: 6px; padding: 4px 6px; font-size: 11px; display: inline-flex; align-items: center;">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            `
                : ""
            }
          </div>
        </div>
      `;

      const btnEdit = item.querySelector(".btn-action-edit-fecha");
      if (btnEdit) {
        btnEdit.addEventListener("click", (eClick) => {
          eClick.stopPropagation();
          mostrarModalEditarIngreso(ev);
        });
      }

      const btnDel = item.querySelector(".btn-action-delete-event");
      if (btnDel) {
        btnDel.addEventListener("click", async (eClick) => {
          eClick.stopPropagation();

          if (isIngreso) {
            const confirma = window.confirm(
              "¿Desea anular completamente este registro de hospitalización?\n\nEl paciente volverá a estado no hospitalizado y se limpiará la estancia."
            );
            if (!confirma) return;

            try {
              btnDel.disabled = true;
              await e.from("historial_eventos").delete().eq("hospitalizacion_id", ev.hospitalizacion_id);
              await e.from("hospitalizaciones").delete().eq("id", ev.hospitalizacion_id);
              await e.from("pacientes").update({ condicion: "Alta" }).eq("id", _);

              window.showSystemTooltip &&
                window.showSystemTooltip("Registro de hospitalización anulado");
              await J();
            } catch (err) {
              console.error("Error al anular ingreso:", err);
              window.showSystemTooltip &&
                window.showSystemTooltip("Error: " + err.message, true);
            } finally {
              btnDel.disabled = false;
            }
          } else {
            const confirmaEv = window.confirm(
              `¿Desea eliminar el evento "${ev.tipo_evento}${ev.detalle ? " - " + ev.detalle : ""}" del ${C(ev.fecha_evento)}?`
            );
            if (!confirmaEv) return;

            try {
              btnDel.disabled = true;
              const { error: errDel } = await e
                .from("historial_eventos")
                .delete()
                .eq("id", ev.id);

              if (errDel) throw errDel;

              if (ev.tipo_evento === "Cambio de Servicio" && w) {
                const eventosRestantes = (await A(w.id)) || [];
                let ultimoServicio = w.servicio || "UVI";
                eventosRestantes.forEach((resto) => {
                  if (resto.tipo_evento === "Cambio de Servicio" && resto.detalle) {
                    ultimoServicio = resto.detalle;
                  }
                });
                await e.from("pacientes").update({ servicio: ultimoServicio }).eq("id", _);
              }

              window.showSystemTooltip &&
                window.showSystemTooltip("Evento eliminado correctamente");

              await J();
            } catch (err) {
              console.error("Error al eliminar evento:", err);
              window.showSystemTooltip &&
                window.showSystemTooltip("Error: " + err.message, true);
            } finally {
              btnDel.disabled = false;
            }
          }
        });
      }

      timelineDiv.appendChild(item);
    });

    cont.appendChild(timelineDiv);

    if (isClosed) {
      const closedBadge = document.createElement("div");
      closedBadge.className = "timeline-closed-badge";
      closedBadge.innerHTML = '<i class="fa-solid fa-lock"></i> Registro cerrado';
      cont.appendChild(closedBadge);
    }
  }

  function D() {
    (document.getElementById("events-empty").style.display = "none"),
      (document.getElementById("events-timeline-view").style.display = "none"),
      (document.getElementById("events-folders-view").style.display = "none"),
      (document.getElementById("events-folder-detail").style.display = "none"),
      document
        .getElementById("event-register-popover")
        .classList.remove("visible");
  }

  async function k() {
    D();
    const e = h && h.condicion && "FALLECIDO" === h.condicion.toUpperCase();
    if (0 === E.length)
      return void (document.getElementById("events-empty").style.display =
        "flex");
    const t = !!w;
    if (e) M();
    else if (t) {
      document.getElementById("events-timeline-view").style.display = "flex";
      const e = document.getElementById("events-registro-badge");
      (e.textContent = `Registro #${w.numero_registro}`),
        e.classList.remove("closed"),
        (I = b[w.id] || []),
        $(I, "timeline-container", !1),
        (document.getElementById("btn-timeline-back").style.display =
          E.length > 1 ? "flex" : "none");
    } else M();
  }

  function M() {
    D(),
      (document.getElementById("events-folders-view").style.display = "flex");
    const e = document.getElementById("folders-container");
    (e.innerHTML = ""),
      E.forEach((t) => {
        const n = document.createElement("div");
        n.className = "folder-item " + (t.activa ? "folder-active" : "");
        const o = t.activa ? "active" : "closed",
          i = t.activa ? "status-active" : "status-closed",
          l = t.activa ? "Abierto" : "Cerrado",
          d = t.activa ? "fa-folder-open" : "fa-folder";
        let s = 0;
        (s = t.activa
          ? T(t.fecha_ingreso, t.hora_ingreso, a, null)
          : t.fecha_alta
          ? T(t.fecha_ingreso, t.hora_ingreso, t.fecha_alta, t.hora_alta || "08:00")
          : 1),
          (n.innerHTML = `\n                <div class="folder-icon ${o}">\n                    <i class="fa-solid ${d}"></i>\n                </div>\n                <div class="folder-info">\n                    <p class="folder-title">Registro #${
            t.numero_registro
          }</p>\n                    <p class="folder-dates">${C(
            t.fecha_ingreso
          )} — ${
            t.fecha_alta ? C(t.fecha_alta) : "En curso"
          }</p>\n                </div>\n                <div class="folder-days">\n                    <span class="folder-days-value">${s}</span>\n                    <span class="folder-days-label">días</span>\n                </div>\n                <span class="folder-status ${i}">${l}</span>\n            `),
          n.addEventListener("click", () =>
            (async function (e) {
              D(),
                (document.getElementById(
                  "events-folder-detail"
                ).style.display = "flex");
              const t = document.getElementById("folder-detail-badge");
              (t.textContent = `Registro #${e.numero_registro}`),
                (t.className =
                  "events-registro-badge " + (e.activa ? "" : "closed"));
              const n = await A(e.id);
              $(n, "folder-detail-timeline", !e.activa);
              const o = document.getElementById("revertir-alta-container");
              if (o) {
                const t =
                    n.length > 0 ? n[n.length - 1].tipo_evento : "none",
                  a = E[E.length - 1],
                  esCierreRevertible = "Alta" === t || "REFERIDO" === t;
                !e.activa && n.length > 0 && esCierreRevertible && !w && e.id === a.id
                  ? ((o.style.display = "inline-flex"),
                    (document.getElementById(
                      "btn-revertir-alta"
                    ).dataset.hospId = e.id))
                  : (o.style.display = "none");

                if (!e.activa && esCierreRevertible && w && w.id !== e.id) {
                  const tlCont = document.getElementById("folder-detail-timeline");
                  if (tlCont) {
                    const aviso = document.createElement("div");
                    aviso.style.cssText =
                      "margin-top: 12px; padding: 10px 14px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; color: #92400e; font-size: 12px; display: flex; align-items: center; gap: 8px;";
                    aviso.innerHTML = `<i class="fa-solid fa-circle-info" style="color:#d97706;"></i> <span>Para anular este cierre y reabrir el <strong>Registro #${e.numero_registro}</strong>, primero elimine el <strong>Registro #${w.numero_registro}</strong> (Abierto) usando su botón rojo <i class="fa-solid fa-trash-can"></i>.</span>`;
                    tlCont.appendChild(aviso);
                  }
                }
              }
            })(t)
          ),
          e.appendChild(n);
      });
  }

  function z(e, t) {
    (B = t),
      (v.style.left = ""),
      (v.style.top = ""),
      (v.style.transform = "");
    const n = e.getBoundingClientRect();
    e.appendChild(v);
    (v.style.display = "block"), (v.style.position = "absolute");
    const parts = t.split("-"),
      isMi =
        parts &&
        3 ===
          new Date(
            parseInt(parts[0]),
            parseInt(parts[1]) - 1,
            parseInt(parts[2])
          ).getDay();
    (v.className = "ingreso-popover " + (isMi ? "pos-below" : "pos-right")),
      requestAnimationFrame(() => {
        const p = v.getBoundingClientRect();
        if (isMi) {
          if (p.bottom > window.innerHeight - 20)
            v.style.top = -(p.height + 5) + "px";
          if (p.left < 10) {
            (v.style.left = "0px"), (v.style.transform = "");
          }
          if (p.right > window.innerWidth - 10) {
            (v.style.left = n.width - p.width + "px"),
              (v.style.transform = "");
          }
        } else {
          if (p.right > window.innerWidth - 5)
            v.className = "ingreso-popover pos-left";
          if (p.bottom > window.innerHeight - 20)
            v.className =
              "ingreso-popover " +
              (v.classList.contains("pos-left")
                ? "pos-bottom-left"
                : "pos-bottom-right");
        }
      }),
      (document.getElementById("ingreso-popover-date").textContent = C(t)),
      (document.getElementById("ingreso-hora").value = s());
    var sv = document.getElementById("ingreso-servicio");
    if (h && h.servicio) {
      (sv.value = h.servicio),
        sv.customDropdownUpdate && sv.customDropdownUpdate();
      var so = sv.querySelector('option[value="' + h.servicio + '"]');
      if (so) so.disabled = !0;
      var sl = document.getElementById("custom-ingreso-servicio-list");
      if (sl)
        sl.querySelectorAll(".custom-select-option").forEach(function (i) {
          var v = i.dataset.value,
            isCurrent = v && v.toUpperCase() === h.servicio.toUpperCase();
          i.classList.toggle("is-disabled", isCurrent);
          i.classList.toggle("is-highlighted", isCurrent);
          var btn = i.querySelector(".reelegir-btn");
          if (isCurrent && !btn) {
            var b = document.createElement("span");
            (b.className = "reelegir-btn"),
              (b.textContent = "Reelegir"),
              b.addEventListener("click", function (e) {
                e.stopPropagation();
                var hs = document.getElementById("ingreso-servicio"),
                  dd = document.getElementById("custom-ingreso-servicio");
                if (hs && dd) {
                  (hs.value = this.parentElement.dataset.value),
                    hs.customDropdownUpdate && hs.customDropdownUpdate(),
                    dd.classList.remove("open"),
                    dd.setAttribute("aria-expanded", "false");
                }
              }),
              i.appendChild(b);
          } else if (!isCurrent && btn) {
            btn.remove();
          }
        });
    }
  }

  function H() {
    (v.style.display = "none"),
      (v.style.left = ""),
      (v.style.top = ""),
      (v.style.transform = ""),
      (B = null);
    var cs = document.querySelector(".calendar-section");
    if (cs && v.parentNode !== cs) cs.appendChild(v);
  }

  document.getElementById("btn-folder-back").addEventListener("click", () => {
    M();
  }),
    document
      .getElementById("btn-timeline-back")
      .addEventListener("click", () => {
        M();
      }),
    document
      .getElementById("btn-ingreso-accept")
      .addEventListener("click", async () => {
        if (!B || !h || w) {
          w &&
            window.showSystemTooltip &&
            window.showSystemTooltip(
              "Ya existe un registro de hospitalización activo",
              !0
            );
          return;
        }
        if (!document.getElementById("ingreso-servicio").value) {
          window.showSystemTooltip &&
            window.showSystemTooltip("Debe seleccionar un servicio", !0);
          return;
        }
        const t = document.getElementById("btn-ingreso-accept");
        (t.disabled = !0),
          (t.innerHTML =
            '<i class="fa-solid fa-circle-notch fa-spin"></i>');
        const o = E.length + 1,
          a = document.getElementById("ingreso-hora").value || "08:00",
          { error: i } = await e.from("hospitalizaciones").insert([
            {
              paciente_id: _,
              fecha_ingreso: B,
              hora_ingreso: a,
              servicio:
                document.getElementById("ingreso-servicio").value ||
                h.servicio ||
                "No especificado",
              activa: !0,
              creado_por: n,
              numero_registro: o,
            },
          ]);
        (t.disabled = !1),
          (t.innerHTML = "Aceptar"),
          H(),
          i
            ? window.showSystemTooltip &&
              window.showSystemTooltip(
                "Error al crear registro: " + i.message,
                !0
              )
            : ((h.condicion &&
                "HOSPITALIZADO" === h.condicion.toUpperCase()) ||
                (await e
                  .from("pacientes")
                  .update({ condicion: "Hospitalizado" })
                  .eq("id", _)),
              await e
                .from("pacientes")
                .update({
                  servicio:
                    document.getElementById("ingreso-servicio").value ||
                    h.servicio,
                })
                .eq("id", _),
              window.showSystemTooltip &&
                window.showSystemTooltip("Registro de hospitalización creado"),
              await J());
      }),
    document
      .getElementById("btn-ingreso-reject")
      .addEventListener("click", function () {
        (d = null), O();
      });

  function closeIngresoOnOutsideClick(e) {
    if (
      "block" === v.style.display &&
      e.target.isConnected &&
      !v.contains(e.target)
    ) {
      (d = null), O();
    }
  }
  document.addEventListener("click", closeIngresoOnOutsideClick);

  let R = null;
  function F(e) {
    (R = e),
      D(),
      (document.getElementById("events-timeline-view").style.display =
        "flex"),
      w &&
        ((document.getElementById(
          "events-registro-badge"
        ).textContent = `Registro #${w.numero_registro}`),
        document
          .getElementById("events-registro-badge")
          .classList.remove("closed"),
        (I = b[w.id] || []),
        $(I, "timeline-container", !1)),
      (function () {
        var _ep = document.getElementById("event-register-popover");
        (_ep.style.overflow = ""), _ep.classList.add("visible");
        var _ed = document.querySelector('[data-date="' + e + '"]');
        if (_ed) {
          _ed.appendChild(_ep),
            (_ep.className = "event-register-popover visible pos-right"),
            requestAnimationFrame(function () {
              var _pr = _ep.getBoundingClientRect(),
                _c = "event-register-popover visible ",
                _ob = _pr.bottom > window.innerHeight - 20;
              if (_pr.right <= window.innerWidth - 20) {
                _ep.className =
                  _c + (_ob ? "pos-bottom-right" : "pos-right");
                return;
              }
              var _cr = _ed.getBoundingClientRect();
              if (_pr.width <= _cr.left - 20) {
                _ep.className =
                  _c + (_ob ? "pos-bottom-left" : "pos-left");
                return;
              }
              _ep.className = _c + "pos-below";
            });
        }
      })(),
      (document.getElementById(
        "event-register-date"
      ).textContent = `Evento para: ${C(e)}`),
      (document.getElementById("event-tipo").value = ""),
      document.getElementById("event-tipo").customDropdownUpdate &&
        document.getElementById("event-tipo").customDropdownUpdate(),
      (document.getElementById("group-nuevo-seguro").style.display =
        "none"),
      (document.getElementById("group-seguro-otros").style.display =
        "none"),
      (document.getElementById("event-seguro-otros").value = ""),
      (document.getElementById("group-nuevo-servicio").style.display =
        "none"),
      (document.getElementById("group-hora-alta").style.display = "none"),
      (document.getElementById("event-hora-alta").value = s()),
      (document.getElementById("group-ref-alta").style.display = "none"),
      (document.getElementById("ref-alta-checkbox").checked = !1);
  }

  function O(e) {
    H();
    var $p = p,
      $y = y;
    const t = new Date(l, i, 1),
      n = new Date(l, i + 1, 0),
      o = t.getDay(),
      s = n.getDate(),
      u = new Date(l, i, 0).getDate();
    (c.textContent = `${r[i]}, ${l}`),
      ($p.value = i),
      $p.customDropdownUpdate && $p.customDropdownUpdate(),
      ($y.value = l),
      $y.customDropdownUpdate && $y.customDropdownUpdate();
    const g = document.createElement("div");
    (g.className = "cal-days-grid"),
      "prev" === e
        ? g.classList.add("cal-slide-left")
        : "next" === e && g.classList.add("cal-slide-right");
    const v = 7 * Math.ceil((o + s) / 7),
      f = E.map((e) => ({
        start: S(e.fecha_ingreso),
        end: e.fecha_alta ? S(e.fecha_alta) : e.activa ? a : S(e.fecha_ingreso),
        ingreso: e.fecha_ingreso,
        fecha_alta: e.fecha_alta || null,
        activa: e.activa,
      })),
      I = new Set();
    E.forEach((e) => {
      I.add(e.fecha_ingreso);
      if (e.fecha_alta) I.add(e.fecha_alta);
    });
    let B = null,
      _ = null;
    w && ((B = S(w.fecha_ingreso)), (_ = a));
    const C = h && h.condicion && "FALLECIDO" === h.condicion.toUpperCase(),
      T = !w && !C,
      A = !!w && !C;
    let $ = 0;
    for (let e = 0; e < v; e++) {
      const t = document.createElement("div");
      t.className = "cal-day";
      let n,
        r = !0;
      if (
        (e < o
          ? ((n = u - o + e + 1), (r = !1), t.classList.add("cal-day-other"))
          : $ >= s
          ? ((n = e - o - s + 1), (r = !1), t.classList.add("cal-day-other"))
          : (n = $ + 1),
        !r)
      ) {
        (t.textContent = n), g.appendChild(t), e >= o && $++;
        continue;
      }
      t.textContent = n;
      const c = L(l, i, n),
        p = new Date(l, i, n);
      (t.dataset.date = c), x(p, a) && t.classList.add("cal-day-today");
      let y = !1,
        v = !1,
        al = !1,
        cl = !1;
      for (const e of f) {
        if (p >= e.start && p <= e.end) {
          y = !0;
          if (!e.activa) cl = !0;
        }
        c === e.ingreso && (v = !0);
        e.fecha_alta && c === e.fecha_alta && (al = !0);
      }
      if (cl) t.classList.add("cal-day-hospitalized-closed");
      else if (y) t.classList.add("cal-day-hospitalized");
      if (v && !cl) t.classList.add("cal-day-ingreso");
      if (al && !cl) t.classList.add("cal-day-alta");
      I.has(c) && t.classList.add("cal-day-has-event");
      d && x(p, d) && t.classList.add("cal-day-selected");
      C || p > a
        ? t.classList.add("cal-day-disabled")
        : T
        ? t.addEventListener("click", (ev) => {
            if (ev.target.closest("#event-register-popover,#ingreso-popover"))
              return;
            (d = p), O();
            const e = (
              document.getElementById("cal-days-grid") || m
            ).querySelector(`[data-date="${c}"]`);
            e && z(e, c);
          })
        : A &&
          (B && p >= B && p <= _
            ? t.addEventListener("click", (ev) => {
                if (
                  ev.target.closest("#event-register-popover,#ingreso-popover")
                )
                  return;
                (d = p), O(), F(c);
              })
            : t.classList.add("cal-day-disabled"));
      g.appendChild(t);
      $++;
    }
    !(function () {
      var _e = document.getElementById("event-register-popover"),
        _ea = document.querySelector(".events-area");
      if (_e && _ea && _e.parentNode !== _ea) _ea.appendChild(_e);
    })(),
      m.replaceWith(g),
      (m = g);
  }

  document
    .getElementById("event-register-close")
    .addEventListener("click", () => {
      var p = document.getElementById("event-register-popover");
      (p.style.overflow = "hidden"), p.classList.remove("visible");
      var prevDate = R;
      (R = null), (d = null);
      if (prevDate) {
        var prevEl = document.querySelector('[data-date="' + prevDate + '"]');
        if (prevEl) prevEl.classList.remove("cal-day-selected");
      }
      var _ea = document.querySelector(".events-area");
      if (_ea && p.parentNode !== _ea) _ea.appendChild(p);
    }),
    document
      .getElementById("event-register-popover")
      .addEventListener("transitionend", function (e) {
        if ("width" === e.propertyName) {
          this.style.overflow = this.classList.contains("visible")
            ? "visible"
            : "hidden";
        }
      }),
    document
      .getElementById("event-register-popover")
      .addEventListener("keydown", function (e) {
        if ("Enter" === e.key) {
          e.preventDefault();
          document.getElementById("btn-guardar-evento").click();
        }
      }),
    document.getElementById("event-tipo").addEventListener("change", (e) => {
      const t = e.target.value;
      if (
        ((document.getElementById("group-nuevo-seguro").style.display =
          "Cambio Cobertura" === t ? "flex" : "none"),
        (document.getElementById("group-seguro-otros").style.display =
          "none"),
        (document.getElementById("group-nuevo-servicio").style.display =
          "Cambio de Servicio" === t ? "flex" : "none"),
        (document.getElementById("group-hora-alta").style.display =
          "Alta" === t || "Fallecido" === t || "REFERIDO" === t
            ? "flex"
            : "none"),
        (document.getElementById("group-ref-alta").style.display =
          "REFERIDO" === t ? "flex" : "none"),
        (document.getElementById("ref-alta-checkbox").checked = !1),
        "Cambio Cobertura" === t && h)
      ) {
        const e = document.getElementById("event-nuevo-seguro");
        Array.from(e.options).forEach((e) => {
          e.disabled =
            e.value &&
            e.value.toUpperCase() === (h.tipo_seguro || "").toUpperCase() &&
            "Otros" !== e.value;
        }),
          (e.value = "");
        var _ns = document.getElementById(
          "custom-filter-nuevo-seguro-list"
        );
        _ns &&
          _ns.querySelectorAll(".custom-select-option").forEach(function (i) {
            var v = i.dataset.value;
            i.classList.toggle(
              "is-disabled",
              v &&
                v.toUpperCase() === (h.tipo_seguro || "").toUpperCase() &&
                "Otros" !== v
            );
          });
      }
      if ("Cambio de Servicio" === t && h) {
        const e = document.getElementById("event-nuevo-servicio");
        Array.from(e.options).forEach((e) => {
          e.disabled =
            e.value &&
            e.value.toUpperCase() === (h.servicio || "").toUpperCase();
        }),
          (e.value = "");
        var _sv = document.getElementById(
          "custom-filter-nuevo-servicio-list"
        );
        _sv &&
          _sv.querySelectorAll(".custom-select-option").forEach(function (i) {
            var v = i.dataset.value;
            i.classList.toggle(
              "is-disabled",
              v && v.toUpperCase() === (h.servicio || "").toUpperCase()
            );
          });
      }
    }),
    document
      .getElementById("event-nuevo-seguro")
      .addEventListener("change", (e) => {
        document.getElementById("group-seguro-otros").style.display =
          "Otros" === e.target.value ? "flex" : "none";
      }),
    document
      .getElementById("btn-guardar-evento")
      .addEventListener("click", async () => {
        if (!R || !w) return;
        const t = document.getElementById("event-tipo").value;
        if (!t)
          return void (
            window.showSystemTooltip &&
            window.showSystemTooltip("Seleccione un tipo de evento", !0)
          );
        const o = {
          paciente_id: _,
          hospitalizacion_id: w.id,
          tipo_evento: t,
          fecha_evento: R,
          registrado_por: n,
        };
        if ("Cambio Cobertura" === t) {
          const e = document.getElementById("event-nuevo-seguro").value;
          if (!e)
            return void (
              window.showSystemTooltip &&
              window.showSystemTooltip(
                "Seleccione el nuevo tipo de seguro",
                !0
              )
            );
          if (
            ((o.nuevo_seguro = e),
            (o.detalle = `Cambio de ${h.tipo_seguro} a ${e.toUpperCase()}`),
            "Otros" === e)
          ) {
            const e = document.getElementById("event-seguro-otros").value.trim();
            if (!e)
              return void (
                window.showSystemTooltip &&
                window.showSystemTooltip("Especifique el nombre del seguro", !0)
              );
            (o.nuevo_seguro_otros = e), (o.detalle += ` (${e})`);
          }
        } else if ("Cambio de Servicio" === t) {
          const e = document.getElementById("event-nuevo-servicio").value;
          if (!e)
            return void (
              window.showSystemTooltip &&
              window.showSystemTooltip("Seleccione el nuevo servicio", !0)
            );
          o.detalle = e;
        } else if ("Alta" === t) {
          if (
            ((o.detalle = "Paciente dado de alta"),
            h && "DNI_TEMPORAL" === h.tipo_documento && h.dni)
          )
            try {
              const t = document.getElementById("btn-guardar-evento"),
                n = t.innerHTML;
              (t.innerHTML =
                '<i class="fa-solid fa-circle-notch fa-spin"></i> Validando seguro...'),
                (t.disabled = !0);
              const { data: o } = await e
                .from("recien_nacidos_temporales")
                .select("tipo_seguro_papa")
                .or(`cod_temporal.eq.${h.dni},cod_temporal.eq.E-${h.dni}`)
                .maybeSingle();
              if (
                ((t.innerHTML = n),
                (t.disabled = !1),
                o &&
                  "ESSALUD" === o.tipo_seguro_papa &&
                  !window.confirm(
                    "ALERTA DE SEGURO\n\nEl padre de este recién nacido cuenta con ESSALUD.\nRecuerde DAR DE BAJA el SIS temporal del bebé administrativamente antes de procesar el alta física.\n\n¿Desea continuar con el registro del alta en el sistema?"
                  ))
              )
                return;
            } catch (e) {
              console.error("Error validando seguro RN:", e),
                (document.getElementById(
                  "btn-guardar-evento"
                ).disabled = !1);
            }
        } else if ("REFERIDO" === t) {
          const refChecked =
            document.getElementById("ref-alta-checkbox").checked;
          o.detalle = refChecked
            ? "Paciente referido y dado de alta"
            : "Paciente referido";
        } else "Fallecido" === t && (o.detalle = "Paciente fallecido");

        if (
          "Alta" === t ||
          "Fallecido" === t ||
          ("REFERIDO" === t &&
            document.getElementById("ref-alta-checkbox").checked)
        ) {
          var future = I.find((ev) => ev.fecha_evento > R);
          if (future)
            return void (
              window.showSystemTooltip &&
              window.showSystemTooltip(
                "No se puede registrar el " +
                  ("Alta" === t
                    ? "Alta"
                    : "Fallecido" === t
                    ? "Fallecimiento"
                    : "evento") +
                  " porque existen\neventos registrados en fechas posteriores",
                !0,
                1e4
              )
            );
        }
        if ("Fallecido" === t) {
          const { data: x } = await e
            .from("historial_eventos")
            .select("id", { count: "exact", head: !0 })
            .eq("hospitalizacion_id", w.id)
            .eq("tipo_evento", "Fallecido");
          if (x && x.length > 0) {
            window.showSystemTooltip &&
              window.showSystemTooltip(
                "Ya se registró un evento de Fallecido para esta hospitalización",
                !0
              );
            return;
          }
        }
        const a = document.getElementById("btn-guardar-evento"),
          i = document.getElementById("guardar-evento-text"),
          l = document.getElementById("guardar-evento-spinner");
        (a.disabled = !0),
          (i.textContent = "Guardando..."),
          (l.style.display = "inline-block");
        const { error: err } = await e.from("historial_eventos").insert([o]);
        if (
          !err &&
          ("Alta" === t ||
            "Fallecido" === t ||
            ("REFERIDO" === t &&
              document.getElementById("ref-alta-checkbox").checked))
        ) {
          const hora =
            document.getElementById("event-hora-alta").value || "08:00";
          if ("REFERIDO" === t) {
            await e
              .from("hospitalizaciones")
              .update({ hora_alta: hora, fecha_alta: R, activa: !1 })
              .eq("id", w.id);
            await e
              .from("pacientes")
              .update({ condicion: "Alta" })
              .eq("id", _);
          } else {
            await e
              .from("hospitalizaciones")
              .update({ hora_alta: hora, fecha_alta: R })
              .eq("id", w.id);
          }
        }
        if (
          ((a.disabled = !1),
          (i.textContent = "Guardar Evento"),
          (l.style.display = "none"),
          err)
        )
          window.showSystemTooltip &&
            window.showSystemTooltip("Error: " + err.message, !0);
        else {
          if (
            ("Alta" === t ||
              ("REFERIDO" === t &&
                document.getElementById("ref-alta-checkbox").checked)) &&
            _
          )
            try {
              const e = JSON.parse(
                localStorage.getItem("alta_pacientes_ids") || "[]"
              );
              e.includes(_) || e.push(_),
                localStorage.setItem(
                  "alta_pacientes_ids",
                  JSON.stringify(e)
                );
            } catch (e) {}
          document
            .getElementById("event-register-popover")
            .classList.remove("visible"),
            (R = null),
            (d = null),
            await new Promise((e) => setTimeout(e, 350)),
            window.showSystemTooltip &&
              window.showSystemTooltip("Evento registrado correctamente"),
            await J();
        }
      }),
    u.addEventListener("click", () => {
      i--, i < 0 && ((i = 11), l--), O("prev");
    }),
    g.addEventListener("click", () => {
      i++, i > 11 && ((i = 0), l++), O("next");
    }),
    document
      .getElementById("btn-clear-filters")
      .addEventListener("click", () => {
        (i = a.getMonth()), (l = a.getFullYear()), (d = null), O();
      }),
    document.addEventListener("keydown", (e) => {
      "ArrowLeft" === e.key ? u.click() : "ArrowRight" === e.key && g.click();
    });

  const N = (e, t) => {
    const n =
      { DNI: "", DNI_TEMPORAL: "E- ", CARNET_EXT: "C.E " }[t] || "";
    return n ? n + e : e;
  };

  const fitText = function (el) {
    el.style.fontSize = "";
    var fs = parseFloat(window.getComputedStyle(el).fontSize),
      pw = el.parentElement ? el.parentElement.clientWidth : 0,
      min = 10;
    el.style.fontSize = fs + "px";
    while (el.scrollWidth > pw && fs > min)
      (fs -= 0.5), (el.style.fontSize = fs + "px");
  };

  const P = document.getElementById("revertir-modal"),
    G = document.getElementById("btn-revertir-alta"),
    Y = document.getElementById("btn-revertir-cancel"),
    Z = document.getElementById("btn-revertir-confirm");

  async function J() {
    await (async function () {
      const { data: t, error: n } = await e
        .from("pacientes")
        .select("*")
        .eq("id", _)
        .single();
      !n && t
        ? ((h = t),
          (document.getElementById(
            "p-nombre-completo"
          ).textContent = `${t.apellidos || ""}, ${t.nombres || ""}`.trim() || "—"),
          (document.getElementById("stat-servicio").textContent =
            t.servicio || "—"),
          fitText(document.getElementById("stat-servicio")),
          (function () {
            if (!h || !h.condicion) return;
            const e = h.condicion.trim(),
              t = e.toUpperCase();
            let n = "",
              o = e;
            "HOSPITALIZADO" === t
              ? ((n = "cond-hospitalizado"), (o = "Hospitalizado"))
              : "ALTA" === t
              ? ((n = "cond-alta"), (o = "Alta"))
              : "FALLECIDO" === t &&
                ((n = "cond-fallecido"), (o = "Fallecido")),
              ["condicion-badge", "condicion-badge-folders"].forEach((e) => {
                const t = document.getElementById(e);
                t &&
                  ((t.textContent = o),
                  (t.className = `condicion-badge ${n}`));
              });
          })(),
          t.condicion &&
            "FALLECIDO" === t.condicion.toUpperCase() &&
            ((m.style.pointerEvents = "none"), (m.style.opacity = "0.5")))
        : (document.getElementById("p-nombre-completo").textContent =
            "Error al cargar datos");
    })(),
      await (async function () {
        const { data: i, error: r } = await e
          .from("hospitalizaciones")
          .select("*")
          .eq("paciente_id", _)
          .order("numero_registro", { ascending: !0 });
        if (!r) {
          (E = i || []),
            (w =
              E.find(function (x) {
                return x.activa;
              }) || null),
            (b = {});
          for (const x of E) {
            const { data: o } = await e
              .from("historial_eventos")
              .select("*")
              .eq("hospitalizacion_id", x.id)
              .order("fecha_evento", { ascending: !0 })
              .order("creado_en", { ascending: !0 });
            b[x.id] = o || [];
          }
          document.getElementById("stat-ingresos").textContent =
            E.length || "0";
          var u = 0;
          for (const x of E)
            if (x.fecha_ingreso) {
              var c = S(x.fecha_ingreso),
                g = x.fecha_alta ? S(x.fecha_alta) : a,
                p = x.hora_ingreso || "08:00",
                y = x.hora_alta || s(),
                d = T(x.fecha_ingreso, p, g, y);
              u += d;
            }
          document.getElementById("stat-dias").textContent = u || "0";
        }
      })(),
      (I = (w && b[w.id]) || []),
      O(),
      await k();
  }

  G &&
    G.addEventListener("click", () => {
      P.style.display = "flex";
    }),
    Y &&
      Y.addEventListener("click", () => {
        P.style.display = "none";
      }),
    Z &&
      Z.addEventListener("click", async () => {
        const t = G.dataset.hospId;
        if (t) {
          (Z.disabled = !0),
            (Z.innerHTML =
              '<i class="fa-solid fa-circle-notch fa-spin"></i> Revirtiendo...'),
            (Y.style.display = "none");
          try {
            const evs = await A(t);
            const lastEv = evs.length > 0 ? evs[evs.length - 1] : null;
            const hospObj = E.find((item) => item.id === t);

            const revertirDirecto = async () => {
              if (
                lastEv &&
                ("REFERIDO" === lastEv.tipo_evento || "Alta" === lastEv.tipo_evento)
              ) {
                const { error: errDelEv } = await e
                  .from("historial_eventos")
                  .delete()
                  .eq("id", lastEv.id);
                if (errDelEv) throw errDelEv;
              }
              const { error: errUpdHosp } = await e
                .from("hospitalizaciones")
                .update({ activa: !0, fecha_alta: null, hora_alta: null })
                .eq("id", t);
              if (errUpdHosp) throw errUpdHosp;

              const restantes = (await A(t)) || [];
              let servicioActual =
                (hospObj && hospObj.servicio) || (h && h.servicio) || "Medicina";
              restantes.forEach((evItem) => {
                if (
                  evItem.tipo_evento === "Cambio de Servicio" &&
                  evItem.detalle
                ) {
                  servicioActual = evItem.detalle;
                }
              });

              const { error: errUpdPac } = await e
                .from("pacientes")
                .update({ condicion: "Hospitalizado", servicio: servicioActual })
                .eq("id", _);
              if (errUpdPac) throw errUpdPac;
            };

            if (lastEv && "REFERIDO" === lastEv.tipo_evento) {
              await revertirDirecto();
            } else {
              const { data: n, error: o } = await e.rpc("revertir_alta", {
                p_hospitalizacion_id: t,
              });
              if (o || !n || !n.ok) {
                await revertirDirecto();
              }
            }

            try {
              const ids = JSON.parse(
                localStorage.getItem("alta_pacientes_ids") || "[]"
              );
              const filtrados = ids.filter((idItem) => idItem !== _);
              localStorage.setItem(
                "alta_pacientes_ids",
                JSON.stringify(filtrados)
              );
            } catch (errLs) {}

            window.showSystemTooltip &&
              window.showSystemTooltip(
                "Alta revertida correctamente. El paciente vuelve a estar hospitalizado."
              ),
              (P.style.display = "none"),
              await J();
          } catch (e) {
            console.error("Error al revertir alta:", e),
              window.showSystemTooltip &&
                window.showSystemTooltip("Error: " + e.message, !0);
          } finally {
            (Z.disabled = !1),
              (Z.innerHTML =
                '<i class="fa-solid fa-rotate-left"></i> Sí, Revertir Alta'),
              (Y.style.display = "block");
          }
        }
      }),
    (function () {
      window.createFilterDropdown({
        dropdownEl: document.getElementById("custom-filter-month"),
        listEl: document.getElementById("custom-filter-month-list"),
        hiddenSelectEl: p,
        defaultText: "",
        options: r.map(function (e, t) {
          return { label: e, value: String(t) };
        }),
        fixedWidth: !0,
      }),
        window.createFilterDropdown({
          dropdownEl: document.getElementById("custom-filter-year"),
          listEl: document.getElementById("custom-filter-year-list"),
          hiddenSelectEl: y,
          defaultText: "",
          options: (function () {
            var e = a.getFullYear(),
              t = [];
            for (var n = 2000; n <= e; n++) t.push(String(n));
            return t;
          })(),
          fixedWidth: !0,
        }),
        window.createFilterDropdown({
          dropdownEl: document.getElementById("custom-filter-evento"),
          listEl: document.getElementById("custom-filter-evento-list"),
          hiddenSelectEl: document.getElementById("event-tipo"),
          defaultText: "Seleccione evento",
          options: [
            { label: "Cambio de Cobertura", value: "Cambio Cobertura" },
            { label: "Cambio de Servicio", value: "Cambio de Servicio" },
            { label: "Alta", value: "Alta" },
            { label: "Fallecido", value: "Fallecido" },
            { label: "Referido", value: "REFERIDO" },
          ],
          fixedWidth: !0,
        }),
        window.createFilterDropdown({
          dropdownEl: document.getElementById("custom-filter-nuevo-seguro"),
          listEl: document.getElementById("custom-filter-nuevo-seguro-list"),
          hiddenSelectEl: document.getElementById("event-nuevo-seguro"),
          defaultText: "Seleccione",
          options: ["EsSalud", "SIS", "Saludpol", "SOAT", "Privado", "Otros"],
          fixedWidth: !0,
        }),
        window.createFilterDropdown({
          dropdownEl: document.getElementById("custom-filter-nuevo-servicio"),
          listEl: document.getElementById(
            "custom-filter-nuevo-servicio-list"
          ),
          hiddenSelectEl: document.getElementById("event-nuevo-servicio"),
          defaultText: "Seleccione Servicio",
          options: "undefined" != typeof SERVICIOS ? SERVICIOS : [],
          fixedWidth: !0,
        }),
        window.createFilterDropdown({
          dropdownEl: document.getElementById("custom-ingreso-servicio"),
          listEl: document.getElementById("custom-ingreso-servicio-list"),
          hiddenSelectEl: document.getElementById("ingreso-servicio"),
          defaultText: "Seleccione Servicio",
          options: "undefined" != typeof SERVICIOS ? SERVICIOS : [],
          fixedWidth: !0,
        }),
        r.forEach(function (l, i) {
          var o = document.createElement("option");
          (o.value = String(i)), (o.textContent = l), p.appendChild(o);
        }),
        (function () {
          var yNow = a.getFullYear(),
            yList = [];
          for (var yOff = 2000; yOff <= yNow; yOff++) yList.push(yOff);
          yList.forEach(function (yVal) {
            var o = document.createElement("option");
            (o.value = String(yVal)),
              (o.textContent = String(yVal)),
              y.appendChild(o);
          });
        })(),
        (p.value = String(i)),
        p.customDropdownUpdate(),
        (y.value = String(l)),
        y.customDropdownUpdate(),
        document
          .getElementById("custom-filter-month-list")
          .addEventListener("click", function (e) {
            var t = e.target.closest(".custom-select-option");
            if (t && "" !== t.dataset.value) {
              var n = parseInt(t.dataset.value, 10);
              isNaN(n) || ((i = n), O());
            }
          }),
        document
          .getElementById("custom-filter-year-list")
          .addEventListener("click", function (e) {
            var t = e.target.closest(".custom-select-option");
            if (t && "" !== t.dataset.value) {
              var n = parseInt(t.dataset.value, 10);
              isNaN(n) || ((l = n), O());
            }
          });
    })(),
    (function () {
      var dd = document.getElementById("custom-ingreso-servicio");
      if (dd)
        dd.addEventListener("click", function () {
          requestAnimationFrame(function () {
            if (!dd.classList.contains("open")) {
              dd.removeAttribute("data-dropup");
              return;
            }
            var ls = document.getElementById("custom-ingreso-servicio-list");
            var r = ls.getBoundingClientRect();
            if (r.bottom > window.innerHeight - 20) {
              dd.setAttribute("data-dropup", "");
            } else {
              dd.removeAttribute("data-dropup");
            }
          });
        });
    })(),
    await J(),
    (function () {
      const n = document.querySelector(".calendar-section");
      const o = () => {
        if (window.innerWidth <= 1024) {
          f.style.maxHeight = "none";
          return;
        }
        const e = n.offsetHeight;
        e > 0 && (f.style.maxHeight = e + "px");
      };
      new ResizeObserver(o).observe(n);
      window.addEventListener("resize", o);
      o();
    })(),
    (function () {
      [
        "custom-filter-evento",
        "custom-filter-nuevo-seguro",
        "custom-filter-nuevo-servicio",
      ].forEach(function (id) {
        var dd = document.getElementById(id);
        if (dd)
          dd.addEventListener("click", function () {
            requestAnimationFrame(function () {
              if (!dd.classList.contains("open")) {
                dd.removeAttribute("data-dropup");
                return;
              }
              var ls = dd.querySelector(".custom-select-options");
              var r = ls.getBoundingClientRect();
              if (r.bottom > window.innerHeight - 20) {
                dd.setAttribute("data-dropup", "");
              } else {
                dd.removeAttribute("data-dropup");
              }
            });
          });
      });
    })(),
    document.addEventListener("click", function (_x) {
      var _p2 = document.getElementById("event-register-popover");
      if (!_p2 || !_p2.classList.contains("visible") || !_x.target.isConnected)
        return;
      if (_p2.contains(_x.target)) return;
      var _rd = R;
      (R = null), (d = null);
      _p2.style.overflow = "hidden";
      _p2.classList.remove("visible");
      if (_rd) {
        var _el = document.querySelector('[data-date="' + _rd + '"]');
        if (_el) _el.classList.remove("cal-day-selected");
      }
      var _ea2 = document.querySelector(".events-area");
      if (_ea2 && _p2.parentNode !== _ea2) _ea2.appendChild(_p2);
    });
});