/* Dulce Balance · core/models.js
 * Modelos de datos, catálogos y estado inicial. Sin dependencias de interfaz.
 * Todos los importes en centavos; tiempos en minutos; cantidades de inventario
 * en la unidad base de la dimensión del insumo (g, ml, pz, cm).
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const Mo = {};

  Mo.uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  Mo.today = () => Mo.isoDate(new Date());
  Mo.isoDate = (d) => {
    const x = new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  };
  Mo.addDays = (iso, n) => {
    const d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return Mo.isoDate(d);
  };
  Mo.folio = (prefix, n) => prefix + '-' + String(n).padStart(4, '0');

  Mo.INGREDIENT_CATEGORIES = ['Harinas', 'Chocolates', 'Lácteos', 'Frutas', 'Endulzantes', 'Colorantes', 'Decoraciones', 'Empaques', 'Materiales desechables', 'Otros ingredientes'];
  Mo.RECIPE_CATEGORIES = ['Pasteles', 'Cupcakes', 'Galletas', 'Brownies', 'Cheesecakes', 'Postres individuales', 'Masas', 'Rellenos', 'Coberturas', 'Decoraciones'];
  Mo.FIXED_CATEGORIES = ['Renta', 'Internet', 'Servicios básicos', 'Publicidad fija', 'Suscripciones', 'Mantenimiento', 'Permisos', 'Gastos administrativos', 'Otros gastos recurrentes'];
  Mo.PERIODS = { semanal: 'Semanal', mensual: 'Mensual', trimestral: 'Trimestral', anual: 'Anual' };
  Mo.LABOR_ACTIVITIES = ['Compra de ingredientes', 'Preparación', 'Elaboración', 'Horneado con supervisión', 'Decoración', 'Limpieza', 'Empaquetado', 'Diseño personalizado', 'Entrega'];
  Mo.VARIABLE_KINDS = ['Empaques', 'Cajas', 'Bases para pastel', 'Decoraciones', 'Materiales desechables', 'Electricidad directa', 'Gas directo', 'Transporte', 'Entregas', 'Comisiones', 'Mermas y desperdicios', 'Otro'];
  Mo.VARIABLE_BASIS = { lote: 'Por lote de receta', unidad: 'Por unidad producida', pedido: 'Por pedido' };
  Mo.ALLERGENS = ['Gluten', 'Huevo', 'Lácteos', 'Frutos secos', 'Cacahuate', 'Soya', 'Sésamo'];
  Mo.PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'Tarjeta', 'Depósito', 'Otro'];

  Mo.QUOTE_STATUS = {
    borrador: { label: 'Borrador', icon: '✎', tone: 'info' },
    enviada: { label: 'Enviada', icon: '➤', tone: 'info' },
    pendiente: { label: 'Pendiente de respuesta', icon: '⏳', tone: 'warning' },
    aceptada: { label: 'Aceptada', icon: '✓', tone: 'success' },
    rechazada: { label: 'Rechazada', icon: '✕', tone: 'error' },
    vencida: { label: 'Vencida', icon: '⌛', tone: 'error' },
    convertida: { label: 'Convertida en pedido', icon: '⇄', tone: 'success' }
  };
  Mo.ORDER_STATUS = {
    pend_confirmacion: { label: 'Pendiente de confirmación', icon: '?', tone: 'warning', cal: 'cPending' },
    pend_anticipo: { label: 'Pendiente de anticipo', icon: '$', tone: 'warning', cal: 'cPending' },
    confirmado: { label: 'Confirmado', icon: '✓', tone: 'success', cal: 'cConfirmed' },
    programado: { label: 'Programado', icon: '▦', tone: 'info', cal: 'cConfirmed' },
    preparacion: { label: 'En preparación', icon: '◔', tone: 'info', cal: 'cProduction' },
    decoracion: { label: 'En decoración', icon: '✿', tone: 'info', cal: 'cProduction' },
    listo: { label: 'Listo para entregar', icon: '▣', tone: 'success', cal: 'cConfirmed' },
    entregado: { label: 'Entregado', icon: '✔', tone: 'success', cal: 'cDelivered' },
    cancelado: { label: 'Cancelado', icon: '✕', tone: 'error', cal: 'cCancelled' }
  };
  /** Estados que cuentan como venta confirmada. */
  Mo.CONFIRMED_ORDER = ['confirmado', 'programado', 'preparacion', 'decoracion', 'listo', 'entregado'];
  Mo.TENTATIVE_ORDER = ['pend_confirmacion', 'pend_anticipo'];

  Mo.ACTIVITY_CATS = {
    compras: { label: 'Compras', token: 'cPurchase' },
    preparacion: { label: 'Preparación', token: 'cProduction' },
    horneado: { label: 'Horneado', token: 'cProduction' },
    decoracion: { label: 'Decoración', token: 'cProduction' },
    empaque: { label: 'Empaquetado', token: 'cProduction' },
    entrega: { label: 'Entrega', token: 'cConfirmed' },
    cobro: { label: 'Recordatorio de cobro', token: 'cReminder' },
    recordatorio: { label: 'Recordatorio', token: 'cReminder' },
    personal: { label: 'Actividad personal', token: 'cReminder' },
    descanso: { label: 'Descanso / vacaciones', token: 'cRest' }
  };

  Mo.defaultSettings = () => ({
    business: { name: 'Mi repostería', phone: '', email: '', address: '', social: '', logo: '' },
    currency: 'MXN',
    taxRate: 16,          // IVA trasladado, se cobra aparte y NO es ingreso propio
    applyTaxDefault: false,
    defaultMargin: 35,    // margen objetivo (% sobre precio neto)
    pricingMode: 'margen', // margen | recargo
    defaultMarkup: 60,
    minMarginAlert: 15,
    payCommissionPct: 0,  // comisión de medios de pago sobre el precio
    laborRateId: 'lr_base',
    depositPct: 50,
    quoteValidityDays: 15,
    roundingStep: 10,     // pesos para redondeo comercial (0 = sin redondeo)
    fixedAllocation: { method: 'pedidos', expectedOrders: 60, productiveHours: 120, expectedUnits: 400, manualPerOrder: 5000 },
    capacity: { workDays: [1, 2, 3, 4, 5, 6], start: '09:00', end: '17:00', hoursPerDay: 8, maxOrdersPerDay: 3, ovens: 1 },
    paymentMethods: 'Efectivo, transferencia SPEI, tarjeta (con comisión)',
    terms: 'Precios en pesos mexicanos. El pedido se aparta con el anticipo indicado. El saldo se liquida al momento de la entrega.',
    cancellation: 'Cancelaciones con más de 72 horas de anticipación: se reembolsa el 50% del anticipo. Con menos de 72 horas no hay reembolso.',
    staleDays: 60,
    haptics: true,
    onboarded: false
  });

  Mo.defaultPdf = () => ({ template: 'minimalista', size: 'letter', color: '#65483E', accent: '#DCA6A6', useAppPalette: false, font: 'helvetica', footer: 'Gracias por tu preferencia', signature: '', showPhotos: true });

  Mo.emptyState = () => ({
    schema: 1,
    settings: Mo.defaultSettings(),
    pdf: Mo.defaultPdf(),
    laborRates: [
      { id: 'lr_base', name: 'Tarifa general', rate: 6000 },
      { id: 'lr_deco', name: 'Decoración especializada', rate: 9000 }
    ],
    ingredients: [], recipes: [], clients: [], suppliers: [], supplierPrices: [],
    fixedCosts: [], equipment: [], quotes: [], orders: [], activities: [],
    invMoves: [], expenses: [], shopping: { checked: {} },
    seq: { quote: 0, order: 0 },
    appearance: null, // lo llena el motor de temas
    dashboard: null
  });

  Mo.newIngredient = () => ({ id: Mo.uid('ing'), name: '', category: 'Otros ingredientes', brand: '', supplierId: '', price: 0, qty: 1, unit: 'kg', stock: 0, minStock: 0, waste: 0, expiry: '', priceUpdated: Mo.today(), priceHistory: [], density: 0, gramsPerPiece: 0, notes: '', photo: '' });
  Mo.newRecipe = () => ({ id: Mo.uid('rec'), name: '', category: 'Pasteles', description: '', yieldQty: 1, yieldUnit: 'porciones', items: [], steps: [], times: { prep: 0, bake: 0, decor: 0, rest: 0, chill: 0 }, labor: [], variable: [], temp: '', size: '', shelfLife: '', storage: '', allergens: [], difficulty: 'Media', notes: '', salePrice: 0, targetMargin: null, photo: '' });
  Mo.newClient = () => ({ id: Mo.uid('cli'), name: '', phone: '', email: '', address: '', birthday: '', preferences: '', allergies: '', notes: '' });
  Mo.newSupplier = () => ({ id: Mo.uid('sup'), name: '', contact: '', phone: '', email: '', products: '', leadDays: 1, notes: '' });
  Mo.newFixed = () => ({ id: Mo.uid('fx'), name: '', category: 'Renta', amount: 0, period: 'mensual', active: true });
  Mo.newEquipment = () => ({ id: Mo.uid('eq'), name: '', cost: 0, residual: 0, lifeYears: 5, purchaseDate: Mo.today(), watts: 0, active: true });
  Mo.newItem = () => ({ id: Mo.uid('it'), recipeId: '', name: '', qty: 1, description: '', size: '', flavor: '', filling: '', frosting: '', decor: '', notes: '', unitPrice: 0, priceManual: false, cost: null, photos: [] });
  Mo.newDeal = (settings) => ({
    items: [], extras: [], discount: { type: 'pct', value: 0 }, urgencyPct: 0, customPct: 0, shipping: 0,
    applyTax: settings.applyTaxDefault, taxRate: settings.taxRate, depositPct: settings.depositPct,
    commissionPct: settings.payCommissionPct, fixedCost: 0, marginTarget: settings.defaultMargin
  });

  DB.models = Mo;
  if (typeof module !== 'undefined') module.exports = Mo;
})(typeof globalThis !== 'undefined' ? globalThis : this);
