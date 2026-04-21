function initPDFViewer(pdfUrl, sessionId, trackingUrl) {
  const state = {
    pdfDoc: null,
    pageNum: 1,
    pageRendering: false,
    pageNumPending: null,
    scale: 1.2,
    minScale: 0.5,
    maxScale: 3,
    scaleStep: 0.1,
    isPanning: false,
    panStart: null,
    lastScrollEvent: 0,
    lastActiveEvent: 0,
    isPointerDown: false,
  };

  const hotspotConfig = {};

  const pdfContainer = document.getElementById('pdf-container');
  const canvas = document.getElementById('pdf-canvas');
  const ctx = canvas.getContext('2d');
  const hotspotLayer = document.createElement('div');
  hotspotLayer.id = 'hotspot-layer';
  pdfContainer.appendChild(hotspotLayer);

  const figureModal = document.getElementById('figure-modal');
  const figureTitle = document.getElementById('figure-title');
  const figurePreview = document.getElementById('figure-preview');
  const figureZoomLevel = document.getElementById('figure-zoom-level');
  const figureCloseBtn = document.getElementById('figure-close');
  const figureZoomInBtn = document.getElementById('figure-zoom-in');
  const figureZoomOutBtn = document.getElementById('figure-zoom-out');

  let activeFigure = null;
  let figureViewStart = null;
  let figureModalScale = 1.0;

  function throttle(fn, wait) {
    let last = 0;
    let timeout = null;
    return function (...args) {
      const now = Date.now();
      const remaining = wait - (now - last);
      if (remaining <= 0) {
        clearTimeout(timeout);
        timeout = null;
        last = now;
        fn.apply(this, args);
      } else if (!timeout) {
        timeout = setTimeout(() => {
          last = Date.now();
          timeout = null;
          fn.apply(this, args);
        }, remaining);
      }
    };
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function postEvent(type, details = {}) {
    const payload = {
      event: type,
      session_id: sessionId,
      page: state.pageNum,
      details,
    };
    return fetch(trackingUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Ignorar errores de tracking para no romper la UX
    });
  }

  function updateZoomDisplay() {
    document.getElementById('zoom-level').textContent = `${Math.round(state.scale * 100)}%`;
  }

  function clearHotspots() {
    hotspotLayer.innerHTML = '';
  }

  function renderHotspots() {
    clearHotspots();

    // Aseguramos que la capa de hotspots tiene el mismo tamaño que el canvas actual.
    hotspotLayer.style.width = `${canvas.width}px`;
    hotspotLayer.style.height = `${canvas.height}px`;

    const hotspots = hotspotConfig[state.pageNum] || [];
    hotspots.forEach((spot) => {
      const hotspotElem = document.createElement('div');
      hotspotElem.className = 'hotspot';
      const left = Math.round(spot.x * canvas.width);
      const top = Math.round(spot.y * canvas.height);
      const width = Math.round(spot.width * canvas.width);
      const height = Math.round(spot.height * canvas.height);

      hotspotElem.style.left = `${left}px`;
      hotspotElem.style.top = `${top}px`;
      hotspotElem.style.width = `${width}px`;
      hotspotElem.style.height = `${height}px`;
      hotspotElem.setAttribute('title', spot.label);
      hotspotElem.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        // Solo abrir modal si NO estamos en modo editor
        if (!editorMode) {
          openFigureModal(spot);
        }
      });

      hotspotLayer.appendChild(hotspotElem);
    });
  }

  function setFigureModalScale(scale) {
    figureModalScale = clamp(scale, 1, 4);
    figurePreview.style.transform = `scale(${figureModalScale})`;
    figureZoomLevel.textContent = `${Math.round(figureModalScale * 100)}%`;
    postEvent('figure_zoom', { figure_id: activeFigure.id, page: activeFigure.page, zoom: figureModalScale });
  }

  function openFigureModal(spot) {
    activeFigure = spot;
    figureViewStart = Date.now();

    figureTitle.textContent = spot.label;
    figureModalScale = 1;

    try {
      // Calcular coordenadas del crop en el canvas actual
      const sx = Math.round(spot.x * canvas.width);
      const sy = Math.round(spot.y * canvas.height);
      const sw = Math.round(spot.width * canvas.width);
      const sh = Math.round(spot.height * canvas.height);

      console.log('Hotspot coords:', spot.x, spot.y, spot.width, spot.height);
      console.log('Canvas size:', canvas.width, canvas.height);
      console.log('Crop coords:', sx, sy, sw, sh);

      // Validar que las dimensiones sean válidas
      if (sw <= 0 || sh <= 0) {
        console.warn('Dimensiones inválidas del hotspot');
        return;
      }

      // Crear canvas para el crop
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = Math.max(1, sw);
      cropCanvas.height = Math.max(1, sh);
      const cropCtx = cropCanvas.getContext('2d');
      
      // Dibujar la región del canvas PDF
      if (canvas.width > 0 && canvas.height > 0) {
        cropCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
      }

      figurePreview.src = cropCanvas.toDataURL('image/png');
      figurePreview.onload = () => {
        setFigureModalScale(1);
      };

      figureModal.classList.remove('hidden');
      figureModal.setAttribute('aria-hidden', 'false');
      postEvent('figure_open', { figure_id: spot.id, page: spot.page });
    } catch (err) {
      console.error('Error al abrir modal de figura:', err);
    }
  }

  function closeFigureModal() {
    if (!activeFigure) return;
    const viewTimeMs = Date.now() - (figureViewStart || Date.now());
    postEvent('figure_close', {
      figure_id: activeFigure.id,
      page: activeFigure.page,
      view_time_sec: Number((viewTimeMs / 1000).toFixed(2)),
    });

    activeFigure = null;
    figureViewStart = null;
    figureModal.classList.add('hidden');
    figureModal.setAttribute('aria-hidden', 'true');
  }

  figureCloseBtn.addEventListener('click', closeFigureModal);
  figureModal.querySelector('.modal-backdrop').addEventListener('click', closeFigureModal);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !figureModal.classList.contains('hidden')) {
      closeFigureModal();
    }
  });

  figureZoomInBtn.addEventListener('click', () => {
    setFigureModalScale(figureModalScale * 1.2);
  });
  figureZoomOutBtn.addEventListener('click', () => {
    setFigureModalScale(figureModalScale / 1.2);
  });

  function renderPage(num) {
    state.pageRendering = true;
    state.pdfDoc.getPage(num).then(page => {
      const viewport = page.getViewport({ scale: state.scale });
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      page.render({ canvasContext: ctx, viewport }).promise.then(() => {
        state.pageRendering = false;
        if (state.pageNumPending !== null) {
          renderPage(state.pageNumPending);
          state.pageNumPending = null;
        }
      }).then(() => {
        renderHotspots();
      });

      document.getElementById('current-page').textContent = num;
      document.getElementById('total-pages').textContent = state.pdfDoc.numPages;
      postEvent('page_view', { page: num });
    });
  }

  function queueRenderPage(num) {
    if (state.pageRendering) {
      state.pageNumPending = num;
    } else {
      renderPage(num);
    }
  }

  function setScale(newScale, source) {
    const oldScale = state.scale;
    const clamped = clamp(newScale, state.minScale, state.maxScale);
    if (Math.abs(clamped - oldScale) < 0.001) {
      return;
    }
    state.scale = clamped;
    updateZoomDisplay();
    postEvent('zoom_change', { from: oldScale, to: state.scale, source });
    if (state.scale > oldScale) {
      postEvent('zoom_in', { to: state.scale });
    } else {
      postEvent('zoom_out', { to: state.scale });
    }
    queueRenderPage(state.pageNum);
  }

  function zoomIn() {
    setScale(state.scale + state.scaleStep, 'wheel');
  }

  function zoomOut() {
    setScale(state.scale - state.scaleStep, 'wheel');
  }

  function resetZoom() {
    setScale(1.0, 'reset_button');
  }

  function changePageTo(newPage, source) {
    if (!state.pdfDoc) return;
    if (newPage < 1) newPage = 1;
    if (newPage > state.pdfDoc.numPages) newPage = state.pdfDoc.numPages;
    if (newPage === state.pageNum) return;
    const prev = state.pageNum;
    state.pageNum = newPage;
    postEvent('page_change', { from: prev, to: state.pageNum, source });
    queueRenderPage(state.pageNum);
  }

  document.getElementById('prev-page').addEventListener('click', () => {
    changePageTo(state.pageNum - 1, 'button');
  });

  document.getElementById('next-page').addEventListener('click', () => {
    changePageTo(state.pageNum + 1, 'button');
  });

  document.getElementById('zoom-in').addEventListener('click', () => {
    zoomIn();
  });

  document.getElementById('zoom-out').addEventListener('click', () => {
    zoomOut();
  });

  document.getElementById('reset-zoom').addEventListener('click', () => {
    resetZoom();
  });

  document.addEventListener('keydown', (event) => {
    const ignoreForForm = ['INPUT', 'TEXTAREA', 'SELECT'];
    if (ignoreForForm.includes(event.target.tagName)) return;

    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown':
        event.preventDefault();
        changePageTo(state.pageNum + 1, 'keyboard');
        postEvent('keyboard_navigation', { key: event.key, page: state.pageNum });
        break;
      case 'ArrowLeft':
      case 'PageUp':
        event.preventDefault();
        changePageTo(state.pageNum - 1, 'keyboard');
        postEvent('keyboard_navigation', { key: event.key, page: state.pageNum });
        break;
      case 'Home':
        event.preventDefault();
        changePageTo(1, 'keyboard');
        postEvent('keyboard_navigation', { key: 'Home', page: state.pageNum });
        break;
      case 'End':
        event.preventDefault();
        changePageTo(state.pdfDoc ? state.pdfDoc.numPages : state.pageNum, 'keyboard');
        postEvent('keyboard_navigation', { key: 'End', page: state.pageNum });
        break;
      case '+':
      case '=':
        event.preventDefault();
        setScale(state.scale + state.scaleStep, 'keyboard');
        break;
      case '-':
        event.preventDefault();
        setScale(state.scale - state.scaleStep, 'keyboard');
        break;
      default:
        return;
    }
  });

  pdfContainer.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      if (event.deltaY < 0) {
        zoomIn();
      } else {
        zoomOut();
      }
      return;
    }
    // Scrolling over pdf container natural scroll behavior
  });

  pdfContainer.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (event.target.closest('.hotspot')) {
      // El clic en un hotspot debe abrir el modal, no iniciar panning.
      return;
    }
    state.isPanning = true;
    pdfContainer.classList.add('grabbing');
    state.panStart = { x: event.clientX, y: event.clientY };
    state.startScroll = { left: pdfContainer.scrollLeft, top: pdfContainer.scrollTop };
    postEvent('pan_start', { x: state.panStart.x, y: state.panStart.y });
    pdfContainer.setPointerCapture(event.pointerId);
  });

  pdfContainer.addEventListener('pointermove', throttle((event) => {
    if (!state.isPanning) return;
    const dx = event.clientX - state.panStart.x;
    const dy = event.clientY - state.panStart.y;
    pdfContainer.scrollLeft = state.startScroll.left - dx;
    pdfContainer.scrollTop = state.startScroll.top - dy;
    postEvent('pan_move', { x: pdfContainer.scrollLeft, y: pdfContainer.scrollTop });
  }, 50));

  function stopPan(event) {
    if (!state.isPanning) return;
    state.isPanning = false;
    pdfContainer.classList.remove('grabbing');
    postEvent('pan_end', { x: pdfContainer.scrollLeft, y: pdfContainer.scrollTop });
    if (event && event.pointerId != null) {
      pdfContainer.releasePointerCapture(event.pointerId);
    }
  }

  pdfContainer.addEventListener('pointerup', stopPan);
  pdfContainer.addEventListener('pointercancel', stopPan);
  pdfContainer.addEventListener('mouseleave', stopPan);

  const throttledScroll = throttle(() => {
    postEvent('scroll', { x: pdfContainer.scrollLeft, y: pdfContainer.scrollTop });
  }, 300);
  pdfContainer.addEventListener('scroll', throttledScroll);

  const activityThrottled = throttle(() => {
    postEvent('active_time');
  }, 5000);
  document.addEventListener('mousemove', activityThrottled);
  document.addEventListener('keydown', activityThrottled);

  document.addEventListener('selectionchange', () => {
    const txt = window.getSelection().toString().trim();
    if (txt.length > 3) postEvent('text_selection', { text: txt });
  });

  // ============ EDITOR DE HOTSPOTS ============
  let editorMode = false;
  let editingHotspot = null;
  let editingHandle = null;
  let editingStartX = 0;
  let editingStartY = 0;
  let editingStartPos = null;
  let creatingHotspot = false;
  let creatingStart = null;

  function loadHotspotsFromBackend() {
    const paperId = parseInt(document.querySelector('[data-paper-id]')?.getAttribute('data-paper-id') || '1');
    fetch(`/paper/${paperId}/hotspots`)
      .then(r => r.json())
      .then(data => {
        Object.assign(hotspotConfig, data);
        renderHotspots();
      })
      .catch(e => console.warn('No hotspots en backend', e));
  }

  function saveHotspotsToBackend() {
    const paperId = parseInt(document.querySelector('[data-paper-id]')?.getAttribute('data-paper-id') || '1');
    fetch(`/paper/${paperId}/hotspots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hotspotConfig),
    })
      .then(r => r.json())
      .then(() => alert('✓ Hotspots guardados en base de datos'))
      .catch(e => alert('Error al guardar: ' + e));
  }

  function createNewHotspot() {
    if (!hotspotConfig[state.pageNum]) {
      hotspotConfig[state.pageNum] = [];
    }
    const id = `fig_${state.pageNum}_${Date.now()}`;
    const newSpot = {
      id,
      label: `Figura ${hotspotConfig[state.pageNum].length + 1}`,
      page: state.pageNum,
      x: 0.1,
      y: 0.1,
      width: 0.3,
      height: 0.3,
    };
    hotspotConfig[state.pageNum].push(newSpot);
    renderHotspots();
    renderEditableHotspots();
    updateEditorOutput();
  }

  function deleteHotspot(spotId) {
    if (!hotspotConfig[state.pageNum]) return;
    const idx = hotspotConfig[state.pageNum].findIndex(s => s.id === spotId);
    if (idx >= 0) {
      hotspotConfig[state.pageNum].splice(idx, 1);
      renderHotspots();
      updateEditorOutput();
    }
  }

  function enableEditorMode() {
    editorMode = true;
    const editBtn = document.getElementById('edit-hotspots');
    editBtn.textContent = '✓ Terminado';
    editBtn.style.background = '#00aa00';

    // Crear panel de editor
    let panel = document.getElementById('hotspot-editor-panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'hotspot-editor-panel';
      panel.innerHTML = `
        <h4>Editor de Hotspots (Página ${state.pageNum})</h4>
        <p style="font-size: 12px;">Arrastra para mover, usa handles para redimensionar.</p>
        <button id="new-hotspot">+ Nuevo hotspot</button>
        <div id="hotspot-list" style="margin-top: 8px; font-size: 12px;"></div>
        <textarea id="hotspot-output" readonly></textarea>
        <button id="save-hotspots">💾 Guardar todo</button>
        <button id="done-editing">✓ Listo</button>
      `;
      document.body.appendChild(panel);

      document.getElementById('new-hotspot').addEventListener('click', createNewHotspot);
      document.getElementById('save-hotspots').addEventListener('click', saveHotspotsToBackend);
      document.getElementById('done-editing').addEventListener('click', disableEditorMode);
    }

    // Hacer hotspots editables
    renderEditableHotspots();
    updateEditorOutput();
  }

  function renderEditableHotspots() {
    const hotspots = hotspotLayer.querySelectorAll('.hotspot');
    hotspots.forEach((elem, idx) => {
      elem.classList.add('editing');
      
      // Remover handles viejos
      elem.querySelectorAll('.hotspot-resize-handle').forEach(h => h.remove());

      // Agregar handles en 4 esquinas
      ['tl', 'tr', 'bl', 'br'].forEach(pos => {
        const handle = document.createElement('div');
        handle.className = `hotspot-resize-handle ${pos}`;
        elem.appendChild(handle);
      });

      // Agregar label
      const label = document.createElement('div');
      label.className = 'hotspot-label';
      const spotData = hotspotConfig[state.pageNum]?.[idx];
      label.textContent = spotData ? spotData.id : 'hotspot';
      elem.appendChild(label);

      // Remover listeners viejos clonando el elemento
      const newElem = elem.cloneNode(true);
      elem.parentNode.replaceChild(newElem, elem);
      
      // Agregar listener de pointerdown al nuevo elemento
      newElem.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const target = ev.target;
        if (target.classList.contains('hotspot-resize-handle')) {
          editingHandle = target.className.split(' ')[1]; // tl, tr, bl, br
          editingHotspot = newElem;
          editingStartX = ev.clientX;
          editingStartY = ev.clientY;
          editingStartPos = {
            left: parseInt(newElem.style.left),
            top: parseInt(newElem.style.top),
            width: parseInt(newElem.style.width),
            height: parseInt(newElem.style.height),
          };
        } else {
          editingHotspot = newElem;
          editingHandle = null;
          editingStartX = ev.clientX;
          editingStartY = ev.clientY;
          editingStartPos = {
            left: parseInt(newElem.style.left),
            top: parseInt(newElem.style.top),
          };
        }
        newElem.setPointerCapture(ev.pointerId);
      });
    });
  }

  function updateEditorOutput() {
    const textarea = document.getElementById('hotspot-output');
    if (!textarea) return;

    const hotspots = hotspotConfig[state.pageNum] || [];
    const configText = `${state.pageNum}: [\n${hotspots
      .map(
        (spot) =>
          `  { id: '${spot.id}', label: '${spot.label}', page: ${spot.page}, x: ${spot.x.toFixed(4)}, y: ${spot.y.toFixed(4)}, width: ${spot.width.toFixed(4)}, height: ${spot.height.toFixed(4)} }`
      )
      .join(',\n')}\n]`;
    textarea.value = configText;

    // Actualizar lista de hotspots con botones de delete
    const listDiv = document.getElementById('hotspot-list');
    if (listDiv) {
      listDiv.innerHTML = hotspots
        .map(
          (s) => `<div style="display:flex; justify-content:space-between; padding:4px; background:#f0f0f0; margin:2px 0; border-radius:3px;">
        <span>${s.id}</span>
        <button onclick="window.__deleteHotspot && window.__deleteHotspot('${s.id}')" style="padding:2px 6px; font-size:11px;">🗑️</button>
      </div>`
        )
        .join('');
    }
  }

  window.__deleteHotspot = deleteHotspot;

  function disableEditorMode() {
    editorMode = false;
    editingHotspot = null;
    editingHandle = null;
    const editBtn = document.getElementById('edit-hotspots');
    editBtn.textContent = '✏️ Editar hotspots';
    editBtn.style.background = '#ff9900';

    // Remover panel
    const panel = document.getElementById('hotspot-editor-panel');
    if (panel) panel.remove();

    // Remover estilos de edición
    const hotspots = hotspotLayer.querySelectorAll('.hotspot');
    hotspots.forEach((elem) => {
      elem.classList.remove('editing');
      elem.querySelectorAll('.hotspot-resize-handle, .hotspot-label').forEach((e) => e.remove());
    });
  }

  document.addEventListener('pointermove', (ev) => {
    if (!editorMode || !editingHotspot) return;

    const dx = ev.clientX - editingStartX;
    const dy = ev.clientY - editingStartY;

    if (editingHandle) {
      // Redimensionar desde handle
      let newLeft = editingStartPos.left;
      let newTop = editingStartPos.top;
      let newWidth = editingStartPos.width;
      let newHeight = editingStartPos.height;

      if (editingHandle === 'tl' || editingHandle === 'tr') {
        newTop = editingStartPos.top + dy;
        newHeight = Math.max(30, editingStartPos.height - dy);
      }
      if (editingHandle === 'bl' || editingHandle === 'br') {
        newHeight = Math.max(30, editingStartPos.height + dy);
      }
      if (editingHandle === 'tl' || editingHandle === 'bl') {
        newLeft = editingStartPos.left + dx;
        newWidth = Math.max(30, editingStartPos.width - dx);
      }
      if (editingHandle === 'tr' || editingHandle === 'br') {
        newWidth = Math.max(30, editingStartPos.width + dx);
      }

      editingHotspot.style.left = `${Math.max(0, newLeft)}px`;
      editingHotspot.style.top = `${Math.max(0, newTop)}px`;
      editingHotspot.style.width = `${newWidth}px`;
      editingHotspot.style.height = `${newHeight}px`;
    } else {
      // Mover hotspot
      const newLeft = editingStartPos.left + dx;
      const newTop = editingStartPos.top + dy;
      editingHotspot.style.left = `${Math.max(0, newLeft)}px`;
      editingHotspot.style.top = `${Math.max(0, newTop)}px`;
    }

    // Actualizar config
    const hotspots = hotspotConfig[state.pageNum] || [];
    const spotIndex = Array.from(hotspotLayer.querySelectorAll('.hotspot')).indexOf(editingHotspot);
    if (spotIndex >= 0 && hotspots[spotIndex]) {
      const newX = Math.round(parseInt(editingHotspot.style.left)) / canvas.width;
      const newY = Math.round(parseInt(editingHotspot.style.top)) / canvas.height;
      const newWidth = Math.round(parseInt(editingHotspot.style.width)) / canvas.width;
      const newHeight = Math.round(parseInt(editingHotspot.style.height)) / canvas.height;
      
      console.log('Saving hotspot coords:', newX, newY, newWidth, newHeight);
      
      hotspots[spotIndex].x = newX;
      hotspots[spotIndex].y = newY;
      hotspots[spotIndex].width = newWidth;
      hotspots[spotIndex].height = newHeight;
    }

    updateEditorOutput();
  });

  document.addEventListener('pointerup', () => {
    editingHandle = null;
    editingHotspot = null;
  });

  document.getElementById('edit-hotspots').addEventListener('click', () => {
    if (editorMode) {
      disableEditorMode();
    } else {
      enableEditorMode();
    }
  });

  // Cargar hotspots del backend al iniciar
  pdfjsLib.getDocument(pdfUrl).promise.then(pdfDoc_ => {
    state.pdfDoc = pdfDoc_;
    document.getElementById('total-pages').textContent = pdfDoc_.numPages;
    loadHotspotsFromBackend();
    renderPage(state.pageNum);
    updateZoomDisplay();
    postEvent('document_open');
    postEvent('session_start');
  }).catch(error => {
    console.error('Error al cargar PDF', error);
    postEvent('document_error', { message: error.message });
  });

  window.addEventListener('beforeunload', () => {
    postEvent('document_close');
    postEvent('session_end');
  });
}
