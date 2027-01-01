// What "Surprise me" and the guided tours say. Names are scientific names as the Catalogue of Life spells them; ids are looked up at run time.

export interface Remarkable {
  /** Scientific name, matched exactly against accepted names in the Catalogue of Life. */
  name: string;
  /** Only needed when the same name is used at two ranks. */
  rank?: string;
  common: string;
  /** One line for a curious reader. */
  hook: string;
}

export interface TourStop {
  /** The taxon to fly to. Leave out for a stop that only talks, over the view the visitor already has. */
  name?: string;
  rank?: string;
  title: string;
  /** `{count}` becomes the species count the tree shows for the stop's taxon. */
  text: string;
}

export interface Tour {
  id: string;
  title: string;
  blurb: string;
  stops: TourStop[];
}

export const CAVEAT =
  'These stories follow the Catalogue of Life, a classification by rank. It mostly mirrors evolutionary history, but not always, and it shows only what the Catalogue lists.';

export const REMARKABLE: Remarkable[] = [
  {
    name: 'Tardigrada',
    common: 'Tardigrades, or water bears',
    hook: 'Tiny, eight-legged and nearly unkillable: they can dry out, wait for years, and revive when wet again.',
  },
  {
    name: 'Latimeria chalumnae',
    common: 'Coelacanth',
    hook: 'Thought to have died out with the dinosaurs, until a fisherman off South Africa hauled one up in 1938.',
  },
  {
    name: 'Ornithorhynchus anatinus',
    common: 'Platypus',
    hook: 'A mammal that lays eggs, has a duck-like bill, and finds its prey by sensing their electric fields.',
  },
  {
    name: 'Sequoiadendron giganteum',
    common: 'Giant sequoia',
    hook: 'The most massive single tree on Earth by volume, found only in a few groves in California.',
  },
  {
    name: 'Raphus cucullatus',
    common: 'Dodo',
    hook: 'A flightless pigeon from Mauritius, gone within about a century of sailors first reporting it.',
  },
  {
    name: 'Balaenoptera musculus',
    common: 'Blue whale',
    hook: 'The largest animal known ever to have lived, and it feeds almost entirely on shrimp-like krill.',
  },
  {
    name: 'Ambystoma mexicanum',
    common: 'Axolotl',
    hook: 'It keeps its feathery gills for life and can regrow limbs, spinal cord and even heart tissue.',
  },
  {
    name: 'Dionaea muscipula',
    common: 'Venus flytrap',
    hook: 'A plant that snaps shut on an insect, but only after its trigger hairs have been touched twice.',
  },
  {
    name: 'Saccharomyces cerevisiae',
    common: "Baker's yeast",
    hook: 'A single-celled fungus that raises your bread, brews your beer, and is a workhorse of cell biology.',
  },
  {
    name: 'Thylacinus cynocephalus',
    common: 'Thylacine, or Tasmanian tiger',
    hook: 'A wolf-shaped marsupial hunter; the last known one died in a Hobart zoo in 1936.',
  },
  {
    name: 'Okapia johnstoni',
    common: 'Okapi',
    hook: 'Striped like a zebra, but its closest living relative is the giraffe; science learned of it only in 1901.',
  },
  {
    name: 'Limulus polyphemus',
    common: 'Atlantic horseshoe crab',
    hook: 'Not a crab but a distant cousin of spiders, with blue blood that is used to test medicines for contamination.',
  },
  {
    name: 'Ginkgo biloba',
    common: 'Ginkgo',
    hook: 'The last survivor of an ancient line of trees; leaves much like its own are found as fossils in very old rock.',
  },
  {
    name: 'Strigops habroptila',
    common: 'Kakapo',
    hook: 'A huge, flightless, night-active parrot of New Zealand, rescued from the brink; only a few hundred remain.',
  },
  {
    name: 'Architeuthis dux',
    common: 'Giant squid',
    hook: 'Sailors’ sea-monster stories turned out to be real, yet it was photographed alive in the wild only in 2004.',
  },
  {
    name: 'Octopus vulgaris',
    common: 'Common octopus',
    hook: 'It has three hearts and blue blood, and it can solve puzzles and squeeze through any gap its beak fits.',
  },
  {
    name: 'Turritopsis dohrnii',
    common: 'Immortal jellyfish',
    hook: 'When stressed, an adult can turn back into a young polyp, a trick that earned it the name “immortal”.',
  },
  {
    name: 'Welwitschia mirabilis',
    common: 'Welwitschia',
    hook: 'A Namib Desert plant with just two leaves, which keep growing for hundreds of years.',
  },
  {
    name: 'Rafflesia',
    rank: 'genus',
    common: 'Rafflesia',
    hook: 'Makes the largest single flower in the world, about a metre wide, and smells of rotting meat.',
  },
  {
    name: 'Pinus longaeva',
    common: 'Great Basin bristlecone pine',
    hook: 'Some of these twisted trees in the White Mountains of California have lived for nearly 5,000 years.',
  },
  {
    name: 'Armillaria ostoyae',
    common: 'Honey fungus',
    hook: 'One Oregon individual spreads underground across nearly ten square kilometres, among the largest living things.',
  },
  {
    name: 'Physarum',
    rank: 'genus',
    common: 'Slime mould (Physarum)',
    hook: 'A brainless giant cell that can find the shortest path through a maze, and it is not a fungus.',
  },
  {
    name: 'Nautilus pompilius',
    common: 'Chambered nautilus',
    hook: 'A shelled cousin of squids and octopuses that floats by pumping gas in and out of its chambers.',
  },
  {
    name: 'Ectopistes migratorius',
    common: 'Passenger pigeon',
    hook: 'Flocks once darkened North American skies; the last one, Martha, died in the Cincinnati Zoo in 1914.',
  },
  {
    name: 'Pinguinus impennis',
    common: 'Great auk',
    hook: 'The original “penguin”: a flightless North Atlantic seabird, hunted to extinction by the mid-1800s.',
  },
  {
    name: 'Hydrodamalis gigas',
    common: "Steller's sea cow",
    hook: 'A gentle, kelp-eating giant up to eight metres long, hunted out within three decades of its discovery.',
  },
  {
    name: 'Aptenodytes forsteri',
    common: 'Emperor penguin',
    hook: 'It breeds through the Antarctic winter, and the males keep the single egg warm on their feet.',
  },
  {
    name: 'Ailuropoda melanoleuca',
    common: 'Giant panda',
    hook: 'A bear that lives almost entirely on bamboo, even though it has a meat-eater’s digestive system.',
  },
  {
    name: 'Phascolarctos cinereus',
    common: 'Koala',
    hook: 'Not a bear but a marsupial, living on eucalyptus leaves and sleeping most of the day.',
  },
  {
    name: 'Loxodonta africana',
    common: 'African bush elephant',
    hook: 'The largest living land animal, whose trunk is nose, hand, straw and snorkel in one.',
  },
  {
    name: 'Desmodus rotundus',
    common: 'Common vampire bat',
    hook: 'One of very few mammals that feed only on blood, and it will share a meal with a hungry roostmate.',
  },
  {
    name: 'Heterocephalus glaber',
    common: 'Naked mole-rat',
    hook: 'Lives in colonies run by a single breeding queen, like bees, and is remarkably resistant to cancer.',
  },
  {
    name: 'Giraffa camelopardalis',
    common: 'Giraffe',
    hook: 'Its neck has the same number of bones as yours, seven, each of them stretched enormously.',
  },
  {
    name: 'Tachyglossus aculeatus',
    common: 'Short-beaked echidna',
    hook: 'A spiny, egg-laying mammal; with the platypus it is one of the few surviving monotremes.',
  },
  {
    name: 'Atta cephalotes',
    common: 'Leafcutter ant',
    hook: 'Farms a fungus on chewed leaves in underground gardens tended by colonies of millions.',
  },
  {
    name: 'Apis mellifera',
    common: 'Western honey bee',
    hook: 'A forager tells her nestmates where the flowers are by dancing a waggle on the honeycomb.',
  },
  {
    name: 'Danaus',
    rank: 'genus',
    common: 'Milkweed butterflies (including the monarch)',
    hook: 'The monarch’s genus: its migrations cover thousands of kilometres, over several generations.',
  },
  {
    name: 'Goliathus goliatus',
    common: 'Goliath beetle',
    hook: 'Among the heaviest insects alive, and its grubs are almost as impressive as the adults.',
  },
  {
    name: 'Odontodactylus',
    rank: 'genus',
    common: 'Peacock mantis shrimps',
    hook: 'Punches with club-like limbs so fast that the blow makes bubbles that collapse with a shock.',
  },
  {
    name: 'Nepenthes rajah',
    common: 'Giant pitcher plant',
    hook: 'A Borneo plant whose pitchers hold litres of fluid and have been found with drowned rats inside.',
  },
  {
    name: 'Amorphophallus titanum',
    common: 'Titan arum',
    hook: 'Flowers rarely and briefly, on a spike taller than a person that smells of rotting flesh.',
  },
  {
    name: 'Populus tremuloides',
    common: 'Quaking aspen',
    hook: 'A grove in Utah called Pando is thought to be one genetically identical individual with tens of thousands of trunks.',
  },
  {
    name: 'Coffea arabica',
    common: 'Arabica coffee',
    hook: 'Started life as a cross between two other coffee species, and now it wakes up half the world.',
  },
  {
    name: 'Theobroma cacao',
    common: 'Cacao',
    hook: 'Source of chocolate; its Latin name means “food of the gods”.',
  },
  {
    name: 'Zea mays',
    common: 'Maize',
    hook: 'People turned a wild grass, whose ears held a handful of hard kernels, into the corn on your plate.',
  },
  {
    name: 'Escherichia coli',
    common: 'E. coli',
    hook: 'Most strains are harmless gut dwellers, and this is the most intensively studied organism in the laboratory.',
  },
  {
    name: 'Deinococcus radiodurans',
    common: 'A radiation-proof bacterium',
    hook: 'It survives radiation doses that would kill a person many times over by stitching its shattered DNA back together.',
  },
  {
    name: 'Halobacterium salinarum',
    common: 'Halobacterium',
    hook: 'An archaeon that thrives in nearly saturated brine and turns salt ponds pink.',
  },
  {
    name: 'Methanocaldococcus jannaschii',
    common: 'A deep-sea vent archaeon',
    hook: 'It lives at scalding hydrothermal vents and was the first archaeon to have its whole genome read, in 1996.',
  },
  {
    name: 'Paramecium caudatum',
    common: 'Paramecium',
    hook: 'A single cell that swims, feeds and steers using thousands of beating hairs.',
  },
  {
    name: 'Amoeba',
    rank: 'genus',
    common: 'Amoeba',
    hook: 'A single cell that moves by flowing its own body into temporary false feet.',
  },
  {
    name: 'Volvox',
    rank: 'genus',
    common: 'Volvox',
    hook: 'Hollow green balls of thousands of cells, some set apart for reproduction: a hint of division of labour.',
  },
  {
    name: 'Cladonia rangiferina',
    common: 'Reindeer lichen',
    hook: 'Not a plant but a partnership between a fungus and an alga, and a winter food for reindeer.',
  },
  {
    name: 'Amanita muscaria',
    common: 'Fly agaric',
    hook: 'The red toadstool with white spots from fairy tales, and it really is poisonous.',
  },
  {
    name: 'Hydra vulgaris',
    common: 'Hydra',
    hook: 'A freshwater polyp made of cells that keep renewing; in the laboratory it shows almost no sign of ageing.',
  },
  {
    name: 'Caenorhabditis elegans',
    common: 'A laboratory roundworm',
    hook: 'A millimetre-long worm with exactly 959 body cells as an adult, and the first animal to have its genome read.',
  },
  {
    name: 'Mola mola',
    common: 'Ocean sunfish',
    hook: 'The heaviest bony fish: a swimming head, up to around two tonnes, that eats mostly jellyfish.',
  },
  {
    name: 'Lemur catta',
    common: 'Ring-tailed lemur',
    hook: 'Males settle quarrels with “stink fights”, waving scented tails at each other.',
  },
  {
    name: 'Dugong dugon',
    common: 'Dugong',
    hook: 'A seagrass-grazing marine mammal, and a relative of elephants rather than of whales.',
  },
  {
    name: 'Rhincodon typus',
    common: 'Whale shark',
    hook: 'The largest living fish, a gentle filter feeder that is a shark, not a whale.',
  },
  {
    name: 'Hydrurga leptonyx',
    common: 'Leopard seal',
    hook: 'A spotted Antarctic predator that ambushes penguins at the ice edge.',
  },
  {
    name: 'Ursus maritimus',
    common: 'Polar bear',
    hook: 'Its skin is black, and its fur, which looks white, helps it blend into the ice.',
  },
  {
    name: 'Panthera leo',
    common: 'Lion',
    hook: 'The only truly social big cat, living in prides of related females.',
  },
  {
    name: 'Orcinus orca',
    common: 'Killer whale, or orca',
    hook: 'The largest of the dolphins, whose hunting habits are handed down in each family group.',
  },
  {
    name: 'Megaptera novaeangliae',
    common: 'Humpback whale',
    hook: 'Males sing long songs that change from year to year and spread between ocean populations.',
  },
  {
    name: 'Physeter macrocephalus',
    common: 'Sperm whale',
    hook: 'The largest toothed predator, diving more than a kilometre down to hunt squid.',
  },
  {
    name: 'Struthio camelus',
    common: 'Ostrich',
    hook: 'The largest living bird, and a fast one: it can outrun nearly everything that hunts it.',
  },
  {
    name: 'Lingula anatina',
    common: 'A lamp shell',
    hook: 'It looks like a clam but is a brachiopod; very similar shells are found in rocks hundreds of millions of years old.',
  },
  {
    name: 'Trichoplax adhaerens',
    common: 'A placozoan',
    hook: 'One of the simplest animals known: a flat blob with a few kinds of cells and no organs.',
  },
  {
    name: 'Arabidopsis thaliana',
    common: 'Thale cress',
    hook: 'A roadside weed that became the laboratory mouse of plant biology.',
  },
  {
    name: 'Marchantia polymorpha',
    common: 'Common liverwort',
    hook: 'A flat green plant with no roots, flowers or seeds, from one of the oldest lines of land plants.',
  },
  {
    name: 'Lithops',
    rank: 'genus',
    common: 'Living stones',
    hook: 'Succulents from southern Africa that look like pebbles, which keeps them off the grazing menu.',
  },
  {
    name: 'Selaginella lepidophylla',
    common: 'Resurrection plant',
    hook: 'Curls into a dry brown ball in drought, and unfurls green within hours of the next rain.',
  },
  {
    name: 'Carcharodon carcharias',
    common: 'Great white shark',
    hook: 'A shark that keeps parts of its body warmer than the sea around it, which helps it hunt fast.',
  },
  {
    name: 'Bos primigenius',
    common: 'Aurochs and its descendants',
    hook: 'The wild ancestor of domestic cattle; the last wild aurochs died in Poland in 1627.',
  },
  {
    name: 'Elephas maximus',
    common: 'Asian elephant',
    hook: 'The closest living relative of the extinct woolly mammoth, as DNA from frozen mammoths has shown.',
  },
  {
    name: 'Homo sapiens',
    common: 'You',
    hook: 'The only surviving species of the genus Homo, and the one now reading a tree about itself.',
  },
  {
    name: 'Trilobita',
    common: 'Trilobites',
    hook: 'Armoured, many-legged seafloor animals that scuttled through ancient seas for over 250 million years (approximately).',
  },
  {
    name: 'Ammonoidea',
    common: 'Ammonites and their kin',
    hook: 'Coil-shelled relatives of squid that swam in seas for hundreds of millions of years before vanishing in the mass extinction that ended the non-bird dinosaurs.',
  },
  {
    name: 'Cyanobacteriota',
    common: 'Cyanobacteria',
    hook: 'Bacteria that first made oxygen by photosynthesis, and whose descendants live inside every plant cell as chloroplasts.',
  },
];

export const TOURS: Tour[] = [
  {
    id: 'your-address',
    title: 'Your own address in the tree of life',
    blurb: 'Seven ranks, from domain down to species, each adding something about who you are.',
    stops: [
      {
        name: 'Eukaryota',
        rank: 'domain',
        title: 'Domain: Eukaryota',
        text: 'The broadest rank in this tree. The Catalogue of Life sorts all life into a few domains, and yours is Eukaryota: living things whose cells keep their DNA in a nucleus. Yeast, oak trees and you all qualify. Remember that this is a classification by rank: a filing system that mostly, but not always, mirrors evolutionary history.',
      },
      {
        name: 'Animalia',
        rank: 'kingdom',
        title: 'Kingdom: Animalia',
        text: 'A kingdom narrows the domain. Animals are eukaryotes that eat other living things and build their bodies from an embryo. The tree lists {count} accepted species here.',
      },
      {
        name: 'Chordata',
        rank: 'phylum',
        title: 'Phylum: Chordata',
        text: 'A phylum is a basic body plan. Chordates have, at least as embryos, a stiff rod called the notochord and a nerve cord along the back. That takes in sea squirts and lancelets as well as fish, birds and people: {count} species in this tree.',
      },
      {
        name: 'Mammalia',
        rank: 'class',
        title: 'Class: Mammalia',
        text: 'A class groups animals by a shared set of features. Mammals have hair, feed their young on milk and have three tiny bones in the middle ear. Between phylum and class the tree also has several in-between ranks, such as Vertebrata, which we skip.',
      },
      {
        name: 'Primates',
        rank: 'order',
        title: 'Order: Primates',
        text: 'Orders split a class into families of lifestyle. Primates have grasping hands, forward-facing eyes and large brains for their body size. Lemurs, monkeys and apes are all here.',
      },
      {
        name: 'Hominidae',
        rank: 'family',
        title: 'Family: Hominidae',
        text: 'A family gathers close relatives. The great apes: orangutans, gorillas, chimpanzees, bonobos and humans. Families are where the animals start to feel like cousins.',
      },
      {
        name: 'Homo sapiens',
        rank: 'species',
        title: 'Genus and species: Homo sapiens',
        text: 'A two-part name, the genus Homo and the species sapiens, is the finest rank in the tree. That is your address. The ranks are labels that people chose: the branching pattern is nature’s, and the labels are ours.',
      },
    ],
  },
  {
    id: 'whales',
    title: 'Whales are mammals, and their nearest cousins may surprise you',
    blurb:
      'Where whales sit in this classification, and what DNA says about their closest living relatives.',
    stops: [
      {
        name: 'Cetacea',
        rank: 'order',
        title: 'Cetacea: whales, dolphins and porpoises',
        text: 'They look like fish, but they breathe air, are warm-blooded and nurse their young: they are mammals. This classification gives them an order of their own, Cetacea.',
      },
      {
        name: 'Balaenoptera musculus',
        title: 'The blue whale',
        text: 'The largest animal known ever to have lived. It is a baleen whale, which filters its food from the sea instead of using teeth.',
      },
      {
        name: 'Delphinidae',
        title: 'Dolphins, including orcas',
        text: 'The oceanic dolphins are toothed whales. An orca, the “killer whale”, is really the largest of the dolphins.',
      },
      {
        name: 'Artiodactyla',
        rank: 'order',
        title: 'Artiodactyla: the even-toed hoofed mammals',
        text: 'Pigs, cattle, deer, camels and giraffes. The Catalogue keeps them in an order beside Cetacea. But DNA studies place whales inside this group, which is why many biologists now speak of the combined group, Cetartiodactyla.',
      },
      {
        name: 'Hippopotamidae',
        title: 'The hippos',
        text: 'Hippos are the closest living relatives of whales, according to genetic evidence. It does not mean whales came from hippos: the two lines share a land-dwelling ancestor, and each has gone its own way since.',
      },
    ],
  },
  {
    id: 'birds',
    title: 'Birds are living dinosaurs',
    blurb: 'Why a rank-based classification lags behind what fossils show.',
    stops: [
      {
        name: 'Reptilia',
        rank: 'class',
        title: 'Reptilia',
        text: 'Lizards, snakes, turtles, tuatara and crocodiles. Reptiles were first grouped by what they look like, not by ancestry, and this classification still treats them as a class of their own.',
      },
      {
        name: 'Crocodylia',
        title: 'Crocodiles, alligators and gharials',
        text: 'The closest living relatives of birds are found here, not among the lizards or turtles: crocodilians and birds share a common ancestor more recent than any they share with other living reptiles.',
      },
      {
        name: 'Aves',
        rank: 'class',
        title: 'Aves: the birds',
        text: 'In this tree birds are a class on the same footing as Reptilia, with {count} species. Rank-based classifications were set up long before the fossils were found that show otherwise.',
      },
      {
        title: 'Where are the dinosaurs?',
        text: 'Fossils, including feathered ones from China and Archaeopteryx, show that birds are a branch of the theropod dinosaurs, cousins of Tyrannosaurus and Velociraptor. So the living birds are dinosaurs. When this tour was written, this release of the Catalogue listed none of the extinct dinosaur groups at all, and kept birds and reptiles as two classes. Fitting new fossil discoveries into fixed ranks is hard, which is why classifications lag behind.',
      },
      {
        name: 'Passeriformes',
        title: 'Perching birds',
        text: 'Robins, crows, sparrows and songbirds: {count} species, over half of all birds. If the dinosaur story feels odd, remember that every one of these is a dinosaur too.',
      },
    ],
  },
  {
    id: 'other-kingdoms',
    title: 'Not a plant, not an animal',
    blurb:
      'Fungi, slime moulds, kelp’s kin and the other branches that the old “plant or animal” question missed.',
    stops: [
      {
        name: 'Fungi',
        rank: 'kingdom',
        title: 'Fungi',
        text: 'Mushrooms, moulds and yeasts. They do not photosynthesise, and genetic evidence says that they are closer kin to animals than to plants. {count} species here. Animalia and Plantae are just two of five kingdoms of eukaryotes in this tree.',
      },
      {
        name: 'Myxomycetes',
        title: 'Slime moulds',
        text: 'Despite the name they are not fungi. The Catalogue files them among the amoeba-like Protozoa. One kind, Physarum, is a single giant cell that crawls like a fungus and solves mazes.',
      },
      {
        name: 'Chromista',
        rank: 'kingdom',
        title: 'Chromista',
        text: 'A kingdom of algae-like and other organisms, including the diatoms and the water moulds. The brown seaweeds such as kelp are kin of these, even though they look like plants. This release of the Catalogue does not list them.',
      },
      {
        name: 'Bacillariophyceae',
        title: 'Diatoms',
        text: 'Single-celled algae that live in glassy shells and float in every ocean. They are a big part of the ocean’s food supply, and they are not plants.',
      },
      {
        name: 'Protozoa',
        rank: 'kingdom',
        title: 'Protozoa',
        text: 'A mixed bag of single-celled organisms, amoebae among them, and it shows how uncertain the edges of the kingdoms are: their members do not share one common ancestor that the others lack.',
      },
      {
        name: 'Bacteria',
        rank: 'domain',
        title: 'Bacteria',
        text: 'Not a kingdom but a domain, of cells with no nucleus. {count} species are named here, and biologists know that most are still unnamed.',
      },
      {
        name: 'Archaea',
        rank: 'domain',
        title: 'Archaea',
        text: 'They have no nucleus, just like bacteria, but many genetic analyses find them to be closer relatives of eukaryotes than bacteria are. Some live in boiling springs and brine lakes.',
      },
    ],
  },
  {
    id: 'lost-worlds',
    title: 'Lost worlds',
    blurb: 'Famous extinct animals, and what they tell us about what a catalogue can hold.',
    stops: [
      {
        name: 'Trilobita',
        title: 'Trilobites †',
        text: 'Armoured arthropods of the ancient sea floor. Their hard shells fossilise well, and they lasted for over 250 million years (approximately), all of it long before the dinosaurs. The dagger (†) in the tree marks an extinct group.',
      },
      {
        name: 'Ammonoidea',
        title: 'Ammonites †',
        text: 'Coil-shelled cousins of squid and octopus. Their spiralling shells are common fossils, and they vanished in the same mass extinction that ended the non-bird dinosaurs.',
      },
      {
        name: 'Elephantidae',
        title: 'The family of the mammoths',
        text: 'Woolly mammoths belong to this family, as do living elephants. The Catalogue release used here does not list the mammoths. Fossil coverage is patchy, a reminder that the tree shows what has been catalogued and not everything that ever lived.',
      },
      {
        name: 'Raphus cucullatus',
        title: 'The dodo †',
        text: 'A flightless pigeon from Mauritius that nested on the ground. It was gone within about a century of sailors’ first visits, and it is a classic example of extinction caused by people.',
      },
      {
        name: 'Thylacinus cynocephalus',
        title: 'The thylacine †',
        text: 'A wolf-shaped marsupial from Tasmania. It is not a dog at all: its kin are the Tasmanian devil and the quolls. The last known animal died in captivity in 1936.',
      },
      {
        name: 'Ectopistes migratorius',
        title: 'The passenger pigeon †',
        text: 'Once among the most numerous birds in the world, in flocks that took hours to pass overhead. The last one, Martha, died in the Cincinnati Zoo in 1914.',
      },
    ],
  },
  {
    id: 'look-alikes',
    title: 'Look-alikes that are not close kin',
    blurb: 'Convergent evolution: the same solution found again and again by unrelated lines.',
    stops: [
      {
        name: 'Delphinidae',
        title: 'Dolphins',
        text: 'A streamlined body, a dorsal fin and a powerful tail. The long-extinct ichthyosaurs, swimming reptiles of the dinosaur age, ended up with a very similar shape. Evolution reached this form twice, from very different starting points. This release of the Catalogue does not list ichthyosaurs.',
      },
      {
        name: 'Lamniformes',
        title: 'Sharks',
        text: 'The mackerel sharks, including the great white, share the same streamlined shape as dolphins. But a shark is a fish with a skeleton of cartilage, a long way from a mammal, and its tail beats side to side, where a dolphin’s moves up and down.',
      },
      {
        name: 'Chiroptera',
        title: 'Bats',
        text: 'The only mammals that truly fly. A bat wing is a hand: skin stretched over very long fingers.',
      },
      {
        name: 'Aves',
        rank: 'class',
        title: 'Birds',
        text: 'A bird’s wing is a forelimb too, but built on feathers. Bats and birds inherited the same arm bones, and each learned to fly on its own. Flight evolved independently in insects, birds, bats and the extinct pterosaurs.',
      },
      {
        name: 'Cactaceae',
        title: 'Cacti',
        text: 'Fat, water-storing stems and spines in place of leaves, an answer to deserts, and all native to the Americas.',
      },
      {
        name: 'Euphorbia',
        rank: 'genus',
        title: 'Spurges that look like cacti',
        text: 'Many African euphorbias look exactly like cacti, with the same fat spiny stems, but belong to a different family and a different continent. The quick test: euphorbias have milky, often toxic sap.',
      },
    ],
  },
  {
    id: 'beetle-planet',
    title: 'The beetle planet',
    blurb:
      'Where the species are: arthropods, insects and beetles, with the counts from the tree itself.',
    stops: [
      {
        name: 'Animalia',
        rank: 'kingdom',
        title: 'All the animals',
        text: '{count} accepted animal species are in this tree. Keep that number in mind.',
      },
      {
        name: 'Vertebrata',
        rank: 'subphylum',
        title: 'The vertebrates: the animals we notice',
        text: 'Fish, amphibians, reptiles, birds and mammals: {count} species. It is the group we see and study most, and it is a small slice of the whole.',
      },
      {
        name: 'Arthropoda',
        rank: 'phylum',
        title: 'Arthropods',
        text: 'Insects, spiders, crabs and their kin, all with jointed legs and a hard outer skeleton: {count} species, most of the animals in the tree.',
      },
      {
        name: 'Insecta',
        rank: 'class',
        title: 'Insects',
        text: '{count} species, the great majority of the arthropods. Insects live almost everywhere on land and in fresh water.',
      },
      {
        name: 'Coleoptera',
        rank: 'order',
        title: 'Beetles',
        text: '{count} species in a single order: far more than all the vertebrates put together. These are named species; many more still await a name.',
      },
      {
        name: 'Curculionidae',
        title: 'Weevils',
        text: '{count} species in one family of beetles with snouts, among the largest families of animals of all.',
      },
    ],
  },
];
