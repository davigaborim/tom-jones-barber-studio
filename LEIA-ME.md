# Tom Jones Barber Studio

Site estático, sem build. Abre com duplo clique no `index.html` e sobe para a
hospedagem arrastando os arquivos.

---

## Antes de publicar

**1. Preços e duração.** Os valores que estão no ar hoje foram estimados por
mim, não vieram do Tom. Confirme os seis antes de publicar. Eles vivem em
`../reservas/barbearias/tom-jones.json`, no bloco `servicos`, e o site puxa de
lá.

**2. Horário de funcionamento.** Está como terça a sexta das 9h às 19h e sábado
das 8h às 18h. Isso saiu do "fecha 19:00" do Google, o resto é suposição.
Confirme antes de publicar: aparece em três lugares (a lista da abertura, o
bloco "A barbearia" e os dados estruturados no fim do `index.html`) e mais uma
vez em `expediente`, no JSON da agenda.

**3. As fotos.** Hoje são blocos coloridos com um desenho no meio. São
placeholders desenhados de propósito, para o site não parecer quebrado antes
das fotos chegarem. Como trocar está logo abaixo.

**4. O Instagram.** O link no rodapé e na seção de agendamento aponta para
`instagram.com`, sem perfil. Coloque o perfil real do Tom.

---

## Como trocar as fotos

Cada foto é uma `<figure class="foto">` com um desenho dentro. Para trocar,
coloque uma `<img>` como primeiro filho e apague o `<svg>`:

```html
<figure class="foto">
  <img src="images/tom.jpg" alt="Tom cortando o cabelo de um cliente">
</figure>
```

A imagem preenche o bloco inteiro sozinha, cortando o que sobrar. São cinco
lugares:

| Onde | Formato bom | O que deve aparecer |
|---|---|---|
| Abertura | retrato, 4x5 | a cadeira, o espelho, o ambiente |
| Seção "Tom" | retrato, 4x5 | o Tom trabalhando |
| "A barbearia", 3 fotos | retrato, 3x4 | a sala, a bancada, o detalhe |

Salve como `.jpg` com no máximo 1600px no lado maior. Foto de celular direto da
galeria costuma ter 4000px e deixa o site lento.

---

## O que trocar e onde

| O que | Onde | Quantas vezes |
|---|---|---|
| **WhatsApp** (dígitos, com 55) | `js/dados.js` → `whatsapp` | 1, é a fonte |
| ↳ cópia escrita à mão | `index.html`, seção "A barbearia" e rodapé | 2 |
| ↳ dados estruturados | `index.html`, bloco `application/ld+json` | 1 |
| **Endereço** | `index.html`: "A barbearia", mapa, rodapé e JSON-LD | 4 |
| **Endereço do sistema de reservas** | `js/dados.js` → `reservas` | 1 |
| **Instagram** | `index.html`, seção "Marque seu horário" e rodapé | 2 |
| **Medição de acesso** | `js/dados.js` → `medicao.plausivel` | 1 |

O telefone aparece mais de uma vez porque o site precisa funcionar sem
JavaScript, e o Google precisa ler os dados estruturados sem executar script.
Os números escritos à mão são a cópia que aparece se o JS não carregar; quando
ele carrega, o `main.js` reescreve tudo a partir do `dados.js`.

---

## Sobre o desenho do site

**Sem degradê.** Toda cor é chapada. A paleta são os materiais da barbearia:
couro da cadeira (`--couro`), azul de letreiro esmaltado (`--anil`), latão dos
ferros (`--latao`) e cal de parede (`--cal`). Os contrastes estão anotados no
topo do `css/style.css`; o latão reprova em texto pequeno sobre fundo claro e
por isso só aparece em bolinha, borda e texto sobre o escuro.

**A tesoura.** É a única animação grande. A seção do Tom entra com a borda de
cima na diagonal, e a tesoura percorre essa diagonal conforme a página desce.
Ela anda por `translate3d`, que a placa de vídeo resolve sozinha. A versão
anterior movia um fundo listrado, o que obriga o navegador a repintar a página
inteira a cada quadro, e era isso que travava no celular.

**Os cortes.** Os seis desenhos são o mesmo rosto com cabelos diferentes. O
degradê da máquina é feito com faixas chapadas, e não com gradiente, porque um
degradê de verdade é exatamente isso: pente 1, pente 2, pente 3. Cada cabelo
passa por dois recortes, e o segundo é a silhueta da cabeça, o que garante que
nenhum cabelo vaze do crânio.

**Movimento reduzido.** Quem tem "reduzir animações" ligado no celular não vê a
tesoura nem as entradas de bloco. É automático.
