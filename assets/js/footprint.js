/* Local globe; visit years are transcribed from the original Google My Maps notes. */
(() => {
  'use strict';
  const root = document.getElementById('footprint');
  if (!root) return;
  const status = document.getElementById('footprint-status');
  const details = document.getElementById('footprint-details');
  const heading = document.getElementById('footprint-country');
  const visits = document.getElementById('footprint-visits');
  const close = document.getElementById('footprint-close');
  const tooltip = document.getElementById('footprint-tooltip');
  async function init() {
    if (!window.d3 || !window.topojson) throw new Error('Globe libraries unavailable');
    const places = JSON.parse(document.getElementById('footprint-data').textContent);
    const response = await fetch(root.dataset.worldUrl);
    if (!response.ok) throw new Error('World outline unavailable');
    const world = await response.json();
    const d3 = window.d3;
    const groups = d3.group(places, p => p.countryId);
    const flags = { '124': '🇨🇦', '484': '🇲🇽', '840': '🇺🇸', '724': '🇪🇸', '826': '🇬🇧', '360': '🇮🇩', '643': '🇷🇺', '214': '🇩🇴', '578': '🇳🇴', '756': '🇨🇭', '528': '🇳🇱', '156': '🇨🇳' };
    const countryLabel = id => `${flags[id] || ''} ${groups.get(id)[0].country}`.trim();
    function hideTooltip() { tooltip.hidden = true; }
    function showTooltip(event, id) {
      if (!groups.has(id) || !details.hidden) return;
      tooltip.textContent = countryLabel(id);
      tooltip.hidden = false;
      const bounds = root.getBoundingClientRect();
      const target = event.currentTarget.getBoundingClientRect();
      const x = event.clientX ?? target.left + target.width / 2;
      const y = event.clientY ?? target.top + target.height / 2;
      tooltip.style.left = `${Math.max(8, Math.min(x - bounds.left + 12, bounds.width - tooltip.offsetWidth - 8))}px`;
      tooltip.style.top = `${Math.max(8, Math.min(y - bounds.top - tooltip.offsetHeight - 12, bounds.height - tooltip.offsetHeight - 8))}px`;
    }
    // Match atlas polygons to the country grouping used by the travel data.
    const groupId = feature => String(feature.id).padStart(3, '0') === '158' ? '156' : String(feature.id).padStart(3, '0');
    const svg = d3.select('#footprint-globe');
    const minScale = 200;
    const maxScale = 2600; // 10× the initial globe, clipped to the SVG viewport.
    const projection = d3.geoOrthographic().translate([320, 300]).scale(260).rotate([-15, -25, 0]).clipAngle(90);
    const path = d3.geoPath(projection);
    svg.append('path').datum({ type: 'Sphere' }).attr('class', 'fp-ocean');
    svg.append('path').datum(d3.geoGraticule10()).attr('class', 'fp-grid');
    const countries = svg.append('g').selectAll('path').data(window.topojson.feature(world, world.objects.countries).features).join('path')
      .attr('class', f => `fp-country${groups.has(groupId(f)) ? ' is-visited' : ''}`)
      .attr('role', f => groups.has(groupId(f)) ? 'button' : null)
      .attr('aria-label', f => groups.has(groupId(f)) ? `Show visits in ${groups.get(groupId(f))[0].country}` : null);
    countries.filter(f => !groups.has(groupId(f))).append('title').text(f => f.properties.name);
    const markers = svg.append('g').selectAll('polygon').data(places).join('polygon')
      .attr('class', 'fp-marker').attr('points', '0,-3.5 2.5,0 0,3.5 -2.5,0');
    markers.append('title').text(p => `${p.name} · ${p.years}`);
    let selected = null;
    let returnFocus = null;
    function visible(p) { return d3.geoDistance([p.lon, p.lat], projection.invert([320, 300])) < Math.PI / 2 - .015; }
    function draw() {
      svg.selectAll('path').attr('d', path);
      countries.attr('tabindex', f => groups.has(groupId(f)) && path.area(f) > 1 ? 0 : -1)
        .attr('aria-pressed', f => groups.has(groupId(f)) ? String(groupId(f) === selected) : null)
        .classed('is-selected', f => groupId(f) === selected);
      markers.attr('transform', p => `translate(${projection([p.lon, p.lat]).join(',')})`)
        .attr('display', p => visible(p) ? null : 'none')
        .classed('is-active', p => p.countryId === selected)
        .classed('is-muted', p => selected !== null && p.countryId !== selected);
    }
    function showCountry(id, trigger) {
      if (!groups.has(id)) return;
      hideTooltip();
      selected = id; returnFocus = trigger;
      heading.textContent = countryLabel(id);
      visits.replaceChildren();
      [...groups.get(id)].sort((a, b) => a.years.localeCompare(b.years) || a.name.localeCompare(b.name)).forEach(place => {
        const row = document.createElement('li');
        const name = document.createElement('span'); name.textContent = place.name;
        const year = document.createElement('time'); year.textContent = place.years; year.dateTime = place.years;
        row.append(name, year); visits.append(row);
      });
      details.hidden = false; draw(); close.focus({ preventScroll: true });
    }
    function hideDetails() {
      details.hidden = true; selected = null; draw();
      (returnFocus || svg.node()).focus({ preventScroll: true });
    }
    close.addEventListener('click', hideDetails);
    countries.on('pointerenter', (event, feature) => showTooltip(event, groupId(feature)))
      .on('pointermove', (event, feature) => showTooltip(event, groupId(feature)))
      .on('pointerleave', hideTooltip)
      .on('focus', (event, feature) => showTooltip(event, groupId(feature)))
      .on('blur', hideTooltip)
      .on('click', (event, feature) => { if (groups.has(groupId(feature))) { event.stopPropagation(); showCountry(groupId(feature), event.currentTarget); } })
      .on('keydown', (event, feature) => {
        if (groups.has(groupId(feature)) && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); event.stopPropagation(); showCountry(groupId(feature), event.currentTarget); }
      });
    markers.on('pointerenter', (event, place) => showTooltip(event, place.countryId))
      .on('pointermove', (event, place) => showTooltip(event, place.countryId))
      .on('pointerleave', hideTooltip)
      .on('click', (event, place) => { event.stopPropagation(); showCountry(place.countryId, svg.node()); });
    let dragging = false;
    svg.call(d3.drag().on('start', () => { dragging = true; hideTooltip(); }).on('end', () => { dragging = false; }).on('drag', event => {
      const r = projection.rotate(); const speed = 65 / projection.scale();
      projection.rotate([r[0] + event.dx * speed, Math.max(-85, Math.min(85, r[1] - event.dy * speed)), 0]); draw();
    }));
    svg.on('wheel', event => { hideTooltip(); event.preventDefault(); projection.scale(Math.max(minScale, Math.min(maxScale, projection.scale() * Math.exp(-event.deltaY * .001)))); draw(); }, { passive: false });
    svg.on('keydown', event => {
      const r = projection.rotate();
      if (event.key === 'ArrowLeft') r[0] -= 12;
      else if (event.key === 'ArrowRight') r[0] += 12;
      else if (event.key === 'ArrowUp') r[1] = Math.min(85, r[1] + 12);
      else if (event.key === 'ArrowDown') r[1] = Math.max(-85, r[1] - 12);
      else if (event.key === '+' || event.key === '=') projection.scale(Math.min(maxScale, projection.scale() * 1.15));
      else if (event.key === '-') projection.scale(Math.max(minScale, projection.scale() / 1.15));
      else return;
      event.preventDefault(); projection.rotate(r); draw();
    });
    root.addEventListener('keydown', event => { if (event.key === 'Escape' && !details.hidden) { event.stopPropagation(); hideDetails(); } });
    // Rotate gently without moving targets while a visitor is interacting.
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let hovering = root.matches(':hover');
    let inView = true;
    let rotationTimer = null;
    root.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') hovering = true; });
    root.addEventListener('pointerleave', () => { hovering = false; });
    root.addEventListener('pointercancel', () => { hovering = false; });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; });
      observer.observe(root);
    }
    function stopRotation() {
      if (rotationTimer) rotationTimer.stop();
      rotationTimer = null;
    }
    function startRotation() {
      stopRotation();
      if (reducedMotion.matches) return;
      let previous = 0;
      rotationTimer = d3.timer(elapsed => {
        const delta = Math.min(elapsed - previous, 50);
        previous = elapsed;
        if (document.hidden || !inView || hovering || dragging || !details.hidden || root.querySelector(':focus-visible')) return;
        const rotation = projection.rotate();
        projection.rotate([rotation[0] + delta * .004, rotation[1], rotation[2]]);
        draw();
      });
    }
    reducedMotion.addEventListener('change', startRotation);
    window.addEventListener('pagehide', stopRotation);
    window.addEventListener('pageshow', startRotation);
    status.hidden = true; draw(); startRotation();
  }
  init().catch(error => { status.textContent = 'The globe could not load. Please refresh to try again.'; console.error('Footprint:', error); });
})();
