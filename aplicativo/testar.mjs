// Instala o aplicativo num celular simulado e joga duas rodadas de verdade
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const PACOTE = "io.github.elsonpaulinojpa_stack.memoriadascores";
const adb = (...partes) => execFileSync("adb", partes, { maxBuffer: 5e7 });
const esperar = (ms) => new Promise((pronto) => setTimeout(pronto, ms));
const foto = (nome) => writeFileSync(`teste-${nome}.png`, adb("exec-out", "screencap", "-p"));
const conferir = (certo, texto) => {
  console.log(certo ? "OK   " : "ERRO ", texto);
  if (!certo) throw new Error(texto);
};

setTimeout(() => { console.log("O teste demorou demais"); process.exit(1); }, 240000).unref();

try {
  adb("install", "-r", "memoria-das-cores-teste.apk");
  adb("shell", "settings", "put", "secure", "immersive_mode_confirmations", "confirmed");
  adb("shell", "am", "start", "-W", "-n", `${PACOTE}/.MainActivity`);

  // Conecta na página que está dentro do aplicativo
  let pagina;
  for (let i = 0; i < 30 && !pagina; i++) {
    await esperar(2000);
    try {
      const processo = adb("shell", "pidof", PACOTE).toString().trim();
      adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${processo}`);
      const lista = await (await fetch("http://127.0.0.1:9333/json")).json();
      pagina = lista.find((p) => p.type === "page" && p.url.startsWith("https://localhost"));
    } catch { /* ainda abrindo */ }
  }
  conferir(pagina, "o aplicativo abriu");

  const canal = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((pronto, falha) => { canal.onopen = pronto; canal.onerror = falha; });
  const respostas = new Map();
  let numero = 0;
  canal.onmessage = ({ data }) => {
    const r = JSON.parse(data);
    respostas.get(r.id)?.(r);
  };
  const js = async (codigo) => {
    const r = await new Promise((pronto) => {
      respostas.set(++numero, pronto);
      canal.send(JSON.stringify({ id: numero, method: "Runtime.evaluate", params: {
        expression: `(async () => { ${codigo} })()`, awaitPromise: true, returnByValue: true, userGesture: true } }));
    });
    if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result.result.value;
  };

  await esperar(3000);
  foto("1-abertura");
  conferir((await js("return document.querySelectorAll('.cor').length")) === 4, "as quatro cores aparecem");
  conferir(await js("return document.documentElement.scrollWidth <= innerWidth"), "cabe na largura da tela");

  await js("document.querySelector('[data-nivel=facil]').click()");
  conferir((await js("return nivel + textoMeta.textContent")) === "facil5", "dá para trocar de nível");

  await js("botaoJogar.click()");
  for (let rodada = 0; rodada < 2; rodada++) {
    await js("while (!vezDoJogador) await esperar(50); for (const c of [...sequencia]) { cores[c].click(); await esperar(150); }");
  }
  conferir((await js("return pontos")) === 2, "duas rodadas marcaram 2 pontos");
  conferir((await js("return audio.state")) === "running", "o som está ligado");
  foto("2-partida");

  // Gravador: primeiro aparece o pedido do Android, depois libera e grava
  await js("document.querySelector('#gravar').scrollIntoView({ block: 'center' }); botaoGravar.click()");
  await esperar(3000);
  foto("3-pedido-do-microfone");
  const janela = adb("shell", "dumpsys", "window").toString();
  conferir(/mCurrentFocus.*(permissioncontroller|GrantPermissions)/i.test(janela), "o Android pediu a permissão do microfone");
  adb("shell", "uiautomator", "dump", "/sdcard/tela.xml");
  const tela = adb("shell", "cat", "/sdcard/tela.xml").toString();
  const botao = tela.match(/permission_allow_foreground_only_button"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  conferir(botao, "achei o botão de permitir");
  const [x1, y1, x2, y2] = botao.slice(1).map(Number);
  adb("shell", "input", "tap", String((x1 + x2) / 2), String((y1 + y2) / 2));
  await esperar(4000);
  conferir(await js("return botaoGravar.classList.contains('gravando')"), "está gravando");
  await js("botaoGravar.click(); await esperar(1000)");
  conferir(await js("return !botaoOuvir.disabled"), "a gravação ficou pronta para ouvir");
  await js("botaoOuvir.click(); await esperar(700)");
  conferir(await js("return !vozGravada.error && vozGravada.currentTime > 0"), "a gravação toca");
  foto("4-gravador");
  console.log("Tudo certo!");
  process.exit(0);
} catch (erro) {
  console.log(erro);
  try { foto("erro"); writeFileSync("teste-registro.txt", adb("logcat", "-d", "-t", "1500")); } catch { /* sem foto */ }
  process.exit(1);
}
