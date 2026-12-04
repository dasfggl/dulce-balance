/* Dulce Balance · core/pdf.js
 * Generador real de PDF (jsPDF). Dos modalidades independientes:
 *  - 'cliente': cotización comercial. NUNCA lee costos, recetas ni márgenes.
 *  - 'interno': presupuesto interno con desglose de costos y rentabilidad.
 * Plantillas: minimalista, elegante, artesanal. Tamaño carta o A4.
 * Siempre fondo claro apto para impresión, sin importar el modo de la app.
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const M = DB.money, F = DB.finance, T = DB.theme;
  const P = {};

  const rgb = (h) => { const c = T.hexToRgb(h); return [c.r, c.g, c.b]; };
  const fmtDate = (iso) => { if (!iso) return '—'; const d = new Date(iso.length > 10 ? iso : iso + 'T12:00'); return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) + (iso.length > 10 ? ' · ' + iso.slice(11, 16) + ' h' : ''); };
  P.fmtDate = fmtDate;

  function imgFormat(dataUrl) { const m = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || ''); return m ? (m[1].toLowerCase() === 'png' ? 'PNG' : m[1].toLowerCase() === 'webp' ? 'WEBP' : 'JPEG') : null; }

  /** Crea el documento. opts: { pdf (config), settings, appTokens } */
  P.build = (state, deal, mode = 'cliente', override = {}) => {
    const { jsPDF } = root.jspdf;
    const cfg = { ...state.pdf, ...override };
    const s = state.settings, cur = s.currency;
    const fm = (c) => M.fmt(c, cur);
    let main = cfg.color, accent = cfg.accent;
    if (cfg.useAppPalette && override.appTokens) { main = override.appTokens.primary; accent = override.appTokens.secondary; }
    // asegurar legibilidad sobre blanco
    main = T.fixContrast(main, '#FFFFFF', 4.5);
    const ink = [40, 34, 32], soft = [110, 102, 98];
    const doc = new jsPDF({ unit: 'pt', format: cfg.size === 'a4' ? 'a4' : 'letter' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const mx = 46; let y = 0;
    const tpl = cfg.template || 'minimalista';
    const headFont = cfg.font || (tpl === 'elegante' ? 'times' : 'helvetica');
    const bodyFont = cfg.font === 'courier' ? 'courier' : (cfg.font === 'times' ? 'times' : 'helvetica');
    const set = (size, style = 'normal', color = ink, font = bodyFont) => { doc.setFont(font, style); doc.setFontSize(size); doc.setTextColor(...color); };
    const ensure = (h) => { if (y + h > H - 70) { footer(); doc.addPage(); paintBg(); y = 56; } };
    const paintBg = () => {
      if (tpl === 'artesanal') { doc.setFillColor(...rgb(T.mix('#FFFFFF', accent, 0.08))); doc.rect(0, 0, W, H, 'F'); doc.setDrawColor(...rgb(accent)); doc.setLineWidth(1); doc.setLineDashPattern([2, 3], 0); doc.roundedRect(18, 18, W - 36, H - 36, 10, 10, 'S'); doc.setLineDashPattern([], 0); }
    };
    const footer = () => {
      set(8, 'normal', soft);
      const txt = (cfg.footer || '') + (mode === 'interno' ? '  ·  DOCUMENTO INTERNO: no compartir con el cliente' : '');
      doc.text(txt, W / 2, H - 30, { align: 'center', maxWidth: W - 2 * mx });
    };
    const biz = s.business;
    paintBg();

    // ---------- Encabezado ----------
    const headH = 92;
    if (tpl === 'elegante') { doc.setFillColor(...rgb(main)); doc.rect(0, 0, W, headH + 10, 'F'); }
    let lx = mx;
    const fmtLogo = imgFormat(biz.logo);
    if (fmtLogo) { try { doc.addImage(biz.logo, fmtLogo, mx, 26, 56, 56, undefined, 'FAST'); lx = mx + 68; } catch (e) { /* logo ilegible */ } }
    const onHead = tpl === 'elegante' ? [255, 255, 255] : rgb(main);
    set(18, 'bold', onHead, headFont); doc.text(biz.name || 'Mi repostería', lx, 46);
    set(9, 'normal', tpl === 'elegante' ? [245, 240, 236] : soft);
    const contact = [biz.phone, biz.email, biz.address].filter(Boolean).join('  ·  ');
    if (contact) doc.text(contact, lx, 62, { maxWidth: W - lx - 200 });
    if (biz.social) doc.text(biz.social, lx, 75, { maxWidth: W - lx - 200 });
    set(mode === 'interno' ? 13 : 16, 'bold', onHead, headFont);
    doc.text(mode === 'interno' ? 'PRESUPUESTO INTERNO' : 'COTIZACIÓN', W - mx, 44, { align: 'right' });
    set(9, 'normal', tpl === 'elegante' ? [245, 240, 236] : soft);
    doc.text('Folio ' + (deal.folio || '—') + (deal.revision > 1 ? ' · rev. ' + deal.revision : ''), W - mx, 60, { align: 'right' });
    doc.text('Emisión: ' + fmtDate(deal.issueDate || DB.models.today()), W - mx, 73, { align: 'right' });
    if (deal.validUntil && mode === 'cliente') doc.text('Vigencia: ' + fmtDate(deal.validUntil), W - mx, 86, { align: 'right' });
    y = headH + 30;
    if (tpl === 'minimalista') { doc.setDrawColor(...rgb(main)); doc.setLineWidth(1.2); doc.line(mx, headH + 8, W - mx, headH + 8); }
    if (tpl === 'artesanal') { doc.setFillColor(...rgb(accent)); doc.roundedRect(mx, headH + 4, W - 2 * mx, 4, 2, 2, 'F'); }

    // ---------- Cliente ----------
    const c = deal.client || {};
    const box = (title, lines, x, w) => {
      set(8, 'bold', rgb(main)); doc.text(title.toUpperCase(), x, y);
      set(10, 'normal', ink); let yy = y + 14;
      lines.filter(Boolean).forEach((l) => { const parts = doc.splitTextToSize(l, w); doc.text(parts, x, yy); yy += 13 * parts.length; });
      return yy;
    };
    const y1 = box('Cliente', [c.name, c.phone, c.email, c.address], mx, (W - 2 * mx) / 2 - 10);
    const y2 = box('Evento y entrega', [deal.eventType ? 'Evento: ' + deal.eventType : '', deal.eventDate ? 'Fecha del evento: ' + fmtDate(deal.eventDate) : '', 'Entrega: ' + fmtDate(deal.deliveryAt)], W / 2 + 10, (W - 2 * mx) / 2 - 10);
    y = Math.max(y1, y2) + 14;

    const t = F.dealTotals(deal);
    // ---------- Tabla ----------
    const table = (cols, rows, opts = {}) => {
      const widths = cols.map((c) => c.w * (W - 2 * mx));
      const drawHead = () => {
        ensure(26);
        if (tpl === 'minimalista') { doc.setDrawColor(...rgb(main)); doc.setLineWidth(0.8); doc.line(mx, y + 16, W - mx, y + 16); }
        else { doc.setFillColor(...rgb(tpl === 'elegante' ? main : T.mix('#FFFFFF', accent, 0.45))); doc.roundedRect(mx, y, W - 2 * mx, 20, tpl === 'artesanal' ? 6 : 0, tpl === 'artesanal' ? 6 : 0, 'F'); }
        set(8.5, 'bold', tpl === 'elegante' ? [255, 255, 255] : rgb(main));
        let x = mx; cols.forEach((col, i) => { doc.text(col.t, col.r ? x + widths[i] - 6 : x + 6, y + 13, { align: col.r ? 'right' : 'left' }); x += widths[i]; });
        y += 26;
      };
      drawHead();
      rows.forEach((r, ri) => {
        set(9.5, r.bold ? 'bold' : 'normal', ink);
        const cells = r.cells.map((v, i) => doc.splitTextToSize(String(v ?? ''), widths[i] - 12));
        const sub = r.sub ? doc.splitTextToSize(r.sub, widths[0] - 12) : [];
        const h = Math.max(...cells.map((x) => x.length)) * 12 + sub.length * 10.5 + 8;
        if (y + h > H - 80) { footer(); doc.addPage(); paintBg(); y = 56; drawHead(); set(9.5, r.bold ? 'bold' : 'normal', ink); }
        let x = mx;
        cells.forEach((lines, i) => { doc.text(lines, cols[i].r ? x + widths[i] - 6 : x + 6, y + 9, { align: cols[i].r ? 'right' : 'left' }); x += widths[i]; });
        if (sub.length) { set(8.5, 'normal', soft); doc.text(sub, mx + 6, y + 9 + cells[0].length * 12); }
        y += h;
        doc.setDrawColor(225, 218, 212); doc.setLineWidth(0.4); if (ri < rows.length - 1 || opts.lastLine) doc.line(mx, y - 3, W - mx, y - 3);
      });
      y += 8;
    };

    if (mode === 'cliente') {
      const rows = deal.items.map((it, i) => ({
        cells: [it.name || 'Producto', M.fmtNum(it.qty, 2) + ' ' + (it.cost ? it.cost.unit || '' : ''), fm(it.unitPrice), fm(t.lines[i])],
        sub: [it.description, it.size && 'Tamaño: ' + it.size, it.flavor && 'Sabor: ' + it.flavor, it.filling && 'Relleno: ' + it.filling, it.frosting && 'Cobertura: ' + it.frosting, it.decor && 'Decoración: ' + it.decor, it.notes].filter(Boolean).join(' · ')
      }));
      (deal.extras || []).filter((e) => e.kind === 'cobro').forEach((e) => rows.push({ cells: [e.name, '1', fm(e.amount), fm(e.amount)] }));
      table([{ t: 'Producto', w: 0.5 }, { t: 'Cantidad', w: 0.16 }, { t: 'Precio unitario', w: 0.17, r: true }, { t: 'Importe', w: 0.17, r: true }], rows);
      // Totales
      const tot = [['Subtotal', t.subtotal]];
      if (t.urgency) tot.push(['Recargo por urgencia (' + deal.urgencyPct + '%)', t.urgency]);
      if (t.custom) tot.push(['Personalización (' + deal.customPct + '%)', t.custom]);
      if (t.discount) tot.push(['Descuento', -t.discount]);
      if (t.shipping) tot.push(['Envío', t.shipping]);
      if (t.tax) tot.push(['IVA (' + deal.taxRate + '%)', t.tax]);
      ensure(tot.length * 16 + 90);
      const tx = W - mx - 230;
      tot.forEach(([l, v]) => { set(10, 'normal', ink); doc.text(l, tx, y); doc.text(fm(v), W - mx, y, { align: 'right' }); y += 16; });
      if (tpl === 'minimalista') { doc.setDrawColor(...rgb(main)); doc.line(tx, y - 8, W - mx, y - 8); } else { doc.setFillColor(...rgb(tpl === 'elegante' ? main : T.mix('#FFFFFF', accent, 0.45))); doc.roundedRect(tx - 8, y - 6, 238, 26, tpl === 'artesanal' ? 8 : 0, tpl === 'artesanal' ? 8 : 0, 'F'); }
      set(12.5, 'bold', tpl === 'elegante' ? [255, 255, 255] : rgb(main), headFont);
      doc.text('Total', tx, y + 12); doc.text(fm(t.total), W - mx, y + 12, { align: 'right' }); y += 36;
      set(10, 'normal', ink);
      doc.text('Anticipo requerido (' + (deal.depositAmount != null && deal.depositAmount !== '' ? 'monto fijo' : deal.depositPct + '%') + ')', tx, y); doc.text(fm(t.deposit), W - mx, y, { align: 'right' }); y += 15;
      const paid = deal.payments ? F.paid(deal) : 0;
      if (paid) { doc.text('Pagado a la fecha', tx, y); doc.text(fm(paid), W - mx, y, { align: 'right' }); y += 15; }
      set(10, 'bold', ink); doc.text('Saldo pendiente', tx, y); doc.text(fm(Math.max(t.total - Math.max(paid, t.deposit), 0)) + (paid ? '' : '*'), W - mx, y, { align: 'right' }); y += 12;
      if (!paid) { set(7.5, 'normal', soft); doc.text('*Saldo después de cubrir el anticipo.', W - mx, y + 2, { align: 'right' }); }
      y += 22;
      const para = (title, text) => { if (!text) return; set(8, 'bold', rgb(main)); ensure(40); doc.text(title.toUpperCase(), mx, y); y += 12; set(9, 'normal', ink); const lines = doc.splitTextToSize(text, W - 2 * mx); lines.forEach((l) => { ensure(12); doc.text(l, mx, y); y += 11.5; }); y += 8; };
      para('Métodos de pago', s.paymentMethods);
      para('Términos y condiciones', s.terms);
      para('Política de cancelación', s.cancellation);
      para('Observaciones', deal.notes);
      // Fotografías de referencia
      const photos = cfg.showPhotos ? deal.items.flatMap((it) => it.photos || []).slice(0, 6) : [];
      if (photos.length) {
        ensure(130); set(8, 'bold', rgb(main)); doc.text('FOTOGRAFÍAS DE REFERENCIA', mx, y); y += 10;
        let x = mx;
        photos.forEach((ph) => { const f = imgFormat(ph); if (!f) return; if (x + 110 > W - mx) { x = mx; y += 118; ensure(118); } try { doc.addImage(ph, f, x, y, 110, 110, undefined, 'FAST'); } catch (e) {} x += 118; });
        y += 122;
      }
      if (cfg.signature && imgFormat(cfg.signature)) { ensure(80); try { doc.addImage(cfg.signature, imgFormat(cfg.signature), W - mx - 140, y, 140, 50, undefined, 'FAST'); } catch (e) {} y += 56; set(8.5, 'normal', soft); doc.text(biz.name || '', W - mx - 70, y, { align: 'center' }); }
    } else {
      // ---------- Presupuesto interno ----------
      const rows = deal.items.map((it) => { const k = it.cost || { ingredients: 0, variable: 0, labor: 0, laborMinutes: 0 }; return { cells: [it.name + ' × ' + M.fmtNum(it.qty) , fm(k.ingredients), fm(k.variable), fm(k.labor) + ' (' + M.fmtNum(k.laborMinutes / 60, 1) + ' h)', fm(k.ingredients + k.variable + k.labor)] }; });
      table([{ t: 'Producto', w: 0.32 }, { t: 'Insumos', w: 0.15, r: true }, { t: 'Otros variables', w: 0.16, r: true }, { t: 'Mano de obra', w: 0.2, r: true }, { t: 'Costo directo', w: 0.17, r: true }], rows);
      const br = {};
      deal.items.forEach((it) => (it.cost && it.cost.breakdown || []).forEach((b) => { br[b.id] = br[b.id] || { ...b, qty: 0, cost: 0 }; br[b.id].qty += b.qty; br[b.id].cost += b.cost; }));
      const brRows = Object.values(br).sort((a, b) => b.cost - a.cost).map((b) => ({ cells: [b.name, M.fmtNum(b.qty, 1) + ' ' + b.unit, fm(b.cost)] }));
      if (brRows.length) { ensure(40); set(8, 'bold', rgb(main)); doc.text('DESGLOSE DE INGREDIENTES (CON MERMA)', mx, y); y += 10; table([{ t: 'Ingrediente', w: 0.6 }, { t: 'Cantidad', w: 0.2, r: true }, { t: 'Costo', w: 0.2, r: true }], brRows); }
      const sum = [['Ingredientes', t.ingredients], ['Otros costos variables (incluye comisión ' + (deal.commissionPct || 0) + '% y conceptos internos)', t.variable], ['Mano de obra (' + M.fmtNum(t.laborMinutes / 60, 1) + ' h)', t.labor], ['Costos fijos asignados', t.fixed], ['COSTO TOTAL', t.totalCost, true], ['Precio de venta neto (sin impuestos)', t.net], ['Impuestos trasladados (no son ingreso)', t.tax], ['GANANCIA', t.profit, true], ['Margen de rentabilidad', null, true, M.fmtPct(t.margin)], ['Precio sugerido al margen objetivo (' + (deal.marginTarget ?? s.defaultMargin) + '%)', t.suggestedNet], ['Precio mínimo aceptable (ganancia 0)', t.minNet]];
      ensure(sum.length * 17 + 20);
      sum.forEach(([l, v, b, txt]) => { set(10, b ? 'bold' : 'normal', b ? rgb(main) : ink); doc.text(l, mx, y, { maxWidth: W - 2 * mx - 120 }); doc.text(txt || fm(v), W - mx, y, { align: 'right' }); y += 17; });
      if (deal.snapshotAt) { y += 6; set(8, 'normal', soft); doc.text('Costos congelados el ' + fmtDate(deal.snapshotAt.slice(0, 10)) + '. Cambios posteriores de precios de insumos no modifican este documento.', mx, y, { maxWidth: W - 2 * mx }); }
    }
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) { doc.setPage(i); footer(); set(8, 'normal', soft); doc.text(i + ' / ' + pages, W - mx, H - 30, { align: 'right' }); }
    return doc;
  };

  /** Tabla genérica (hoja resumen) a PDF horizontal. */
  P.table = (state, title, cols, rows, totals) => {
    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: state.pdf.size === 'a4' ? 'a4' : 'letter', orientation: 'landscape' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(); const mx = 30; let y = 40;
    const main = rgb(T.fixContrast(state.pdf.color, '#FFFFFF', 4.5));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...main); doc.text(title, mx, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(110, 102, 98); doc.text((state.settings.business.name || '') + ' · generado ' + fmtDate(DB.models.today()), W - mx, y, { align: 'right' });
    y += 18;
    const tw = W - 2 * mx; const sumW = cols.reduce((a, c) => a + (c.w || 1), 0); const ws = cols.map((c) => ((c.w || 1) / sumW) * tw);
    const head = () => { doc.setFillColor(...main); doc.rect(mx, y, tw, 16, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(255, 255, 255); let x = mx; cols.forEach((c, i) => { doc.text(c.t, c.r ? x + ws[i] - 3 : x + 3, y + 11, { align: c.r ? 'right' : 'left', maxWidth: ws[i] - 4 }); x += ws[i]; }); y += 20; };
    head();
    const all = totals ? rows.concat([totals]) : rows;
    all.forEach((r, ri) => {
      if (y > H - 40) { doc.addPage(); y = 40; head(); }
      const last = totals && ri === all.length - 1;
      doc.setFont('helvetica', last ? 'bold' : 'normal'); doc.setFontSize(7); doc.setTextColor(40, 34, 32);
      let x = mx; r.forEach((v, i) => { doc.text(String(v ?? '').slice(0, 40), cols[i].r ? x + ws[i] - 3 : x + 3, y, { align: cols[i].r ? 'right' : 'left', maxWidth: ws[i] - 4 }); x += ws[i]; });
      doc.setDrawColor(225, 218, 212); doc.setLineWidth(0.3); doc.line(mx, y + 4, W - mx, y + 4); y += 13;
    });
    return doc;
  };

  DB.pdf = P;
})(typeof globalThis !== 'undefined' ? globalThis : this);
