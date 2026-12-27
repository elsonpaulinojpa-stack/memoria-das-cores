// Guarda uma cópia do jogo no aparelho, para ele abrir sem internet.
// Com internet, busca sempre a versão mais nova. Sem internet, usa a cópia.

const COPIA = "memoria-das-cores-v1";

const ARQUIVOS = [
  "index.html",
  "style.css",
  "script.js",
  "gravador.js",
  "manifest.json",
  "icones/icone-192.png",
  "icones/icone-512.png",
];

// Na primeira visita, guarda todos os arquivos do jogo
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(COPIA).then((copia) =>
      copia.addAll(ARQUIVOS.map((arquivo) => new Request(arquivo, { cache: "reload" })))
    )
  );
});

// Apaga cópias antigas deste jogo
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys().then((nomes) =>
      Promise.all(
        nomes
          .filter((nome) => nome.startsWith("memoria-das-cores-") && nome !== COPIA)
          .map((nome) => caches.delete(nome))
      )
    )
  );
});

async function buscar(pedido) {
  const copia = await caches.open(COPIA);
  try {
    const resposta = await fetch(pedido, { cache: "no-cache" });
    if (resposta.ok) await copia.put(pedido.url.split("?")[0], resposta.clone());
    return resposta;
  } catch (erro) {
    const guardada = await copia.match(pedido, { ignoreSearch: true });
    if (guardada) return guardada;
    if (pedido.mode === "navigate") return copia.match("index.html");
    throw erro;
  }
}

self.addEventListener("fetch", (evento) => {
  const mesmoSite = evento.request.url.startsWith(self.location.origin);
  if (evento.request.method === "GET" && mesmoSite) {
    evento.respondWith(buscar(evento.request));
  }
});
