import './research.css'

const diagram = './media/research/pipeline.webp'
const abstract = [
  'Controllable video generation benefits from real footage paired with frame-aligned renders of an editable scene, yet building such pairs from in-the-wild video is either costly or inaccurate. We present LIVES, a framework that lifts monocular multi-shot video into editable 4D scene proxies, Blender scenes that hold the camera, articulated actors, moving objects, and surrounding geometry of each shot, with recurring entities linked across cuts. Our key observation is that errors arise mainly at the handoffs between perception models. LIVES therefore checks each neural prediction against multi-view geometry and source silhouettes before passing it on, and locks each person track to one consistent depth scale. Scene construction is matched to the vision-language model. An open-weight model writes per-object part programs that numerical fitting places, while a frontier model programs the whole scene from scene measurements in two rounds. Creators can then edit cameras, poses, and object layout in Blender and re-render frame-aligned conditioning videos. On MAVEBench, LIVES exceeds MAVE with the same GPT-6.1 Sol backbone, scoring 76.7 against 76.1, while cutting API cost per shot by 56.6% and modeling time by 69.8%, and reaches a best score of 79.1 with GPT-6.3 Astra. Across in-the-wild video collections, LIVES shows the potential to scale to large datasets.',
  '将真实视频与可编辑场景的逐帧渲染结果配对，有助于控制视频生成。但从自然拍摄的视频中构建这样的数据对，往往难以兼顾成本与精度。我们提出 LIVES，将单目多镜头视频还原为可编辑的 4D 代理场景。每个镜头对应一个 Blender 场景，包含相机、可动角色、运动物体和周围环境的几何结构，跨镜头重复出现的角色与物体也会关联起来。我们发现，误差主要出现在不同感知模型交接的环节。因此，LIVES 在传递每项预测之前，先用多视角几何和原片中的轮廓交叉检查，并为每条人物轨迹固定统一的深度尺度。场景构建方式取决于视觉语言模型的能力。开放权重模型逐个编写物体的部件程序，再由数值拟合确定位置。前沿模型依据测量结果，通过两轮编程构建整个场景。创作者可以在 Blender 中修改机位、姿态和物体布局，重新渲染出与原片逐帧对齐的条件视频。在 MAVEBench 上，同样采用 GPT-6.1 Sol 时，LIVES 得分 76.7，超过 MAVE 的 76.1，每镜头 API 费用降低 56.6%，建模时间缩短 69.8%。使用 GPT-6.3 Astra 时，最高得分达到 79.1。多组真实视频上的实验也展示了 LIVES 在大规模数据构建中的应用潜力。',
]

const steps = [
  ['Recover motion', '恢复运动',
    'LIVES fits the camera and depth of each shot, then checks body and hand poses against the original silhouettes. Each actor keeps one depth scale throughout the shot.',
    'LIVES 逐镜头拟合相机和深度，对照原片轮廓校验身体和手部姿态。同一角色在整个镜头中保持统一的深度尺度。'],
  ['Build the scene', '搭建场景',
    'LIVES-Local builds objects part by part and fits them to measured surfaces. LIVES-Frontier programs the whole scene, then checks its render against the footage in a second pass.',
    'LIVES-Local 逐个构建物体，再将部件拟合到实测表面。LIVES-Frontier 先编程搭建完整场景，第二轮对照原片检查渲染结果并修正。'],
  ['Edit and render', '编辑与渲染',
    'Recurring actors and props share the same assets across cuts. Change a camera, pose or object in Blender and render the new shot on the original timeline.',
    '跨镜头出现的角色和道具沿用同一套资产。在 Blender 中更改机位、姿态或物体，就能沿原始时间轴重新渲染。'],
]

// Tables 2 and 3, joined by method and backbone. Keep costs in USD per shot.
const sol = 'GPT-6.1 Sol'
const sonnet = 'Claude Sonnet 5.5'
const frontier = 'LIVES-Frontier'
// Method, backbone, total, API cost, modeling time, camera, layout, blocking.
const measurements = [
  ['Vanilla', sol,                 48.6, 0.385, '22m 41s', .477, .609, .373],
  ['Vanilla', 'Claude Opus 5.5',   41.6, 0.644, '15m 50s', .444, .585, .220],
  ['Vanilla', 'DeepSeek-1017',     37.2, 0.074, '20m 25s', .293, .596, .226],
  ['Vanilla', sonnet,              31.6, 0.341, '3m 46s',  .250, .534, .163],
  ['Vanilla', 'Kimi K3.1 Pro',     28.3, 0.368, '24m 53s', .155, .511, .183],
  ['MAVE', sol,                    76.1, 0.445, '13m 11s', .938, .781, .563],
  ['MAVE', 'DeepSeek-1017',        73.2, 0.054, '9m 17s',  .938, .717, .541],
  ['MAVE', sonnet,                 72.7, 0.363, '4m 36s',  .938, .695, .548],
  ['LIVES-Local', 'Qwen4-35B-A3B', 75.1, 0.000, '17m 47s', .923, .710, .619],
  [frontier, sol,                  76.7, 0.193, '3m 59s',  .923, .766, .612],
  [frontier, 'GPT-6.2-Sol',        77.7, 0.307, '3m 44s',  .923, .794, .615],
  [frontier, 'GPT-6.3 Astra',      79.1, 1.068, '5m 54s',  .923, .827, .623],
  [frontier, 'Gemini 4 Argon',     76.4, 0.292, '9m 23s',  .923, .752, .616],
  [frontier, sonnet,               74.2, 0.287, '4m 21s',  .923, .709, .593],
]
const comparisons = [
  ['With GPT-6.1 Sol, LIVES improves on MAVE by 0.6 points, cuts API cost per shot by 56.6% and shortens modeling time by 69.8%.',
    '同用 GPT-6.1 Sol，LIVES 比 MAVE 高 0.6 分，每镜头 API 费用降低 56.6%，建模时间缩短 69.8%。'],
  ['With Claude Sonnet 5.5, LIVES improves on MAVE by 1.5 points, cuts API cost per shot by 20.9% and shortens modeling time by 5.4%.',
    '同用 Claude Sonnet 5.5，LIVES 比 MAVE 高 1.5 分，每镜头 API 费用降低 20.9%，建模时间缩短 5.4%。'],
  ['LIVES-Frontier scores 79.1 with GPT-6.3 Astra. LIVES-Local scores 75.1 with Qwen4-35B-A3B and runs on local GPUs without API calls.',
    'LIVES-Frontier 搭配 GPT-6.3 Astra 得到 79.1 分。LIVES-Local 使用本地 GPU 运行 Qwen4-35B-A3B，无需调用外部 API，得分 75.1。'],
]

function icon(path) {
  return `<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
}
const external = icon('M5 19 19 5M5 5h14v14')
const plus = icon('M4 12h16M12 4v16')
const expand = icon('M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5')

export function initResearch(root) {
  const strings = []
  function t(en, zh) {
    return `<span data-rs-text="${strings.push([en, zh]) - 1}">${en}</span>`
  }
  const header = (id, n, label, en, zh) => `
    <div class="rs-heading">
      <p class="kicker">${n} / ${label}</p>
      <h2 class="section-title" id="${id}-title">${t(en, zh)}</h2>
    </div>`
  const rows = measurements.map(([method, model, score, cost, time, ...axes]) => `
    <tr class="${method.startsWith('LIVES') ? 'rs-ours' : ''}" data-model="${model}">
      <th scope="row">${method}</th><td class="rs-backbone">${model}</td>
      <td class="rs-total">${score.toFixed(1)}</td><td>$${cost.toFixed(3)}</td><td>${time}</td>
      ${axes.map(x => `<td>${x.toFixed(3)}</td>`).join('')}
    </tr>`).join('')
  root.classList.add('rs-paper')
  root.innerHTML = `
    <section id="method" class="wrap rs-section" aria-labelledby="method-title">
      <div class="rs-intro">
        ${header('method', '03', t('Pipeline', '流程'), 'Method', '方法')}
        <p>${t('LIVES turns a single-camera video into a sequence of editable 4D scenes. Each shot has its own camera, animated characters, props and geometry in Blender.',
          'LIVES 将单目视频还原为一组可编辑的 4D 场景。每个镜头在 Blender 中都有独立的相机、角色动画、道具与环境几何。')}</p>
      </div>
      <figure>
        <button class="rs-preview" type="button" aria-haspopup="dialog">
          <img loading="lazy" decoding="async" src="./media/research/overview.webp"
            srcset="./media/research/overview.webp 1200w, ${diagram} 2824w"
            sizes="(max-width: 1682px) 88vw, 1480px" alt="" width="2824" height="1305">
          <span>${expand} ${t('Enlarge figure', '放大查看')}</span>
        </button>
        <figcaption><span>FIG. 02</span> ${t('From source video to frame-aligned proxy renders', '从原始视频到逐帧对齐的代理渲染')}</figcaption>
      </figure>
      <ol class="rs-steps">${steps.map(([en, zh, text, cn], i) => `
        <li><h3><span>0${i+1}</span>${t(en, zh)}</h3><p>${t(text, cn)}</p></li>`).join('')}
      </ol>
      <details id="abstract" class="rs-disclosure" open>
        <summary>${t('Abstract', '论文摘要')}${plus}</summary>
        <p>${t(...abstract)}</p>
      </details>
    </section>

    <section id="results" class="wrap rs-section" aria-labelledby="results-title">
      <div class="rs-intro">
        ${header('results', '04', 'MAVEBench', 'Results', '实验结果')}
        <p aria-live="polite" class="rs-finding"></p>
      </div>
      <div class="rs-tabs" role="group" aria-labelledby="results-title">
        <button type="button">${sol}</button><button type="button">${sonnet}</button>
        <button type="button">${t('All models', '全部模型')}</button>
      </div>
      <div class="rs-scroll" role="region" tabindex="0" aria-labelledby="results-title">
        <table>
          <thead><tr>
            <th scope="col">${t('Method', '方法')}</th><th scope="col" class="rs-backbone">${t('Model', '模型')}</th>
            <th scope="col">${t('Overall', '总分')} ↑</th><th scope="col">${t('API cost / shot', 'API 费用 / 镜')} ↓</th>
            <th scope="col">${t('Time / shot', '建模耗时 / 镜')} ↓</th><th scope="col">${t('Camera', '相机运动')} ↑</th>
            <th scope="col">${t('Layout', '空间布局')} ↑</th><th scope="col">${t('Blocking', '角色调度')} ↑</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="rs-notes">
        <p>${t('MAVEBench covers 50 shots and 416 annotated keyframes. Overall is 100 × the mean of camera motion, layout and character blocking. Baselines come from Chang et al. API cost excludes local compute.',
          'MAVEBench 包含 50 个镜头和 416 个标注关键帧。总分为相机运动、空间布局与角色调度三项得分的均值乘以 100。基线结果来自 Chang 等人的论文。API 费用不含本地计算成本。')}</p>
      </div>
    </section>

    <footer class="wrap rs-footer">
      <span>LIVES <span>/</span> 2026</span>
      <a href="#studio">${t('Back to top', '返回顶部')}${icon('M12 20V4m-7 7 7-7 7 7')}</a>
    </footer>

    <dialog class="rs-viewer" aria-labelledby="rs-figure-title">
      <div class="rs-toolbar">
        <h3 id="rs-figure-title">${t('Fig. 2 · LIVES pipeline', '图 2 · LIVES 方法总览')}</h3>
        <button type="button" data-view="out">${icon('M4 12h16')}</button>
        <button type="button" data-view="fit">100%</button>
        <button type="button" data-view="in">${plus}</button>
        <a href="${diagram}" target="_blank" rel="noopener">${t('Original', '原图')}${external}</a>
        <button type="button" data-view="close" autofocus>${icon('M5 5l14 14M19 5 5 19')}</button>
      </div>
      <div class="rs-viewport" tabindex="0"><img width="2824" height="1305" draggable="false" alt=""></div>
    </dialog>`

  const find = selector => root.querySelector(selector)
  const all = selector => [...root.querySelectorAll(selector)]
  const tabs = all('.rs-tabs button')
  let language = 0
  let selected = 0
  function showResults(index) {
    selected = index
    const model = [sol, sonnet][index]
    tabs.forEach((button, i) => button.setAttribute('aria-pressed', i === index))
    all('tbody tr').forEach(row => { row.hidden = !!model && row.dataset.model !== model })
    find('table').classList.toggle('rs-single', !!model)
    find('.rs-finding').textContent = comparisons[index][language]
  }
  tabs.forEach((button, i) => button.addEventListener('click', () => {
    showResults(i)
    find('.rs-scroll').scrollLeft = 0
  }))

  // Fill the table width on a single line, but never stretch a short final line.
  const note = find('.rs-notes p')
  new ResizeObserver(([entry]) => {
    const line = parseFloat(getComputedStyle(note).lineHeight)
    note.classList.toggle('rs-single-line', entry.contentRect.height < line * 1.5)
  }).observe(note)

  const translateViewer = initViewer(find)
  function translate(zh = false) {
    language = zh ? 1 : 0
    root.lang = zh ? 'zh-CN' : 'en'
    all('[data-rs-text]').forEach(el => { el.textContent = strings[el.dataset.rsText][language] })
    showResults(selected)
    translateViewer(language)
  }
  translate()
  return translate
}

function initViewer(find) {
  const dialog = find('.rs-viewer')
  const stage = find('.rs-viewport')
  const img = stage.firstElementChild
  const control = key => find(`[data-view="${key}"]`)
  let zoom = 1
  function scale(value, x = stage.clientWidth / 2, y = stage.clientHeight / 2) {
    const ratio = value / zoom
    const left = (stage.scrollLeft + x) * ratio - x
    const top = (stage.scrollTop + y) * ratio - y
    zoom = value
    img.style.width = `${100 * zoom}%`
    stage.scrollTo(left, top)
    control('fit').textContent = `${zoom * 100}%`
    control('out').disabled = zoom <= 1
    control('in').disabled = zoom >= 5
    stage.classList.toggle('rs-magnified', zoom > 1)
  }
  find('.rs-preview').addEventListener('click', () => {
    img.src = diagram
    dialog.showModal()
    scale(1)
  })
  control('in').onclick = () => scale(zoom + .5)
  control('out').onclick = () => scale(zoom - .5)
  control('fit').onclick = () => scale(1)
  control('close').onclick = () => dialog.close()
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close() })
  let drag
  img.addEventListener('pointerdown', event => {
    if (zoom === 1 || event.pointerType !== 'mouse' || event.button !== 0) return
    img.setPointerCapture(event.pointerId)
    drag = [event.clientX + stage.scrollLeft, event.clientY + stage.scrollTop]
  })
  img.addEventListener('pointermove', event => {
    if (drag) stage.scrollTo(drag[0] - event.clientX, drag[1] - event.clientY)
  })
  img.addEventListener('lostpointercapture', () => { drag = null })
  img.addEventListener('click', event => {
    if (zoom === 1) scale(2, event.offsetX, event.offsetY)
  })
  return index => {
    find('.rs-preview').setAttribute('aria-label', ['Enlarge figure 2, LIVES pipeline', '放大查看图 2，LIVES 方法总览'][index])
    img.alt = ['LIVES pipeline from shot-level perception through scene assembly to proxy rendering', 'LIVES 从逐镜头感知、场景搭建到代理渲染的完整流程'][index]
    for (const [key, en, zh] of [['out', 'Zoom out', '缩小'], ['fit', 'Fit to window', '适应窗口'], ['in', 'Zoom in', '放大'], ['close', 'Close', '关闭']]) {
      control(key).setAttribute('aria-label', index ? zh : en)
    }
  }
}
