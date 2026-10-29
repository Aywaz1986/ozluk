  // src/js/services/xlsxImages.js
  async function inflateRaw(u8) {
    const ds = new DecompressionStream("deflate-raw");
    const w = ds.writable.getWriter();
    w.write(u8);
    w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  function openZip(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let e = buf.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 101010256) e--;
    if (e < 0) throw new Error("ZIP dizini bulunamadı");
    const n = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    const files = /* @__PURE__ */ new Map(), dec = new TextDecoder();
    for (let i = 0; i < n && dv.getUint32(p, true) === 33639248; i++) {
      const nl2 = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      files.set(dec.decode(buf.subarray(p + 46, p + 46 + nl2)), { method: dv.getUint16(p + 10, true), csize: dv.getUint32(p + 20, true), lho: dv.getUint32(p + 42, true) });
      p += 46 + nl2 + el + cl;
    }
    return {
      has: (n2) => files.has(n2),
      async read(name) {
        const f = files.get(name);
        if (!f) return null;
        const start = f.lho + 30 + dv.getUint16(f.lho + 26, true) + dv.getUint16(f.lho + 28, true);
        const data = buf.subarray(start, start + f.csize);
        return f.method === 0 ? data.slice() : inflateRaw(data);
      }
    };
  }
  var parseXml = (s) => new DOMParser().parseFromString(s, "application/xml");
  var local = (root, name) => [...root.getElementsByTagName("*")].filter((e) => e.localName === name);
  var child = (el, name) => [...el.children].find((c) => c.localName === name);
  var attr = (el, name) => el?.getAttribute(name) ?? [...el?.attributes || []].find((a) => a.localName === name)?.value ?? null;
  var text = async (zip, name) => {
    const b = await zip.read(name);
    return b ? new TextDecoder().decode(b) : null;
  };
  function resolvePath(baseFile, target) {
    if (target.startsWith("/")) return target.slice(1);
    const parts = baseFile.split("/").slice(0, -1);
    for (const seg of target.split("/")) {
      if (seg === "..") parts.pop();
      else if (seg !== ".") parts.push(seg);
    }
    return parts.join("/");
  }
  async function rels(zip, file) {
    const dir = file.split("/").slice(0, -1).join("/"), name = file.split("/").pop();
    const xml = await text(zip, `${dir}/_rels/${name}.rels`);
    const out = /* @__PURE__ */ new Map();
    if (xml) for (const r of local(parseXml(xml), "Relationship")) out.set(r.getAttribute("Id"), { type: r.getAttribute("Type") || "", path: resolvePath(file, r.getAttribute("Target") || "") });
    return out;
  }
  async function extractXlsxImages(buf) {
    const zip = openZip(buf);
    const result = /* @__PURE__ */ new Map();
    const wbXml = await text(zip, "xl/workbook.xml");
    if (!wbXml) return result;
    const wbRels = await rels(zip, "xl/workbook.xml");
    for (const sh of local(parseXml(wbXml), "sheet")) {
      const rel = wbRels.get(attr(sh, "id"));
      if (!rel) continue;
      const drawings = [...(await rels(zip, rel.path)).values()].filter((r) => /\/drawing$/.test(r.type));
      const byRow = /* @__PURE__ */ new Map();
      for (const d of drawings) {
        const dXml = await text(zip, d.path);
        if (!dXml) continue;
        const dRels = await rels(zip, d.path);
        for (const anchor of local(parseXml(dXml).documentElement, "twoCellAnchor").concat(local(parseXml(dXml).documentElement, "oneCellAnchor"))) {
          const from = child(anchor, "from");
          const row = from ? parseInt(child(from, "row")?.textContent, 10) : NaN;
          if (isNaN(row)) continue;
          for (const pic of local(anchor, "pic")) {
            const blip = local(pic, "blip")[0];
            const r = dRels.get(attr(blip, "embed"));
            if (!r || byRow.has(row)) continue;
            const bytes = await zip.read(r.path);
            if (bytes?.length) byRow.set(row, bytes);
          }
        }
      }
      if (byRow.size) result.set(sh.getAttribute("name"), byRow);
    }
    return result;
  }

