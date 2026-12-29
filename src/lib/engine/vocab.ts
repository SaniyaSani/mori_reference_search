// The vocabulary behind the discovery engine.
// A "seed" is one drawable subject, described well enough that each provider
// adapter can turn it into a precise query: a scientific taxon and annotation
// for iNaturalist, specific search phrases (English + Japanese) for text
// search engines, and collection queries for museum / archive APIs.
import type { CategoryId, Colour, ImageKind, Mood, Scale } from '../types';

export interface Seed {
  id: string;
  /** Plural noun phrase; reads naturally after "Draw …". */
  label: string;
  cats: CategoryId[];
  /** 1 familiar … 5 extremely obscure. */
  u: 1 | 2 | 3 | 4 | 5;
  /** Scientific name resolved to an iNaturalist taxon at runtime. */
  taxon?: string;
  /** iNaturalist annotation [term_id, term_value_id], e.g. Life Stage = Larva. */
  term?: [number, number];
  /** Fixed iNaturalist place name (resolved at runtime), e.g. "Japan". */
  place?: string;
  /** Search phrases for Wikimedia Commons / Openverse. */
  text?: string[];
  /** Japanese search phrases (Commons, Japan Search). */
  ja?: string[];
  /** Collection queries for museum & archive providers. */
  met?: string;
  jps?: string;
  si?: string;
  bhl?: string;
  scale: Scale;
  kind: ImageKind;
  moods: Mood[];
  colours: Colour[];
  /** Artist-facing form & texture words; also used by the ranking lexicon. */
  tags: string[];
  /** Habitat key linking subjects to their environments and textures. */
  habitat: Habitat;
  /** 1 simple shapes … 3 intricate. */
  cx: 1 | 2 | 3;
  stage?: string;
  /** Wikimedia Commons: only community-assessed "Quality images" / "Featured pictures". */
  quality?: boolean;
  /** iNaturalist: sample from well-liked observations instead of purely at random (large animals are often photographed from far away). */
  popular?: boolean;
}

export type Habitat =
  | 'bark' | 'deadwood' | 'litter' | 'pond' | 'stream' | 'wetland' | 'forest'
  | 'meadow' | 'stone' | 'satoyama' | 'ruin' | 'coast' | 'cave' | 'canopy' | 'archive';

type Opt = Partial<Omit<Seed, 'id' | 'label' | 'cats' | 'u'>>;
const D: Omit<Seed, 'id' | 'label' | 'cats' | 'u'> = {
  scale: 'subject', kind: 'photo', moods: ['peaceful'], colours: ['green', 'brown'], tags: [], habitat: 'forest', cx: 2,
};
const s = (id: string, label: string, cats: CategoryId[], u: Seed['u'], o: Opt): Seed => ({ ...D, ...o, id, label, cats, u });

// iNaturalist annotation shorthands (verified against /v1/controlled_terms)
const LARVA: [number, number] = [1, 6], PUPA: [number, number] = [1, 4], NYMPH: [number, number] = [1, 5],
  EGG: [number, number] = [1, 7], MOLT: [number, number] = [22, 28], GALL: [number, number] = [22, 29],
  LEAFMINE: [number, number] = [22, 32], CONSTRUCTION: [number, number] = [22, 35], BONE: [number, number] = [22, 27],
  FEATHER: [number, number] = [22, 23], TRACK: [number, number] = [22, 26], FRUIT: [number, number] = [12, 14];

export const SEEDS: Seed[] = [
  // ───────── insects & spiders
  s('moth-bark', 'geometer moths flattened against bark', ['insects', 'wildlife'], 3, { taxon: 'Geometridae', text: ['moth camouflage tree bark', 'Geometridae resting'], scale: 'macro', moods: ['mysterious', 'peaceful'], colours: ['brown', 'grey'], tags: ['camouflage', 'symmetry', 'scale pattern', 'flat silhouette'], habitat: 'bark' }),
  s('hawkmoth-larva', 'hawkmoth caterpillars', ['insects'], 3, { taxon: 'Sphingidae', term: LARVA, stage: 'larva', text: ['Sphingidae caterpillar'], scale: 'macro', moods: ['whimsical'], colours: ['green'], tags: ['segmented forms', 'curved horn', 'eye spots'], habitat: 'meadow' }),
  s('cicada-exuviae', 'empty cicada shells', ['insects', 'strange', 'hidden'], 3, { taxon: 'Cicadidae', term: MOLT, stage: 'molt', text: ['cicada exuviae', 'cicada exuvia macro'], ja: ['セミの抜け殻', '空蝉'], scale: 'macro', moods: ['eerie', 'nostalgic', 'melancholic'], colours: ['ochre', 'brown'], tags: ['transparency', 'hollow shell', 'clasping legs', 'split seam'], habitat: 'bark', cx: 3 }),
  s('treehopper', 'treehoppers with sculpted helmets', ['insects', 'strange'], 5, { taxon: 'Membracidae', text: ['Membracidae treehopper'], scale: 'macro', moods: ['whimsical', 'eerie'], colours: ['brown', 'green', 'black'], tags: ['strange silhouette', 'horn', 'thorn mimicry'], habitat: 'canopy', cx: 3 }),
  s('weevil', 'long-snouted weevils', ['insects'], 3, { taxon: 'Curculionidae', text: ['weevil macro'], scale: 'macro', moods: ['whimsical'], colours: ['brown', 'grey', 'black'], tags: ['elbowed antennae', 'rounded armour', 'pitted texture'], habitat: 'meadow' }),
  s('lacewing', 'lacewings and their net-veined wings', ['insects', 'micro'], 3, { taxon: 'Chrysopidae', text: ['lacewing wings backlit', 'Chrysopidae'], scale: 'macro', moods: ['peaceful', 'mysterious'], colours: ['green', 'white'], tags: ['wing venation', 'transparency', 'fine lines'], habitat: 'meadow', cx: 3 }),
  s('dragonfly-nymph', 'dragonfly nymphs', ['insects', 'hidden'], 4, { taxon: 'Anisoptera', term: NYMPH, stage: 'nymph', text: ['dragonfly nymph underwater', 'dragonfly exuvia'], ja: ['ヤゴ'], scale: 'macro', moods: ['eerie', 'mysterious'], colours: ['brown', 'ochre'], tags: ['armoured segments', 'wing buds', 'mask-like jaw'], habitat: 'pond', cx: 3 }),
  s('stick-insect', 'stick insects', ['insects', 'strange'], 3, { taxon: 'Phasmida', text: ['Phasmatodea stick insect'], moods: ['whimsical', 'mysterious'], colours: ['brown', 'green'], tags: ['linear silhouette', 'twig mimicry', 'long joints'], habitat: 'canopy' }),
  s('mantis-ootheca', 'mantis egg cases', ['insects', 'hidden', 'strange'], 4, { taxon: 'Mantodea', term: EGG, stage: 'egg', text: ['mantis ootheca'], ja: ['カマキリ 卵鞘'], scale: 'macro', moods: ['eerie', 'melancholic'], colours: ['ochre', 'brown'], tags: ['foam texture', 'layered ridges', 'organic geometry'], habitat: 'meadow' }),
  s('jumping-spider', 'jumping spiders', ['insects'], 2, { taxon: 'Salticidae', text: ['Salticidae jumping spider macro'], scale: 'macro', moods: ['whimsical'], colours: ['black', 'brown', 'white'], tags: ['large eyes', 'bristles', 'compact body'], habitat: 'bark' }),
  s('orb-web', 'orb-weaver spiders on their webs', ['insects', 'textures'], 2, { taxon: 'Araneidae', text: ['spider web dew morning', 'orb web backlit'], moods: ['peaceful', 'mysterious'], colours: ['grey', 'white'], tags: ['radial geometry', 'fine lines', 'dew drops'], habitat: 'meadow', cx: 3 }),
  s('harvestman', 'harvestmen on stilt-like legs', ['insects', 'strange'], 3, { taxon: 'Opiliones', text: ['Opiliones harvestman'], scale: 'macro', moods: ['eerie', 'whimsical'], colours: ['brown', 'grey'], tags: ['thread-thin legs', 'tiny body', 'negative space'], habitat: 'litter' }),
  s('springtail', 'springtails', ['insects', 'micro', 'hidden'], 5, { taxon: 'Collembola', text: ['Collembola springtail macro'], scale: 'macro', moods: ['whimsical'], colours: ['blue', 'grey', 'ochre'], tags: ['globular body', 'soft sheen', 'tiny scale'], habitat: 'litter', cx: 1 }),
  s('plant-galls', 'plant galls', ['insects', 'plants', 'strange', 'hidden'], 4, { taxon: 'Cynipidae', term: GALL, stage: 'gall', text: ['oak gall', 'plant gall leaf'], ja: ['虫こぶ'], scale: 'macro', moods: ['eerie', 'whimsical'], colours: ['red', 'green', 'brown'], tags: ['swollen forms', 'spheres', 'surface spikes'], habitat: 'canopy' }),
  s('leaf-mines', 'leaf mines drawn by tiny larvae', ['insects', 'textures', 'hidden'], 4, { taxon: 'Lepidoptera', term: LEAFMINE, stage: 'leafmine', text: ['leaf mine serpentine'], scale: 'macro', moods: ['mysterious'], colours: ['green', 'white'], tags: ['wandering line', 'pale trail', 'leaf venation'], habitat: 'canopy', cx: 1 }),
  s('longhorn', 'longhorn beetles', ['insects'], 2, { taxon: 'Cerambycidae', text: ['Cerambycidae longhorn beetle'], ja: ['カミキリムシ'], scale: 'macro', colours: ['black', 'brown', 'red'], tags: ['sweeping antennae', 'jointed legs', 'hard shell'], habitat: 'deadwood' }),
  s('caddis-case', 'caddisfly larvae in hand-built cases', ['insects', 'hidden', 'strange'], 5, { taxon: 'Trichoptera', term: LARVA, stage: 'larva', text: ['caddisfly larva case'], ja: ['トビケラ 幼虫 巣'], scale: 'macro', moods: ['whimsical', 'mysterious'], colours: ['brown', 'grey'], tags: ['mosaic of fragments', 'tube form', 'pebbles and twigs'], habitat: 'stream', cx: 3 }),
  s('wasp-nest', 'paper wasp nests', ['insects', 'textures', 'wabisabi'], 3, { taxon: 'Vespidae', term: CONSTRUCTION, stage: 'nest', text: ['paper wasp nest cells', 'hornet nest texture'], ja: ['スズメバチの巣'], moods: ['eerie', 'melancholic'], colours: ['grey', 'ochre'], tags: ['hexagonal cells', 'paper layers', 'banded swirls'], habitat: 'canopy', cx: 3 }),
  s('butterfly-eggs', 'butterfly and moth eggs', ['insects', 'micro'], 4, { taxon: 'Lepidoptera', term: EGG, stage: 'egg', text: ['butterfly eggs macro leaf'], scale: 'macro', moods: ['peaceful', 'whimsical'], colours: ['white', 'green', 'ochre'], tags: ['ribbed spheres', 'clusters', 'repetition'], habitat: 'meadow', cx: 1 }),
  s('chrysalis', 'chrysalises and cocoons', ['insects', 'strange'], 3, { taxon: 'Lepidoptera', term: PUPA, stage: 'pupa', text: ['butterfly chrysalis hanging'], scale: 'macro', moods: ['mysterious', 'melancholic'], colours: ['green', 'brown', 'ochre'], tags: ['folded wings', 'suspended form', 'smooth casing'], habitat: 'canopy' }),
  s('bagworm', 'bagworm cases', ['insects', 'strange', 'hidden'], 5, { taxon: 'Psychidae', text: ['bagworm case Psychidae'], ja: ['ミノムシ'], scale: 'macro', moods: ['whimsical', 'eerie', 'nostalgic'], colours: ['brown', 'grey'], tags: ['bundled twigs', 'hanging form', 'spiral stacking'], habitat: 'canopy' }),
  s('firefly', 'fireflies', ['insects', 'jpnature'], 3, { taxon: 'Lampyridae', text: ['firefly long exposure forest'], ja: ['ホタル'], moods: ['mysterious', 'nostalgic', 'peaceful'], colours: ['black', 'green', 'ochre'], tags: ['points of light', 'soft glow', 'darkness'], habitat: 'stream', cx: 1 }),

  // ───────── fungi, lichens, mosses
  s('bracket-fungi', 'bracket fungi on dead wood', ['fungi', 'textures'], 2, { taxon: 'Polyporales', text: ['bracket fungus dead wood', 'Trametes versicolor'], ja: ['サルノコシカケ'], moods: ['peaceful', 'melancholic'], colours: ['brown', 'ochre', 'grey'], tags: ['overlapping shelves', 'concentric bands', 'fan shapes'], habitat: 'deadwood' }),
  s('slime-mould', 'slime moulds', ['fungi', 'strange', 'hidden', 'micro'], 5, { taxon: 'Myxomycetes', text: ['slime mold sporangia macro', 'Myxomycetes'], ja: ['変形菌', '粘菌'], scale: 'macro', moods: ['eerie', 'whimsical', 'mysterious'], colours: ['ochre', 'pink', 'white', 'black'], tags: ['beaded stalks', 'iridescence', 'net-like veins'], habitat: 'deadwood', cx: 3 }),
  s('birds-nest-fungi', "bird's-nest fungi", ['fungi', 'strange'], 5, { taxon: 'Cyathus', text: ['Cyathus bird nest fungus'], scale: 'macro', moods: ['whimsical'], colours: ['brown', 'grey'], tags: ['tiny cups', 'eggs in a bowl', 'fluted rim'], habitat: 'deadwood', cx: 1 }),
  s('mycena', 'bonnet mushrooms', ['fungi'], 3, { taxon: 'Mycena', text: ['Mycena mushrooms moss'], scale: 'macro', moods: ['peaceful', 'whimsical', 'mysterious'], colours: ['white', 'grey', 'brown'], tags: ['translucent caps', 'thin stems', 'gill lines'], habitat: 'deadwood' }),
  s('earthstar', 'earthstars', ['fungi', 'strange'], 4, { taxon: 'Geastrum', text: ['Geastrum earthstar'], ja: ['ツチグリ'], moods: ['whimsical', 'eerie'], colours: ['brown', 'ochre'], tags: ['star-shaped rays', 'central sphere', 'cracked skin'], habitat: 'litter' }),
  s('coral-fungi', 'coral and club fungi', ['fungi', 'strange'], 4, { taxon: 'Clavariaceae', text: ['coral fungus Clavaria'], moods: ['whimsical', 'mysterious'], colours: ['ochre', 'white', 'pink'], tags: ['branching forms', 'upright clubs', 'soft tips'], habitat: 'litter' }),
  s('stinkhorn', 'stinkhorns and lattice fungi', ['fungi', 'strange'], 5, { taxon: 'Phallaceae', text: ['Phallaceae veiled stinkhorn', 'Clathrus lattice fungus'], ja: ['キヌガサタケ'], moods: ['eerie', 'whimsical'], colours: ['white', 'red', 'ochre'], tags: ['lace veil', 'lattice cage', 'strange silhouette'], habitat: 'litter', cx: 3 }),
  s('xylaria', "dead man's fingers and candlesnuff fungi", ['fungi', 'strange'], 4, { taxon: 'Xylaria', text: ['Xylaria hypoxylon'], scale: 'macro', moods: ['eerie', 'melancholic'], colours: ['black', 'white', 'grey'], tags: ['antler shapes', 'charred texture', 'upright fingers'], habitat: 'deadwood' }),
  s('cordyceps', 'zombie-ant and other insect-borne fungi', ['fungi', 'strange', 'hidden'], 5, { taxon: 'Ophiocordycipitaceae', text: ['Ophiocordyceps insect fungus'], ja: ['冬虫夏草'], scale: 'macro', moods: ['eerie'], colours: ['brown', 'ochre', 'white'], tags: ['stalk from a body', 'fine filaments', 'frozen pose'], habitat: 'litter', cx: 3 }),
  s('cladonia', 'pixie-cup and reindeer lichens', ['fungi', 'textures', 'micro'], 3, { taxon: 'Cladonia', text: ['Cladonia pixie cup lichen'], ja: ['ハナゴケ'], scale: 'macro', moods: ['whimsical', 'peaceful'], colours: ['grey', 'green', 'red'], tags: ['tiny goblets', 'branching thickets', 'powdery surface'], habitat: 'stone' }),
  s('usnea', 'beard lichens hanging from branches', ['fungi', 'forests', 'textures'], 3, { taxon: 'Usnea', text: ['Usnea beard lichen branch'], ja: ['サルオガセ'], moods: ['mysterious', 'melancholic'], colours: ['grey', 'green'], tags: ['hanging threads', 'tangled lines', 'mist'], habitat: 'canopy' }),
  s('crust-lichen', 'map lichens on stone', ['fungi', 'textures', 'wabisabi'], 4, { taxon: 'Rhizocarpon', text: ['crustose lichen rock', 'lichen old stone wall'], ja: ['地衣類 岩'], scale: 'macro', moods: ['melancholic', 'peaceful'], colours: ['ochre', 'grey', 'black'], tags: ['mosaic patches', 'dark borders', 'slow growth'], habitat: 'stone', cx: 1 }),
  s('moss-capsules', 'mosses raising their spore capsules', ['fungi', 'micro', 'textures'], 2, { taxon: 'Bryophyta', text: ['moss sporophyte macro', 'moss capsules backlit'], ja: ['苔 胞子体', '苔'], scale: 'macro', moods: ['peaceful'], colours: ['green', 'ochre'], tags: ['hair-thin stalks', 'nodding capsules', 'velvet cushion'], habitat: 'stone' }),
  s('liverwort', 'liverworts', ['fungi', 'plants', 'hidden'], 4, { taxon: 'Marchantiophyta', text: ['Marchantia liverwort gemma cups'], ja: ['ゼニゴケ'], scale: 'macro', moods: ['mysterious', 'whimsical'], colours: ['green'], tags: ['lobed ribbons', 'tiny umbrellas', 'gemma cups'], habitat: 'stream' }),

  // ───────── plants & botany
  s('fiddlehead', 'unfurling fern fiddleheads', ['plants', 'jpnature'], 2, { taxon: 'Polypodiopsida', text: ['fern fiddlehead unfurling', 'fern crozier'], ja: ['ゼンマイ 新芽', 'シダ 新芽'], scale: 'macro', moods: ['peaceful', 'whimsical'], colours: ['green', 'brown'], tags: ['spiral', 'fine hairs', 'curved shapes'], habitat: 'forest' }),
  s('horsetail', 'horsetails', ['plants', 'strange'], 3, { taxon: 'Equisetum', text: ['Equisetum strobilus', 'horsetail stems dew'], ja: ['ツクシ', 'スギナ'], moods: ['peaceful', 'nostalgic'], colours: ['green', 'ochre'], tags: ['jointed stems', 'whorled branches', 'cone tip'], habitat: 'wetland' }),
  s('sundew', 'sundews', ['plants', 'strange'], 4, { taxon: 'Drosera', text: ['Drosera sundew macro'], ja: ['モウセンゴケ'], scale: 'macro', moods: ['eerie', 'whimsical'], colours: ['red', 'green'], tags: ['glistening droplets', 'radiating tentacles', 'trapped insect'], habitat: 'wetland', cx: 3 }),
  s('arisaema', 'cobra lilies', ['plants', 'jpnature', 'strange'], 4, { taxon: 'Arisaema', text: ['Arisaema spathe'], ja: ['マムシグサ', 'ウラシマソウ'], moods: ['mysterious', 'eerie'], colours: ['green', 'black', 'brown'], tags: ['hooded spathe', 'striped tube', 'whip-like thread'], habitat: 'forest' }),
  s('ghost-plant', 'ghost-white plants without chlorophyll', ['plants', 'jpnature', 'strange', 'hidden'], 5, { taxon: 'Monotropastrum humile', text: ['Monotropastrum humile', 'Monotropa uniflora'], ja: ['ギンリョウソウ'], moods: ['eerie', 'mysterious', 'melancholic'], colours: ['white', 'black'], tags: ['waxy translucency', 'nodding head', 'pale against dark'], habitat: 'litter', cx: 1 }),
  s('higanbana', 'red spider lilies', ['plants', 'jpnature', 'ruraljp'], 2, { taxon: 'Lycoris radiata', text: ['Lycoris radiata rice field'], ja: ['彼岸花', '曼珠沙華'], moods: ['melancholic', 'nostalgic', 'eerie'], colours: ['red', 'green'], tags: ['curled petals', 'long stamens', 'radial burst'], habitat: 'satoyama', cx: 3 }),
  s('lotus-pod', 'lotus seed pods', ['plants', 'wabisabi', 'strange'], 3, { taxon: 'Nelumbo nucifera', term: FRUIT, stage: 'fruit', text: ['dried lotus seed pod', 'withered lotus pond winter'], ja: ['枯れ蓮', '蓮の実'], moods: ['melancholic', 'eerie', 'peaceful'], colours: ['brown', 'ochre', 'black'], tags: ['perforated disc', 'bent stems', 'decay'], habitat: 'pond' }),
  s('physalis', 'skeletonised lantern husks', ['plants', 'wabisabi', 'textures'], 3, { taxon: 'Alkekengi officinarum', term: FRUIT, stage: 'fruit', text: ['Physalis alkekengi skeleton husk', 'chinese lantern skeleton'], ja: ['ホオズキ 透かし'], scale: 'macro', moods: ['nostalgic', 'melancholic'], colours: ['red', 'ochre'], tags: ['lace cage', 'vein network', 'berry inside'], habitat: 'satoyama', cx: 3 }),
  s('skeleton-leaves', 'skeleton leaves', ['plants', 'textures', 'wabisabi'], 3, { text: ['skeleton leaf', 'leaf skeleton veins'], ja: ['葉脈標本', '落ち葉 葉脈'], scale: 'macro', moods: ['melancholic', 'peaceful'], colours: ['brown', 'white', 'grey'], tags: ['vein network', 'transparency', 'fragility'], habitat: 'litter', cx: 3 }),
  s('seed-dispersal', 'seeds built to fly, float and cling', ['plants', 'micro', 'textures'], 3, { text: ['seed dispersal pappus macro', 'winged seed samara', 'burdock burr hooks', 'milkweed seeds pod'], ja: ['種子 綿毛'], scale: 'macro', moods: ['peaceful', 'whimsical'], colours: ['white', 'brown', 'ochre'], tags: ['feathery parachutes', 'hooks', 'wings', 'radial symmetry'], habitat: 'meadow' }),
  s('orchid-wild', 'small wild orchids', ['plants'], 3, { taxon: 'Orchidaceae', text: ['wild orchid forest floor'], ja: ['野生ラン'], scale: 'macro', moods: ['peaceful', 'mysterious'], colours: ['pink', 'white', 'green'], tags: ['asymmetric petals', 'lip and spur', 'delicate stem'], habitat: 'forest' }),
  s('yaso', 'roadside wild herbs of Japan', ['plants', 'jpnature', 'ruraljp'], 2, { taxon: 'Petasites japonicus', text: ['Petasites japonicus fukinoto'], ja: ['野草', 'フキノトウ', '山野草'], moods: ['nostalgic', 'peaceful'], colours: ['green', 'ochre'], tags: ['rounded leaves', 'bud clusters', 'low growth'], habitat: 'satoyama' }),
  s('roots', 'exposed tree roots', ['plants', 'forests', 'textures'], 2, { text: ['exposed tree roots forest path', 'buttress roots moss'], ja: ['木の根 山道'], scale: 'env', moods: ['mysterious', 'peaceful'], colours: ['brown', 'green'], tags: ['tangled lines', 'gripping forms', 'rhythm'], habitat: 'forest', cx: 3 }),

  // ───────── amphibians & reptiles
  s('tree-frog', 'tree frogs', ['herps', 'wildlife'], 1, { taxon: 'Hylidae', text: ['tree frog on leaf'], ja: ['アマガエル'], moods: ['whimsical', 'peaceful'], colours: ['green'], tags: ['toe pads', 'rounded body', 'tucked limbs'], habitat: 'wetland', cx: 1 }),
  s('foam-nest', 'foam-nesting tree frogs', ['herps', 'jpnature', 'strange'], 4, { taxon: 'Rhacophoridae', text: ['Rhacophorus foam nest', 'Zhangixalus arboreus'], ja: ['モリアオガエル 卵塊'], moods: ['whimsical', 'mysterious'], colours: ['green', 'white'], tags: ['foam mass', 'overhanging branch', 'long fingers'], habitat: 'pond' }),
  s('fire-newt', 'Japanese fire-bellied newts', ['herps', 'jpnature'], 4, { taxon: 'Cynops pyrrhogaster', text: ['Cynops pyrrhogaster'], ja: ['アカハライモリ'], moods: ['mysterious', 'whimsical'], colours: ['black', 'red'], tags: ['mottled belly', 'paddle tail', 'pebbled skin'], habitat: 'pond' }),
  s('salamander', 'salamanders', ['herps', 'hidden'], 3, { taxon: 'Caudata', text: ['salamander leaf litter', 'salamander under log'], ja: ['サンショウウオ'], moods: ['mysterious', 'peaceful'], colours: ['black', 'brown', 'ochre'], tags: ['glossy skin', 's-curve body', 'splayed toes'], habitat: 'litter' }),
  s('frog-eggs', 'frog spawn', ['herps', 'micro', 'hidden'], 4, { taxon: 'Anura', term: EGG, stage: 'egg', text: ['frog spawn pond', 'frogspawn macro embryo'], ja: ['カエル 卵'], scale: 'macro', moods: ['mysterious', 'peaceful'], colours: ['black', 'grey', 'green'], tags: ['clustered spheres', 'transparency', 'dark centres'], habitat: 'pond', cx: 1 }),
  s('tadpole', 'tadpoles', ['herps'], 3, { taxon: 'Anura', term: LARVA, stage: 'larva', text: ['tadpoles shallow water'], ja: ['オタマジャクシ'], moods: ['whimsical', 'nostalgic'], colours: ['black', 'brown'], tags: ['comma shapes', 'schooling rhythm', 'ripples'], habitat: 'pond', cx: 1 }),
  s('gecko', 'geckos', ['herps', 'wildlife'], 2, { taxon: 'Gekkonidae', text: ['gecko on wall night'], ja: ['ヤモリ'], moods: ['whimsical', 'mysterious'], colours: ['grey', 'brown'], tags: ['splayed toes', 'granular skin', 'large eyes'], habitat: 'ruin' }),
  s('snake', 'rat snakes and their kin', ['herps', 'wildlife'], 2, { taxon: 'Colubridae', text: ['snake coiled leaf litter'], ja: ['アオダイショウ', 'ヤマカガシ'], moods: ['mysterious', 'eerie'], colours: ['brown', 'green', 'ochre'], tags: ['coils', 'scale rows', 'flowing line'], habitat: 'satoyama', cx: 3 }),
  s('snake-shed', 'shed snake skins', ['herps', 'textures', 'wabisabi'], 4, { taxon: 'Serpentes', term: MOLT, stage: 'molt', text: ['snake shed skin'], ja: ['蛇の抜け殻'], scale: 'macro', moods: ['eerie', 'melancholic'], colours: ['white', 'grey'], tags: ['scale lattice', 'translucent film', 'crumpled ribbon'], habitat: 'stone', cx: 3 }),
  s('toad', 'toads', ['herps'], 1, { taxon: 'Bufonidae', text: ['toad forest floor'], ja: ['ヒキガエル'], moods: ['whimsical', 'peaceful'], colours: ['brown', 'ochre'], tags: ['warty skin', 'squat mass', 'heavy brow'], habitat: 'litter' }),

  // ───────── birds
  s('owl', 'owls at roost', ['birds', 'wildlife'], 2, { taxon: 'Strigiformes', text: ['owl roosting tree hollow'], ja: ['フクロウ'], moods: ['mysterious', 'peaceful'], colours: ['brown', 'grey'], tags: ['facial disc', 'bark-like plumage', 'compact silhouette'], habitat: 'canopy' }),
  s('heron', 'herons and egrets', ['birds', 'jpnature'], 1, { taxon: 'Ardeidae', text: ['heron reeds mist', 'egret rice paddy'], ja: ['サギ 田んぼ', 'アオサギ'], moods: ['peaceful', 'melancholic'], colours: ['white', 'grey', 'green'], tags: ['s-curve neck', 'long legs', 'stillness'], habitat: 'wetland', cx: 1 }),
  s('kingfisher', 'kingfishers', ['birds'], 1, { taxon: 'Alcedinidae', text: ['kingfisher perched branch'], ja: ['カワセミ'], moods: ['peaceful', 'whimsical'], colours: ['blue', 'ochre'], tags: ['dagger bill', 'compact body', 'vivid contrast'], habitat: 'stream', cx: 1 }),
  s('nightjar', 'nightjars and frogmouths in disguise', ['birds', 'strange'], 4, { taxon: 'Caprimulgiformes', text: ['nightjar camouflage ground', 'frogmouth camouflage branch'], ja: ['ヨタカ'], moods: ['mysterious', 'eerie'], colours: ['brown', 'grey'], tags: ['camouflage', 'broken outline', 'half-closed eye'], habitat: 'litter', cx: 3 }),
  s('feathers', 'fallen feathers', ['birds', 'textures', 'wabisabi'], 3, { taxon: 'Aves', term: FEATHER, stage: 'feather', text: ['feather macro barbs', 'feather on moss'], ja: ['羽根 落ちている'], scale: 'macro', moods: ['melancholic', 'peaceful'], colours: ['grey', 'white', 'brown'], tags: ['barb lines', 'soft edge', 'central shaft'], habitat: 'litter' }),
  s('bird-nest', 'bird nests', ['birds', 'hidden', 'textures'], 3, { taxon: 'Aves', term: CONSTRUCTION, stage: 'nest', text: ['bird nest woven grass', 'penduline tit nest'], ja: ['鳥の巣'], moods: ['nostalgic', 'peaceful'], colours: ['brown', 'ochre'], tags: ['woven fibres', 'bowl form', 'layered materials'], habitat: 'canopy', cx: 3 }),
  s('grebe', 'grebes', ['birds'], 2, { taxon: 'Podicipedidae', text: ['grebe floating nest'], ja: ['カイツブリ'], moods: ['peaceful', 'whimsical'], colours: ['brown', 'grey', 'black'], tags: ['low waterline', 'reflections', 'floating nest'], habitat: 'pond', cx: 1 }),

  // ───────── other wildlife
  s('bat', 'bats at roost', ['wildlife', 'hidden'], 3, { taxon: 'Chiroptera', text: ['bat roosting cave', 'bats hanging'], ja: ['コウモリ 洞窟'], moods: ['eerie', 'mysterious'], colours: ['brown', 'black'], tags: ['folded wings', 'hanging clusters', 'membrane and bone'], habitat: 'cave' }),
  s('tanuki', 'tanuki', ['wildlife', 'jpnature', 'ruraljp'], 3, { taxon: 'Nyctereutes viverrinus', text: ['Nyctereutes viverrinus'], ja: ['タヌキ'], moods: ['whimsical', 'nostalgic'], colours: ['brown', 'grey'], tags: ['masked face', 'round body', 'shaggy coat'], habitat: 'satoyama' }),
  s('serow', 'Japanese serows', ['wildlife', 'jpnature'], 4, { taxon: 'Capricornis crispus', text: ['Capricornis crispus'], ja: ['ニホンカモシカ'], moods: ['mysterious', 'peaceful'], colours: ['grey', 'brown', 'white'], tags: ['shaggy mass', 'short horns', 'steady stare'], habitat: 'forest' }),
  s('land-snail', 'land snails', ['wildlife', 'hidden'], 2, { taxon: 'Stylommatophora', text: ['land snail shell moss', 'snail on wet leaf'], ja: ['カタツムリ'], scale: 'macro', moods: ['peaceful', 'whimsical'], colours: ['brown', 'ochre', 'green'], tags: ['spiral', 'glistening trail', 'soft and hard'], habitat: 'litter', cx: 1 }),
  s('snail-eggs', 'snail and slug eggs', ['wildlife', 'micro', 'hidden', 'strange'], 5, { taxon: 'Gastropoda', term: EGG, stage: 'egg', text: ['snail eggs', 'slug eggs under log'], scale: 'macro', moods: ['mysterious', 'eerie'], colours: ['white', 'grey'], tags: ['pearl clusters', 'transparency', 'repetition'], habitat: 'litter', cx: 1 }),
  s('sawagani', 'freshwater crabs of mountain streams', ['wildlife', 'jpnature', 'hidden'], 4, { taxon: 'Geothelphusa dehaani', text: ['Geothelphusa dehaani'], ja: ['サワガニ'], moods: ['whimsical', 'peaceful'], colours: ['red', 'ochre', 'blue'], tags: ['angular legs', 'smooth carapace', 'wet stones'], habitat: 'stream' }),
  s('millipede', 'millipedes and pill millipedes', ['wildlife', 'hidden', 'strange'], 3, { taxon: 'Diplopoda', text: ['millipede coiled', 'pill millipede rolled'], ja: ['ヤスデ'], scale: 'macro', moods: ['eerie', 'whimsical'], colours: ['black', 'brown', 'ochre'], tags: ['repeating segments', 'tight coil', 'rippling legs'], habitat: 'litter', cx: 3 }),
  s('isopod', 'woodlice under bark', ['wildlife', 'hidden', 'micro'], 3, { taxon: 'Oniscidea', text: ['woodlice under bark', 'isopod macro'], ja: ['ダンゴムシ'], scale: 'macro', moods: ['whimsical'], colours: ['grey', 'ochre'], tags: ['plated armour', 'oval form', 'clusters'], habitat: 'deadwood' }),
  s('nudibranch', 'sea slugs', ['wildlife', 'strange'], 3, { taxon: 'Nudibranchia', text: ['nudibranch'], ja: ['ウミウシ'], scale: 'macro', moods: ['whimsical', 'mysterious'], colours: ['blue', 'ochre', 'white', 'pink'], tags: ['frilled gills', 'soft horns', 'bold pattern'], habitat: 'coast', cx: 3 }),
  s('bones', 'bones and skulls found in the wild', ['wildlife', 'wabisabi', 'strange'], 4, { taxon: 'Mammalia', term: BONE, stage: 'bone', text: ['animal skull forest floor moss', 'deer skull found'], moods: ['eerie', 'melancholic'], colours: ['white', 'ochre', 'green'], tags: ['hollow sockets', 'suture lines', 'weathered surface'], habitat: 'litter', cx: 3 }),
  s('tracks', 'animal tracks in mud and snow', ['wildlife', 'textures', 'hidden'], 3, { taxon: 'Mammalia', term: TRACK, stage: 'track', text: ['animal tracks mud', 'footprints snow forest'], ja: ['動物 足跡 雪'], moods: ['mysterious', 'melancholic'], colours: ['brown', 'white', 'grey'], tags: ['pressed shapes', 'trail rhythm', 'soft edges'], habitat: 'wetland', cx: 1 }),
  s('velvet-worm', 'velvet worms', ['wildlife', 'strange', 'hidden'], 5, { taxon: 'Onychophora', text: ['Onychophora velvet worm'], scale: 'macro', moods: ['eerie', 'whimsical'], colours: ['blue', 'brown', 'red'], tags: ['velvet skin', 'stubby legs', 'soft antennae'], habitat: 'deadwood' }),
  s('hammerhead-worm', 'hammerhead flatworms', ['wildlife', 'strange', 'hidden'], 5, { taxon: 'Bipalium', text: ['Bipalium hammerhead worm'], ja: ['コウガイビル'], scale: 'macro', moods: ['eerie'], colours: ['ochre', 'brown', 'black'], tags: ['ribbon body', 'fan-shaped head', 'long stripe'], habitat: 'litter', cx: 1 }),
  s('glass-frog', 'glass frogs', ['herps', 'strange'], 5, { taxon: 'Centrolenidae', text: ['Centrolenidae glass frog'], scale: 'macro', moods: ['whimsical', 'mysterious'], colours: ['green', 'white'], tags: ['transparency', 'visible organs', 'leaf underside'], habitat: 'stream' }),

  // ───────── large mammals — iNaturalist's best-liked observations + Commons quality images
  s('deer', 'deer', ['mammals', 'wildlife'], 1, { taxon: 'Cervidae', text: ['Cervus elaphus', 'Capreolus capreolus', 'Dama dama', 'Odocoileus'], quality: true, popular: true, moods: ['peaceful', 'mysterious'], colours: ['brown', 'ochre'], tags: ['branching antlers', 'slender legs', 'alert ears'], habitat: 'forest' }),
  s('sika', 'sika deer', ['mammals', 'jpnature', 'wildlife'], 2, { taxon: 'Cervus nippon', text: ['Cervus nippon'], ja: ['ニホンジカ', 'エゾシカ'], quality: true, popular: true, moods: ['peaceful', 'nostalgic'], colours: ['brown', 'white'], tags: ['spotted coat', 'white rump', 'slim neck'], habitat: 'forest' }),
  s('moose', 'moose and reindeer', ['mammals', 'wildlife'], 2, { taxon: 'Alces alces', text: ['Alces alces', 'Rangifer tarandus'], quality: true, popular: true, moods: ['mysterious', 'melancholic'], colours: ['brown', 'grey'], tags: ['palmate antlers', 'long muzzle', 'heavy shoulders'], habitat: 'wetland' }),
  s('boar', 'wild boar', ['mammals', 'wildlife'], 2, { taxon: 'Sus scrofa', text: ['Sus scrofa'], ja: ['イノシシ'], quality: true, popular: true, moods: ['whimsical', 'mysterious'], colours: ['brown', 'black'], tags: ['wedge-shaped head', 'bristled back', 'striped piglets'], habitat: 'forest' }),
  s('bear', 'bears', ['mammals', 'wildlife'], 2, { taxon: 'Ursidae', text: ['Ursus arctos', 'Ursus americanus', 'Ursus thibetanus', 'Ursus maritimus'], ja: ['ヒグマ', 'ツキノワグマ'], quality: true, popular: true, moods: ['mysterious', 'peaceful'], colours: ['brown', 'black', 'white'], tags: ['rounded mass', 'heavy paws', 'small eyes'], habitat: 'forest', cx: 1 }),
  s('wild-canid', 'foxes, wolves and wild dogs', ['mammals', 'wildlife'], 1, { taxon: 'Canidae', text: ['Vulpes vulpes', 'Canis lupus', 'Lycaon pictus', 'Vulpes lagopus'], ja: ['キタキツネ'], quality: true, popular: true, moods: ['whimsical', 'mysterious'], colours: ['ochre', 'grey', 'white'], tags: ['pointed muzzle', 'brush tail', 'trotting gait'], habitat: 'meadow' }),
  s('big-cat', 'wild cats', ['mammals', 'wildlife'], 2, { taxon: 'Felidae', text: ['Panthera leo', 'Panthera pardus', 'Lynx lynx', 'Acinonyx jubatus', 'Panthera tigris', 'Puma concolor'], quality: true, popular: true, moods: ['mysterious', 'peaceful'], colours: ['ochre', 'brown', 'black'], tags: ['coiled posture', 'rosette pattern', 'shoulder blades'], habitat: 'meadow', cx: 3 }),
  s('small-cat', 'small wild cats', ['mammals', 'wildlife', 'strange'], 4, { taxon: 'Felinae', text: ['Otocolobus manul', 'Leptailurus serval', 'Caracal caracal', 'Felis silvestris', 'Prionailurus bengalensis'], ja: ['ツシマヤマネコ'], quality: true, popular: true, moods: ['whimsical', 'mysterious'], colours: ['grey', 'ochre'], tags: ['flat face', 'tufted ears', 'thick tail'], habitat: 'stone' }),
  s('equid', 'zebras and wild horses', ['mammals', 'wildlife'], 2, { taxon: 'Equidae', text: ['Equus quagga', 'Equus grevyi', 'Equus ferus przewalskii', 'Equus kiang'], quality: true, popular: true, moods: ['peaceful', 'whimsical'], colours: ['black', 'white', 'ochre'], tags: ['stripe rhythm', 'arched neck', 'upright mane'], habitat: 'meadow', cx: 3 }),
  s('antelope', 'antelopes, wild goats and sheep', ['mammals', 'wildlife'], 2, { taxon: 'Bovidae', text: ['Capra ibex', 'Rupicapra rupicapra', 'Oryx gazella', 'Aepyceros melampus', 'Tragelaphus strepsiceros', 'Ovis canadensis'], quality: true, popular: true, moods: ['peaceful', 'mysterious'], colours: ['brown', 'ochre', 'white'], tags: ['curved horns', 'cliff stance', 'facial markings'], habitat: 'stone' }),
  s('bison', 'bison, buffalo and musk oxen', ['mammals', 'wildlife'], 3, { taxon: 'Bovini', text: ['Bison bonasus', 'Bison bison', 'Syncerus caffer', 'Ovibos moschatus', 'Bos mutus'], quality: true, popular: true, moods: ['mysterious', 'melancholic'], colours: ['brown', 'black'], tags: ['humped shoulders', 'shaggy mane', 'massive head'], habitat: 'meadow', cx: 1 }),
  s('elephant', 'elephants', ['mammals', 'wildlife'], 1, { taxon: 'Elephantidae', text: ['Loxodonta africana', 'Elephas maximus'], quality: true, popular: true, moods: ['peaceful', 'nostalgic'], colours: ['grey', 'brown'], tags: ['wrinkled skin', 'fan ears', 'column legs'], habitat: 'meadow' }),
  s('rhino-hippo', 'rhinos, hippos and tapirs', ['mammals', 'wildlife', 'strange'], 3, { taxon: 'Rhinocerotidae', text: ['Ceratotherium simum', 'Diceros bicornis', 'Rhinoceros unicornis', 'Hippopotamus amphibius', 'Tapirus terrestris', 'Tapirus indicus'], quality: true, popular: true, moods: ['whimsical', 'mysterious'], colours: ['grey', 'brown'], tags: ['armour-like folds', 'barrel body', 'short legs'], habitat: 'wetland', cx: 1 }),
  s('giraffe', 'giraffes and okapis', ['mammals', 'wildlife'], 2, { taxon: 'Giraffidae', text: ['Giraffa', 'Okapia johnstoni'], quality: true, popular: true, moods: ['whimsical', 'peaceful'], colours: ['ochre', 'brown', 'white'], tags: ['patchwork coat', 'long diagonals', 'ossicones'], habitat: 'meadow', cx: 3 }),
  s('macaque', 'Japanese macaques', ['mammals', 'jpnature', 'wildlife'], 2, { taxon: 'Macaca fuscata', text: ['Macaca fuscata'], ja: ['ニホンザル'], quality: true, popular: true, moods: ['whimsical', 'nostalgic', 'peaceful'], colours: ['grey', 'red', 'white'], tags: ['expressive face', 'huddled group', 'thick fur'], habitat: 'forest' }),
  s('primate', 'apes, monkeys and lemurs', ['mammals', 'wildlife'], 2, { taxon: 'Primates', text: ['Gorilla beringei', 'Pongo', 'Lemur catta', 'Mandrillus sphinx', 'Propithecus', 'Nasalis larvatus', 'Theropithecus gelada'], quality: true, popular: true, moods: ['whimsical', 'melancholic'], colours: ['brown', 'black', 'ochre'], tags: ['hands and gesture', 'expressive face', 'long limbs'], habitat: 'canopy', cx: 3 }),
  s('seal', 'seals, sea lions and walruses', ['mammals', 'wildlife'], 2, { taxon: 'Pinnipedia', text: ['Phoca vitulina', 'Halichoerus grypus', 'Mirounga', 'Odobenus rosmarus', 'Zalophus californianus'], ja: ['ゴマフアザラシ'], quality: true, popular: true, moods: ['whimsical', 'peaceful'], colours: ['grey', 'brown', 'blue'], tags: ['spindle body', 'whiskers', 'wet sheen'], habitat: 'coast', cx: 1 }),
  s('whale', 'whales and dolphins', ['mammals', 'wildlife'], 3, { taxon: 'Cetacea', text: ['Megaptera novaeangliae', 'Orcinus orca', 'Physeter macrocephalus', 'Tursiops truncatus'], quality: true, popular: true, moods: ['mysterious', 'peaceful'], colours: ['blue', 'grey', 'black'], tags: ['fluke silhouette', 'arched back', 'water breaking'], habitat: 'coast', cx: 1 }),
  s('mustelid', 'otters, badgers and martens', ['mammals', 'wildlife', 'hidden'], 3, { taxon: 'Mustelidae', text: ['Lutra lutra', 'Meles meles', 'Martes martes', 'Enhydra lutris', 'Gulo gulo', 'Mustela erminea'], ja: ['ニホンアナグマ', 'ホンドテン'], quality: true, popular: true, moods: ['whimsical', 'mysterious'], colours: ['brown', 'black', 'white'], tags: ['long flexible body', 'short legs', 'masked face'], habitat: 'stream' }),
  s('kangaroo', 'kangaroos, wombats and koalas', ['mammals', 'wildlife'], 2, { taxon: 'Diprotodontia', text: ['Macropus giganteus', 'Osphranter rufus', 'Vombatus ursinus', 'Phascolarctos cinereus'], quality: true, popular: true, moods: ['whimsical', 'peaceful'], colours: ['grey', 'brown', 'ochre'], tags: ['balancing tail', 'folded forelimbs', 'rounded bulk'], habitat: 'meadow', cx: 1 }),
  s('odd-mammal', 'anteaters, sloths, pangolins and armadillos', ['mammals', 'wildlife', 'strange'], 4, { taxon: 'Pilosa', text: ['Myrmecophaga tridactyla', 'Bradypus', 'Manis', 'Dasypus novemcinctus', 'Orycteropus afer', 'Tamandua'], quality: true, popular: true, moods: ['whimsical', 'eerie'], colours: ['grey', 'brown', 'ochre'], tags: ['strange silhouette', 'overlapping scales', 'hooked claws'], habitat: 'canopy', cx: 3 }),
  s('camelid', 'camels, guanacos and vicuñas', ['mammals', 'wildlife'], 3, { taxon: 'Camelidae', text: ['Camelus bactrianus', 'Camelus dromedarius', 'Lama guanicoe', 'Vicugna vicugna'], quality: true, popular: true, moods: ['peaceful', 'nostalgic'], colours: ['ochre', 'brown'], tags: ['long neck curve', 'humps', 'knobbly knees'], habitat: 'stone' }),
  s('steppe-oddity', 'saigas, takins and other improbable grazers', ['mammals', 'wildlife', 'strange'], 5, { taxon: 'Saiga tatarica', text: ['Saiga tatarica', 'Budorcas taxicolor', 'Pantholops hodgsonii', 'Litocranius walleri', 'Hydropotes inermis', 'Babyrousa'], quality: true, popular: true, moods: ['eerie', 'whimsical'], colours: ['ochre', 'brown', 'grey'], tags: ['strange silhouette', 'swollen nose', 'tusks or odd horns'], habitat: 'meadow' }),

  // ───────── microscopic worlds
  s('diatoms', 'diatoms', ['micro', 'strange'], 5, { taxon: 'Bacillariophyceae', text: ['diatoms microscope', 'diatom arrangement darkfield'], ja: ['珪藻'], bhl: 'Diatomaceae', scale: 'macro', moods: ['mysterious', 'peaceful'], colours: ['ochre', 'blue', 'black'], tags: ['glass geometry', 'radial symmetry', 'fine striation'], habitat: 'pond', cx: 3 }),
  s('rotifers', 'rotifers', ['micro', 'hidden'], 5, { taxon: 'Rotifera', text: ['rotifer microscope'], ja: ['ワムシ'], scale: 'macro', moods: ['whimsical', 'mysterious'], colours: ['grey', 'ochre'], tags: ['wheel crown', 'transparent body', 'telescoping foot'], habitat: 'pond' }),
  s('ciliates', 'ciliates', ['micro', 'hidden', 'strange'], 5, { taxon: 'Ciliophora', text: ['Vorticella microscope', 'Stentor ciliate', 'Paramecium darkfield'], ja: ['ツリガネムシ', 'ゾウリムシ'], scale: 'macro', moods: ['whimsical', 'mysterious'], colours: ['grey', 'green', 'blue'], tags: ['bell shapes', 'coiled stalk', 'beating fringe'], habitat: 'pond' }),
  s('desmids', 'desmids and other green algae', ['micro', 'plants'], 5, { taxon: 'Desmidiales', text: ['Micrasterias desmid', 'Closterium microscope', 'Volvox colony'], ja: ['ミカヅキモ'], scale: 'macro', moods: ['peaceful', 'whimsical'], colours: ['green'], tags: ['mirror symmetry', 'lobed plates', 'crescent'], habitat: 'pond', cx: 3 }),
  s('water-flea', 'water fleas and copepods', ['micro', 'hidden'], 4, { taxon: 'Cladocera', text: ['Daphnia microscope', 'copepod with eggs microscope'], ja: ['ミジンコ'], scale: 'macro', moods: ['whimsical'], colours: ['grey', 'ochre'], tags: ['transparent shell', 'branching antennae', 'visible eggs'], habitat: 'pond' }),
  s('tardigrade', 'water bears', ['micro', 'strange', 'hidden'], 5, { taxon: 'Tardigrada', text: ['tardigrade microscope', 'tardigrade moss'], ja: ['クマムシ'], scale: 'macro', moods: ['whimsical'], colours: ['grey', 'ochre'], tags: ['plump segments', 'clawed stubs', 'slow gait'], habitat: 'stone', cx: 1 }),
  s('pollen', 'pollen grains and spores', ['micro', 'plants', 'textures'], 4, { text: ['pollen grains scanning electron microscope', 'fern sporangia microscope', 'moss leaf cells microscope'], scale: 'macro', moods: ['mysterious'], colours: ['grey', 'ochre', 'green'], tags: ['spiked spheres', 'pitted surface', 'cell grid'], habitat: 'meadow', cx: 3 }),
  s('insect-wings', 'insect wings in transmitted light', ['micro', 'insects', 'textures'], 4, { text: ['insect wing microscope venation', 'dragonfly wing detail macro', 'butterfly wing scales microscope'], ja: ['翅脈'], scale: 'macro', moods: ['mysterious', 'peaceful'], colours: ['ochre', 'grey', 'blue'], tags: ['cell lattice', 'transparency', 'overlapping scales'], habitat: 'meadow', cx: 3 }),
  s('radiolaria', 'radiolarians and foraminifera', ['micro', 'strange', 'sciillus'], 5, { text: ['Radiolaria microscope', 'foraminifera microscope', 'Haeckel Radiolaria'], bhl: 'Radiolaria', kind: 'photo', scale: 'macro', moods: ['mysterious'], colours: ['white', 'grey', 'black'], tags: ['lattice spheres', 'radiating spines', 'chambered spirals'], habitat: 'coast', cx: 3 }),

  // ───────── forests & wetlands (environments)
  s('mossy-floor', 'moss-covered forest floors', ['forests', 'jpnature'], 2, { text: ['mossy forest floor fallen log', 'moss forest Yakushima'], ja: ['苔の森', '森林 苔'], scale: 'env', moods: ['peaceful', 'mysterious'], colours: ['green'], tags: ['soft mounds', 'layered depth', 'dappled light'], habitat: 'forest' }),
  s('foggy-forest', 'forests dissolving into fog', ['forests'], 1, { text: ['beech forest fog', 'cedar forest mist'], ja: ['霧の森', '杉林 霧'], scale: 'env', moods: ['mysterious', 'melancholic', 'peaceful'], colours: ['grey', 'green'], tags: ['fading trunks', 'atmospheric depth', 'vertical rhythm'], habitat: 'forest' }),
  s('bog', 'peat bogs and fens', ['forests', 'hidden'], 3, { text: ['peat bog pool sphagnum', 'raised bog cotton grass'], ja: ['湿原', '尾瀬 湿原'], scale: 'env', moods: ['melancholic', 'peaceful', 'eerie'], colours: ['ochre', 'brown', 'green'], tags: ['dark pools', 'tussocks', 'low horizon'], habitat: 'wetland' }),
  s('swamp-forest', 'flooded alder and swamp forests', ['forests', 'hidden'], 3, { text: ['alder carr swamp', 'swamp forest reflection'], scale: 'env', moods: ['eerie', 'mysterious'], colours: ['green', 'black', 'brown'], tags: ['mirrored trunks', 'duckweed carpet', 'stilted roots'], habitat: 'wetland' }),
  s('reedbed', 'reed beds in winter', ['forests', 'wabisabi'], 2, { text: ['reed bed winter frost', 'withered reeds pond'], ja: ['枯れ葦', '葦原 冬'], scale: 'env', moods: ['melancholic', 'peaceful'], colours: ['ochre', 'grey'], tags: ['dense verticals', 'broken stems', 'pale tones'], habitat: 'wetland' }),
  s('forest-stream', 'boulder streams under trees', ['forests', 'jpnature'], 2, { text: ['mountain stream mossy boulders', 'forest creek rocks moss'], ja: ['渓流 苔', '沢 森林'], scale: 'env', moods: ['peaceful'], colours: ['green', 'grey'], tags: ['rounded stones', 'flowing water', 'overhanging ferns'], habitat: 'stream' }),
  s('nurse-log', 'fallen logs feeding new growth', ['forests', 'hidden', 'wabisabi'], 3, { text: ['nurse log seedlings moss', 'decaying log forest fungi'], ja: ['倒木更新', '倒木 苔'], scale: 'env', moods: ['peaceful', 'melancholic'], colours: ['green', 'brown'], tags: ['decay and growth', 'crumbling wood', 'tiny saplings'], habitat: 'deadwood' }),
  s('mountain-path', 'old mountain paths', ['forests', 'ruraljp', 'jpnature'], 2, { text: ['Kumano Kodo stone path forest', 'old mountain trail cedar'], ja: ['山道', '古道 石畳', '登山道 森'], scale: 'env', moods: ['nostalgic', 'mysterious', 'peaceful'], colours: ['green', 'brown', 'grey'], tags: ['receding path', 'worn steps', 'tall trunks'], habitat: 'forest' }),

  // ───────── rural Japan
  s('satoyama', 'satoyama village edges', ['ruraljp', 'jpnature'], 2, { text: ['satoyama landscape'], ja: ['里山', '里山 風景'], scale: 'env', moods: ['nostalgic', 'peaceful'], colours: ['green', 'ochre'], tags: ['patchwork fields', 'wooded hills', 'small roofs'], habitat: 'satoyama' }),
  s('tanada', 'terraced rice paddies', ['ruraljp'], 2, { text: ['tanada rice terraces Japan'], ja: ['棚田'], scale: 'env', moods: ['nostalgic', 'peaceful'], colours: ['green', 'blue', 'ochre'], tags: ['curved contours', 'mirrored sky', 'stacked levels'], habitat: 'satoyama' }),
  s('canal', 'irrigation canals and field ditches', ['ruraljp', 'hidden'], 3, { text: ['irrigation canal rice field Japan'], ja: ['用水路', '農業用水 田んぼ', '水路 田園'], scale: 'env', moods: ['nostalgic', 'peaceful'], colours: ['green', 'grey'], tags: ['straight channel', 'concrete and weeds', 'still water'], habitat: 'satoyama' }),
  s('kayabuki', 'thatched farmhouses', ['ruraljp', 'wabisabi'], 2, { text: ['kayabuki thatched roof moss', 'minka farmhouse'], ja: ['茅葺き', '古民家', '茅葺 屋根 苔'], scale: 'env', moods: ['nostalgic', 'melancholic'], colours: ['brown', 'green', 'grey'], tags: ['heavy roof mass', 'dark eaves', 'moss on thatch'], habitat: 'satoyama' }),
  s('haikyo', 'abandoned places returning to the forest', ['ruraljp', 'wabisabi', 'strange'], 4, { text: ['haikyo abandoned Japan overgrown', 'abandoned village Japan'], ja: ['廃墟', '廃村', '廃屋 草'], scale: 'env', moods: ['eerie', 'melancholic', 'nostalgic'], colours: ['green', 'grey', 'brown'], tags: ['collapse', 'vines through windows', 'rust and rot'], habitat: 'ruin', cx: 3 }),
  s('forest-shrine', 'overgrown forest shrines', ['ruraljp', 'jpnature', 'wabisabi'], 3, { text: ['small shrine forest moss Japan', 'mossy torii forest'], ja: ['神社 苔', '鎮守の森', '祠 森'], scale: 'env', moods: ['mysterious', 'peaceful', 'nostalgic'], colours: ['green', 'grey', 'red'], tags: ['stone steps', 'weathered gate', 'deep shade'], habitat: 'ruin' }),
  s('stone-jizo', 'moss-grown roadside statues', ['ruraljp', 'wabisabi'], 3, { text: ['jizo statue moss', 'moss covered stone statue Japan'], ja: ['石仏 苔', 'お地蔵 苔', '道祖神'], moods: ['melancholic', 'peaceful', 'nostalgic'], colours: ['grey', 'green'], tags: ['worn faces', 'moss cap', 'rounded stone'], habitat: 'stone' }),
  s('mujin-eki', 'unstaffed country railway stations', ['ruraljp'], 3, { text: ['rural railway station Japan wooden', 'unstaffed station Japan'], ja: ['無人駅', '秘境駅', '木造駅舎'], scale: 'env', moods: ['nostalgic', 'melancholic'], colours: ['grey', 'green', 'brown'], tags: ['single platform', 'receding rails', 'weeds at the edge'], habitat: 'satoyama' }),
  s('hoshigaki', 'harvests hung out to dry', ['ruraljp', 'textures'], 3, { text: ['hoshigaki drying persimmons', 'daikon drying rack Japan'], ja: ['干し柿', '稲架掛け', '大根干し'], moods: ['nostalgic', 'peaceful'], colours: ['ochre', 'red', 'brown'], tags: ['hanging rows', 'repetition', 'wrinkled skin'], habitat: 'satoyama' }),
  s('bamboo-grove', 'bamboo groves', ['ruraljp', 'jpnature', 'forests'], 1, { text: ['bamboo grove path light'], ja: ['竹林', '竹やぶ'], scale: 'env', moods: ['peaceful', 'mysterious'], colours: ['green'], tags: ['vertical rhythm', 'node rings', 'filtered light'], habitat: 'forest' }),

  // ───────── wabi-sabi
  s('rust', 'rust blooming on old metal', ['wabisabi', 'textures'], 2, { text: ['rust texture corroded metal', 'rusty corrugated iron'], ja: ['錆 トタン', '錆'], scale: 'macro', moods: ['melancholic', 'nostalgic'], colours: ['ochre', 'brown', 'red'], tags: ['flaking layers', 'stains', 'pitted surface'], habitat: 'ruin', cx: 1 }),
  s('weathered-wood', 'weathered wood', ['wabisabi', 'textures'], 2, { text: ['weathered wood grain', 'old wooden door weathered Japan'], ja: ['古材 木目', '板壁 古い'], scale: 'macro', moods: ['nostalgic', 'peaceful'], colours: ['grey', 'brown'], tags: ['raised grain', 'cracks', 'silvered surface'], habitat: 'ruin', cx: 1 }),
  s('moss-object', 'moss overtaking abandoned objects', ['wabisabi', 'hidden', 'strange'], 4, { text: ['moss growing on abandoned car', 'moss covered shoe', 'moss on old bicycle', 'overgrown abandoned object forest'], ja: ['苔むした', '苔 廃車'], moods: ['melancholic', 'whimsical', 'eerie'], colours: ['green', 'brown'], tags: ['soft over hard', 'blurred outline', 'slow reclaiming'], habitat: 'ruin' }),
  s('stone-lantern', 'stone lanterns and water basins', ['wabisabi', 'ruraljp'], 2, { text: ['stone lantern moss garden', 'tsukubai moss'], ja: ['石灯籠 苔', '蹲踞', '手水鉢 苔'], moods: ['peaceful', 'nostalgic'], colours: ['grey', 'green'], tags: ['stacked forms', 'worn edges', 'still water'], habitat: 'stone' }),
  s('kintsugi', 'mended and cracked ceramics', ['wabisabi', 'jpart'], 3, { text: ['kintsugi bowl', 'raku tea bowl'], ja: ['金継ぎ', '楽茶碗'], met: 'tea bowl Japan', kind: 'illustration', moods: ['peaceful', 'melancholic'], colours: ['black', 'ochre', 'brown'], tags: ['golden seams', 'irregular rim', 'crackle glaze'], habitat: 'archive', cx: 1 }),
  s('withered', 'withered flowers and winter seed heads', ['wabisabi', 'plants'], 2, { text: ['dried hydrangea winter', 'withered sunflower field', 'seed heads frost'], ja: ['枯れ紫陽花', '立ち枯れ'], moods: ['melancholic', 'peaceful'], colours: ['brown', 'ochre', 'grey'], tags: ['curled petals', 'brittle stems', 'faded colour'], habitat: 'meadow' }),

  // ───────── natural textures
  s('bark', 'tree bark', ['textures'], 1, { text: ['tree bark texture closeup', 'peeling birch bark', 'plane tree bark pattern'], ja: ['樹皮'], scale: 'macro', moods: ['peaceful'], colours: ['brown', 'grey', 'white'], tags: ['plates and furrows', 'peeling curls', 'lenticels'], habitat: 'bark', cx: 1 }),
  s('mud-cracks', 'cracked mud and dried riverbeds', ['textures', 'wabisabi'], 2, { text: ['dried mud cracks', 'desiccation cracks'], ja: ['ひび割れ 泥'], scale: 'macro', moods: ['melancholic'], colours: ['brown', 'ochre', 'grey'], tags: ['polygon network', 'curled edges', 'dark gaps'], habitat: 'wetland', cx: 1 }),
  s('frost', 'frost on leaves and windows', ['textures'], 2, { text: ['hoar frost leaf macro', 'frost crystals window'], ja: ['霜 葉', '霜柱'], scale: 'macro', moods: ['peaceful', 'melancholic'], colours: ['white', 'blue', 'grey'], tags: ['crystal needles', 'edge highlights', 'feathered patterns'], habitat: 'meadow', cx: 3 }),
  s('gills', 'mushroom gills and pores', ['textures', 'fungi'], 3, { text: ['mushroom gills macro', 'polypore pores closeup'], scale: 'macro', moods: ['mysterious'], colours: ['white', 'brown', 'ochre'], tags: ['radiating blades', 'honeycomb pores', 'soft shadow'], habitat: 'deadwood', cx: 3 }),
  s('leaf-venation', 'leaf veins against the light', ['textures', 'plants'], 2, { text: ['leaf venation backlit macro', 'autumn leaf veins closeup'], ja: ['葉脈'], scale: 'macro', moods: ['peaceful'], colours: ['green', 'ochre', 'red'], tags: ['branching network', 'transparency', 'cell tiles'], habitat: 'canopy', cx: 3 }),
  s('driftwood', 'driftwood and tide-worn things', ['textures', 'wabisabi'], 2, { text: ['driftwood texture', 'driftwood beach roots'], ja: ['流木'], moods: ['melancholic', 'peaceful'], colours: ['grey', 'white'], tags: ['smoothed grain', 'twisted forms', 'bleached surface'], habitat: 'coast' }),
  s('rock-weathering', 'honeycombed and layered rock', ['textures', 'strange'], 3, { text: ['tafoni honeycomb weathering', 'columnar basalt', 'folded rock strata'], ja: ['柱状節理', '奇岩'], moods: ['mysterious'], colours: ['grey', 'ochre', 'brown'], tags: ['cell cavities', 'columns', 'folded bands'], habitat: 'stone' }),
  s('ice', 'ice formations', ['textures', 'strange'], 3, { text: ['hair ice wood', 'needle ice', 'ice bubbles frozen pond'], ja: ['氷 模様', 'しぶき氷'], scale: 'macro', moods: ['mysterious', 'peaceful', 'eerie'], colours: ['white', 'blue', 'grey'], tags: ['fine filaments', 'trapped bubbles', 'layered glass'], habitat: 'pond' }),

  // ───────── hidden ecosystems
  s('tree-hole', 'water-filled tree hollows', ['hidden', 'forests'], 4, { text: ['tree hollow water phytotelma', 'tree hole moss'], ja: ['樹洞'], moods: ['mysterious'], colours: ['green', 'black', 'brown'], tags: ['dark opening', 'still water', 'framing bark'], habitat: 'bark' }),
  s('under-log', 'the world under a turned log', ['hidden'], 4, { text: ['under rotting log invertebrates', 'rotten log fungi mycelium'], ja: ['朽木 菌糸'], scale: 'macro', moods: ['mysterious', 'eerie'], colours: ['brown', 'white', 'black'], tags: ['mycelium threads', 'damp crumbs', 'small bodies'], habitat: 'deadwood' }),
  s('tide-pool', 'tide pools', ['hidden', 'wildlife'], 2, { text: ['tide pool anemones', 'rock pool seaweed limpets'], ja: ['潮だまり', 'タイドプール'], moods: ['peaceful', 'whimsical'], colours: ['green', 'blue', 'pink'], tags: ['clustered forms', 'water surface', 'encrusted rock'], habitat: 'coast' }),
  s('cave-life', 'cave dwellers', ['hidden', 'strange'], 5, { text: ['cave cricket', 'cave fauna troglobite', 'glowworm cave'], ja: ['洞窟 生物', 'カマドウマ'], moods: ['eerie', 'mysterious'], colours: ['black', 'ochre', 'white'], tags: ['long antennae', 'pale bodies', 'wet rock'], habitat: 'cave' }),
  s('epiphytes', 'gardens growing on a single branch', ['hidden', 'forests', 'plants'], 3, { text: ['epiphytes mossy branch ferns', 'epiphytic fern tree trunk'], ja: ['着生植物', 'ノキシノブ'], moods: ['peaceful', 'mysterious'], colours: ['green'], tags: ['layered growth', 'hanging fronds', 'crowded branch'], habitat: 'canopy', cx: 3 }),
  s('spring-pool', 'forest springs and seeps', ['hidden', 'forests', 'jpnature'], 3, { text: ['forest spring pool clear water', 'seep moss dripping'], ja: ['湧水', '湧き水 森'], scale: 'env', moods: ['peaceful', 'mysterious'], colours: ['green', 'blue'], tags: ['clear depth', 'sand ripples', 'dripping moss'], habitat: 'stream' }),
  s('wall-garden', 'tiny gardens in old walls', ['hidden', 'wabisabi', 'plants'], 3, { text: ['ferns growing on old stone wall', 'wall plants moss crack'], ja: ['石垣 シダ', '石垣 苔'], moods: ['nostalgic', 'peaceful'], colours: ['green', 'grey'], tags: ['cracks as soil', 'small rosettes', 'stone grid'], habitat: 'stone' }),

  // ───────── vintage scientific illustrations
  s('haeckel', 'Ernst Haeckel’s art forms in nature', ['sciillus', 'micro'], 3, { text: ['Haeckel Kunstformen der Natur'], bhl: 'Kunstformen der Natur', kind: 'illustration', moods: ['mysterious', 'whimsical'], colours: ['ochre', 'grey', 'green'], tags: ['radial symmetry', 'ornamental order', 'fine engraving'], habitat: 'archive', cx: 3 }),
  s('merian', 'Maria Sibylla Merian’s insects and plants', ['sciillus', 'insects'], 3, { text: ['Maria Sibylla Merian Metamorphosis insectorum'], met: 'Maria Sibylla Merian', bhl: 'Merian Surinamensium', kind: 'illustration', moods: ['nostalgic', 'whimsical'], colours: ['green', 'ochre', 'red'], tags: ['life cycle on one plant', 'hand colouring', 'curling leaves'], habitat: 'archive', cx: 3 }),
  s('seba', 'cabinet-of-curiosities plates', ['sciillus', 'strange'], 4, { text: ['Albertus Seba Thesaurus', 'Rösel von Rosenhof Historia naturalis ranarum'], bhl: 'Seba Thesaurus', kind: 'illustration', moods: ['eerie', 'nostalgic'], colours: ['ochre', 'brown'], tags: ['specimen arrangement', 'coiled serpents', 'engraved line'], habitat: 'archive', cx: 3 }),
  s('fungi-plates', 'old mycological plates', ['sciillus', 'fungi'], 3, { text: ['mycological illustration plate 19th century', 'Sowerby fungi plate', 'Bulliard champignons'], si: 'fungi illustration', bhl: 'Sowerby English fungi', kind: 'illustration', moods: ['nostalgic', 'whimsical'], colours: ['ochre', 'brown', 'red'], tags: ['cross-sections', 'groups on one sheet', 'soft watercolour'], habitat: 'archive' }),
  s('botanical-plates', 'botanical plates with dissections', ['sciillus', 'plants'], 2, { text: ['Köhler Medizinal-Pflanzen plate', 'Flora Batava plate', 'Curtis Botanical Magazine plate'], si: 'botanical illustration', bhl: "Curtis's botanical magazine", kind: 'illustration', moods: ['nostalgic', 'peaceful'], colours: ['green', 'ochre', 'pink'], tags: ['dissected parts', 'root to flower', 'numbered details'], habitat: 'archive', cx: 3 }),
  s('insect-plates', 'entomological plates', ['sciillus', 'insects'], 3, { text: ['entomology plate beetles lithograph', 'Biologia Centrali-Americana Coleoptera plate', 'Donovan insects plate'], si: 'insect illustration', bhl: 'Biologia Centrali-Americana Insecta', kind: 'illustration', moods: ['nostalgic'], colours: ['ochre', 'brown', 'black'], tags: ['rows of specimens', 'spread wings', 'precise outline'], habitat: 'archive', cx: 3 }),
  s('fish-plates', 'ichthyological and marine plates', ['sciillus', 'wildlife'], 3, { text: ['Bloch Ichthyologie plate', 'Fauna Japonica Pisces', 'sea anemone Gosse plate'], bhl: 'Fauna Japonica', kind: 'illustration', moods: ['nostalgic', 'whimsical'], colours: ['blue', 'ochre', 'red'], tags: ['profile view', 'scale rows', 'fin rays'], habitat: 'archive' }),
  s('bird-plates', 'ornithological plates', ['sciillus', 'birds'], 2, { text: ['Gould birds lithograph', 'Naumann Naturgeschichte der Vögel plate', 'bird eggs plate oology'], bhl: 'Naturgeschichte der Vögel Mitteleuropas', kind: 'illustration', moods: ['nostalgic', 'peaceful'], colours: ['ochre', 'brown', 'blue'], tags: ['feather tracts', 'perched pose', 'egg rows'], habitat: 'archive' }),
  s('anatomy-plates', 'comparative anatomy and skeleton plates', ['sciillus', 'strange'], 4, { text: ['comparative anatomy skeleton plate bird', 'bat skeleton engraving', 'frog anatomy plate'], bhl: 'comparative osteology', kind: 'illustration', moods: ['eerie', 'nostalgic'], colours: ['ochre', 'grey'], tags: ['articulated bones', 'cutaway layers', 'labelled parts'], habitat: 'archive', cx: 3 }),
  s('honzo', 'Edo-period natural history albums', ['sciillus', 'jpart', 'jpnature'], 4, { text: ['Honzo Zufu', 'Baien fish album Mouri Baien', 'Edo period natural history illustration'], ja: ['本草図譜', '梅園画譜', '虫譜'], jps: '図譜', kind: 'illustration', moods: ['nostalgic', 'whimsical'], colours: ['ochre', 'green', 'red'], tags: ['brush outline', 'flat colour', 'written notes'], habitat: 'archive' }),

  // ───────── Japanese historical art
  s('kacho-ga', 'bird-and-flower prints', ['jpart'], 2, { text: ['kachō-e woodblock print', 'Ohara Koson', 'Imao Keinen bird flower'], ja: ['花鳥画'], met: 'birds and flowers woodblock print', jps: '花鳥', kind: 'illustration', moods: ['peaceful', 'nostalgic'], colours: ['ochre', 'grey', 'blue'], tags: ['empty space', 'diagonal branch', 'flat colour'], habitat: 'archive' }),
  s('utamaro-insects', 'Utamaro’s insects and Edo insect books', ['jpart', 'insects'], 4, { text: ['Utamaro Ehon mushi erami', 'Picture Book of Selected Insects'], ja: ['画本虫撰'], met: 'Utamaro insects', jps: '虫', kind: 'illustration', moods: ['whimsical', 'nostalgic'], colours: ['green', 'ochre'], tags: ['insects among leaves', 'delicate line', 'poems beside plants'], habitat: 'archive', cx: 3 }),
  s('hokusai-nature', 'Hokusai’s flowers, fish and small creatures', ['jpart'], 2, { text: ['Hokusai flowers print', 'Hokusai Manga animals'], ja: ['北斎漫画'], met: 'Hokusai flowers', jps: '北斎', kind: 'illustration', moods: ['whimsical', 'peaceful'], colours: ['blue', 'ochre'], tags: ['bold contour', 'wind-blown forms', 'page of studies'], habitat: 'archive' }),
  s('jakuchu', 'ink and colour animal painting', ['jpart', 'wildlife'], 3, { text: ['Itō Jakuchū', 'Maruyama Ōkyo animals', 'Nagasawa Rosetsu'], ja: ['若冲', '応挙 写生'], met: 'Japanese hanging scroll animals', jps: '動物 写生', kind: 'illustration', moods: ['whimsical', 'mysterious'], colours: ['black', 'grey', 'ochre'], tags: ['ink wash', 'gesture', 'pattern as feathers'], habitat: 'archive' }),
  s('netsuke', 'netsuke and small carved creatures', ['jpart', 'strange'], 3, { text: ['netsuke animal', 'netsuke frog snail'], ja: ['根付'], met: 'netsuke animal', kind: 'illustration', moods: ['whimsical'], colours: ['ochre', 'brown'], tags: ['compact sculpture', 'curled pose', 'worn polish'], habitat: 'archive', cx: 1 }),
  s('fish-prints', 'Hiroshige’s fish and old fish albums', ['jpart', 'sciillus'], 3, { text: ['Hiroshige fish series', 'Uozukushi'], ja: ['魚づくし', '魚譜'], met: 'Hiroshige fish', jps: '魚譜', kind: 'illustration', moods: ['nostalgic', 'whimsical'], colours: ['blue', 'grey', 'red'], tags: ['overlapping bodies', 'gradated wash', 'flowing fins'], habitat: 'archive' }),
  s('edo-landscape', 'forests, rain and mountain villages in prints', ['jpart', 'ruraljp'], 2, { text: ['Kawase Hasui', 'Hiroshige rain print', 'shin-hanga landscape rain'], ja: ['新版画 風景'], met: 'Hiroshige rain', jps: '名所 雨', kind: 'illustration', scale: 'env', moods: ['melancholic', 'nostalgic', 'peaceful'], colours: ['blue', 'grey', 'green'], tags: ['rain lines', 'layered silhouettes', 'small figures'], habitat: 'archive' }),
  s('old-photos', 'Meiji and Taishō countryside photographs', ['jpart', 'ruraljp'], 4, { text: ['Meiji period photograph rural Japan', 'hand-colored albumen Japan village', 'Kusakabe Kimbei landscape'], ja: ['古写真 農村', '明治 風景 写真'], jps: '古写真 風景', kind: 'illustration', scale: 'env', moods: ['nostalgic', 'melancholic'], colours: ['ochre', 'brown', 'grey'], tags: ['soft focus', 'hand tinting', 'empty roads'], habitat: 'archive' }),
];

export const SEED_BY_ID: Record<string, Seed> = Object.fromEntries(SEEDS.map((x) => [x.id, x]));

export const CATEGORIES: { id: CategoryId; label: string; ja: string }[] = [
  { id: 'wildlife', label: 'Wildlife', ja: '野生' },
  { id: 'mammals', label: 'Large mammals', ja: '獣' },
  { id: 'plants', label: 'Plants & botany', ja: '植物' },
  { id: 'insects', label: 'Insects & spiders', ja: '虫' },
  { id: 'fungi', label: 'Fungi, lichens & mosses', ja: '菌・苔' },
  { id: 'herps', label: 'Amphibians & reptiles', ja: '両生爬虫' },
  { id: 'birds', label: 'Birds', ja: '鳥' },
  { id: 'micro', label: 'Microscopic worlds', ja: '微小' },
  { id: 'jpnature', label: 'Japanese nature', ja: '日本の自然' },
  { id: 'ruraljp', label: 'Rural Japan', ja: '里山' },
  { id: 'forests', label: 'Forests & wetlands', ja: '森林' },
  { id: 'wabisabi', label: 'Wabi-sabi', ja: '侘寂' },
  { id: 'textures', label: 'Natural textures', ja: '質感' },
  { id: 'sciillus', label: 'Vintage scientific illustrations', ja: '博物画' },
  { id: 'jpart', label: 'Japanese historical art', ja: '古画' },
  { id: 'hidden', label: 'Hidden ecosystems', ja: '隠れた世界' },
  { id: 'strange', label: 'Strange & unusual organisms', ja: '奇妙' },
];

// ───────── facet vocabularies used to build recipes, prompts and text queries
export const SITUATIONS: Record<Habitat, string[]> = {
  bark: ['pressed flat against lichen-covered bark', 'half hidden in a furrow of old bark', 'clinging to a trunk after rain'],
  deadwood: ['emerging from decaying wood', 'on the damp underside of a fallen log', 'among crumbling, moss-softened timber'],
  litter: ['sheltering beneath a decaying leaf', 'among fallen autumn leaves', 'half buried in damp leaf litter'],
  pond: ['just below the surface of a still pond', 'among duckweed and floating stems', 'at the muddy edge of a pond'],
  stream: ['on a wet stone at the edge of a mountain stream', 'beneath an overhanging fern beside running water', 'in the splash zone of a small waterfall'],
  wetland: ['among reeds at the edge of a marsh', 'on a sedge stem above dark water', 'above the still, dark water of a fen'],
  forest: ['on the shaded forest floor', 'in a shaft of light between tall trunks', 'beside an old mountain path'],
  meadow: ['on a grass stem heavy with dew', 'against the light at the edge of a field', 'among dry seed heads'],
  stone: ['on an old stone wall', 'in a crack of weathered rock', 'on a moss-capped boulder'],
  satoyama: ['beside an irrigation canal', 'at the edge of a rice paddy', 'along a narrow farm road'],
  ruin: ['inside an abandoned object', 'on a rusting sheet of iron', 'at a broken window, with vines coming in'],
  coast: ['in a tide pool at low water', 'on wet rock between tides', 'washed up along the strandline'],
  cave: ['on a dripping cave wall', 'at the dim mouth of a cave', 'in the beam of a single light'],
  canopy: ['on the underside of a leaf', 'hanging from a thin twig', 'on a branch crowded with moss and ferns'],
  archive: ['as it appears on an old printed plate', 'studied from several angles on one sheet', 'as a page from a naturalist’s album'],
};

export const PERSPECTIVES: Record<string, string[]> = {
  macro: ['extreme close-up', 'seen from the side at eye level', 'seen from directly above'],
  subject: ['whole figure in profile', 'three-quarter view', 'seen from below'],
  env: ['wide view with a small focal point', 'looking down a receding path', 'layered foreground, middle and distance'],
};

export const LIGHTING: Record<string, string[]> = {
  peaceful: ['soft overcast light', 'dappled shade'],
  mysterious: ['backlit against darkness', 'fog-filtered light', 'deep shade with one bright edge'],
  melancholic: ['flat winter light', 'rain-dimmed light', 'late-afternoon grey'],
  whimsical: ['bright dew-lit morning', 'warm rim light'],
  eerie: ['torchlight at night', 'cold blue dusk', 'light from below'],
  nostalgic: ['low golden evening light', 'hazy summer light'],
};

export const MOOD_WORDS: Record<string, string[]> = {
  peaceful: ['moss', 'dew', 'still', 'calm', 'quiet', 'soft'],
  mysterious: ['fog', 'mist', 'night', 'dark', 'shadow', 'hidden', 'backlit'],
  melancholic: ['withered', 'dead', 'winter', 'rain', 'decay', 'abandoned', 'fallen'],
  whimsical: ['tiny', 'juvenile', 'larva', 'curled', 'peeking'],
  eerie: ['night', 'skull', 'exuvia', 'web', 'cave', 'parasit', 'dead'],
  nostalgic: ['old', 'village', 'autumn', 'evening', 'rural', 'wooden'],
};

export const SEASON_WORDS: Record<string, { en: string; ja: string; months: string; label: string }> = {
  spring: { en: 'spring', ja: '春', months: '3,4,5', label: 'spring' },
  summer: { en: 'summer', ja: '夏', months: '6,7,8', label: 'high summer' },
  autumn: { en: 'autumn', ja: '秋', months: '9,10,11', label: 'autumn' },
  winter: { en: 'winter', ja: '冬', months: '12,1,2', label: 'winter' },
};

export const COLOUR_WORDS: Record<string, string> = {
  green: 'green', brown: 'brown', ochre: 'yellow', grey: 'grey', white: 'white', red: 'red', blue: 'blue', black: 'dark', pink: 'pink',
};

export const REGION_PLACES: Record<string, { place: string; label: string; ja?: boolean }> = {
  japan: { place: 'Japan', label: 'Japan', ja: true },
  europe: { place: 'Europe', label: 'Europe' },
  asia: { place: 'Asia', label: 'Asia' },
  'north-america': { place: 'North America', label: 'North America' },
  'south-america': { place: 'South America', label: 'South America' },
  africa: { place: 'Africa', label: 'Africa' },
  oceania: { place: 'Oceania', label: 'Oceania' },
};

/** Categories whose subjects are living things photographed in the wild. */
export const NATURE_CATS: CategoryId[] = ['wildlife', 'mammals', 'plants', 'insects', 'fungi', 'herps', 'birds', 'forests', 'hidden'];

/** Environment subjects that give context to something found in each habitat (Moodboard). */
export const ENV_FOR: Record<Habitat, string[]> = {
  bark: ['foggy-forest', 'mossy-floor', 'bamboo-grove'],
  deadwood: ['nurse-log', 'mossy-floor'],
  litter: ['mossy-floor', 'mountain-path', 'foggy-forest'],
  pond: ['swamp-forest', 'reedbed', 'bog', 'spring-pool'],
  stream: ['forest-stream', 'spring-pool'],
  wetland: ['bog', 'reedbed', 'swamp-forest'],
  forest: ['foggy-forest', 'mossy-floor', 'mountain-path'],
  meadow: ['satoyama', 'reedbed', 'tanada'],
  stone: ['forest-shrine', 'mountain-path', 'forest-stream'],
  satoyama: ['satoyama', 'tanada', 'canal', 'kayabuki'],
  ruin: ['haikyo', 'forest-shrine', 'kayabuki'],
  coast: ['tide-pool', 'forest-stream'],
  cave: ['foggy-forest', 'forest-stream'],
  canopy: ['foggy-forest', 'mossy-floor', 'bamboo-grove'],
  archive: [],
};
