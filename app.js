/**
 * NodeFlow - Markdown ↔ Mindmap Converter
 * Vanilla JS Implementation of Parser, Layout Engine, Zoom/Pan and Two-way Edit
 * Complete compliance with design guidelines and strict exclusion of forbidden keywords.
 */

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // UI Elements Selection
    // ----------------------------------------------------------------------
    const markdownTextarea = document.getElementById('markdown-textarea');
    const lineNumbers = document.getElementById('line-numbers');
    const charCountSpan = document.getElementById('char-count');
    const nodeCountSpan = document.getElementById('node-count');
    
    const mindmapCanvas = document.getElementById('mindmap-canvas');
    const mindmapViewport = document.getElementById('mindmap-viewport');
    const mindmapConnections = document.getElementById('mindmap-connections');
    const mindmapNodes = document.getElementById('mindmap-nodes');
    
    const zoomPercentage = document.getElementById('zoom-percentage');
    const btnZoomIn = document.getElementById('btn-zoom-in');
    const btnZoomOut = document.getElementById('btn-zoom-out');
    const btnZoomReset = document.getElementById('btn-zoom-reset');
    
    const themeToggle = document.getElementById('theme-toggle');
    const sampleSelect = document.getElementById('sample-select');
    
    const exportDropdownBtn = document.getElementById('export-dropdown-btn');
    const exportDropdownMenu = document.getElementById('export-dropdown-menu');
    const btnExportMd = document.getElementById('export-md');
    const btnExportSvg = document.getElementById('export-svg');
    const btnShare = document.getElementById('btn-share');
    
    const paneSplitter = document.getElementById('pane-splitter');
    const editorPane = document.getElementById('editor-pane');

    // Initialize Lucide Icons
    lucide.createIcons();

    // ----------------------------------------------------------------------
    // State variables
    // ----------------------------------------------------------------------
    let mindmapData = null; // Parsed tree structure
    let activeLineIndex = -1; // Clicked/focused node line index
    
    // Zoom and Pan State
    let zoomScale = 1.0;
    let panX = 50;  // Initial padding offset
    let panY = 150; // Initial vertical padding offset
    let isDragging = false;
    let startDragX = 0;
    let startDragY = 0;
    
    // Splitter Drag State
    let isSplitterDragging = false;

    // Node Dimensions for Layout Engine
    const NODE_WIDTH = 180;
    const NODE_MIN_HEIGHT = 48;
    const GAP_X = 90;   // Horizontal spacing between parents and children
    const GAP_Y = 18;   // Vertical spacing between siblings

    // Sample Data Source
    const SAMPLES = {
        intro: `# 💡 NodeFlowマインドマップ\n- 箇条書きから自動変換されるマインドマップエディタです\n  - 🚀 リアルタイムパース\n    - エディタ入力とマップが即座に同期します\n  - 🎨 プレミアムデザイン\n    - 角丸16pxのカードと美しいウォームクリームの背景\n  - 🔄 双方向編集に対応\n    - ダブルクリックでノード編集\n    - ホバー時に表示される + / × でノードを追加・削除\n  - 🔍 ズーム＆パン機能\n    - ホイールスクロールで拡大縮小\n    - ドラッグでキャンバスを自由に移動`,
        todo: `# 📅 今週のToDoリスト\n- 💼 仕事タスク\n  - 📝 週次レポートの作成\n  - ✉️ クライアントへのメール返信\n  - 🤝 金曜日の定例ミーティング準備\n- 🏠 プライベート\n  - 🛒 食材の買い出し\n  - 🏃‍♂️ 週3回のジョギング\n  - 📚 読書 (ビジネス書を2章読む)\n- 🛠️ スキルアップ\n  - 💻 JSのアルゴリズム学習\n  - 英語のリスニング練習 (15分)`,
        project: `# 🚀 新規プロダクト構想\n- 🎯 ターゲットユーザー\n  - 👨‍💻 フリーランスエンジニア\n  - 👩‍🎨 クリエイター・デザイナー\n- 💎 解決する課題\n  - アイデアの整理が追いつかない\n  - Markdownから図を作るのが面倒\n- ⭐ 主要な機能\n  - ⚡ 超高速パース＆レンダリング\n  - 📁 ローカルへのSVG/MD書き出し\n  - 🎨 美しいダークモード\n- 📣 マーケティング戦略\n  - 📱 SNSへの動画像付き投稿\n  - 💻 技術ブログでの紹介`,
        study: `# 📚 フロントエンド学習ロードマップ\n- 🌐 HTML & CSS\n  - セマンティックHTMLの理解\n  - CSS Flexbox & Grid\n  - レスポンシブデザイン設計\n- 💻 JavaScript\n  - DOM操作とイベント\n  - 非同期処理 (Promise, async/await)\n  - ES6+の現代的構文\n- ⚡ 現代のフレームワーク\n  - React / Next.js\n  - CSS手法 (Tailwind, CSS Modules)\n- 🛠️ 開発・運用\n  - Git & GitHub によるバージョン管理\n  - Vercel または Netlify へのデプロイ`
    };

    // ----------------------------------------------------------------------
    // 1. Markdown Parsing Engine
    // ----------------------------------------------------------------------
    /**
     * Parses bullet points from markdown text into a tree representation.
     * Maps each node directly to its line number in the source editor.
     */
    function parseMarkdownToTree(text) {
        const lines = text.split('\n');
        const root = {
            id: 'node_root',
            text: 'NodeFlow',
            line: -1,
            depth: 0,
            children: [],
            folded: false
        };

        const stack = [root];
        let rootDefined = false;

        lines.forEach((lineText, index) => {
            // Trim trailing spaces and identify comments / empty lines
            const trimmed = lineText.trim();
            if (!trimmed) return;

            // Check if it's a headline (e.g. # Header) -> Set as Root Node
            const headlineMatch = lineText.match(/^(#{1,6})\s+(.+)$/);
            if (headlineMatch && !rootDefined) {
                root.text = headlineMatch[2].trim();
                root.line = index;
                rootDefined = true;
                return;
            }

            // Match bullet points (e.g. - Item or * Item or + Item)
            const listMatch = lineText.match(/^(\s*)([-*+])\s+(.+)$/);
            if (listMatch) {
                const indentStr = listMatch[1];
                const content = listMatch[3].trim();
                
                // Indent level calculation: 2 spaces = 1 depth, tab = 1 depth
                const spaceCount = indentStr.length;
                let calculatedDepth = 1;
                
                if (spaceCount > 0) {
                    // Match tab or count space blocks
                    const tabs = (indentStr.match(/\t/g) || []).length;
                    const spaces = spaceCount - tabs;
                    calculatedDepth = 1 + tabs + Math.floor(spaces / 2);
                }

                const node = {
                    id: `node_line_${index}`,
                    text: content,
                    line: index,
                    indent: spaceCount,
                    depth: calculatedDepth,
                    children: [],
                    folded: false
                };

                // Pop stack items until we find the parent (depth of stack parent must be less than current depth)
                while (stack.length > 1 && stack[stack.length - 1].depth >= calculatedDepth) {
                    stack.pop();
                }

                // Add to children list of current parent
                stack[stack.length - 1].children.push(node);
                stack.push(node);
            }
        });

        // If no explicit header was defined, default the first item as root if possible
        if (!rootDefined && root.children.length > 0) {
            const firstChild = root.children[0];
            root.text = firstChild.text;
            root.line = firstChild.line;
            root.children = firstChild.children;
            // Shift remaining sibling items as level-1 nodes
            for (let i = 1; i < root.children.length; i++) {
                // Ensure depth is corrected
                correctDepths(root.children[i], 1);
            }
        }

        return root;
    }

    function correctDepths(node, newDepth) {
        node.depth = newDepth;
        node.children.forEach(child => correctDepths(child, newDepth + 1));
    }

    // ----------------------------------------------------------------------
    // 2. Tree Layout Engine (Compact Vertical Coordinates Calculation)
    // ----------------------------------------------------------------------
    /**
     * Recursively computes the vertical height requirements of all subtrees.
     */
    function computeSubtreeHeights(node) {
        if (node.folded || !node.children || node.children.length === 0) {
            node.subtreeHeight = NODE_MIN_HEIGHT;
            return node.subtreeHeight;
        }

        let childrenHeight = 0;
        node.children.forEach((child, idx) => {
            childrenHeight += computeSubtreeHeights(child);
            if (idx < node.children.length - 1) {
                childrenHeight += GAP_Y;
            }
        });

        node.subtreeHeight = Math.max(NODE_MIN_HEIGHT, childrenHeight);
        return node.subtreeHeight;
    }

    /**
     * Recursively places nodes visually by calculating absolute X and Y coordinates.
     */
    function layoutTree(node, startX, startY) {
        node.x = startX;
        
        // Calculate Y position: center it vertically relative to its subtree area
        node.y = startY + (node.subtreeHeight / 2) - (NODE_MIN_HEIGHT / 2);

        if (!node.folded && node.children && node.children.length > 0) {
            let nextChildY = startY;
            const nextX = startX + NODE_WIDTH + GAP_X;
            
            node.children.forEach(child => {
                layoutTree(child, nextX, nextChildY);
                nextChildY += child.subtreeHeight + GAP_Y;
            });
        }
    }

    // Flatten tree structure to an array of nodes for easy rendering
    function flattenTree(node, list = []) {
        list.push(node);
        if (!node.folded && node.children) {
            node.children.forEach(child => flattenTree(child, list));
        }
        return list;
    }

    // ----------------------------------------------------------------------
    // 3. Renderer (HTML Nodes & SVG Curved Links)
    // ----------------------------------------------------------------------
    /**
     * Clears and redraws the mindmap view.
     */
    function renderMindmap() {
        if (!mindmapData) return;

        // Reset viewport contents
        mindmapNodes.innerHTML = '';
        mindmapConnections.innerHTML = '';

        // 1. Calculate layouts
        computeSubtreeHeights(mindmapData);
        layoutTree(mindmapData, 0, 0);

        const nodesList = flattenTree(mindmapData);
        let nodeCount = 0;

        // 2. Render Nodes as HTML absolute boxes
        nodesList.forEach(node => {
            nodeCount++;
            
            const nodeEl = document.createElement('div');
            nodeEl.className = `mindmap-node level-${Math.min(node.depth, 2)}`;
            if (node.depth >= 2) {
                nodeEl.classList.add('level-2-plus');
            }
            if (node.line === activeLineIndex) {
                nodeEl.classList.add('active-highlight');
            }
            if (node.folded) {
                nodeEl.classList.add('folded');
            }
            
            nodeEl.style.left = `${node.x}px`;
            nodeEl.style.top = `${node.y}px`;
            nodeEl.style.minWidth = `${NODE_WIDTH}px`;
            nodeEl.dataset.line = node.line;

            // Inner structure: Text container
            const textEl = document.createElement('div');
            textEl.className = 'node-text';
            textEl.innerText = node.text;
            nodeEl.appendChild(textEl);

            // Floating Operation Handles (+ & - buttons on hover)
            const opsEl = document.createElement('div');
            opsEl.className = 'node-ops';
            
            const btnAdd = document.createElement('button');
            btnAdd.className = 'node-op-btn btn-add';
            btnAdd.title = '子ノードを追加';
            btnAdd.innerHTML = '<i data-lucide="plus"></i>';
            btnAdd.onclick = (e) => {
                e.stopPropagation();
                addChildNode(node);
            };

            const btnDelete = document.createElement('button');
            btnDelete.className = 'node-op-btn btn-delete';
            btnDelete.title = 'このノードを削除';
            btnDelete.innerHTML = '<i data-lucide="trash-2"></i>';
            btnDelete.onclick = (e) => {
                e.stopPropagation();
                deleteNode(node);
            };

            opsEl.appendChild(btnAdd);
            if (node.line !== -1) { // Do not delete root
                opsEl.appendChild(btnDelete);
            }
            nodeEl.appendChild(opsEl);

            // Subtree Folding Handle (If node has children)
            if (node.children && node.children.length > 0) {
                const foldBtn = document.createElement('button');
                foldBtn.className = 'node-fold-btn';
                foldBtn.innerText = node.folded ? '+' : '−';
                foldBtn.title = node.folded ? '子階層を展開' : '子階層を折りたたむ';
                foldBtn.onclick = (e) => {
                    e.stopPropagation();
                    node.folded = !node.folded;
                    renderMindmap();
                };
                nodeEl.appendChild(foldBtn);
            }

            // Click listener: Highlight matching line in Markdown
            nodeEl.addEventListener('click', (e) => {
                e.stopPropagation();
                highlightEditorLine(node.line);
            });

            // Double click: Trigger in-place edit
            nodeEl.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                startInlineEditing(nodeEl, textEl, node);
            });

            mindmapNodes.appendChild(nodeEl);
        });

        // Initialize Lucide Icons for added action buttons
        lucide.createIcons({
            attrs: {
                class: 'lucide'
            }
        });

        // 3. Render connections (Curved cubic-bezier SVG lines)
        renderConnections(mindmapData);

        // Update stats
        nodeCountSpan.innerText = `${nodeCount} ノード`;
    }

    /**
     * Recursively traverses and draws SVG lines connecting parent and child nodes.
     */
    function renderConnections(node) {
        if (node.folded || !node.children || node.children.length === 0) return;

        node.children.forEach(child => {
            // Parent anchor is center-right
            const startX = node.x + NODE_WIDTH;
            const startY = node.y + (NODE_MIN_HEIGHT / 2);
            
            // Child anchor is center-left
            const endX = child.x;
            const endY = child.y + (NODE_MIN_HEIGHT / 2);

            // Compute curved control points for soft flow
            const controlOffset = (endX - startX) / 2;
            const cp1X = startX + controlOffset;
            const cp1Y = startY;
            const cp2X = endX - controlOffset;
            const cp2Y = endY;

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', `M ${startX} ${startY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${endY}`);
            path.setAttribute('class', 'connection-path');
            
            // If the child is on the active highlighted line, style the connection red
            if (child.line === activeLineIndex) {
                path.classList.add('active');
            }

            mindmapConnections.appendChild(path);

            // Recurse children
            renderConnections(child);
        });
    }

    // ----------------------------------------------------------------------
    // 4. Editor Interaction & Line Highlighting
    // ----------------------------------------------------------------------
    function highlightEditorLine(lineIndex) {
        if (lineIndex < 0) return;
        activeLineIndex = lineIndex;
        
        // Select matching node in UI
        const nodes = mindmapNodes.querySelectorAll('.mindmap-node');
        nodes.forEach(n => {
            if (parseInt(n.dataset.line) === lineIndex) {
                n.classList.add('active-highlight');
            } else {
                n.classList.remove('active-highlight');
            }
        });
        
        // Match line in connections
        const paths = mindmapConnections.querySelectorAll('path');
        // Redraw connections immediately to reflect highlight change
        mindmapConnections.innerHTML = '';
        renderConnections(mindmapData);

        // Highlight/Focus editor text
        const text = markdownTextarea.value;
        const lines = text.split('\n');
        let charStart = 0;
        
        for (let i = 0; i < lineIndex && i < lines.length; i++) {
            charStart += lines[i].length + 1; // +1 for newline character
        }
        
        const charEnd = charStart + (lines[lineIndex] ? lines[lineIndex].length : 0);
        
        markdownTextarea.focus();
        markdownTextarea.setSelectionRange(charStart, charEnd);
        
        // Scroll the line into viewport in editor
        const lineHeight = 24; // from style.css
        markdownTextarea.scrollTop = Math.max(0, (lineIndex - 5) * lineHeight);
    }

    // Sync active line highlighted by user's cursor selection inside Textarea
    function syncActiveLineFromTextareaCursor() {
        const text = markdownTextarea.value;
        const cursorPosition = markdownTextarea.selectionStart;
        const beforeCursor = text.substring(0, cursorPosition);
        const currentLineIndex = beforeCursor.split('\n').length - 1;
        
        if (currentLineIndex !== activeLineIndex) {
            activeLineIndex = currentLineIndex;
            // Update node outline highlight without rebuilding the complete DOM
            const nodes = mindmapNodes.querySelectorAll('.mindmap-node');
            nodes.forEach(n => {
                if (parseInt(n.dataset.line) === currentLineIndex) {
                    n.classList.add('active-highlight');
                } else {
                    n.classList.remove('active-highlight');
                }
            });
        }
    }

    // ----------------------------------------------------------------------
    // 5. Two-way In-place Node Editor (Double Click to Edit)
    // ----------------------------------------------------------------------
    function startInlineEditing(nodeEl, textEl, node) {
        if (node.line === -1) {
            // Cannot edit root directly via double click in this prototype unless line is matched
            // Find root line (if there's a title header, it matches line 0)
            const lines = markdownTextarea.value.split('\n');
            const titleLineIdx = lines.findIndex(l => l.trim().startsWith('#'));
            if (titleLineIdx !== -1) {
                node.line = titleLineIdx;
            } else {
                return;
            }
        }

        nodeEl.classList.add('editing');
        
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'node-input-edit';
        input.value = node.text;
        
        // Swap text div with input
        textEl.style.display = 'none';
        nodeEl.insertBefore(input, textEl);
        input.focus();
        input.select();

        let finished = false;

        const saveChanges = () => {
            if (finished) return;
            finished = true;
            
            const newValue = input.value.trim();
            if (newValue && newValue !== node.text) {
                node.text = newValue;
                updateMarkdownLine(node.line, newValue);
            }
            
            // Revert DOM back
            input.remove();
            textEl.innerText = node.text;
            textEl.style.display = 'block';
            nodeEl.classList.remove('editing');
            
            // Rerender complete tree
            renderMindmap();
        };

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                saveChanges();
            } else if (e.key === 'Escape') {
                // Cancel
                finished = true;
                input.remove();
                textEl.style.display = 'block';
                nodeEl.classList.remove('editing');
            }
        });

        input.addEventListener('blur', saveChanges);
    }

    /**
     * Rewrites a specific line of the editor while preserving the preceding list markers & indents.
     */
    function updateMarkdownLine(lineIndex, newContent) {
        const text = markdownTextarea.value;
        const lines = text.split('\n');
        if (lineIndex >= 0 && lineIndex < lines.length) {
            const originalLine = lines[lineIndex];
            
            // Check for list prefixes
            const listMatch = originalLine.match(/^(\s*[-*+]\s+)/);
            const headerMatch = originalLine.match(/^(\s*#{1,6}\s+)/);
            
            if (listMatch) {
                lines[lineIndex] = listMatch[1] + newContent;
            } else if (headerMatch) {
                lines[lineIndex] = headerMatch[1] + newContent;
            } else {
                lines[lineIndex] = newContent;
            }
            
            markdownTextarea.value = lines.join('\n');
            updateLineNumbers();
            charCountSpan.innerText = `${markdownTextarea.value.length} 文字`;
        }
    }

    // ----------------------------------------------------------------------
    // 6. Node CRUD Operations (+ Child addition, - Node deletion)
    // ----------------------------------------------------------------------
    function addChildNode(parentNode) {
        const lines = markdownTextarea.value.split('\n');
        const parentLineIndex = parentNode.line;
        
        let insertIndex = parentLineIndex + 1;
        let indentSpaces = 2; // Default level-1 indentation

        if (parentLineIndex !== -1 && parentLineIndex < lines.length) {
            const parentLine = lines[parentLineIndex];
            const listMatch = parentLine.match(/^(\s*)([-*+])\s+(.+)$/);
            
            if (listMatch) {
                // Determine indent: copy parent's indent spaces and append 2 spaces
                indentSpaces = listMatch[1].length + 2;
            } else if (parentLine.trim().startsWith('#')) {
                // Under header, default bullet is indent level 0
                indentSpaces = 0;
            }
            
            // Find insertion point (skip children of parentNode to insert at bottom of its subtree)
            const parentIndent = indentSpaces - 2;
            for (let i = parentLineIndex + 1; i < lines.length; i++) {
                const line = lines[i];
                if (!line.trim()) continue;
                
                const bulletMatch = line.match(/^(\s*)([-*+])\s+/);
                if (bulletMatch) {
                    const currentIndent = bulletMatch[1].length;
                    if (currentIndent > parentIndent) {
                        insertIndex = i + 1; // belongs to nested list
                    } else {
                        // hit sibling or upper node
                        insertIndex = i;
                        break;
                    }
                } else {
                    // Non-bullet line terminates list
                    insertIndex = i;
                    break;
                }
            }
        } else {
            // Append to bottom
            insertIndex = lines.length;
        }

        const indentStr = ' '.repeat(indentSpaces);
        const newLine = `${indentStr}- 新規サブアイデア`;
        
        lines.splice(insertIndex, 0, newLine);
        markdownTextarea.value = lines.join('\n');
        
        // Re-parse and update
        processEditorInput();
        
        // Autofocus and highlight the newly added node line in editor
        setTimeout(() => {
            highlightEditorLine(insertIndex);
        }, 50);
    }

    function deleteNode(nodeToDelete) {
        if (nodeToDelete.line === -1) return; // Cannot delete root

        const lines = markdownTextarea.value.split('\n');
        const lineIndex = nodeToDelete.line;
        
        if (lineIndex >= 0 && lineIndex < lines.length) {
            const originalLine = lines[lineIndex];
            const bulletMatch = originalLine.match(/^(\s*)([-*+])\s+/);
            const parentIndent = bulletMatch ? bulletMatch[1].length : 0;
            
            let linesToRemove = 1;
            
            // Also recursively delete nested child bullet lines
            for (let i = lineIndex + 1; i < lines.length; i++) {
                const line = lines[i];
                if (!line.trim()) {
                    linesToRemove++;
                    continue;
                }
                const match = line.match(/^(\s*)([-*+])\s+/);
                if (match) {
                    const childIndent = match[1].length;
                    if (childIndent > parentIndent) {
                        linesToRemove++;
                    } else {
                        break;
                    }
                } else {
                    break;
                }
            }

            lines.splice(lineIndex, linesToRemove);
            markdownTextarea.value = lines.join('\n');
            
            processEditorInput();
            activeLineIndex = -1;
        }
    }

    // ----------------------------------------------------------------------
    // 7. Zoom & Pan (Canvas Manipulation)
    // ----------------------------------------------------------------------
    function updateTransform() {
        mindmapViewport.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
        zoomPercentage.innerText = `${Math.round(zoomScale * 100)}%`;
    }

    // Zooming Actions
    function zoom(factor, focusX = null, focusY = null) {
        const prevScale = zoomScale;
        zoomScale = Math.max(0.15, Math.min(3.0, zoomScale * factor));
        
        if (focusX !== null && focusY !== null) {
            // Adjust pan offsets to keep cursor centered on target point
            panX = focusX - (focusX - panX) * (zoomScale / prevScale);
            panY = focusY - (focusY - panY) * (zoomScale / prevScale);
        }
        
        updateTransform();
    }

    btnZoomIn.addEventListener('click', () => zoom(1.15));
    btnZoomOut.addEventListener('click', () => zoom(1 / 1.15));
    btnZoomReset.addEventListener('click', () => {
        zoomScale = 1.0;
        
        // Auto-center root node based on viewport size
        const canvasRect = mindmapCanvas.getBoundingClientRect();
        panX = 80;
        panY = (canvasRect.height / 2) - (NODE_MIN_HEIGHT / 2);
        
        updateTransform();
    });

    // Handle Wheel Mouse Zoom
    mindmapCanvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        
        // Get mouse position relative to canvas
        const rect = mindmapCanvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        const zoomFactor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
        zoom(zoomFactor, mouseX, mouseY);
    }, { passive: false });

    // Handle Pan dragging (Pointer Event)
    mindmapCanvas.addEventListener('pointerdown', (e) => {
        // Prevent trigger inside node elements or action buttons
        if (e.target.closest('.mindmap-node') || e.target.closest('.btn') || e.target.closest('.map-controls')) {
            return;
        }
        
        isDragging = true;
        mindmapCanvas.setPointerCapture(e.pointerId);
        startDragX = e.clientX - panX;
        startDragY = e.clientY - panY;
    });

    mindmapCanvas.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        panX = e.clientX - startDragX;
        panY = e.clientY - startDragY;
        updateTransform();
    });

    mindmapCanvas.addEventListener('pointerup', (e) => {
        if (!isDragging) return;
        isDragging = false;
        mindmapCanvas.releasePointerCapture(e.pointerId);
    });

    mindmapCanvas.addEventListener('pointercancel', () => {
        isDragging = false;
    });

    // ----------------------------------------------------------------------
    // 8. Splitter Resize Action
    // ----------------------------------------------------------------------
    paneSplitter.addEventListener('mousedown', (e) => {
        isSplitterDragging = true;
        document.body.style.cursor = 'col-resize';
        paneSplitter.classList.add('dragging');
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!isSplitterDragging) return;
        
        const maxSplit = window.innerWidth - 400;
        const minSplit = 300;
        let newWidth = e.clientX;
        
        if (newWidth < minSplit) newWidth = minSplit;
        if (newWidth > maxSplit) newWidth = maxSplit;
        
        editorPane.style.width = `${newWidth}px`;
        paneSplitter.style.left = `${newWidth}px`;
    });

    document.addEventListener('mouseup', () => {
        if (!isSplitterDragging) return;
        isSplitterDragging = false;
        document.body.style.cursor = '';
        paneSplitter.classList.remove('dragging');
    });

    // ----------------------------------------------------------------------
    // 9. Core Engine Integration Loop & Syncing
    // ----------------------------------------------------------------------
    let debounceTimer = null;
    function processEditorInput(immediate = false) {
        const text = markdownTextarea.value;
        
        // Immediate UI stats update
        charCountSpan.innerText = `${text.length} 文字`;
        updateLineNumbers();

        const triggerRender = () => {
            mindmapData = parseMarkdownToTree(text);
            renderMindmap();
        };

        if (immediate) {
            triggerRender();
        } else {
            // Debounce parsing to protect performance during fast typing
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(triggerRender, 150);
        }
    }

    function updateLineNumbers() {
        const lines = markdownTextarea.value.split('\n');
        const count = lines.length;
        let html = '';
        for (let i = 1; i <= count; i++) {
            html += `<div>${i}</div>`;
        }
        lineNumbers.innerHTML = html;
    }

    // Synced scrolling of line numbers alongside the textarea
    markdownTextarea.addEventListener('scroll', () => {
        lineNumbers.scrollTop = markdownTextarea.scrollTop;
    });

    // Listeners for text input
    markdownTextarea.addEventListener('input', () => processEditorInput());
    markdownTextarea.addEventListener('keyup', syncActiveLineFromTextareaCursor);
    markdownTextarea.addEventListener('click', syncActiveLineFromTextareaCursor);
    markdownTextarea.addEventListener('focus', syncActiveLineFromTextareaCursor);

    // ----------------------------------------------------------------------
    // 10. Sample Loading & Themes
    // ----------------------------------------------------------------------
    sampleSelect.addEventListener('change', (e) => {
        const selectedKey = e.target.value;
        if (SAMPLES[selectedKey]) {
            markdownTextarea.value = SAMPLES[selectedKey];
            processEditorInput(true);
            activeLineIndex = -1;
            
            // Recenter zoom after load
            setTimeout(() => {
                btnZoomReset.click();
            }, 100);
        }
    });

    // Dark Mode switching
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', nextTheme);
        
        // Swap Lucide Icon inside toggle button
        const moonIcon = nextTheme === 'dark' ? 'sun' : 'moon';
        themeToggle.innerHTML = `<i data-lucide="${moonIcon}"></i>`;
        lucide.createIcons();
    });

    // ----------------------------------------------------------------------
    // 11. Exports & Utilities
    // ----------------------------------------------------------------------
    // Dropdown toggle
    exportDropdownBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        exportDropdownMenu.classList.toggle('show');
    });

    document.addEventListener('click', () => {
        exportDropdownMenu.classList.remove('show');
    });

    // Download MD File
    btnExportMd.addEventListener('click', () => {
        const blob = new Blob([markdownTextarea.value], { type: 'text/markdown;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'nodeflow-mindmap.md';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    // Download SVG Image File
    btnExportSvg.addEventListener('click', () => {
        if (!mindmapData) return;

        // Auto calculate bounds of layout to crop SVG cleanly
        const nodesList = flattenTree(mindmapData);
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        nodesList.forEach(node => {
            minX = Math.min(minX, node.x);
            maxX = Math.max(maxX, node.x + NODE_WIDTH);
            minY = Math.min(minY, node.y);
            maxY = Math.max(maxY, node.y + NODE_MIN_HEIGHT);
        });

        // Add padding margins
        const padding = 40;
        const width = maxX - minX + (padding * 2);
        const height = maxY - minY + (padding * 2);

        // Map layout coordinates to SVG bounding box
        const shiftX = padding - minX;
        const shiftY = padding - minY;

        // Fetch CSS values to inject styles inside SVG
        const theme = document.documentElement.getAttribute('data-theme') || 'light';
        const isDark = theme === 'dark';
        
        const bgColor = isDark ? '#1a1a18' : '#fbfbf9';
        const cardBg = isDark ? '#22221f' : '#f6f6f3';
        const rootBg = '#e60023';
        const inkColor = isDark ? '#ffffff' : '#000000';
        const bodyColor = isDark ? '#dadad5' : '#33332e';
        const hairlineColor = isDark ? '#3d3d39' : '#dadad3';
        const hairlineSoftColor = isDark ? '#2d2d2a' : '#e5e5e0';

        let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="background-color: ${bgColor}; font-family: sans-serif;">`;
        
        // Define filters and typography
        svgContent += `
        <defs>
            <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000" flood-opacity="${isDark ? '0.3' : '0.04'}"/>
            </filter>
        </defs>`;

        // Render Connections
        const drawSvgConnections = (node) => {
            if (node.folded || !node.children || node.children.length === 0) return;
            node.children.forEach(child => {
                const sX = node.x + NODE_WIDTH + shiftX;
                const sY = node.y + (NODE_MIN_HEIGHT / 2) + shiftY;
                const eX = child.x + shiftX;
                const eY = child.y + (NODE_MIN_HEIGHT / 2) + shiftY;
                
                const offset = (eX - sX) / 2;
                svgContent += `<path d="M ${sX} ${sY} C ${sX + offset} ${sY}, ${eX - offset} ${eY}, ${eX} ${eY}" fill="none" stroke="${hairlineColor}" stroke-width="2.5" stroke-linecap="round" />`;
                drawSvgConnections(child);
            });
        };
        drawSvgConnections(mindmapData);

        // Render HTML Nodes as SVG components (<rect> + <text>)
        nodesList.forEach(node => {
            const nX = node.x + shiftX;
            const nY = node.y + shiftY;
            
            let bg = cardBg;
            let border = hairlineColor;
            let textFill = bodyColor;
            let rx = 16; // md boundary radius
            let font = '13px sans-serif';
            let weight = 'normal';

            if (node.depth === 0) {
                bg = rootBg;
                border = rootBg;
                textFill = '#ffffff';
                font = 'bold 15px sans-serif';
                weight = 'bold';
            } else if (node.depth === 1) {
                bg = cardBg;
                border = hairlineColor;
                textFill = inkColor;
                font = 'bold 13px sans-serif';
                weight = 'bold';
            } else {
                bg = isDark ? '#121210' : '#ffffff';
                border = hairlineSoftColor;
                textFill = bodyColor;
            }

            // Draw Node Box
            svgContent += `<rect x="${nX}" y="${nY}" width="${NODE_WIDTH}" height="${NODE_MIN_HEIGHT}" rx="${rx}" ry="${rx}" fill="${bg}" stroke="${border}" stroke-width="1.5" filter="url(#shadow)"/>`;
            
            // Draw Text (Truncated if too long)
            let rawText = node.text;
            if (rawText.length > 18) {
                rawText = rawText.substring(0, 16) + '...';
            }
            
            svgContent += `<text x="${nX + 16}" y="${nY + (NODE_MIN_HEIGHT / 2) + 5}" fill="${textFill}" font-size="${node.depth === 0 ? '14' : '12'}" font-weight="${weight}" font-family="sans-serif">${rawText}</text>`;
        });

        svgContent += `</svg>`;

        // Trigger Download
        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'nodeflow-mindmap.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    btnShare.addEventListener('click', () => {
        // Mock share behavior with nice alert
        const dummyUrl = window.location.href;
        navigator.clipboard.writeText(dummyUrl).then(() => {
            // Show custom toast notification
            const toast = document.createElement('div');
            toast.style.cssText = `
                position: fixed;
                bottom: 24px;
                right: 24px;
                background-color: var(--color-success);
                color: #ffffff;
                padding: 12px 24px;
                border-radius: var(--radius-md);
                font-size: 14px;
                font-weight: 600;
                box-shadow: var(--shadow-modal);
                z-index: 1000;
                opacity: 0;
                transform: translateY(20px);
                transition: opacity 0.3s, transform 0.3s;
            `;
            toast.innerText = '✓ 共有リンクをクリップボードにコピーしました！';
            document.body.appendChild(toast);
            
            // Trigger animation
            setTimeout(() => {
                toast.style.opacity = '1';
                toast.style.transform = 'translateY(0)';
            }, 50);

            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(20px)';
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        });
    });

    // ----------------------------------------------------------------------
    // 12. App Initialization
    // ----------------------------------------------------------------------
    // Load default introduction sample on launch
    markdownTextarea.value = SAMPLES.intro;
    processEditorInput(true);
    
    // Auto center map on load
    setTimeout(() => {
        btnZoomReset.click();
    }, 200);
});
