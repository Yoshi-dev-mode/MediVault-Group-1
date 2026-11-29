
'use strict';
(() => {
  const canvas = document.getElementById('trend-chart');
  const frame = document.getElementById('chart-frame');
  const tooltip = document.getElementById('chart-tooltip');
  const announcement = document.getElementById('chart-reading');
  const ctx = canvas.getContext('2d');
  const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const series = [
    { field: 'sys', label: 'Systolic', className: 'systolic', color: '#5895ff' },
    { field: 'dia', label: 'Diastolic', className: 'diastolic', color: '#42d9f7' }
  ];
  let days = [];
  let selected = null;
  let plot;

  function draw() {
    const { width, height } = frame.getBoundingClientRect();
    if (!width || !height || !days.length) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const values = days.flatMap(day => series.map(item => day[item.field])).filter(Number.isFinite);
    if (!values.length) return;
    const low = Math.max(0, Math.floor((Math.min(...values) - 8) / 20) * 20);
    const high = Math.ceil((Math.max(...values) + 8) / 20) * 20;
    const step = Math.ceil((high - low) / 100) * 20;
    const left = 32, right = width - 24, top = 15, bottom = height - 34;
    const interval = (right - left) / (days.length - 1);
    const x = index => left + index * interval;
    const y = value => bottom - (value - low) / (high - low) * (bottom - top);
    plot = { left, right, top, bottom, interval };
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b4c3e1';
    ctx.strokeStyle = '#8395c451';
    ctx.setLineDash([4, 4]);
    for (let value = low; value <= high; value += step) {
      ctx.beginPath();
      ctx.moveTo(left, y(value));
      ctx.lineTo(right, y(value));
      ctx.stroke();
      ctx.fillText(value, left - 8, y(value));
    }
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    for (let index = 0; index < days.length; index++) {
      if (width < 450 && index % 2) continue;
      ctx.fillText(dateLabel.format(days[index].date), x(index), bottom + 20);
    }
    for (const { field, color } of series) {
      let segment = [];
      const segments = [segment];
      days.forEach((day, index) => {
        if (day[field] === null) { segment = []; segments.push(segment); }
        else segment.push([x(index), y(day[field])]);
      });
      for (const points of segments.filter(group => group.length)) {
        const slopes = points.slice(1).map(([x, y], index) => {
          const [previousX, previousY] = points[index];
          return (y - previousY) / (x - previousX);
        });
        const tangents = points.map((_, index) => {
          const previous = slopes[index - 1];
          const next = slopes[index];
          if (previous === undefined || next === undefined) return previous ?? next ?? 0;
          return previous * next > 0 ? 2 / (1 / previous + 1 / next) : 0;
        });
        const trace = () => {
          ctx.moveTo(...points[0]);
          for (let index = 1; index < points.length; index++) {
            const [previousX, previousY] = points[index - 1];
            const [nextX, nextY] = points[index];
            const handle = (nextX - previousX) / 3;
            ctx.bezierCurveTo(
              previousX + handle, previousY + handle * tangents[index - 1],
              nextX - handle, nextY - handle * tangents[index], nextX, nextY
            );
          }
        };
        if (points.length === 1) {
          ctx.beginPath();
          ctx.arc(...points[0], 3, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          continue;
        }
        const fill = ctx.createLinearGradient(0, top, 0, bottom);
        fill.addColorStop(0, color + '70');
        fill.addColorStop(1, color + '08');
        ctx.beginPath();
        trace();
        ctx.lineTo(points.at(-1)[0], bottom);
        ctx.lineTo(points[0][0], bottom);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.beginPath();
        trace();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    if (selected === null) { tooltip.hidden = true; return; }
    const day = days[selected];
    const column = x(selected);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#cfdef5a8';
    ctx.beginPath();
    ctx.moveTo(column, top);
    ctx.lineTo(column, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    const date = dateLabel.format(day.date);
    const labelWidth = ctx.measureText(date).width + 16;
    const labelX = Math.max(labelWidth / 2, Math.min(width - labelWidth / 2, column));
    ctx.fillStyle = '#080e1c';
    ctx.fillRect(labelX - labelWidth / 2, bottom + 4, labelWidth, 28);
    ctx.fillStyle = '#eef5ff';
    ctx.fillText(date, labelX, bottom + 18);
    for (const { field, color } of series) {
      if (day[field] === null) continue;
      ctx.beginPath();
      ctx.arc(column, y(day[field]), 5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#edfaff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const title = document.createElement('strong');
    title.textContent = date;
    tooltip.replaceChildren(title);
    for (const { field, className, label } of series) {
      const row = document.createElement('span');
      row.className = className;
      const value = document.createElement('b');
      value.textContent = day[field] === null ? '—' : number.format(day[field]);
      row.append(label, value);
      tooltip.append(row);
    }
    tooltip.hidden = false;
    const tooltipWidth = tooltip.offsetWidth;
    const tooltipX = column + 10 + tooltipWidth <= width ? column + 10 : column - tooltipWidth - 10;
    tooltip.style.left = Math.max(0, tooltipX) + 'px';
    const peak = Math.max(...series.map(item => day[item.field] ?? low));
    tooltip.style.top = Math.max(top, Math.min(bottom - tooltip.offsetHeight, y(peak) - 19)) + 'px';
  }

  function select(index, speak = false) {
    if (index === selected && !speak) return;
    selected = index;
    draw();
    if (!speak || index === null) return;
    const day = days[index];
    announcement.textContent = dateLabel.format(day.date) + '. ' + series.map(({ field, label }) =>
      label + ': ' + (day[field] === null ? 'no readings' : number.format(day[field]) + ' millimeters of mercury')
    ).join('. ');
  }

  canvas.addEventListener('pointermove', event => {
    if (!plot || event.pointerType === 'touch') return;
    const { left, right, top, bottom, interval } = plot;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    select(x < left - 8 || x > right + 8 || y < top - 8 || y > bottom + 28 ? null :
      Math.max(0, Math.min(days.length - 1, Math.round((x - left) / interval))));
  });
  canvas.addEventListener('pointerleave', () => select(null));
  canvas.addEventListener('pointerup', event => {
    if (!plot || event.pointerType !== 'touch') return;
    const x = event.clientX - canvas.getBoundingClientRect().left;
    select(Math.max(0, Math.min(days.length - 1, Math.round((x - plot.left) / plot.interval))));
  });
  canvas.addEventListener('blur', () => select(null));
  canvas.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    const last = days.length - 1;
    if (event.key === 'Escape') { select(null); return; }
    if (event.key === 'Home' || event.key === 'End') {
      select(event.key === 'Home' ? 0 : last, true);
      return;
    }
    const change = event.key === 'ArrowLeft' ? -1 : 1;
    select(selected === null ? (change < 0 ? last : 0) : Math.max(0, Math.min(last, selected + change)), true);
  });
  new ResizeObserver(draw).observe(frame);

  window.renderPressureTrend = (visits, directory) => {
    document.getElementById('trend').hidden = directory;
    if (directory) { selected = null; return; }
    const today = new Date();
    const visitsByDay = new Map();
    for (const visit of visits) {
      const key = new Date(visit.date).toDateString();
      if (!visitsByDay.has(key)) visitsByDay.set(key, []);
      visitsByDay.get(key).push(visit);
    }
    days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - 6 + index);
      const readings = visitsByDay.get(date.toDateString()) ?? [];
      const day = { date };
      for (const { field } of series) {
        const values = readings.map(visit => visit[field]).filter(Number.isFinite);
        day[field] = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
      }
      return day;
    });
    const hasReadings = days.some(day => day.sys !== null || day.dia !== null);
    frame.hidden = !hasReadings;
    document.getElementById('trend-empty').hidden = hasReadings;
    if (hasReadings) draw();
  };
})();


