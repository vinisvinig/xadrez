# Xadrez dos Primos

Xadrez 3D para duas pessoas, cada uma no seu celular ou computador. Uma cria a partida e manda o código, a outra entra. Não precisa de conta.

**Jogar:** https://vinisvinig.github.io/xadrez/

## Como funciona

- O site é estático e fica na raiz do repositório (`index.html`, `app.js`, `app.css`), publicado pelo GitHub Pages. O código de verdade está em `src/`.
- As jogadas passam por três servidores MQTT públicos e gratuitos (EMQX, HiveMQ e Mosquitto) ao mesmo tempo. Basta um funcionar. Tudo vai cifrado com uma chave tirada do código da partida.
- A partida fica guardada nos dois aparelhos, então dá para fechar e voltar depois.
- XP, nível, sequência e missões ficam só no aparelho de cada um.

## Mexer no código

```
npm install
npm run build
npm test
```

`npm run build` gera os arquivos da raiz. O teste joga partidas entre dois navegadores e precisa do Chrome (`CHROME=/caminho/do/chrome npm test`).
