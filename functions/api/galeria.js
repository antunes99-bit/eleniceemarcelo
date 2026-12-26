// GET /api/galeria — lista pública de álbuns da galeria.
// Na primeira chamada, migra o acervo antigo (content/gallery.json) para álbuns por categoria.
const CATS = { destaque:'Destaque', alunos:'Alunos', eventos:'Eventos', aulas:'Aulas', praticas:'Práticas', apresentacoes:'Apresentações', coreografias:'Coreografias', festivais:'Festivais' };

// Álbuns fora do ar (continuam guardados e aparecem em /publicar, que pede ?todos=1).
const OCULTOS = ['agenda-mscl7jd1']; // calendário da Agenda 2026

export async function onRequestGet(context) {
  const { env, request } = context;
  const bucket = env.GALERIA;
  if (!bucket) return json({ error: 'R2 não configurado (binding GALERIA ausente)' }, 500);

  let index = await readIndex(bucket);
  if (!index || !index.albums || !index.albums.length) {
    const migrated = await migrateLegacy(context);
    if (migrated.albums.length) {
      // preserva álbuns novos caso existam
      const novos = (index && index.albums) ? index.albums.filter(a => !('' + a.id).startsWith('legado-')) : [];
      index = { albums: [...migrated.albums, ...novos] };
      await bucket.put('index.json', JSON.stringify(index), { httpMetadata: { contentType: 'application/json' } });
    } else if (!index) {
      index = { albums: [] }; // não persiste vazio — tenta de novo na próxima
    }
  }
  if (!new URL(request.url).searchParams.has('todos')) {
    // álbuns em destaque ficam no repositório (content/albuns_destaque.json) e vão por último
    // na lista, que o site exibe de trás para a frente: aparecem primeiro na galeria
    const extra = await lerConteudo(context, '/content/albuns_destaque.json') || {};
    index = {
      ...index,
      categorias: { ...(index.categorias || {}), ...(extra.categorias || {}) },
      albums: [...index.albums.filter(a => !OCULTOS.includes(a.id)), ...(extra.albums || [])]
    };
  }
  return json(index, 200, { 'cache-control': 'public, max-age=60' });
}

async function readIndex(bucket) {
  try {
    const obj = await bucket.get('index.json');
    if (!obj) return null;
    return await obj.json();
  } catch (e) { return null; }
}

async function lerConteudo({ request, env }, path) {
  try {
    const url = new URL(request.url).origin + path;
    const r = env.ASSETS ? await env.ASSETS.fetch(new Request(url)) : await fetch(url);
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}

async function migrateLegacy(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const index = { albums: [] };
  try {
    let r = null;
    if (env.ASSETS && env.ASSETS.fetch) {
      try { r = await env.ASSETS.fetch(new Request(origin + '/content/gallery.json')); } catch (e) { r = null; }
    }
    if (!r || !r.ok) r = await fetch(origin + '/content/gallery.json');
    if (!r.ok) return index;
    const data = await r.json();
    const itens = (data && data.itens) || [];
    const groups = {};
    itens.forEach(it => {
      if (!it.imagem || !('' + it.imagem).trim()) return;
      const c = it.categoria || 'eventos';
      (groups[c] = groups[c] || []).push(it);
    });
    Object.keys(groups).forEach(cat => {
      const items = groups[cat];
      const cover = (items.find(i => i.capa) || items[0]);
      index.albums.push({
        id: 'legado-' + cat,
        titulo: CATS[cat] || cat,
        categoria: cat,
        criado: '2026-06-01T00:00:00Z',
        capa: cover.imagem,
        media: items.map(i => ({ url: i.imagem, legenda: i.legenda || '', video: /\.(mp4|webm|ogg|m4v|mov)$/i.test(i.imagem) }))
      });
    });
  } catch (e) { /* sem legado */ }
  return index;
}

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra } });
}
