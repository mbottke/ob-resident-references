// Arithmetic for rules already printed on the sheets. No rule lives only here: ref = the panel that prints it.
// Tested by build/calc_test.mjs against the printed tables.
const CALC = (() => {
  const DAY = 864e5, day = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / DAY) : null; };   // whole calendar days, no daylight-saving drift
  const iso = n => new Date(n * DAY).toISOString().slice(0, 10), ga = d => `${Math.floor(d / 7)}w${d % 7}d`;
  // syringe-sized rounding: 0.01 mL below 1 mL, 0.1 mL from 1 to 10 mL, whole mL (or 0.1 mL/h) above
  const r = (x, p) => String(+x.toFixed(p)), mL = x => r(x, x < 0.995 ? 2 : x < 9.95 ? 1 : 0), range = (a, b, f = mL) => (f(a) === f(b) ? f(a) : f(a) + '–' + f(b));
  // 3.2 or 3200: nobody weighs 100 kg at birth, so 100 and over is grams
  function weight(s) { const t = String(s).trim().replace(',', '.'); if (!t) return {}; const x = /^\d*\.?\d+$|^\d+\.$/.test(t) ? +t : NaN, kg = x >= 100 ? x / 1000 : x;
    return kg >= 0.3 && kg <= 7 ? { kg } : { err: 'Weight: 0.3–7 kg, or grams (3200)' }; }
  function newborn(kg) {
    const tube = kg < 0.8 ? '2.5 (2.0 optional)' : kg <= 1.2 ? '2.5' : kg <= 2.2 ? '3.0' : '3.5';
    return [
      { t: 'Resuscitation', ref: '05A', rows: [
        ['EPINEPHrine IV/IO', range(.1 * kg, .3 * kg) + ' mL', '0.1 mg/mL only · 0.1–0.3 mL/kg (0.01–0.03 mg/kg) · q3–5 min while HR < 60 · flush 3 mL saline'],
        ['EPINEPHrine ET', range(.5 * kg, kg) + ' mL', '0.1 mg/mL only · 0.5–1 mL/kg (0.05–0.1 mg/kg) · IV/IO as soon as access is in'],
        ['Fluid bolus', range(10 * kg, 20 * kg) + ' mL', 'Saline or O-neg blood · 10–20 mL/kg over 5–10 min · suspected blood loss and HR < 60 despite ventilation, compressions and EPINEPHrine'],
        ['ET tube', tube + ' mm', 'By weight; laryngeal mask OK ≥ 34 wk']] },
      { t: 'Glucose', ref: '18E', rows: [
        ['D10W bolus', mL(2 * kg) + ' mL', '2 mL/kg (200 mg/kg) IV · symptomatic and < 40 mg/dL (no symptoms: grid on 5 · B) · send lab glucose, don’t wait for it'],
        ['D10W infusion', range(80 * kg / 24, 100 * kg / 24, x => r(x, 1)) + ' mL/h', '80–100 mL/kg/day = GIR 5.6–6.9 mg/kg/min'],
        ['40% gel', mL(.5 * kg) + ' mL', '0.5 mL/kg buccal + feed']] },
      { t: 'Seizure', ref: '15F', rows: [
        ['Phenobarbital, 1st load', r(20 * kg, 0) + ' mg', '20 mg/kg IV over 15 min'],
        ['2nd load, term', r(20 * kg, 0) + ' mg', 'If seizures persist or recur · 20 mg/kg over 15 min, no sooner than 15 min after the 1st ends'],
        ['2nd load, preterm', range(10 * kg, 20 * kg, x => r(x, 0)) + ' mg', 'If seizures persist or recur · 10–20 mg/kg over 15 min, no sooner than 15 min after the 1st ends'],
        ['Max total load', r(40 * kg, 0) + ' mg', '40 mg/kg']] }];
  }
  const gir = (pct, mlkgday) => pct * mlkgday / 144;
  // 07 · C: GA by LMP on the day of the ultrasound → largest difference that keeps LMP dating
  function redate(d) { return d <= 62 ? [5, '≤ 8w6d'] : d <= 97 ? [7, '9w0d–13w6d'] : d <= 111 ? [7, '14w0d–15w6d'] : d <= 153 ? [10, '16w0d–21w6d'] : d <= 195 ? [14, '22w0d–27w6d'] : [21, '≥ 28w0d']; }
  function dating({ lmp, us, w, d, edd, on }) {
    const L = day(lmp), U = day(us), E = day(edd), T = day(on), given = w !== '' && w != null; let W = +w, D = d === '' || d == null ? 0 : +d;
    if (given && !(Number.isInteger(W) && W >= 4 && W <= 42 && Number.isInteger(D) && D >= 0 && D <= 6)) return { err: 'GA on ultrasound: whole weeks 4–42, days 0–6' };
    if (T === null) return { err: 'Enter the date to calculate for' };
    if ((U !== null) !== given) return { err: U !== null ? 'Enter the GA measured on that ultrasound' : 'Enter the date of that ultrasound' };
    const eL = L === null ? null : L + 280, eU = U === null ? null : U + 280 - (W * 7 + D); let due = null, why = '';
    if (E !== null) { due = E; why = 'EDD already set: keep it. Later changes are rare.'; }
    else if (eL !== null && eU !== null) { const at = U - L; if (at < 0) return { err: 'The ultrasound is before the LMP' };
      const diff = Math.abs(W * 7 + D - at), [lim, band] = redate(at); due = diff > lim ? eU : eL;
      why = `US differs from LMP by ${diff} d (limit ${lim} d at ${band} by LMP) → ` + (diff > lim ? 'redate to the ultrasound' : 'keep LMP dating'); }
    else if (eU !== null) { due = eU; why = 'Ultrasound only'; } else if (eL !== null) { due = eL; why = 'LMP only: confirm with an ultrasound. None before 22w0d = suboptimally dated'; }
    if (due === null) return {};
    const now = 280 - (due - T); if (now < 0 || now > 315) return { err: `That gives ${now < 0 ? 'a date before the pregnancy' : ga(now)}: check the dates` };
    return { ga: ga(now), days: now, edd: iso(due), why, eddLmp: eL === null ? null : iso(eL), eddUs: eU === null ? null : iso(eU), marks: [[34, 0], [37, 0], [39, 0], [41, 0]].map(([a, b]) => [`${a}w${b}d`, iso(due - 280 + a * 7 + b)]) };
  }
  const BISHOP = [['Dilation, cm', ['Closed', '1–2', '3–4', '5–6']], ['Effacement, %', ['0–30', '40–50', '60–70', '≥ 80']], ['Station', ['−3', '−2', '−1, 0', '+1, +2']], ['Consistency', ['Firm', 'Medium', 'Soft']], ['Position', ['Posterior', 'Mid', 'Anterior']]];
  function bishop(v) { if (v.length !== 5 || v.some(x => x === null || x === undefined || x === '')) return null; const n = v.reduce((a, b) => a + +b, 0);
    return { n, t: n > 8 ? 'Favorable' : n <= 6 ? 'Often unfavorable' : 'No universal cutoff', d: n > 8 ? 'Amniotomy / oxytocin' : n <= 6 ? 'Ripen' : 'Weigh parity + exam', ref: n > 8 ? '26D' : n <= 6 ? '26C' : '26B' }; }
  return { day, iso, ga, mL, weight, newborn, gir, redate, dating, BISHOP, bishop };
})();
