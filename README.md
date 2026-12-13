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

## Vale das Sete Runas

O mundo abre em Exploração. Use a configuração de movimento do Arsenal (WASD por padrão) ou clique no chão para andar em linha reta. Se a passagem estiver bloqueada, escolha um ponto intermediário. Shift esquerdo esquiva, Q gira uma obra e o botão Vila leva de volta ao ponto inicial.

- Em **Exploração**, clique em uma árvore, horta ou rocha próxima para coletar recursos. Troque madeira por pedra com Iara em (-1, -1). Visite o altar em (1, -2) para descobrir Vento. Estude a runa no Receptáculo quando houver espaço.
- Escolha **Aplicar runa** para usar uma das runas da alma no ambiente por 10 MP. Experimente Fogo em uma árvore, Vento na árvore em chamas e Água para apagar o incêndio. Use Luz para recuperar a vegetação queimada. A regeneração natural leva dois minutos após a destruição.
- Em **Combate**, escolha uma técnica treinada no Arsenal. Mire em um guardião ou objeto. A afinidade entre a primeira fonte da runa e o bloco do personagem aumenta em 25% a potência. O encontro de treino permanece disponível no Arsenal.
- Em **Construção**, selecione uma obra, gire e clique no solo. A ponte exige água. Alterar a altura exige pedra e afinidade com Terra. Para fundar uma família, erga uma torre, selecione Conquistar território e clique na torre. Construa uma casa na mesma região e escolha Fundar família em Exploração. A fundação custa 3 alimentos.

O gerador determinístico e os componentes estão em `src/domain/world`. Cada chunk ocupa 32 × 32 blocos. A área ativa tem 25 chunks, com instâncias 3D limitadas à vizinhança da câmera. A chave `runebound.world.v1` do armazenamento local guarda alterações, recursos, conquistas, família e diário por origem do navegador. A posição volta à vila ao recarregar. Não há sincronização remota. Os modelos do mundo foram selecionados da pasta fornecida `Runebound_Modelos_LowPoly`.

### Mercado e família

Abra **Mercado e família** ou clique na banca de Iara em (-1, -1). Consulte os estoques de qualquer lugar e aproxime-se da banca para negociar. A cada 60 segundos, os moradores entregam duas unidades de cada recurso acessível. Hortas irrigadas rendem quatro alimentos. A reposição para quando o estoque atinge 24 unidades daquele recurso.

O caminho até o trabalho deve ter no máximo nove passos ortogonais. Portões fechados, fogo, corrupção, desníveis altos sem escada e águas sem ponte podem impedir entregas. Os moradores procuram outra fonte disponível. A produção é renovável e não remove a fonte do mapa.

Depois de fundar uma família, escolha o recurso na aba **Família**. A rota parte do lar e a entrega vai para o depósito doméstico. Aproxime-se da casa e clique em **Retirar no lar**. O jogo calcula os turnos decorridos ao reabrir o mundo a partir do relógio local. O cálculo inclui os prazos de regeneração, extinção de incêndios e degelo.

## Os quatro sistemas

- **Receptáculo da Alma** guarda uma cópia de cada identidade possuída. O personagem começa com três primordiais e três espaços. A capacidade segue a fórmula 2 × nível + 1.
- **Forja Rúnica** combina duas identidades distintas presentes na alma. A partir do nível 2, uma terceira fonte opcional permite combinar três primordiais. As 35 composições ternárias têm 106 resultados no catálogo. Selecione a variação para descobrir cada resultado. Uma receita válida preserva as fontes e ocupa um espaço com o resultado. A fusão elemental mantém o nível e a capacidade. A fusão evolutiva exige a alma cheia, consome 100 × nível² MP espiritual e condensa todas as fontes em uma runa equipada. O nível aumenta em um e a capacidade em dois. O Grimório preserva as descobertas. Uma runa usada em duas novas receitas sobe um grau e aumenta a amplitude de suas manifestações.
- **Grimório Rúnico** acompanha 7 primordiais e as 486 entradas do catálogo. Avistamentos, posse, primeiras fusões e receitas ficam salvos no navegador. O progresso do catálogo anterior é importado na primeira abertura. A retirada de uma runa libera seu espaço e desocupa seus atalhos.
- **Arsenal Rúnico** permite preparar três combinações de runa e manifestação. Cada ficha define os poderes equipáveis a partir do nome e da família do catálogo. Vapor oferece projétil, onda e nuvem. Gêiser irrompe no ponto de mira e lança o alvo ao ar. A arena permite mover, pular, mirar e conjurar. Os controles podem ser remapeados.

Fogo + Água cria Vapor. Vapor + Terra cria Gêiser. No protótipo, 479 entradas têm receitas de duas runas e sete derivações primordiais iniciam cadeias pelo estudo. As receitas específicas estão em `src/domain/runes/fusionPairs.json`. Estudo usa pontos de alma, herança e absorção exigem afinidade com uma runa presente e todas as aquisições exigem espaço. No encontro de treino, observe a magia e medite para absorvê-la gratuitamente, inclusive com a reserva de MP vazia. Cada vitória concede um ponto de alma e 50 MP espiritual. O combate simulado concede 50 MP espiritual. A reserva para evolução é persistente e independente da mana de conjuração.

Os modelos Crystal1, Bone, Skull, Snowflake1, Star, Heart e Dagger pertencem ao [Ultimate RPG Items, de Quaternius (CC0)](https://poly.pizza/bundle/Ultimate-RPG-Items-Bundle-h8mhlZ0dG8). O lobo pertence ao pacote [Animated Animals, de Quaternius](https://quaternius.com/packs/ultimateanimatedanimals.html). Os arquivos GLB foram baixados da [distribuição pública quaternius-showcase](https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb).
