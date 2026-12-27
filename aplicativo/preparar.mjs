// Prepara o projeto Android: copia o jogo e ajusta nome, ícone e permissões.
// Quem executa é o GitHub, seguindo a receita em .github/workflows/aplicativo.yml
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const VERSAO = "0.1";
const NUMERO_DA_VERSAO = Number(process.env.GITHUB_RUN_NUMBER || 1);

// 1. Copia só os arquivos do jogo
rmSync("www", { recursive: true, force: true });
rmSync("android", { recursive: true, force: true });
mkdirSync("www");
for (const item of ["index.html", "style.css", "script.js", "gravador.js", "icones"]) {
  cpSync(`../${item}`, `www/${item}`, { recursive: true });
}

// Dentro do aplicativo o jogo já fica no aparelho: não precisa da cópia sem internet
trocar("www/script.js", 'if ("serviceWorker" in navigator)', "if (false)");
trocar("www/index.html", '  <link rel="manifest" href="manifest.json">\n', "");

// 2. Cria o projeto Android
execSync("npx cap add android", { stdio: "inherit" });

const app = "android/app";
const res = `${app}/src/main/res`;

// 3. Versão
trocar(`${app}/build.gradle`, "versionCode 1", `versionCode ${NUMERO_DA_VERSAO}`);
trocar(`${app}/build.gradle`, 'versionName "1.0"', `versionName "${VERSAO}"`);

// 4. Permissões: usa o microfone e NÃO usa a internet
const manifesto = `${app}/src/main/AndroidManifest.xml`;
trocar(manifesto, "<manifest ", '<manifest xmlns:tools="http://schemas.android.com/tools" ');
trocar(manifesto, 'android:allowBackup="true"', 'android:allowBackup="false"');
trocar(
  manifesto,
  '<uses-permission android:name="android.permission.INTERNET" />',
  `<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />`
);

// 5. Ícone: os quatro quadrados coloridos com o botão de tocar
const quadrado = (x, y, lado, canto, cor) => {
  const reta = lado - canto * 2;
  const c = canto;
  return `  <path android:fillColor="${cor}" android:pathData="M${x + c},${y} h${reta} a${c},${c} 0 0 1 ${c},${c} v${reta} a${c},${c} 0 0 1 -${c},${c} h-${reta} a${c},${c} 0 0 1 -${c},-${c} v-${reta} a${c},${c} 0 0 1 ${c},-${c} z"/>`;
};
const desenho = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
${quadrado(29, 29, 24, 5, "#0fa84a")}
${quadrado(55, 29, 24, 5, "#e01f2d")}
${quadrado(29, 55, 24, 5, "#eba900")}
${quadrado(55, 55, 24, 5, "#1a6cf0")}
${quadrado(45, 45, 18, 5, "#061c2d")}
  <path android:fillColor="#ffffff" android:pathData="M50.5,49 v10 l8.6,-5 z"/>
</vector>
`;
for (const pasta of readdirSync(res)) {
  if (/^(mipmap|drawable)/.test(pasta)) rmSync(`${res}/${pasta}`, { recursive: true });
}
mkdirSync(`${res}/drawable`);
mkdirSync(`${res}/mipmap-anydpi`);
writeFileSync(`${res}/drawable/ic_launcher_foreground.xml`, desenho);
writeFileSync(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#061c2d</color>
    <color name="fundo">#0b2f4a</color>
</resources>
`);
for (const nome of ["ic_launcher", "ic_launcher_round"]) {
  writeFileSync(`${res}/mipmap-anydpi/${nome}.xml`, `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>
`);
}

// 6. Tela de abertura: fundo azul com o ícone no meio
trocar(
  `${res}/values/styles.xml`,
  '<item name="android:background">@drawable/splash</item>',
  `<item name="windowSplashScreenBackground">@color/fundo</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>`
);

console.log("Projeto Android pronto para montar.");

// Troca um trecho e avisa se ele não existir, para nenhum ajuste falhar calado
function trocar(arquivo, antigo, novo) {
  if (!existsSync(arquivo)) throw new Error(`Não achei o arquivo ${arquivo}`);
  const texto = readFileSync(arquivo, "utf8").replaceAll("\r\n", "\n");
  if (texto.split(antigo).length !== 2) throw new Error(`Trecho não encontrado em ${arquivo}: ${antigo}`);
  writeFileSync(arquivo, texto.replace(antigo, () => novo));
}
