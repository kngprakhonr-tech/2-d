import React from 'react';

// Small form helpers. `obj` holds the values, `set(patch)` changes them.
export function Range({ label, k, obj, set, min, max, id }) {
  return (
    <label>
      {label}
      <input type="range" id={id || k} min={min} max={max} value={obj[k]} onChange={(e) => set({ [k]: +e.target.value })} />
      <span className="v">{obj[k]}</span>
    </label>
  );
}
export function Num({ label, k, obj, set, min, max, step, id }) {
  return (
    <label>
      {label}
      <input type="number" id={id || k} min={min} max={max} step={step} value={obj[k]} onChange={(e) => set({ [k]: +e.target.value })} />
    </label>
  );
}
export function Check({ label, k, obj, set, id }) {
  return (
    <label>
      {label}
      <input type="checkbox" id={id || k} checked={!!obj[k]} onChange={(e) => set({ [k]: e.target.checked })} />
    </label>
  );
}
export function Select({ label, k, obj, set, options, id, num }) {
  return (
    <label>
      {label}
      <select id={id || k} value={obj[k]} onChange={(e) => set({ [k]: num ? +e.target.value : e.target.value })}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}

// Key (background removal) settings: mode, colour, tolerance, soft edge
export function KeyFields({ value, onChange, idp }) {
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <>
      <Select label="วิธีลบพื้นหลัง" k="mode" obj={value} set={set} id={idp + 'mode'} options={[
        ['color', 'ลบสีนี้ทั้งภาพ (green screen)'], ['flood', 'ลบจากขอบภาพเข้าไป'], ['none', 'ไม่ลบ (โปร่งใสอยู่แล้ว)'],
      ]} />
      {value.mode !== 'none' && (
        <>
          <label>
            สีพื้นหลัง
            <input type="color" id={idp + 'col'} value={value.col} onChange={(e) => set({ col: e.target.value })} />
          </label>
          <Range label="ความคลาดเคลื่อนของสี" k="tol" obj={value} set={set} min={0} max={200} id={idp + 'tol'} />
          <Range label="ขอบนุ่ม" k="soft" obj={value} set={set} min={0} max={80} id={idp + 'soft'} />
        </>
      )}
    </>
  );
}

// A canvas that shows another canvas, scaled to fit
export function CanvasView({ src, size = 120, className }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const c = ref.current, g = c.getContext('2d');
    g.clearRect(0, 0, size, size);
    if (!src) return;
    const s = Math.min(size / src.width, size / src.height);
    g.drawImage(src, (size - src.width * s) / 2, (size - src.height * s) / 2, src.width * s, src.height * s);
  }, [src, size]);
  return <canvas ref={ref} width={size} height={size} className={className} />;
}

// State remembered in localStorage (open/closed panels, sidebar).
export function usePersist(key, init) {
  const [v, setV] = React.useState(() => {
    try { const s = localStorage.getItem('ui:' + key); return s == null ? init : JSON.parse(s); } catch { return init; }
  });
  const set = (x) => { setV(x); try { localStorage.setItem('ui:' + key, JSON.stringify(x)); } catch { /* no storage */ } };
  return [v, set];
}

// A section with a header bar that folds it away. `summary` shows on the bar while
// it's folded, so the settings are still visible at a glance. `extra` sits on the bar.
// keep: leave the content mounted (hidden) while folded, e.g. a canvas used for export
export function Panel({ id, title, step, summary, open: init = true, extra, keep, className = '', children }) {
  const [open, setOpen] = usePersist('panel:' + id, init);
  return (
    <div className={'panel ' + className + (open ? ' open' : '')}>
      <div className="ph">
        <button type="button" className="phb" aria-expanded={open} aria-controls={'pb-' + id} onClick={() => setOpen(!open)}>
          {step != null && <span className="num">{step}</span>}
          <span className="pt">{title}</span>
          {summary && <small className="ps">{summary}</small>}
          <span className="chev" aria-hidden />
        </button>
        {extra && <span className="pextra">{extra}</span>}
      </div>
      {(open || keep) && <div className="pb" id={'pb-' + id} hidden={!open}>{children}</div>}
    </div>
  );
}
