       
// ===== MOTOR DO WHITEBOARD v9 =====
let wbPages = [];
let wbCurrentPageIdx = 0;
let wbSelectedElement = null;  
let wbIsDragging = false;
let wbIsResizing = false;
let wbContextMenuX = 0;
let wbContextMenuY = 0;
let wbLineMode = false;       
let wbLinePt1 = null;          
let wbInitialized = false;     
let wbLastCharIdx = -1;        
let wbLinePendingStroke = 2;   
let wbMaxZIndex = 0;           
let wbCameraZoom = 1;
let wbCameraX = 0;
let wbCameraY = 0;
let wbIsPanning = false;
let wbPanStartX = 0, wbPanStartY = 0;
let wbPanStartCamX = 0, wbPanStartCamY = 0;
let wbSelectedElementMenu = null;
let wbCropMode = false;        
let wbSpaceDown = false;       
let wbPanModeActive = false;   

function initWhiteboardOnce() {
    if (!wbInitialized || wbLastCharIdx !== currentCharacterIndex) {
        wbInitialized = true;
        wbLastCharIdx = currentCharacterIndex;
        initWhiteboard();
    }
}


// ===== INICIALIZAÇÃO =====
function initWhiteboard() {
    const char = allCharacters[currentCharacterIndex];
    if (!char.whiteboard) {
        char.whiteboard = { theme: 'dark', pages: [{ name: 'Página 1', elements: [] }] };
    }
    if (!char.whiteboard.pages || char.whiteboard.pages.length === 0) {
        char.whiteboard.pages = [{ name: 'Página 1', elements: [] }];
    }
    wbPages = char.whiteboard.pages;
    wbCurrentPageIdx = 0;
    renderWbPages();
    loadWbPage(0);
    
    const container = document.getElementById('whiteboard-container');
    if (char.whiteboard.theme !== 'light') container.classList.add('dark-theme');
    else container.classList.remove('dark-theme');
    
    if (char.whiteboard.config) {
        if (char.whiteboard.config.hasGrid) container.classList.add('has-grid');
        if (char.whiteboard.config.bgColor) {
            container.style.backgroundColor = char.whiteboard.config.bgColor;
            document.getElementById('wb-bg-color-preview').style.background = char.whiteboard.config.bgColor;
        }
    }

    document.addEventListener('click', wbCloseAllMenus, true);
    container.addEventListener('mousedown', wbContainerMouseDown);
}

function wbContainerMouseDown(e) {
    if (wbPanModeActive || wbSpaceDown || e.button === 1) return;
    if (e.target === document.getElementById('whiteboard-container')) {
        if (wbSelectedElement) {
            wbSelectedElement.classList.remove('selected');
            wbSelectedElement = null;
            wbUpdateDeleteButtonVisibility();
        }
    }
}

function wbCloseAllMenus(e) {
    const ctxMenu = document.getElementById('wb-context-menu');
    const elemMenu = document.getElementById('wb-element-menu');
    const shapeMenu = document.getElementById('wb-shape-submenu');
    if (!ctxMenu.contains(e.target)) ctxMenu.style.display = 'none';
    if (!elemMenu.contains(e.target) && !document.getElementById('wbem-color-input').contains(e.target)) elemMenu.style.display = 'none';
    if (shapeMenu && !shapeMenu.contains(e.target)) shapeMenu.style.display = 'none';
}

// ===== PÁGINAS =====
// ===== DRAG DE PÁGINAS =====
let wbDragPageIdx = -1;
let wbDragPageOver = -1;

function renderWbPages() {
    const list = document.getElementById('wb-pages-list');
    list.innerHTML = '';
    wbPages.forEach((p, i) => {
        const btn = document.createElement('button');
        btn.className = 'wb-page-btn' + (i === wbCurrentPageIdx ? ' active' : '');
        btn.dataset.pageIdx = i;
        btn.setAttribute('data-page-idx', i);
        btn.title = 'Arraste para reordenar • Duplo clique para renomear';
        btn.draggable = true;
        btn.style.cursor = 'grab';

        const span = document.createElement('span');
        span.className = 'page-name-display';
        span.textContent = p.name;
        btn.appendChild(span);

        btn.addEventListener('dragstart', (e) => {
            wbDragPageIdx = i;
            btn.style.opacity = '0.5';
            e.dataTransfer.effectAllowed = 'move';
        });
        btn.addEventListener('dragend', () => {
            btn.style.opacity = '';
            list.querySelectorAll('.wb-page-btn').forEach(b => b.classList.remove('drag-over'));
            wbDragPageIdx = -1;
            wbDragPageOver = -1;
        });
        btn.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (wbDragPageIdx !== -1 && wbDragPageIdx !== i) {
                list.querySelectorAll('.wb-page-btn').forEach(b => b.classList.remove('drag-over'));
                btn.classList.add('drag-over');
                wbDragPageOver = i;
            }
        });
        btn.addEventListener('drop', (e) => {
            e.preventDefault();
            if (wbDragPageIdx === -1 || wbDragPageIdx === i) return;
            const moved = wbPages.splice(wbDragPageIdx, 1)[0];
            wbPages.splice(i, 0, moved);
            if (wbCurrentPageIdx === wbDragPageIdx) wbCurrentPageIdx = i;
            else if (wbDragPageIdx < wbCurrentPageIdx && i >= wbCurrentPageIdx) wbCurrentPageIdx--;
            else if (wbDragPageIdx > wbCurrentPageIdx && i <= wbCurrentPageIdx) wbCurrentPageIdx++;
            saveAll();
            loadWbPage(wbCurrentPageIdx);
        });

        btn.addEventListener('click', (e) => {
            if (btn.classList.contains('editing')) return;
            loadWbPage(i);
        });

        btn.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            btn.classList.add('editing');
            const input = document.createElement('input');
            input.className = 'page-name-edit';
            input.value = p.name;
            btn.innerHTML = '';
            btn.appendChild(input);
            input.focus();
            input.select();

            const finishEdit = () => {
                const newName = input.value.trim() || p.name;
                wbPages[i].name = newName;
                saveAll();
                btn.classList.remove('editing');
                renderWbPages();
            };
            input.addEventListener('blur', finishEdit);
            input.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') { ev.preventDefault(); input.blur(); }
                if (ev.key === 'Escape') { input.value = p.name; input.blur(); }
            });
        });

        list.appendChild(btn);
    });
}

function loadWbPage(idx) {
    wbCurrentPageIdx = idx;
    renderWbPages();
    const container = document.getElementById('whiteboard-container');
    container.innerHTML = '';
    wbPages[idx].elements.forEach((el, i) => renderWbElement(el, i));
    wbSelectedElement = null;
}

function addWbPage() {
    const newName = `Página ${wbPages.length + 1}`;
    wbPages.push({ name: newName, elements: [] });
    saveAll();
    loadWbPage(wbPages.length - 1);
}

function deleteWbPage() {
    if (wbPages.length <= 1) {
        wbShowToast('Você deve ter pelo menos uma página.');
        return;
    }
    const pageName = wbPages[wbCurrentPageIdx].name;
    wbShowToast(`Excluindo "${pageName}"...`, 500);
    setTimeout(() => {
        wbPages.splice(wbCurrentPageIdx, 1);
        wbCurrentPageIdx = 0;
        saveAll();
        loadWbPage(0);
    }, 300);
}

function renameCurrentWbPage() {
    const list = document.getElementById('wb-pages-list');
    const btn = list.querySelector(`[data-page-idx="${wbCurrentPageIdx}"]`);
    if (!btn) return;
    btn.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
}

function wbShowToast(msg, duration = 2500) {
    let toast = document.getElementById('wb-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'wb-toast';
        toast.style.cssText = 'position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:rgba(30,41,59,0.95); color:#e2e8f0; padding:10px 20px; border-radius:8px; font-size:13px; z-index:9999; pointer-events:none; border:1px solid #334155; box-shadow:0 4px 12px rgba(0,0,0,0.4); transition:opacity 0.3s;';
        document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = '1';
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => { toast.style.opacity = '0'; }, duration);
}

function toggleWbTheme() {
    const container = document.getElementById('whiteboard-container');
    container.classList.toggle('dark-theme');
    allCharacters[currentCharacterIndex].whiteboard.theme = container.classList.contains('dark-theme') ? 'dark' : 'light';
    saveAll();
}

function showWbThemeMenu(e) {
    e.stopPropagation();
    const menu = document.getElementById('wb-theme-menu');
    const rect = e.target.getBoundingClientRect();
    menu.style.display = 'block';
    menu.style.left = rect.left + 'px';
    menu.style.top = (rect.bottom + 5) + 'px';
    
    const closeThemeMenu = (ev) => {
        if (!menu.contains(ev.target)) {
            menu.style.display = 'none';
            document.removeEventListener('click', closeThemeMenu);
        }
    };
    setTimeout(() => document.addEventListener('click', closeThemeMenu), 10);
}

function wbToggleGrid() {
    const container = document.getElementById('whiteboard-container');
    container.classList.toggle('has-grid');
    const char = allCharacters[currentCharacterIndex];
    if (!char.whiteboard.config) char.whiteboard.config = {};
    char.whiteboard.config.hasGrid = container.classList.contains('has-grid');
    saveAll();
}

function wbChangeBgColor(color) {
    const container = document.getElementById('whiteboard-container');
    container.style.backgroundColor = color;
    document.getElementById('wb-bg-color-preview').style.background = color;
    const char = allCharacters[currentCharacterIndex];
    if (!char.whiteboard.config) char.whiteboard.config = {};
    char.whiteboard.config.bgColor = color;
    saveAll();
}

// ===== MENU DE CONTEXTO DO FUNDO =====
function showWbMenu(e) {
    e.preventDefault();
    const target = e.target.closest('.wb-element');
    if (target) {
        showWbElementMenu(e, target);
        return;
    }
    const menu = document.getElementById('wb-context-menu');
    const elemMenu = document.getElementById('wb-element-menu');
    elemMenu.style.display = 'none';
    const container = document.getElementById('whiteboard-container');
    const rect = container.getBoundingClientRect();
    wbContextMenuX = e.clientX - rect.left + container.scrollLeft;
    wbContextMenuY = e.clientY - rect.top + container.scrollTop;
    wbUpdateDeleteButtonVisibility();
    
    const rotationSection = document.getElementById('wb-rotation-section');
    if (rotationSection) rotationSection.style.display = 'none';
    
    menu.style.display = 'block';
    menu.style.left = e.pageX + 'px';
    menu.style.top = e.pageY + 'px';
}

// ===== MENU DE CONTEXTO DO OBJETO =====
function showWbElementMenu(e, elDiv) {
    e.preventDefault();
    if (wbSelectedElement && wbSelectedElement !== elDiv) wbSelectedElement.classList.remove('selected');
    wbSelectedElement = elDiv;
    elDiv.classList.add('selected');
    wbUpdateDeleteButtonVisibility();

    const idx = parseInt(elDiv.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    const menu = document.getElementById('wb-element-menu');
    const ctxMenu = document.getElementById('wb-context-menu');
    ctxMenu.style.display = 'none';

    const titles = { text: '🔤 Texto', note: '📝 Nota', image: '🖼️ Imagem', line: '⟖ Linha', shape: '🔷 Forma' };
    document.getElementById('wbem-title').textContent = titles[data.type] || 'Objeto';

    const colorSection = document.getElementById('wbem-color-section');
    const fontSection = document.getElementById('wbem-font-section');
    const strokeSection = document.getElementById('wbem-stroke-section');
    const styleSection = document.getElementById('wbem-style-section');
    const colorPreview = document.getElementById('wbem-color-preview');
    const colorInput = document.getElementById('wbem-color-input');

    if (data.type === 'image') {
        colorSection.style.display = 'none';
        fontSection.style.display = 'none';
        strokeSection.style.display = 'none';
        styleSection.style.display = 'none';
    } else {
        colorSection.style.display = 'block';
        colorPreview.style.background = data.color || '#ffffff';
        colorInput.value = data.color || '#ffffff';

        if (data.type === 'text' || data.type === 'note') {
            fontSection.style.display = 'block';
            strokeSection.style.display = 'none';
            styleSection.style.display = 'block';
            const slider = document.getElementById('wbem-font-slider');
            const label = document.getElementById('wbem-font-label');
            slider.value = data.fontSize || 16;
            label.textContent = (data.fontSize || 16) + 'px';
            slider.dataset.elemIdx = idx;
            document.getElementById('wbem-bold-btn').style.background = data.bold ? 'var(--accent-color)' : '';
            document.getElementById('wbem-bold-btn').style.color = data.bold ? 'var(--bg-color)' : '';
            document.getElementById('wbem-italic-btn').style.background = data.italic ? 'var(--accent-color)' : '';
            document.getElementById('wbem-italic-btn').style.color = data.italic ? 'var(--bg-color)' : '';
            document.getElementById('wbem-strike-btn').style.background = data.strike ? 'var(--accent-color)' : '';
            document.getElementById('wbem-strike-btn').style.color = data.strike ? 'var(--bg-color)' : '';
            document.getElementById('wbem-mono-btn').style.background = data.mono ? 'var(--accent-color)' : '';
            document.getElementById('wbem-mono-btn').style.color = data.mono ? 'var(--bg-color)' : '';
        } else if (data.type === 'line' || data.type === 'shape') {
            fontSection.style.display = 'none';
            strokeSection.style.display = 'block';
            styleSection.style.display = 'none';
            const sw = parseInt(data.strokeWidth || 2);
            document.getElementById('wbem-stroke-slider').value = sw;
            document.getElementById('wbem-stroke-label').textContent = sw + 'px';
            document.getElementById('wbem-stroke-slider').dataset.elemIdx = idx;
        } else {
            fontSection.style.display = 'none';
            strokeSection.style.display = 'none';
            styleSection.style.display = 'none';
        }
    }

    wbUpdateDeleteButtonVisibility();
    
    const rotationSection = document.getElementById('wb-rotation-section');
    if (rotationSection) rotationSection.style.display = 'none';
    
    menu.style.display = 'block';
    menu.style.left = e.pageX + 'px';
    menu.style.top = e.pageY + 'px';
}

function wbemOpenColorPicker() {
    const input = document.getElementById('wbem-color-input');
    input.click();
}

function wbemColorChange(val) {
    document.getElementById('wbem-color-preview').style.background = val;
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data.color = val;
    saveAll();
    if (data.type === 'text') { wbSelectedElement.style.color = val; }
    else if (data.type === 'note') { wbSelectedElement.style.backgroundColor = val; }
    else if (data.type === 'line') { const line = wbSelectedElement.querySelector('line'); if (line) line.setAttribute('stroke', val); }
    else if (data.type === 'shape') { const shape = wbSelectedElement.querySelector('circle,rect,polygon'); if (shape) shape.setAttribute('stroke', val); }
}

function wbemStrokeChange(val) {
    document.getElementById('wbem-stroke-label').textContent = val + 'px';
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data.strokeWidth = parseInt(val);
    saveAll();
    if (data.type === 'line') { const line = wbSelectedElement.querySelector('line'); if (line) line.setAttribute('stroke-width', val); }
    else if (data.type === 'shape') { const shape = wbSelectedElement.querySelector('circle,rect,polygon'); if (shape) shape.setAttribute('stroke-width', val); }
}

function wbemToggleStyle(style) {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data[style] = !data[style];
    saveAll();
    applyTextStyles(wbSelectedElement, data);
    const btnMap = { bold: 'wbem-bold-btn', italic: 'wbem-italic-btn', strike: 'wbem-strike-btn', mono: 'wbem-mono-btn' };
    const btn = document.getElementById(btnMap[style]);
    if (btn) {
        btn.style.background = data[style] ? 'var(--accent-color)' : '';
        btn.style.color = data[style] ? 'var(--bg-color)' : '';
    }
}

function applyTextStyles(elDiv, data) {
    elDiv.style.fontWeight = data.bold ? 'bold' : 'normal';
    elDiv.style.fontStyle = data.italic ? 'italic' : 'normal';
    elDiv.style.textDecoration = data.strike ? 'line-through' : 'none';
    elDiv.style.fontFamily = data.mono ? 'monospace' : 'inherit';
}

function wbemAddChecklist() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    if (data.type !== 'text' && data.type !== 'note') return;
    if (!data.isHtml) {
        const escaped = (data.content || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
        data.content = escaped;
        data.isHtml = true;
    }
    data.content += '<div class="wb-checklist-item"><input type="checkbox"><span contenteditable="true">Item</span></div>';
    saveAll();
    const container = document.getElementById('whiteboard-container');
    const oldEl = container.querySelector(`[data-idx="${idx}"]`);
    if (oldEl) {
        const newEl = buildWbTextElement(data, idx);
        container.replaceChild(newEl, oldEl);
        wbSelectedElement = newEl;
        newEl.classList.add('selected');
    }
}

function wbemFontChange(val) {
    document.getElementById('wbem-font-label').textContent = val + 'px';
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data.fontSize = parseInt(val);
    wbSelectedElement.style.fontSize = val + 'px';
    saveAll();
}

function deleteWbElementFromMenu() {
    document.getElementById('wb-element-menu').style.display = 'none';
    deleteWbElement();
}

// ===== ADICIONAR ELEMENTOS =====
function addWbElement(type) {
    document.getElementById('wb-context-menu').style.display = 'none';

    if (type === 'image') {
        document.getElementById('wb-image-upload').click();
        return;
    }

    let content = '';
    if (type === 'text') content = 'Novo texto';
    if (type === 'note') content = 'Nota...';

    const isDark = allCharacters[currentCharacterIndex].whiteboard.theme !== 'light';
    const el = {
        type, content, x: wbContextMenuX, y: wbContextMenuY,
        w: type === 'note' ? 150 : 'auto',
        h: type === 'note' ? 150 : 'auto',
        color: type === 'note' ? '#fef08a' : (isDark ? '#ffffff' : '#1e293b'),
        fontSize: 16,
        bold: false, italic: false, strike: false, mono: false, isHtml: false
    };

    wbPages[wbCurrentPageIdx].elements.push(el);
    saveAll();
    const newIdx = wbPages[wbCurrentPageIdx].elements.length - 1;
    renderWbElement(el, newIdx);

    if (type === 'text' || type === 'note') {
        const container = document.getElementById('whiteboard-container');
        const newEl = container.querySelector(`[data-idx="${newIdx}"]`);
        if (newEl) {
            setTimeout(() => { newEl.focus(); document.execCommand('selectAll', false, null); }, 50);
        }
    }
}

function wbHandleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        const el = {
            type: 'image', content: ev.target.result,
            x: wbContextMenuX, y: wbContextMenuY,
            w: 200, h: 150,
            color: '', fontSize: 16
        };
        wbPages[wbCurrentPageIdx].elements.push(el);
        saveAll();
        renderWbElement(el, wbPages[wbCurrentPageIdx].elements.length - 1);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
}

// ===== FORMAS =====
function showShapeSubmenu(e) {
    e.stopPropagation();
    document.getElementById('wb-context-menu').style.display = 'none';
    const sub = document.getElementById('wb-shape-submenu');
    const sizeSlider = document.getElementById('wb-shape-size');
    document.getElementById('wb-shape-size-label').textContent = sizeSlider.value + 'px';
    sizeSlider.oninput = () => { document.getElementById('wb-shape-size-label').textContent = sizeSlider.value + 'px'; };
    sub.style.display = 'block';
    sub.style.left = e.pageX + 'px';
    sub.style.top = e.pageY + 'px';
    setTimeout(() => {
        document.addEventListener('click', function closeShape() {
            sub.style.display = 'none';
            document.removeEventListener('click', closeShape);
        });
    }, 10);
}

function addWbShape(shapeType) {
    document.getElementById('wb-shape-submenu').style.display = 'none';
    const strokeWidth = parseInt(document.getElementById('wb-shape-size').value) || 2;
    const isDark = allCharacters[currentCharacterIndex].whiteboard.theme !== 'light';
    const color = isDark ? '#58a6ff' : '#1e293b';
    const el = {
        type: 'shape',
        shapeType,
        x: wbContextMenuX,
        y: wbContextMenuY,
        w: shapeType === 'rect' ? 200 : 100,
        h: shapeType === 'rect' ? 120 : 100,
        color,
        strokeWidth,
        content: '', fontSize: 16
    };
    wbPages[wbCurrentPageIdx].elements.push(el);
    saveAll();
    renderWbElement(el, wbPages[wbCurrentPageIdx].elements.length - 1);
}

function buildShapeSvg(el) {
    const w = el.w || 100;
    const h = el.h || 100;
    const sw = el.strokeWidth || 2;
    const color = el.color || '#58a6ff';
    let shapeHtml = '';
    if (el.shapeType === 'circle') {
        const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - sw;
        shapeHtml = `<circle cx="${cx}" cy="${cy}" r="${Math.max(1,r)}" stroke="${color}" stroke-width="${sw}" fill="none"/>`;
    } else if (el.shapeType === 'square') {
        const side = Math.min(w, h) - sw * 2;
        const ox = (w - side) / 2, oy = (h - side) / 2;
        shapeHtml = `<rect x="${ox}" y="${oy}" width="${Math.max(1,side)}" height="${Math.max(1,side)}" stroke="${color}" stroke-width="${sw}" fill="none"/>`;
    } else if (el.shapeType === 'rect') {
        shapeHtml = `<rect x="${sw}" y="${sw}" width="${Math.max(1,w-sw*2)}" height="${Math.max(1,h-sw*2)}" stroke="${color}" stroke-width="${sw}" fill="none"/>`;
    } else if (el.shapeType === 'triangle') {
        const pts = `${w/2},${sw} ${w-sw},${h-sw} ${sw},${h-sw}`;
        shapeHtml = `<polygon points="${pts}" stroke="${color}" stroke-width="${sw}" fill="none"/>`;
    }
    return `<svg width="${w}" height="${h}" style="overflow:visible; display:block;">${shapeHtml}</svg>`;
}

// ===== MODO LINHA =====
function startLineMode() {
    document.getElementById('wb-context-menu').style.display = 'none';
    const strokePanel = document.createElement('div');
    strokePanel.id = 'wb-line-stroke-panel';
    strokePanel.style.cssText = 'position:fixed; bottom:60px; left:50%; transform:translateX(-50%); background:var(--card-bg); border:1px solid var(--border-color); border-radius:8px; padding:10px 16px; z-index:9999; display:flex; align-items:center; gap:10px; box-shadow:0 4px 12px rgba(0,0,0,0.5);';
    strokePanel.innerHTML = '<span style="font-size:12px; color:#94a3b8;">Espessura:</span><input type="range" id="wb-line-stroke-input" min="1" max="20" value="2" style="width:80px; accent-color:var(--accent-color);"><span id="wb-line-stroke-label" style="font-size:12px; color:var(--text-color); min-width:24px;">2px</span><button onclick="confirmLineMode()" style="padding:4px 10px; font-size:12px;">OK</button><button onclick="cancelLineStrokePanel()" class="destructive" style="padding:4px 10px; font-size:12px;">❌</button>';
    document.body.appendChild(strokePanel);
    document.getElementById('wb-line-stroke-input').oninput = function() {
        document.getElementById('wb-line-stroke-label').textContent = this.value + 'px';
    };
}

function cancelLineStrokePanel() {
    const p = document.getElementById('wb-line-stroke-panel');
    if (p) p.remove();
}

function confirmLineMode() {
    const sw = parseInt(document.getElementById('wb-line-stroke-input').value) || 2;
    cancelLineStrokePanel();
    wbLineMode = true;
    wbLinePt1 = null;
    wbLinePendingStroke = sw;
    const container = document.getElementById('whiteboard-container');
    container.style.cursor = 'crosshair';
    container.addEventListener('click', wbLineModeClick);
    const hint = document.createElement('div');
    hint.id = 'wb-line-hint';
    hint.style.cssText = 'position:fixed; bottom:20px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.8); color:#fff; padding:8px 16px; border-radius:6px; font-size:13px; z-index:9999; pointer-events:none;';
    hint.textContent = 'Clique para o ponto inicial da linha, depois clique para o ponto final';
    document.body.appendChild(hint);
}

function wbLineModeClick(e) {
    const container = document.getElementById('whiteboard-container');
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left + container.scrollLeft;
    const y = e.clientY - rect.top + container.scrollTop;

    if (!wbLinePt1) {
        wbLinePt1 = { x, y };
        const dot = document.createElement('div');
        dot.id = 'wb-line-dot';
        dot.style.cssText = `position:absolute; left:${x-5}px; top:${y-5}px; width:10px; height:10px; border-radius:50%; background:var(--accent-color); z-index:999; pointer-events:none;`;
        container.appendChild(dot);
    } else {
        const x1 = wbLinePt1.x, y1 = wbLinePt1.y, x2 = x, y2 = y;
        const minX = Math.min(x1, x2), minY = Math.min(y1, y2);
        const maxX = Math.max(x1, x2), maxY = Math.max(y1, y2);
        const isDark = allCharacters[currentCharacterIndex].whiteboard.theme !== 'light';
        const el = {
            type: 'line',
            x: minX - 5, y: minY - 5,
            w: maxX - minX + 10, h: maxY - minY + 10,
            x1: x1 - (minX - 5), y1: y1 - (minY - 5),
            x2: x2 - (minX - 5), y2: y2 - (minY - 5),
            color: isDark ? '#ffffff' : '#1e293b',
            strokeWidth: wbLinePendingStroke,
            content: '', fontSize: 16
        };
        wbPages[wbCurrentPageIdx].elements.push(el);
        saveAll();
        renderWbElement(el, wbPages[wbCurrentPageIdx].elements.length - 1);
        wbLineMode = false;
        wbLinePt1 = null;
        container.style.cursor = '';
        container.removeEventListener('click', wbLineModeClick);
        const dot = document.getElementById('wb-line-dot');
        if (dot) dot.remove();
        const hint = document.getElementById('wb-line-hint');
        if (hint) hint.remove();
    }
}

        // ===== MODO DESENHO LIVRE REMOVIDO =====
function startDrawMode() { /* removido */ }
function finishDrawMode() { /* removido */ }
function cancelDrawMode() { /* removido */ }
function wbDrawStart() {}
function wbDrawMove() {}
function wbDrawEnd() {}



// ===== RENDERIZAR ELEMENTO =====
function buildWbTextElement(el, idx) {
    const div = document.createElement('div');
    div.className = `wb-element wb-${el.type}`;
    div.style.left = el.x + 'px';
    div.style.top = el.y + 'px';
    div.style.width = el.w === 'auto' ? 'auto' : el.w + 'px';
    div.style.height = el.h === 'auto' ? 'auto' : el.h + 'px';
    div.dataset.idx = idx;
    div.style.fontSize = (el.fontSize || 16) + 'px';
    if (el.type === 'text') div.style.color = el.color || (allCharacters[currentCharacterIndex].whiteboard.theme !== 'light' ? '#ffffff' : '#1e293b');
    if (el.type === 'note') { div.style.backgroundColor = el.color || '#fef08a'; div.style.color = '#1e293b'; }
    applyTextStyles(div, el);

    if (el.isHtml) {
        div.innerHTML = el.content || '';
        div.querySelectorAll('.wb-checklist-item input[type=checkbox]').forEach((cb, ci) => {
            cb.addEventListener('change', () => {
                el.content = div.innerHTML;
                saveAll();
            });
        });
        div.querySelectorAll('.wb-checklist-item span').forEach(span => {
            span.contentEditable = 'true';
            span.addEventListener('blur', () => { el.content = div.innerHTML; saveAll(); });
        });
    } else {
        div.innerText = el.content || '';
    }

    div.contentEditable = 'true';
    div.addEventListener('blur', (e) => {
        if (el.isHtml) {
            const clone = div.cloneNode(true);
            clone.querySelectorAll('.resizer, .wb-rotation-handle').forEach(h => h.remove());
            el.content = clone.innerHTML;
        } else {
            const clone = div.cloneNode(true);
            clone.querySelectorAll('.resizer, .wb-rotation-handle').forEach(h => h.remove());
            el.content = clone.innerText;
        }
        saveAll();
    });
    div.addEventListener('dblclick', (e) => { e.stopPropagation(); div.focus(); });
    return div;
}

function renderWbElement(el, idx) {
    const container = document.getElementById('whiteboard-container');

    if (el.type === 'marker') {
        wbRenderMarker(el, idx);
        return;
    }

    if (el.type === 'line') {
        const div = document.createElement('div');
        div.className = 'wb-element wb-line';
        div.style.left = el.x + 'px';
        div.style.top = el.y + 'px';
        div.style.width = (el.w || 10) + 'px';
        div.style.height = (el.h || 10) + 'px';
        div.dataset.idx = idx;
        if (el.rotation) div.style.transform = `rotate(${el.rotation}deg)`;
        div.innerHTML = `<svg width="${el.w || 10}" height="${el.h || 10}" style="overflow:visible;">
            <line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}"
                  stroke="${el.color || '#1e293b'}" stroke-width="${el.strokeWidth || 2}"
                  stroke-linecap="round"/></svg>`;
        const lineResizer = document.createElement('div');
        lineResizer.className = 'resizer';
        lineResizer.contentEditable = 'false';
        div.appendChild(lineResizer);
        const lRotL = document.createElement('div');
        lRotL.className = 'wb-rotation-handle rot-left';
        lRotL.contentEditable = 'false';
        lRotL.innerHTML = '↺';
        lRotL.onclick = (e2) => { e2.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), -15); };
        div.appendChild(lRotL);
        const lRotR = document.createElement('div');
        lRotR.className = 'wb-rotation-handle rot-right';
        lRotR.contentEditable = 'false';
        lRotR.innerHTML = '↻';
        lRotR.onclick = (e2) => { e2.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), 15); };
        div.appendChild(lRotR);
        div.addEventListener('mousedown', wbOnElementMouseDown);
        div.addEventListener('contextmenu', (e) => { e.preventDefault(); showWbElementMenu(e, div); });
        container.appendChild(div);
        return;
    }

    if (el.type === 'shape') {
        const div = document.createElement('div');
        div.className = 'wb-element wb-shape';
        div.style.left = el.x + 'px';
        div.style.top = el.y + 'px';
        div.style.width = (el.w || 100) + 'px';
        div.style.height = (el.h || 100) + 'px';
        div.dataset.idx = idx;
        if (el.rotation) div.style.transform = `rotate(${el.rotation}deg)`;
        div.innerHTML = buildShapeSvg(el);
        const shapeResizer = document.createElement('div');
        shapeResizer.className = 'resizer';
        shapeResizer.contentEditable = 'false';
        div.appendChild(shapeResizer);
        const sRotL = document.createElement('div');
        sRotL.className = 'wb-rotation-handle rot-left';
        sRotL.contentEditable = 'false';
        sRotL.innerHTML = '↺';
        sRotL.onclick = (e2) => { e2.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), -15); };
        div.appendChild(sRotL);
        const sRotR = document.createElement('div');
        sRotR.className = 'wb-rotation-handle rot-right';
        sRotR.contentEditable = 'false';
        sRotR.innerHTML = '↻';
        sRotR.onclick = (e2) => { e2.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), 15); };
        div.appendChild(sRotR);
        div.addEventListener('mousedown', wbOnElementMouseDown);
        div.addEventListener('contextmenu', (e) => { e.preventDefault(); showWbElementMenu(e, div); });
        container.appendChild(div);
        return;
    }

    if (el.type === 'draw') {
        const div = document.createElement('div');
        div.className = 'wb-element wb-draw';
        div.style.left = (el.x || 0) + 'px';
        div.style.top = (el.y || 0) + 'px';
        div.dataset.idx = idx;
        if (el.svgPath) {
            div.innerHTML = `<svg style="overflow:visible;"><path d="${el.svgPath}" stroke="${el.color || '#000'}" stroke-width="${el.strokeWidth || 2}" fill="none" stroke-linecap="round"/></svg>`;
        }
        div.addEventListener('mousedown', wbOnElementMouseDown);
        container.appendChild(div);
        return;
    }

    if (el.type === 'text' || el.type === 'note') {
        const div = buildWbTextElement(el, idx);
        const resizer = document.createElement('div');
        resizer.className = 'resizer';
        resizer.contentEditable = 'false';
        div.appendChild(resizer);
        
        const rotL = document.createElement('div');
        rotL.className = 'wb-rotation-handle rot-left';
        rotL.contentEditable = 'false';
        rotL.innerHTML = '↺';
        rotL.onclick = (e) => { e.stopPropagation(); wbRotateElement(idx, -15); };
        div.appendChild(rotL);
        
        const rotR = document.createElement('div');
        rotR.className = 'wb-rotation-handle rot-right';
        rotR.contentEditable = 'false';
        rotR.innerHTML = '↻';
        rotR.onclick = (e) => { e.stopPropagation(); wbRotateElement(idx, 15); };
        div.appendChild(rotR);
        div.addEventListener('mousedown', wbOnElementMouseDown);
        div.addEventListener('contextmenu', (e) => { e.preventDefault(); showWbElementMenu(e, div); });
        container.appendChild(div);
        return;
    }

    const div = document.createElement('div');
    div.className = `wb-element wb-${el.type}`;
    div.style.left = el.x + 'px';
    div.style.top = el.y + 'px';
    div.style.width = el.w === 'auto' ? 'auto' : el.w + 'px';
    div.style.height = el.h === 'auto' ? 'auto' : el.h + 'px';
    div.dataset.idx = idx;

    if (el.type === 'image') {
        div.innerHTML = `<img src="${el.content}" style="width:100%; height:100%; object-fit:contain; pointer-events:none; display:block;">`;
        if (el.isDrawing) {
            div.style.pointerEvents = 'none';
            div.style.border = 'none';
        }
    }

    const resizer = document.createElement('div');
    resizer.className = 'resizer';
    resizer.contentEditable = 'false';
    div.appendChild(resizer);

    const rotL = document.createElement('div');
    rotL.className = 'wb-rotation-handle rot-left';
    rotL.contentEditable = 'false';
    rotL.innerHTML = '↺';
    rotL.onclick = (e) => { e.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), -15); };
    div.appendChild(rotL);

    const rotR = document.createElement('div');
    rotR.className = 'wb-rotation-handle rot-right';
    rotR.contentEditable = 'false';
    rotR.innerHTML = '↻';
    rotR.onclick = (e) => { e.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), 15); };
    div.appendChild(rotR);

    div.addEventListener('mousedown', wbOnElementMouseDown);
    div.addEventListener('contextmenu', (e) => { e.preventDefault(); showWbElementMenu(e, div); });
    container.appendChild(div);
}

// ===== DRAG E RESIZE =====
function wbOnElementMouseDown(e) {
    if (e.button === 2) return;
    if (e.button === 0 && (wbPanModeActive || wbSpaceDown)) return;
    const el = e.currentTarget;

    if (el.contentEditable === 'true' && e.target === el && e.detail > 1) return;

    if (wbSelectedElement && wbSelectedElement !== el) wbSelectedElement.classList.remove('selected');
    wbSelectedElement = el;
    el.classList.add('selected');

    const isResizer = e.target.classList.contains('resizer');
    if (isResizer) {
        wbIsResizing = true;
    } else {
        wbIsDragging = true;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = el.offsetLeft;
    const startTop = el.offsetTop;
    const startWidth = el.offsetWidth;
    const startHeight = el.offsetHeight;
    const idx = parseInt(el.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    let moved = false;

    function onMouseMove(e2) {
        const dx = e2.clientX - startX;
        const dy = e2.clientY - startY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
        if (wbIsDragging && moved) {
            el.style.left = (startLeft + dx) + 'px';
            el.style.top = (startTop + dy) + 'px';
            data.x = startLeft + dx;
            data.y = startTop + dy;
        } else if (wbIsResizing) {
            const w = Math.max(30, startWidth + dx);
            const h = Math.max(30, startHeight + dy);
            el.style.width = w + 'px';
            el.style.height = h + 'px';
            data.w = w;
            data.h = h;
            if (data.type === 'shape') {
                el.innerHTML = buildShapeSvg(data);
                const resizer = document.createElement('div');
                resizer.className = 'resizer';
                el.appendChild(resizer);
            }
        }
    }

    function onMouseUp() {
        if (moved) saveAll();
        wbIsDragging = false;
        wbIsResizing = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    e.stopPropagation();
}

// ===== EXCLUIR ELEMENTO =====
function deleteWbElement() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    wbPages[wbCurrentPageIdx].elements.splice(idx, 1);
    saveAll();
    loadWbPage(wbCurrentPageIdx);
    wbSelectedElement = null;
}

function changeWbColor() {
    if (!wbSelectedElement) return;
    showWbElementMenu({ pageX: 200, pageY: 200, preventDefault: ()=>{} }, wbSelectedElement);
}

// ===== ESTADO GLOBAL =====
let allCharacters = [];
let currentCharacterIndex = -1;
let isEditMode = false;
let tempSpellSlots = [];

const ATTRIBUTE_DEFAULTS = {
    strength:     { name: 'Força',        value: 10, emoji: '💪' },
    dexterity:    { name: 'Destreza',      value: 10, emoji: '🏃' },
    constitution: { name: 'Constituição',  value: 10, emoji: '🛡️' },
    intelligence: { name: 'Inteligência',  value: 10, emoji: '🧠' },
    wisdom:       { name: 'Sabedoria',     value: 10, emoji: '🦉' },
    charisma:     { name: 'Carisma',       value: 10, emoji: '🗣️' }
};

const SKILL_DEFAULTS = [
    { name: 'Acrobacia (Des)',          modifier: 0, proficiency: false },
    { name: 'Arcanismo (Int)',           modifier: 0, proficiency: false },
    { name: 'Atletismo (For)',           modifier: 0, proficiency: false },
    { name: 'Atuação (Car)',             modifier: 0, proficiency: false },
    { name: 'Blefar (Car)',              modifier: 0, proficiency: false },
    { name: 'Furtividade (Des)',         modifier: 0, proficiency: false },
    { name: 'História (Int)',            modifier: 0, proficiency: false },
    { name: 'Intimidação (Car)',         modifier: 0, proficiency: false },
    { name: 'Intuição (Sab)',            modifier: 0, proficiency: false },
    { name: 'Investigação (Int)',        modifier: 0, proficiency: false },
    { name: 'Lidar com Animais (Sab)',   modifier: 0, proficiency: false },
    { name: 'Medicina (Sab)',            modifier: 0, proficiency: false },
    { name: 'Natureza (Int)',            modifier: 0, proficiency: false },
    { name: 'Percepção (Sab)',           modifier: 0, proficiency: false },
    { name: 'Persuasão (Car)',           modifier: 0, proficiency: false },
    { name: 'Prestidigitação (Des)',     modifier: 0, proficiency: false },
    { name: 'Religião (Int)',            modifier: 0, proficiency: false },
    { name: 'Sobrevivência (Sab)',       modifier: 0, proficiency: false }
];

// ===== MIGRAÇÃO DE COMPATIBILIDADE =====
function migrateCharacter(char) {
    if (!char.name) char.name = char.charName || 'Personagem';
    if (!char.class) char.class = char.charClass || '';
    if (!char.level) char.level = char.charLevel || 1;
    if (!char.photo) char.photo = '';
    if (!char.playerName) char.playerName = '';
    if (!char.race) char.race = char.charRace || '';
    if (!char.background) char.background = char.charBackground || '';
    if (!char.alignment) char.alignment = char.charAlignment || '';
    if (!char.traits) char.traits = '';
    if (!char.ideals) char.ideals = '';
    if (!char.bonds) char.bonds = '';
    if (!char.flaws) char.flaws = '';
    if (!char.features) char.features = '';
    if (!char.equipment) char.equipment = '';
    if (!char.notes) char.notes = '';
    if (char.photoWidth === undefined) char.photoWidth = 150;
    if (char.photoHeight === undefined) char.photoHeight = 150;

    if (!char.attributes) {
        char.attributes = JSON.parse(JSON.stringify(ATTRIBUTE_DEFAULTS));
        const legacyMap = {
            strength: ['FOR', 'STR', 'forca', 'strength'],
            dexterity: ['DES', 'DEX', 'destreza', 'dexterity'],
            constitution: ['CON', 'constituicao', 'constitution'],
            intelligence: ['INT', 'inteligencia', 'intelligence'],
            wisdom: ['SAB', 'WIS', 'sabedoria', 'wisdom'],
            charisma: ['CAR', 'CHA', 'carisma', 'charisma']
        };
        Object.entries(legacyMap).forEach(([key, aliases]) => {
            aliases.forEach(alias => {
                if (char[alias] !== undefined) char.attributes[key].value = parseInt(char[alias]) || 10;
            });
        });
    }
    const attrMeta = {
        strength:     { name: 'Força',        emoji: '💪' },
        dexterity:    { name: 'Destreza',      emoji: '🏃' },
        constitution: { name: 'Constituição',  emoji: '🛡️' },
        intelligence: { name: 'Inteligência',  emoji: '🧠' },
        wisdom:       { name: 'Sabedoria',     emoji: '🦉' },
        charisma:     { name: 'Carisma',       emoji: '🗣️' }
    };
    Object.entries(attrMeta).forEach(([key, meta]) => {
        if (!char.attributes[key]) char.attributes[key] = { value: 10, ...meta };
        if (!char.attributes[key].name) char.attributes[key].name = meta.name;
        if (!char.attributes[key].emoji) char.attributes[key].emoji = meta.emoji;
        if (char.attributes[key].value === undefined) char.attributes[key].value = 10;
    });

    if (!char.skills || !Array.isArray(char.skills) || char.skills.length === 0) {
        char.skills = JSON.parse(JSON.stringify(SKILL_DEFAULTS));
    }
    char.skills.forEach(s => {
        if (s.modifier === undefined) s.modifier = 0;
        if (s.proficiency === undefined) s.proficiency = false;
    });

    if (char.hitPoints === undefined) char.hitPoints = char.hp || char.HP || 10;
    if (char.maxHitPoints === undefined) char.maxHitPoints = char.maxHP || char.maxHp || char.hitPoints || 10;
    if (char.tempHP === undefined) char.tempHP = 0;

    if (!char.deathSaves) {
        char.deathSaves = { success: [false, false, false], failure: [false, false, false] };
    }
    if (!char.deathSaves.success) char.deathSaves.success = [false, false, false];
    if (!char.deathSaves.failure) char.deathSaves.failure = [false, false, false];

    if (char.armorClass === undefined) char.armorClass = char.AC || char.ca || 10;
    if (char.speed === undefined) char.speed = char.velocidade || 30;
    if (char.proficiencyBonus === undefined) char.proficiencyBonus = char.proficiency || char.prof || 2;
    if (char.inspiration === undefined) char.inspiration = 0;

    if (!char.grimorio) {
        char.grimorio = { title: '📖 Grimório de ' + char.name, sections: [] };
    }
    if (!char.grimorio.title) char.grimorio.title = '📖 Grimório de ' + char.name;
    if (!char.grimorio.sections) char.grimorio.sections = [];

    if (!char.whiteboard) {
        char.whiteboard = { theme: 'dark', pages: [{ name: 'Página 1', elements: [] }] };
    }
    if (!char.whiteboard.pages || char.whiteboard.pages.length === 0) {
        char.whiteboard.pages = [{ name: 'Página 1', elements: [] }];
    }
    char.whiteboard.pages.forEach(page => {
        if (!page.elements) page.elements = [];
        page.elements.forEach(el => {
            if (el.fontSize === undefined) el.fontSize = 16;
            if (el.color === undefined) el.color = el.type === 'note' ? '#fef08a' : '#1e293b';
            if (el.bold === undefined) el.bold = false;
            if (el.italic === undefined) el.italic = false;
            if (el.strike === undefined) el.strike = false;
            if (el.mono === undefined) el.mono = false;
            if (el.isHtml === undefined) el.isHtml = false;
            if (el.strokeWidth === undefined && (el.type === 'line' || el.type === 'shape')) el.strokeWidth = 2;
            if (el.zIndex === undefined) el.zIndex = 0;
            if (el.rotation === undefined) el.rotation = 0;
        });
    });

    return char;
}

// ===== INICIALIZAÇÃO =====
window.onload = () => {
    const saved = localStorage.getItem('dnd_manager_all');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            allCharacters = Array.isArray(parsed) ? parsed : [parsed];
        } catch(e) {
            allCharacters = [];
        }
    }
    allCharacters = allCharacters.map(migrateCharacter);
    renderCharacterGrid();

    const ids = ['charName', 'playerName', 'charClass', 'charRace', 'charLevel', 'charBackground', 'charAlignment', 'charAC', 'charSpeed', 'charProf', 'charInspiration', 'traits', 'ideals', 'bonds', 'flaws', 'features', 'equipment', 'notes'];
    ids.forEach(id => {
        document.getElementById(id).addEventListener('input', (e) => {
            if (currentCharacterIndex === -1) return;
            let val = e.target.value;
            const prop = id === 'charName' ? 'name' : id === 'charAC' ? 'armorClass' : id === 'charProf' ? 'proficiencyBonus' : id;
            if (['charLevel', 'charAC', 'charSpeed', 'charProf', 'charInspiration'].includes(id)) val = parseInt(val) || 0;
            allCharacters[currentCharacterIndex][prop] = val;
            saveAll();
        });
    });

    new ResizeObserver(() => {
        if (currentCharacterIndex !== -1) {
            const box = document.getElementById('photoBox');
            allCharacters[currentCharacterIndex].photoWidth = box.offsetWidth;
            allCharacters[currentCharacterIndex].photoHeight = box.offsetHeight;
            saveAll();
        }
    }).observe(document.getElementById('photoBox'));
};

// ===== LARGURA DO LAYOUT =====
function toggleLayoutWidth() {
    const body = document.body;
    const btn = document.getElementById('layoutWidthBtn');
    if (body.classList.contains('layout-boxed')) {
        body.classList.remove('layout-boxed');
        btn.innerText = '↔️ Layout: Cheio';
    } else {
        body.classList.add('layout-boxed');
        btn.innerText = '↔️ Layout: Centralizado';
    }
}

// ===== SELEÇÃO DE PERSONAGENS =====
function renderCharacterGrid() {
    const grid = document.getElementById('characterGrid');
    grid.innerHTML = '';
    allCharacters.forEach((char, index) => {
        const card = document.createElement('div');
        card.className = 'char-card';
        card.onclick = () => openCharacter(index);
        card.innerHTML = `
            <button class="char-card-delete" onclick="event.stopPropagation(); deleteCharacter(${index})">×</button>
            <img src="${char.photo || ''}" class="char-card-img" onerror="this.style.display='none'">
            <div class="char-card-name">${char.name || 'Sem Nome'}</div>
            <div class="char-card-info">${char.class || 'Classe'} · Nível ${char.level || 1}</div>
        `;
        grid.appendChild(card);
    });
}

function openCreateModal() { document.getElementById('createModal').style.display = 'flex'; }
function closeCreateModal() { document.getElementById('createModal').style.display = 'none'; }

async function createNewCharacter() {
    const name = document.getElementById('newCharName').value.trim() || 'Novo Personagem';
    const charClass = document.getElementById('newCharClass').value.trim();
    const level = parseInt(document.getElementById('newCharLevel').value) || 1;
    const photoFile = document.getElementById('newCharPhoto').files[0];
    let photoData = '';
    if (photoFile) {
        photoData = await new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.readAsDataURL(photoFile);
        });
    }

    const newChar = {
        name, class: charClass, level, photo: photoData,
        playerName: '', race: '', background: '', alignment: '',
        attributes: JSON.parse(JSON.stringify(ATTRIBUTE_DEFAULTS)),
        skills: JSON.parse(JSON.stringify(SKILL_DEFAULTS)),
        hitPoints: 10, maxHitPoints: 10, tempHP: 0,
        deathSaves: { success: [false, false, false], failure: [false, false, false] },
        armorClass: 10, speed: 30, proficiencyBonus: 2, inspiration: 0,
        traits: '', ideals: '', bonds: '', flaws: '', features: '', equipment: '', notes: '',
        photoWidth: 150, photoHeight: 150,
        grimorio: { title: "📖 Grimório de " + name, sections: [] }
    };

    allCharacters.push(newChar);
    saveAll();
    renderCharacterGrid();
    closeCreateModal();
}

function deleteCharacter(index) {
    if (confirm('Deseja excluir permanentemente este personagem?')) {
        allCharacters.splice(index, 1);
        saveAll();
        renderCharacterGrid();
    }
}

function openCharacter(index) {
    currentCharacterIndex = index;
    allCharacters[index] = migrateCharacter(allCharacters[index]);
    const char = allCharacters[index];
    document.getElementById('selection-screen').style.display = 'none';
    document.getElementById('character-screen').style.display = 'block';
    isEditMode = false;
    loadCharacterData(char);
}

function closeCharacter() {
    currentCharacterIndex = -1;
    wbInitialized = false;
    wbLastCharIdx = -1;
    document.removeEventListener('click', wbCloseAllMenus, true);
    document.getElementById('character-screen').style.display = 'none';
    document.getElementById('selection-screen').style.display = 'block';
    renderCharacterGrid();
}

function loadCharacterData(char) {
    const ids = ['charName', 'playerName', 'charClass', 'charRace', 'charLevel', 'charBackground', 'charAlignment', 'charAC', 'charSpeed', 'charProf', 'charInspiration', 'traits', 'ideals', 'bonds', 'flaws', 'features', 'equipment', 'notes'];
    ids.forEach(id => {
        const prop = id === 'charName' ? 'name' : id === 'charAC' ? 'armorClass' : id === 'charProf' ? 'proficiencyBonus' : id;
        document.getElementById(id).value = char[prop] || '';
    });

    const img = document.getElementById('photoImg');
    const placeholder = document.getElementById('photoPlaceholder');
    const box = document.getElementById('photoBox');
    if (char.photo) { img.src = char.photo; img.style.display = 'block'; placeholder.style.display = 'none'; }
    else { img.style.display = 'none'; placeholder.style.display = 'block'; }
    box.style.width = (char.photoWidth || 150) + 'px';
    box.style.height = (char.photoHeight || 150) + 'px';

    
    renderAttributes();
    renderSkills();
    updateHPDisplay();
    renderDeathSaves();
    renderGrimorio();
}

// ===== ATRIBUTOS =====
function renderAttributes() {
    const char = allCharacters[currentCharacterIndex];
    const container = document.getElementById('attributesContainer');
    container.innerHTML = '';
    Object.entries(char.attributes).forEach(([key, attr]) => {
        const mod = Math.floor((attr.value - 10) / 2);
        const modColor = mod >= 0 ? '#10b981' : '#ef4444';
        container.innerHTML += `
            <div class="ficha-attr-card-new">
                <div class="ficha-attr-name-top">${attr.emoji} ${attr.name}</div>
                <div class="ficha-attr-row">
                    <input type="number" value="${attr.value}" onchange="updateAttr('${key}', this.value)"
                        class="ficha-attr-value-input-large">
                    <div class="ficha-attr-modifier-small" style="color:${modColor}">${mod >= 0 ? '+' : ''}${mod}</div>
                </div>
            </div>
        `;
    });
}

function updateAttr(key, val) {
    allCharacters[currentCharacterIndex].attributes[key].value = parseInt(val) || 0;
    renderAttributes();
    saveAll();
}

// ===== PERÍCIAS =====
function renderSkills() {
    const char = allCharacters[currentCharacterIndex];
    const container = document.getElementById('skillsContainer');
    container.innerHTML = '';
    char.skills.forEach((s, i) => {
        container.innerHTML += `
            <div class="ficha-skill-row-new">
                <div class="ficha-skill-dot ${s.proficiency ? 'ficha-skill-dot-active' : ''}" onclick="toggleSkill(${i})"></div>
                <span class="ficha-skill-name" title="${s.name}">${s.name}</span>
                <input type="number" value="${s.modifier}" onchange="updateSkillMod(${i}, this.value)" class="ficha-skill-modifier">
            </div>
        `;
    });
}

function toggleSkill(i) {
    allCharacters[currentCharacterIndex].skills[i].proficiency = !allCharacters[currentCharacterIndex].skills[i].proficiency;
    renderSkills(); saveAll();
}

function updateSkillMod(i, v) {
    allCharacters[currentCharacterIndex].skills[i].modifier = parseInt(v) || 0;
    saveAll();
}

// ===== HP =====
function updateHPDisplay() {
    const char = allCharacters[currentCharacterIndex];
    const perc = Math.max(0, Math.min(100, (char.hitPoints / char.maxHitPoints) * 100));
    const bar = document.getElementById('hpBar');
    bar.style.width = perc + '%';
    bar.style.backgroundColor = perc > 50 ? '#10b981' : perc > 25 ? '#eab308' : '#ef4444';
    document.getElementById('hpDisplay').innerText = `${char.hitPoints} / ${char.maxHitPoints}`;

    const tempBar = document.getElementById('tempHPBar');
    const tempDisp = document.getElementById('tempHPDisplay');
    if (char.tempHP > 0) {
        tempBar.style.width = Math.min(100, (char.tempHP / char.maxHitPoints) * 100) + '%';
        tempDisp.style.display = 'inline';
        tempDisp.innerText = `(+${char.tempHP})`;
    } else {
        tempBar.style.width = '0%';
        tempDisp.style.display = 'none';
    }
    saveAll();
}

function modifyHP(v) {
    const char = allCharacters[currentCharacterIndex];
    if (v < 0) {
        let dmg = Math.abs(v);
        if (char.tempHP > 0) {
            if (char.tempHP >= dmg) { char.tempHP -= dmg; dmg = 0; }
            else { dmg -= char.tempHP; char.tempHP = 0; }
        }
        char.hitPoints = Math.max(0, char.hitPoints - dmg);
    } else {
        char.hitPoints = Math.min(char.maxHitPoints, char.hitPoints + v);
    }
    updateHPDisplay();
}

function applyHPAction(type) {
    const val = parseInt(document.getElementById('hpActionInput').value) || 0;
    const char = allCharacters[currentCharacterIndex];
    if (type === 'damage') modifyHP(-val);
    else if (type === 'heal') modifyHP(val);
    else if (type === 'temp') { char.tempHP = Math.max(char.tempHP, val); updateHPDisplay(); }
    document.getElementById('hpActionInput').value = '';
}

function toggleHPEdit() {
    const char = allCharacters[currentCharacterIndex];
    const panel = document.getElementById('hp-edit-panel');
    if (panel.style.display === 'none' || panel.style.display === '') {
        document.getElementById('hpCurEdit').value = char.hitPoints;
        document.getElementById('hpMaxEdit').value = char.maxHitPoints;
        panel.style.display = 'flex';
        document.getElementById('hpCurEdit').focus();
    } else {
        panel.style.display = 'none';
    }
}

function applyHPDirectEdit() {
    const char = allCharacters[currentCharacterIndex];
    const cur = parseInt(document.getElementById('hpCurEdit').value);
    const max = parseInt(document.getElementById('hpMaxEdit').value);
    if (!isNaN(cur)) char.hitPoints = Math.max(0, cur);
    if (!isNaN(max) && max > 0) char.maxHitPoints = max;
    document.getElementById('hp-edit-panel').style.display = 'none';
    updateHPDisplay();
}

// ===== TESTES DE MORTE =====
function toggleDeathSave(type, i) {
    allCharacters[currentCharacterIndex].deathSaves[type][i] = !allCharacters[currentCharacterIndex].deathSaves[type][i];
    renderDeathSaves(); saveAll();
}

function renderDeathSaves() {
    const char = allCharacters[currentCharacterIndex];
    const sucs = document.querySelectorAll('.death-dot-success');
    const fails = document.querySelectorAll('.death-dot-failure');
    char.deathSaves.success.forEach((v, i) => v ? sucs[i].classList.add('active') : sucs[i].classList.remove('active'));
    char.deathSaves.failure.forEach((v, i) => v ? fails[i].classList.add('active') : fails[i].classList.remove('active'));
}

// ===== GRIMÓRIO =====
function toggleEditMode() {
    isEditMode = !isEditMode;
    const btn = document.getElementById('editModeBtn');
    const addSectionBtn = document.getElementById('addSectionBtn');
    
    if (isEditMode) {
        btn.innerText = '👁️ Modo Visualização';
        btn.classList.add('destructive');
        addSectionBtn.style.display = 'block';
    } else {
        btn.innerText = '✏️ Modo Edição';
        btn.classList.remove('destructive');
        addSectionBtn.style.display = 'none';
    }
    renderGrimorio();
}

function renderGrimorio() {
    const char = allCharacters[currentCharacterIndex];
    const container = document.getElementById('sections-container');
    container.innerHTML = '';
    document.getElementById('grimorio-title').innerText = char.grimorio.title;

    char.grimorio.sections.forEach((sec, sIdx) => {
        const secEl = document.createElement('div');
        secEl.className = 'spell-section';
        secEl.innerHTML = `
            <div class="section-header">
                <div contenteditable="${isEditMode}" onblur="updateSecTitle(${sIdx}, this)" style="outline:none;">${sec.title}</div>
                <div>${sec.slots.map((sl, slIdx) => `<div class="slot-ball ball-${sl.color} ${sl.spent ? 'spent' : ''}" onclick="toggleSecSlot(${sIdx}, ${slIdx})"></div>`).join('')}</div>
                <div class="sec-controls" style="display:${isEditMode ? 'flex' : 'none'}; gap:5px; flex-wrap:wrap;">
                    <button class="btn-action" onclick="addSecSlot(${sIdx})">+ Slot</button>
                    <button class="btn-action btn-danger" onclick="remSecSlot(${sIdx})">− Slot</button>
                    <button class="btn-action" onclick="addCol(${sIdx})">+ Coluna</button>
                    <button class="btn-action btn-danger" onclick="remSec(${sIdx})">Excluir</button>
                </div>
            </div>
            <div class="spell-columns">
                ${sec.columns.map((col, cIdx) => `
                    <div class="spell-column">
                        <div contenteditable="${isEditMode}" onblur="updateColLabel(${sIdx}, ${cIdx}, this)"
                            style="text-align:center; font-size:12px; color:#64748b; margin-bottom:10px; outline:none;">${col.label}</div>
                        ${col.spells.map((sp, spIdx) => `
                            <div class="spell-item">
                                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                                    <div class="spell-name ${sp.class}">${sp.name}</div>
                                    <div style="flex-shrink:0;">${(sp.slots || []).map((sl, slIdx) => `<div class="slot-ball ball-${sl.color} ${sl.spent ? 'spent' : ''}" onclick="toggleSpSlot(${sIdx},${cIdx},${spIdx},${slIdx})"></div>`).join('')}</div>
                                </div>
                                <div style="font-size:13px; color:#94a3b8; margin:6px 0;">${sp.desc}</div>
                                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                                    ${sp.img ? `<button class="btn-action" onclick="toggleSpImg(this)">🖼️ Ver</button>` : ''}
                                    <button class="btn-action" style="display:${isEditMode ? 'inline-block' : 'none'}" onclick="openSpellModal(${sIdx},${cIdx},${spIdx})">✏️ Editar</button>
                                    <button class="btn-action btn-danger" style="display:${isEditMode ? 'inline-block' : 'none'}" onclick="remSp(${sIdx},${cIdx},${spIdx})">🗑️</button>
                                </div>
                                ${sp.img ? `<div class="img-preview"><img src="${sp.img}"></div>` : ''}
                            </div>
                        `).join('')}
                        <button class="btn-action" style="display:${isEditMode ? 'block' : 'none'}; width:100%; margin-top:10px;" onclick="openSpellModal(${sIdx}, ${cIdx})">+ Magia</button>
                    </div>
                `).join('')}
            </div>
        `;
        container.appendChild(secEl);
    });
}

function updateSecTitle(i, el) { allCharacters[currentCharacterIndex].grimorio.sections[i].title = el.innerText; saveAll(); }
function addSpellSection() { allCharacters[currentCharacterIndex].grimorio.sections.push({ title: "Nova Categoria", slots: [], columns: [{ label: "Coluna 1", spells: [] }] }); renderGrimorio(); saveAll(); }
function remSec(i) { if (confirm("Excluir seção?")) { allCharacters[currentCharacterIndex].grimorio.sections.splice(i, 1); renderGrimorio(); saveAll(); } }
function addSecSlot(i) { const sec = allCharacters[currentCharacterIndex].grimorio.sections[i]; const colors = ['red', 'yellow', 'blue', 'green']; sec.slots.push({ color: colors[sec.slots.length % 4], spent: false }); renderGrimorio(); saveAll(); }
function remSecSlot(i) { allCharacters[currentCharacterIndex].grimorio.sections[i].slots.pop(); renderGrimorio(); saveAll(); }
function toggleSecSlot(s, sl) { const slot = allCharacters[currentCharacterIndex].grimorio.sections[s].slots[sl]; slot.spent = !slot.spent; renderGrimorio(); saveAll(); }
function addCol(s) { allCharacters[currentCharacterIndex].grimorio.sections[s].columns.push({ label: "Nova Coluna", spells: [] }); renderGrimorio(); saveAll(); }
function updateColLabel(s, c, el) { allCharacters[currentCharacterIndex].grimorio.sections[s].columns[c].label = el.innerText; saveAll(); }
function toggleSpSlot(s, c, sp, sl) { const slot = allCharacters[currentCharacterIndex].grimorio.sections[s].columns[c].spells[sp].slots[sl]; slot.spent = !slot.spent; renderGrimorio(); saveAll(); }
function toggleSpImg(btn) { const prev = btn.parentElement.nextElementSibling; prev.classList.toggle('active'); btn.innerText = prev.classList.contains('active') ? '❌ Fechar' : '🖼️ Ver'; }
function remSp(s, c, sp) { if (confirm("Excluir magia?")) { allCharacters[currentCharacterIndex].grimorio.sections[s].columns[c].spells.splice(sp, 1); renderGrimorio(); saveAll(); } }

function resetAllSlots() {
    const char = allCharacters[currentCharacterIndex];
    char.grimorio.sections.forEach(sec => {
        sec.slots.forEach(s => s.spent = false);
        sec.columns.forEach(col => col.spells.forEach(sp => (sp.slots || []).forEach(s => s.spent = false)));
    });
    renderGrimorio(); saveAll();
}

// ===== MODAL MAGIA =====
function openSpellModal(s, c, sp = null) {
    document.getElementById('spellModal').style.display = 'flex';
    document.getElementById('spellModalTitle').innerText = sp !== null ? 'Editar Magia' : 'Adicionar Magia';
    document.getElementById('spellTarget').value = `${s},${c},${sp !== null ? sp : ''}`;
    if (sp !== null) {
        const spell = allCharacters[currentCharacterIndex].grimorio.sections[s].columns[c].spells[sp];
        document.getElementById('spellName').value = spell.name;
        document.getElementById('spellClass').value = spell.class;
        document.getElementById('spellDesc').value = spell.desc;
        document.getElementById('spellImgUrl').value = spell.img || '';
        tempSpellSlots = [...(spell.slots || [])];
    } else {
        document.getElementById('spellName').value = '';
        document.getElementById('spellClass').value = 'dano';
        document.getElementById('spellDesc').value = '';
        document.getElementById('spellImgUrl').value = '';
        tempSpellSlots = [];
    }
    renderSpellSlotsEditor();
}

function closeSpellModal() { document.getElementById('spellModal').style.display = 'none'; }

function addSlotToSpell() {
    const colors = ['red', 'yellow', 'blue', 'green'];
    tempSpellSlots.push({ color: colors[tempSpellSlots.length % 4], spent: false });
    renderSpellSlotsEditor();
}

function renderSpellSlotsEditor() {
    const container = document.getElementById('spellSlotsEditor');
    container.innerHTML = tempSpellSlots.map((s, i) =>
        `<div class="slot-ball ball-${s.color}" title="Clique para remover" onclick="tempSpellSlots.splice(${i},1); renderSpellSlotsEditor()" style="cursor:pointer;"></div>`
    ).join('');
}

async function saveSpell() {
    const [s, c, sp] = document.getElementById('spellTarget').value.split(',').map(v => v === '' ? null : parseInt(v));
    const imgFile = document.getElementById('spellImgFile').files[0];
    let imgData = document.getElementById('spellImgUrl').value;
    if (imgFile) {
        imgData = await new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.readAsDataURL(imgFile);
        });
    }

    const spellObj = {
        name: document.getElementById('spellName').value || "Nova Magia",
        class: document.getElementById('spellClass').value,
        desc: document.getElementById('spellDesc').value,
        img: imgData,
        slots: tempSpellSlots
    };

    const col = allCharacters[currentCharacterIndex].grimorio.sections[s].columns[c];
    if (sp !== null) col.spells[sp] = spellObj;
    else col.spells.push(spellObj);

    renderGrimorio(); saveAll(); closeSpellModal();
}

// ===== ABAS =====
function openTab(event, name) {
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
    document.getElementById(name).classList.add('active');
    event.currentTarget.classList.add('active');
}

// ===== FOTO =====
function uploadPhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        allCharacters[currentCharacterIndex].photo = ev.target.result;
        document.getElementById('photoImg').src = ev.target.result;
        document.getElementById('photoImg').style.display = 'block';
        document.getElementById('photoPlaceholder').style.display = 'none';
        saveAll();
    };
    reader.readAsDataURL(file);
}

// ===== PERSISTÊNCIA =====
function saveAll() { localStorage.setItem('dnd_manager_all', JSON.stringify(allCharacters)); }

function exportCurrentCharacter() {
    const char = allCharacters[currentCharacterIndex];
    const blob = new Blob([JSON.stringify(char, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${char.name || 'personagem'}.json`; a.click();
}

function deleteCurrentCharacter() {
    if (confirm("Excluir este personagem para sempre?")) {
        allCharacters.splice(currentCharacterIndex, 1);
        saveAll(); closeCharacter();
    }
}

function exportAllCharacters() {
    const blob = new Blob([JSON.stringify(allCharacters, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `backup_personagens_dnd.json`; a.click();
}

function importAllCharacters(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
        try {
            const data = JSON.parse(ev.target.result);
            if (Array.isArray(data)) {
                if (confirm("Isso substituirá seus personagens atuais. Continuar?")) {
                    allCharacters = data.map(migrateCharacter);
                    saveAll(); renderCharacterGrid();
                }
            } else {
                allCharacters.push(migrateCharacter(data));
                saveAll(); renderCharacterGrid();
            }
        } catch (err) { alert("Erro ao importar o arquivo! Verifique se o arquivo é um JSON válido."); }
    };
    reader.readAsText(file);
    e.target.value = ''; 
}

// ===== V9 MELHORIAS: CAMADAS, DUPLICAÇÃO E ROTAÇÃO =====
function wbUpdateDeleteButtonVisibility() {
    const deleteBtn = document.getElementById('wb-delete-item');
    if (deleteBtn) deleteBtn.style.display = wbSelectedElement ? 'block' : 'none';
}

function wbDuplicateElement() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const original = wbPages[wbCurrentPageIdx].elements[idx];
    const clone = JSON.parse(JSON.stringify(original));
    clone.x = (clone.x || 0) + 20;
    clone.y = (clone.y || 0) + 20;
    wbMaxZIndex++;
    clone.zIndex = wbMaxZIndex;
    wbPages[wbCurrentPageIdx].elements.push(clone);
    saveAll();
    loadWbPage(wbCurrentPageIdx);
}

function wbBringToFront() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    wbMaxZIndex++;
    data.zIndex = wbMaxZIndex;
    wbSelectedElement.style.zIndex = wbMaxZIndex;
    saveAll();
}

function wbSendToBack() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data.zIndex = -1000;
    wbSelectedElement.style.zIndex = -1000;
    wbPages[wbCurrentPageIdx].elements.forEach(el => {
        if (el.zIndex === undefined || el.zIndex >= 0) el.zIndex = (el.zIndex || 0) + 1;
    });
    wbMaxZIndex++;
    saveAll();
}

function wbemRotationChange(val) {
    document.getElementById('wbem-rotation-label').textContent = val + '°';
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data.rotation = parseInt(val);
    wbSelectedElement.style.transform = `rotate(${val}deg)`;
    saveAll();
}

function wbStartImageCrop() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    if (data.type !== 'image') return;
    wbShowToast('Funcionalidade de recorte em desenvolvimento');
}

// ===== MARCADORES DE MAPA =====
const WB_MARKERS = {
    'person': '👤', 'monster': '👹', 'house': '🏠', 'castle': '🏰',
    'danger': '⚠️', 'safe': '✅', 'question': '❓', 'exclamation': '❗',
    'treasure': '💎', 'fire': '🔥', 'ice': '❄️', 'poison': '☠️'
};

function wbShowMarkerMenu(e) {
    e.preventDefault();
    document.getElementById('wb-context-menu').style.display = 'none';
    const menu = document.createElement('div');
    menu.id = 'wb-marker-menu';
    menu.style.cssText = 'position:fixed; display:flex; flex-wrap:wrap; gap:8px; background:var(--card-bg); border:1px solid var(--border-color); border-radius:8px; padding:10px; z-index:2100; box-shadow:0 4px 12px rgba(0,0,0,0.5); max-width:300px;';
    
    Object.entries(WB_MARKERS).forEach(([key, emoji]) => {
        const btn = document.createElement('button');
        btn.textContent = emoji;
        btn.style.cssText = 'width:40px; height:40px; font-size:20px; padding:0; border:1px solid var(--border-color); background:var(--bg-color); cursor:pointer; border-radius:6px;';
        btn.onclick = () => { wbAddMarker(key, emoji); menu.remove(); };
        menu.appendChild(btn);
    });
    
    document.body.appendChild(menu);
    menu.style.left = e.pageX + 'px';
    menu.style.top = e.pageY + 'px';
    setTimeout(() => {
        document.addEventListener('click', function closeMarkerMenu() {
            if (menu.parentNode) menu.remove();
            document.removeEventListener('click', closeMarkerMenu);
        });
    }, 10);
}

function wbAddMarker(type, emoji) {
    const isDark = allCharacters[currentCharacterIndex].whiteboard.theme !== 'light';
    wbMaxZIndex++;
    const el = {
        type: 'marker', markerType: type, emoji: emoji,
        x: wbContextMenuX, y: wbContextMenuY, w: 40, h: 40,
        color: isDark ? '#58a6ff' : '#1e293b', fontSize: 24,
        zIndex: wbMaxZIndex
    };
    wbPages[wbCurrentPageIdx].elements.push(el);
    saveAll();
    renderWbElement(el, wbPages[wbCurrentPageIdx].elements.length - 1);
}

function wbRenderMarker(el, idx) {
    const container = document.getElementById('whiteboard-container');
    const div = document.createElement('div');
    div.className = 'wb-element wb-marker';
    div.style.left = el.x + 'px';
    div.style.top = el.y + 'px';
    div.style.width = el.w + 'px';
    div.style.height = el.h + 'px';
    div.style.zIndex = el.zIndex || 0;
    div.dataset.idx = idx;
    div.textContent = el.emoji;
    div.style.fontSize = el.fontSize + 'px';
    if (el.rotation) div.style.transform = `rotate(${el.rotation}deg)`;
    const mResizer = document.createElement('div');
    mResizer.className = 'resizer';
    mResizer.contentEditable = 'false';
    div.appendChild(mResizer);
    const mRotL = document.createElement('div');
    mRotL.className = 'wb-rotation-handle rot-left';
    mRotL.contentEditable = 'false';
    mRotL.innerHTML = '↺';
    mRotL.onclick = (e2) => { e2.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), -15); };
    div.appendChild(mRotL);
    const mRotR = document.createElement('div');
    mRotR.className = 'wb-rotation-handle rot-right';
    mRotR.contentEditable = 'false';
    mRotR.innerHTML = '↻';
    mRotR.onclick = (e2) => { e2.stopPropagation(); wbRotateElement(parseInt(div.dataset.idx), 15); };
    div.appendChild(mRotR);
    div.addEventListener('mousedown', wbOnElementMouseDown);
    div.addEventListener('contextmenu', (e) => { e.preventDefault(); showWbElementMenu(e, div); });
    container.appendChild(div);
}

// ===== CHECKLIST ESTILIZADO =====
function wbemAddChecklistStyled() {
    if (!wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    if (data.type !== 'text' && data.type !== 'note') return;
    
    if (!data.isHtml) {
        const escaped = (data.content || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
        data.content = escaped;
        data.isHtml = true;
    }
    
    data.content += '<div class="wb-checklist-styled"><input type="checkbox" class="wb-check-circle"><span contenteditable="true">Item</span></div>';
    saveAll();
    
    const container = document.getElementById('whiteboard-container');
    const oldEl = container.querySelector(`[data-idx="${idx}"]`);
    if (oldEl) {
        const newEl = buildWbTextElement(data, idx);
        container.replaceChild(newEl, oldEl);
        wbSelectedElement = newEl;
        newEl.classList.add('selected');
    }
}

const originalWbemAddChecklist = wbemAddChecklist;
wbemAddChecklist = wbemAddChecklistStyled;



function wbRotateElement(idx, deg) {
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    data.rotation = (data.rotation || 0) + deg;
    const el = document.querySelector(`[data-idx="${idx}"]`);
    if (el) el.style.transform = `rotate(${data.rotation}deg)`;
    saveAll();
}
// ===== RECORTE E REDIMENSIONAMENTO LIVRE =====
let wbIsCropping = false;
let wbCropSide = '';
let wbCropStartVal = 0;

function wbOnCropMouseDown(e) {
    e.stopPropagation();
    e.preventDefault();
    wbIsCropping = true;
    wbCropSide = e.target.dataset.side;
    wbSelectedElement = e.target.closest('.wb-element');
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    if (!data.crop) data.crop = { t:0, r:0, b:0, l:0 };
    
    wbPanStartX = e.clientX;
    wbPanStartY = e.clientY;
    wbCropStartVal = {...data.crop};
    
    document.addEventListener('mousemove', wbOnCropMouseMove);
    document.addEventListener('mouseup', wbOnCropMouseUp);
}

function wbOnCropMouseMove(e) {
    if (!wbIsCropping || !wbSelectedElement) return;
    const idx = parseInt(wbSelectedElement.dataset.idx);
    const data = wbPages[wbCurrentPageIdx].elements[idx];
    const dx = (e.clientX - wbPanStartX) / wbCameraZoom;
    const dy = (e.clientY - wbPanStartY) / wbCameraZoom;
    
    if (wbCropSide === 'n') { data.crop.t = Math.max(0, wbCropStartVal.t + dy); data.y += dy; data.h -= dy; }
    if (wbCropSide === 's') { data.crop.b = Math.max(0, wbCropStartVal.b - dy); data.h += dy; }
    if (wbCropSide === 'w') { data.crop.l = Math.max(0, wbCropStartVal.l + dx); data.x += dx; data.w -= dx; }
    if (wbCropSide === 'e') { data.crop.r = Math.max(0, wbCropStartVal.r - dx); data.w += dx; }
    
    wbSelectedElement.style.left = data.x + 'px';
    wbSelectedElement.style.top = data.y + 'px';
    wbSelectedElement.style.width = data.w + 'px';
    wbSelectedElement.style.height = data.h + 'px';
    
    const img = wbSelectedElement.querySelector('img');
    if (img) {
        img.style.top = `-${data.crop.t}px`;
        img.style.left = `-${data.crop.l}px`;
        img.style.width = `calc(100% + ${data.crop.l + data.crop.r}px)`;
        img.style.height = `calc(100% + ${data.crop.t + data.crop.b}px)`;
    }
}

function wbOnCropMouseUp() {
    wbIsCropping = false;
    document.removeEventListener('mousemove', wbOnCropMouseMove);
    document.removeEventListener('mouseup', wbOnCropMouseUp);
    saveAll();
}
// ===== SISTEMA DE CÂMERA (ZOOM/PAN) =====
function wbInitCamera() {
    const container = document.getElementById('whiteboard-container');
    const diarioEl = document.getElementById('diario');

    container.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const rect = diarioEl.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            const oldZoom = wbCameraZoom;
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            const newZoom = Math.max(0.1, Math.min(5, oldZoom + delta));
            wbCameraX = mouseX - (mouseX - wbCameraX) * (newZoom / oldZoom);
            wbCameraY = mouseY - (mouseY - wbCameraY) * (newZoom / oldZoom);
            wbCameraZoom = newZoom;
            wbApplyCameraTransform();
        } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            wbCameraY -= e.deltaY;
            wbApplyCameraTransform();
        } else if (e.shiftKey) {
            e.preventDefault();
            wbCameraX -= e.deltaY;
            wbApplyCameraTransform();
        }
    }, { passive: false });

    container.addEventListener('mousedown', (e) => {
        if (e.button === 1) {
            e.preventDefault();
            wbIsPanning = true;
            wbPanStartX = e.clientX; wbPanStartY = e.clientY;
            wbPanStartCamX = wbCameraX; wbPanStartCamY = wbCameraY;
            container.style.cursor = 'grabbing';
            return;
        }
        if (e.button === 0 && (wbSpaceDown || wbPanModeActive)) {
            e.preventDefault();
            wbIsPanning = true;
            wbPanStartX = e.clientX; wbPanStartY = e.clientY;
            wbPanStartCamX = wbCameraX; wbPanStartCamY = wbCameraY;
            container.style.cursor = 'grabbing';
            return;
        }
        if (e.button === 0 && e.ctrlKey && e.target === container) {
            wbIsPanning = true;
            wbPanStartX = e.clientX; wbPanStartY = e.clientY;
            wbPanStartCamX = wbCameraX; wbPanStartCamY = wbCameraY;
            container.style.cursor = 'grabbing';
        }
    });


    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && document.getElementById('diario').classList.contains('active')) {
            if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA' && !e.target.isContentEditable) {
                wbSpaceDown = true;
                container.style.cursor = 'grab';
                e.preventDefault();
            }
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            wbSpaceDown = false;
            if (!wbIsPanning) container.style.cursor = '';
        }
    });
}

document.addEventListener('mousemove', (e) => {
    if (wbIsPanning) {
        const dx = e.clientX - wbPanStartX;
        const dy = e.clientY - wbPanStartY;
        wbCameraX = wbPanStartCamX + dx;
        wbCameraY = wbPanStartCamY + dy;
        wbApplyCameraTransform();
    }
});

document.addEventListener('mouseup', (e) => {
    if (wbIsPanning) {
        wbIsPanning = false;
        const container = document.getElementById('whiteboard-container');
        if (wbPanModeActive) container.style.cursor = 'grab';
        else if (wbSpaceDown) container.style.cursor = 'grab';
        else container.style.cursor = '';
    }
});

function wbTogglePanMode() {
    wbPanModeActive = !wbPanModeActive;
    const btn = document.getElementById('wb-pan-btn');
    const container = document.getElementById('whiteboard-container');
    if (wbPanModeActive) {
        btn.style.background = 'var(--accent-color)';
        btn.style.color = 'var(--bg-color)';
        container.style.cursor = 'grab';
    } else {
        btn.style.background = 'var(--card-bg)';
        btn.style.color = 'var(--text-color)';
        container.style.cursor = '';
    }
}

function wbApplyCameraTransform() {
    const container = document.getElementById('whiteboard-container');
    container.style.transform = `translate(${wbCameraX}px, ${wbCameraY}px) scale(${wbCameraZoom})`;
    container.style.transformOrigin = '0 0';
    const label = document.getElementById('wb-zoom-label');
    if (label) label.textContent = Math.round(wbCameraZoom * 100) + '%';
}

function wbZoomIn() {
    const container = document.getElementById('whiteboard-container');
    const diarioEl = document.getElementById('diario');
    const rect = diarioEl.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const oldZoom = wbCameraZoom;
    const newZoom = Math.min(9, oldZoom + 0.2);
    wbCameraX = cx - (cx - wbCameraX) * (newZoom / oldZoom);
    wbCameraY = cy - (cy - wbCameraY) * (newZoom / oldZoom);
    wbCameraZoom = newZoom;
    wbApplyCameraTransform();
}

function wbZoomOut() {
    const container = document.getElementById('whiteboard-container');
    const diarioEl = document.getElementById('diario');
    const rect = diarioEl.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const oldZoom = wbCameraZoom;
    const newZoom = Math.max(0.1, oldZoom - 0.2);
    wbCameraX = cx - (cx - wbCameraX) * (newZoom / oldZoom);
    wbCameraY = cy - (cy - wbCameraY) * (newZoom / oldZoom);
    wbCameraZoom = newZoom;
    wbApplyCameraTransform();
}

function wbResetCamera() { wbCameraZoom = 1; wbCameraX = 0; wbCameraY = 0; wbApplyCameraTransform(); }

const originalInitWhiteboard = initWhiteboard;
initWhiteboard = function() {
    originalInitWhiteboard.call(this);
    wbInitCamera();
};