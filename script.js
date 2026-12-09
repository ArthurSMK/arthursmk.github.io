// ===== Tema claro/escuro =====
const raiz = document.documentElement;
document.getElementById('theme-toggle').addEventListener('click', () => {
    const claro = raiz.getAttribute('data-theme') === 'light';
    if (claro) raiz.removeAttribute('data-theme'); else raiz.setAttribute('data-theme', 'light');
    localStorage.setItem('theme', claro ? 'dark' : 'light');
});
document.getElementById('ano').textContent = new Date().getFullYear();

// ===== Montagem dos cards a partir de jogos.js =====
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const temSave = j => { try { return !!(j.save && localStorage.getItem(j.save)); } catch (e) { return false; } };

function aplicarIdentidade(node, j) {
    node.style.setProperty('--cor', j.cor || '#fd0041');
    node.style.setProperty('--fundo', j.fundo || '#151519');
    node.dataset.jogo = j.id;
}

function montarArte(j) {
    const arte = el('div', 'card-arte');
    if (j.arte) arte.innerHTML = j.arte;           // desenho próprio do jogo (definido em jogos.js)
    else if (j.imagem) { const i = el('img'); i.src = j.imagem; i.alt = ''; i.loading = 'lazy'; i.className = 'arte-imagem'; arte.append(i); }
    else arte.append(el('span', 'arte-icone', j.icone || '🎮'));
    return arte;
}

function montarSelos(j) {
    const selos = el('div', 'selos');
    if (j.status === 'novo') selos.append(el('span', 'selo selo-novo', 'Novo'));
    if (j.status === 'dev') selos.append(el('span', 'selo selo-dev', 'Em desenvolvimento'));
    if (temSave(j)) selos.append(el('span', 'selo selo-save', '💾 Progresso salvo'));
    return selos;
}

function montarCard(j) {
    const a = el('a', 'card-jogo');
    a.href = j.url;
    aplicarIdentidade(a, j);
    a.dataset.tags = (j.tags || []).join(' ');
    a.append(montarArte(j), montarSelos(j));
    const corpo = el('div', 'card-corpo');
    corpo.append(el('h3', 'card-nome', j.nome), el('p', 'card-desc', j.descricao));
    const rodape = el('div', 'card-rodape');
    const tags = el('div', 'card-tags');
    (j.tags || []).forEach(t => tags.append(el('span', '', NOMES_TAGS[t] || t)));
    rodape.append(tags, el('span', 'card-jogar', temSave(j) ? 'Continuar →' : 'Jogar →'));
    corpo.append(rodape);
    a.append(corpo);
    return a;
}

function montarEmBreve() {
    const d = el('div', 'card-jogo card-em-breve');
    d.innerHTML = '<div class="card-arte"><span class="arte-icone">✨</span></div>';
    const corpo = el('div', 'card-corpo');
    corpo.append(el('h3', 'card-nome', 'Em breve'), el('p', 'card-desc', 'Novos jogos e interações sendo criados. Acompanhe na live!'));
    d.append(corpo);
    return d;
}

function montarDestaque() {
    const j = JOGOS.find(x => x.destaque) || JOGOS[0];
    const d = document.getElementById('destaque');
    d.href = j.url;
    aplicarIdentidade(d, j);
    d.append(montarArte(j));
    const info = el('div', 'destaque-info');
    info.append(el('span', 'destaque-rotulo', '★ Em destaque'), el('strong', 'destaque-nome', j.nome));
    if (j.novidade) info.append(el('span', 'destaque-novidade', j.novidade));
    info.append(el('span', 'destaque-btn', temSave(j) ? 'Continuar partida →' : 'Jogar agora →'));
    d.append(info);
}

function montarNumeros() {
    const n = document.getElementById('hero-numeros');
    const dados = [
        [JOGOS.length, 'jogos'],
        [JOGOS.filter(j => (j.tags || []).includes('twitch')).length, 'com o chat da Twitch'],
        ['100%', 'grátis no navegador']
    ];
    dados.forEach(([v, r]) => { const d = el('div', 'numero'); d.append(el('strong', '', v), el('span', '', r)); n.append(d); });
}

function montarFiltros() {
    const box = document.getElementById('filtros');
    FILTROS.forEach(f => {
        if (f.id !== 'todos' && !JOGOS.some(j => (j.tags || []).includes(f.id))) return;
        const b = el('button', 'filtro', f.nome);
        b.type = 'button'; b.dataset.filtro = f.id; b.setAttribute('role', 'tab');
        b.addEventListener('click', () => filtrar(f.id));
        box.append(b);
    });
    filtrar('todos');
}

function filtrar(id) {
    document.querySelectorAll('.filtro').forEach(b => { const on = b.dataset.filtro === id; b.classList.toggle('ativo', on); b.setAttribute('aria-selected', on); });
    let visiveis = 0;
    document.querySelectorAll('#grade-jogos .card-jogo:not(.card-em-breve)').forEach(c => {
        const mostra = id === 'todos' || c.dataset.tags.split(' ').includes(id);
        c.hidden = !mostra; if (mostra) visiveis++;
    });
    document.querySelector('.card-em-breve').hidden = id !== 'todos';
    document.getElementById('sem-resultado').hidden = visiveis > 0;
}

// Brilho que segue o mouse nos cards (só em aparelhos com mouse)
function efeitoMouse() {
    if (!window.matchMedia('(hover: hover)').matches) return;
    document.addEventListener('pointermove', e => {
        const c = e.target.closest('.card-jogo, .destaque');
        if (!c) return;
        const r = c.getBoundingClientRect();
        c.style.setProperty('--mx', `${e.clientX - r.left}px`);
        c.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
}

const grade = document.getElementById('grade-jogos');
JOGOS.forEach((j, i) => { const c = montarCard(j); c.style.animationDelay = `${i * 70}ms`; grade.append(c); });
grade.append(montarEmBreve());
montarDestaque();
montarNumeros();
montarFiltros();
efeitoMouse();
