# Laboratório Rúnico

O personagem da bancada usa o modelo [RobotExpressive, de Tomás Laulhé (Quaternius), distribuído sob CC0 1.0](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive).

Protótipo inicial do sistema rúnico procedural, baseado na **Parte 01 — Fundamentos, progressão e absorção**. A aplicação separa o núcleo determinístico das regras, a interface Vue e a visualização Low Poly em Three.js.

## Executar

```bash
pnpm install
pnpm dev
```

Verificações:

```bash
pnpm test
pnpm build
```

## Os quatro sistemas

- **Receptáculo da Alma** guarda uma cópia de cada identidade possuída. O personagem começa com três primordiais e três espaços. A capacidade segue a fórmula 2 × nível + 1.
- **Forja Rúnica** combina duas identidades distintas presentes na alma. A partir do nível 2, uma terceira fonte opcional permite combinar três primordiais. As 35 composições ternárias têm 106 resultados no catálogo. Selecione a variação para descobrir cada resultado. Uma receita válida preserva as fontes e ocupa um espaço com o resultado. A fusão elemental mantém o nível e a capacidade. A fusão evolutiva exige a alma cheia, consome 100 × nível² MP espiritual e condensa todas as fontes em uma runa equipada. O nível aumenta em um e a capacidade em dois. O Grimório preserva as descobertas. Uma runa usada em duas novas receitas sobe um grau e aumenta a amplitude de suas manifestações.
- **Grimório Rúnico** acompanha 7 primordiais e as 486 entradas do catálogo. Avistamentos, posse, primeiras fusões e receitas ficam salvos no navegador. O progresso do catálogo anterior é importado na primeira abertura. A retirada de uma runa libera seu espaço e desocupa seus atalhos.
- **Arsenal Rúnico** permite preparar três combinações de runa e manifestação. Cada ficha define os poderes equipáveis a partir do nome e da família do catálogo. Vapor oferece projétil, onda e nuvem. Gêiser irrompe no ponto de mira e lança o alvo ao ar. A arena permite mover, pular, mirar e conjurar. Os controles podem ser remapeados.

Fogo + Água cria Vapor. Vapor + Terra cria Gêiser. No protótipo, 479 entradas têm receitas de duas runas e sete derivações primordiais iniciam cadeias pelo estudo. As receitas específicas estão em `src/domain/runes/fusionPairs.json`. Estudo usa pontos de alma, herança e absorção exigem afinidade com uma runa presente e todas as aquisições exigem espaço. No encontro de treino, observe a magia e medite para absorvê-la gratuitamente, inclusive com a reserva de MP vazia. Cada vitória concede um ponto de alma e 50 MP espiritual. O combate simulado concede 50 MP espiritual. A reserva para evolução é persistente e independente da mana de conjuração.

Os modelos Crystal1, Bone, Skull, Snowflake1, Star, Heart e Dagger pertencem ao [Ultimate RPG Items, de Quaternius (CC0)](https://poly.pizza/bundle/Ultimate-RPG-Items-Bundle-h8mhlZ0dG8). O lobo pertence ao pacote [Animated Animals, de Quaternius](https://quaternius.com/packs/ultimateanimatedanimals.html). Os arquivos GLB foram baixados da [distribuição pública quaternius-showcase](https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb).
