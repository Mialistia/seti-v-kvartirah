// План результата и карта 5 ГГц в масштабе редактора комнат, в сантиметрах.
(function (root) {
  "use strict";

  const cm = n => Number((n * 100).toFixed(2));
  const area = ([x1, y1, x2, y2]) => (x2 - x1) * (y2 - y1);
  const esc = text => String(text ?? "").replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
  const typeByCode = { "ж": "living", "к": "kitchen", "с": "bath", "п": "hall", "х": "store" };
  const format = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
  const wallColor = "#304056";
  const line = ([x1, y1, x2, y2], color, width) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"/>`;
  const label = (x, y, text, size, color = "#263448") =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${color}">${esc(text)}</text>`;

  function opening([x1, y1, x2, y2], type, flipped = false) {
    const vertical = x1 === x2, x = Math.min(x1, x2), y = Math.min(y1, y2);
    const length = Math.abs(vertical ? y2 - y1 : x2 - x1);
    const color = { window: "#319fc4", entry: "#08865e", door: "#697a8c", passage: "#697a8c" }[type];
    let symbol;
    if (type === "window") {
      symbol = `<rect x="0" y="-3" width="${length}" height="6" fill="none" stroke="${color}" stroke-width="2"/>`;
    } else if (type === "passage") {
      symbol = `<path d="M0 -5v10M${length} -5v10" stroke="${color}" stroke-width="2"/>`;
    } else {
      symbol = `<g transform="scale(1 ${flipped ? -1 : 1})"><path d="M0 0V${length}A${length} ${length} 0 0 0 ${length} 0Z" fill="${color}" fill-opacity=".08" stroke="${color}" stroke-width="1"/><path d="M0 0V${length}" stroke="${color}" stroke-width="3"/></g>`;
    }
    return `<g class="nc-result-${type}" transform="translate(${x} ${y})${vertical ? " rotate(90)" : ""}"><path d="M0 0H${length}" stroke="white" stroke-width="18"/>${symbol}</g>`;
  }

  function svg(R, o, manual = false) {
    const g = R.geom, draft = R.input?.plan?.draft, M = root.RoomModel, V = root.RoomNetView;
    if (!draft && g.own) return root.NetPlan.planSvg(R, o);

    const bounds = draft ? M.limits(draft.rooms) : { x: 0, y: 0, w: cm(g.W), h: cm(g.H) };
    const X = x => x - bounds.x, Y = y => y - bounds.y;
    const s = draft ? M.roomsOf(draft.rooms).map(({name,type,parts,r})=>[name,type,parts.map(([x,y,u,v])=>[X(r.x+x),Y(r.y+y),X(r.x+u),Y(r.y+v)])]) :
      g.rooms.map(([name, code, parts]) => [name, typeByCode[code], parts.map(part => part.map(cm))]);
    const pad = 40, width = bounds.w + 2 * pad, height = bounds.h + 2 * pad;
    const out = [`<svg class="nc-plan nc-room-result" viewBox="-${pad} -${pad} ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img">`,
      `<title>${esc(g.title || "План квартиры")}</title>`,
      `<rect x="-${pad}" y="-${pad}" width="${width}" height="${height}" fill="#fff"/>`];
    for (const [, type, parts] of s) {
      for (const [x0, y0, x1, y1] of parts) {
        out.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${M.types[type][4]}"/>`);
      }
    }

    if(draft&&root.Furnish)out.push(root.Furnish.layer(draft.rooms,X,Y,1,null));
    const map = manual ? R.manualMap : R.map;
    if (map?.pts?.length && map.step > 0) {
      out.push(`<g class="nc-result-heat" opacity=".61" shape-rendering="crispEdges">${V.heatPaths(g, map)}</g>`);
    }
    const contour = g.outline?.length ? g.outline.map(seg => seg.map(cm)) :
      [[0, 0, bounds.w, 0], [bounds.w, 0, bounds.w, bounds.h], [bounds.w, bounds.h, 0, bounds.h], [0, bounds.h, 0, 0]];
    const holes = [];
    if (draft) {
      const walls = M.walls(draft.rooms);
      const segment = (w, a, b) => w.v ? [X(w.c), Y(a), X(w.c), Y(b)] : [X(a), Y(w.c), X(b), Y(w.c)];
      for (const w of walls) {
        const material = draft.materials[w.key];
        if(material!=="O")for(const {a,b,style} of M.pieces(draft,w)){
          const color=style.bearing?"#172739":root.NetPlan.WALL[style.mat]?.[1]||wallColor;
          out.push(line(segment(w,a,b),color,style.cm));
        }
      }
      for(const r of draft.rooms)for(const l of r.lines||[]){
        const {p:[x,y,u,v],style}=l;
        if(l.door)holes.push([M.doorPoints(l).map((a,j)=>j%2?Y(r.y+a):X(r.x+a)),"door"]);
        const st=style||draft.profile||M.standard;
        out.push(line([X(x+r.x),Y(y+r.y),X(u+r.x),Y(v+r.y)],st.bearing?"#172739":root.NetPlan.WALL[st.mat]?.[1]||wallColor,st.cm));
      }
      for (const item of draft.openings) {
        const w = M.locate(draft, item, walls);
        if (w) holes.push([segment(w, w.start, w.end), item.type, w.v ? w.side === "w" : w.side === "s"]);
      }
    } else {
      for (const seg of contour) out.push(line(seg, wallColor, 14));
      for (const [x1, y1, x2, y2, type] of g.walls) {
        const seg = [x1, y1, x2, y2].map(cm);
        if (type === "W4" || type === "O") holes.push([seg, type === "W4" ? "door" : "passage"]);
        else {
          const [width, color] = root.NetPlan.WALL[type] || [10, wallColor];
          out.push(line(seg, color, width));
        }
      }
      for (const part of g.windows ?? []) holes.push([part.flat().map(cm), "window"]);
    }
    if (g.door?.length && !holes.some(([, type]) => type === "entry")) {
      const coords = g.door.flat().map(cm);
      holes.push([coords, "entry", coords[0] === coords[2] ? coords[0] === 0 : coords[1] > 0]);
    }
    for (const [seg, type, flipped] of holes) out.push(opening(seg, type, flipped));

    for (const [name, , parts] of s) {
      const [x0, y0, x1, y1] = parts.reduce((a, b) => area(a) >= area(b) ? a : b);
      const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      const size = Math.min(24, Math.max(12, (w - 14) / Math.max(4, name.length) * 1.65), h / 4);
      out.push(`<g class="nc-result-room" paint-order="stroke" stroke="white" stroke-width="3"><title>${esc(name)}</title>`,
        label(x, y - size / 2, name, size),
        label(x, y + size, `${format.format(parts.reduce((sum, part) => sum + area(part), 0) / 10000)} м²`, size * .82, "#556377"), "</g>");
    }
    if (manual && draft) {
      out.push(`<g class="nc-result-devices">${V.devices(draft, X, Y, "")}</g>`);
    } else {
      if (g.pos?.entry && !holes.some(([, type]) => type === "entry")) {
        const [x, y] = g.pos.entry.map(cm);
        out.push(`<circle cx="${x}" cy="${y}" r="8" fill="white" stroke="#08865e" stroke-width="3"/>`, label(x, y + 20, "Ввод", 14));
      }
      out.push('<g class="nc-result-aps">');
      for (const [i, point] of (o?.aps ?? []).entries()) {
        const [x, y] = point.map(cm);
        out.push(`<circle cx="${x}" cy="${y}" r="16" fill="${i ? "#00897b" : "#283593"}" stroke="white" stroke-width="3"/>`,
          label(x, y, i + 1, 16, "white"));
      }
      out.push("</g>");
    }
    return out.join("") + "</svg>";
  }

  root.RoomResult = { svg };
})(globalThis);
